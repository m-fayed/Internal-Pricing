/**
 * products.repository.js
 * -----------------------------------------------------------------------
 * Product pricing data access. Each product document stores technical
 * specs plus a `quotes` array of company-specific prices.
 * -----------------------------------------------------------------------
 */

import {
  arrayRemove,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {
  addDocument,
  getCollection,
  updateDocument,
} from './firestore.service.js';
import { COLLECTIONS } from '../shared/constants.js';
import { normalizeCurrency } from '../utils/currency-formatter.js';

/**
 * @param {string} value
 * @returns {string}
 */
function normalizeText(value) {
  return String(value || '').trim().toLowerCase();
}

/**
 * @param {Array<import('../shared/types.js').ProductQuote>} quotes
 * @param {string} companyName
 * @param {number} price
 * @param {string} currency
 * @returns {Array<import('../shared/types.js').ProductQuote>}
 */
function upsertQuote(quotes, companyName, price, currency) {
  const nextQuotes = Array.isArray(quotes) ? [...quotes] : [];
  const normalizedCompany = normalizeText(companyName);
  const existingIndex = nextQuotes.findIndex(
    (quote) => normalizeText(quote.companyName) === normalizedCompany,
  );

  const quoteEntry = {
    companyName: companyName.trim(),
    price: Number(price),
    currency: normalizeCurrency(currency),
    updatedAt: new Date(),
  };

  if (existingIndex >= 0) {
    nextQuotes[existingIndex] = quoteEntry;
    return nextQuotes;
  }

  nextQuotes.push(quoteEntry);
  return nextQuotes;
}

/**
 * Saves or updates a company quote on an existing product, or creates a new
 * product document when no name/description match is found.
 *
 * @param {string} productName
 * @param {string} description
 * @param {string} companyName
 * @param {number} price
 * @param {string} [currency]
 * @param {string} category
 * @returns {Promise<string>} Firestore document id
 */
export async function saveOrUpdateProductPrice(productName, description, companyName, price, currency, category) {
  const trimmedName = productName.trim();
  const trimmedDescription = description.trim();
  const trimmedCompany = companyName.trim();
  const numericPrice = Number(price);
  const normalizedCurrency = normalizeCurrency(currency);
  const trimmedCategory = String(category || '').trim();

  if (!trimmedName || !trimmedDescription || !trimmedCompany || !trimmedCategory || Number.isNaN(numericPrice)) {
    throw new Error('Product name, description, company name, category, and price are required.');
  }

  const normalizedName = normalizeText(trimmedName);
  const normalizedDescription = normalizeText(trimmedDescription);
  const products = await getCollection(COLLECTIONS.PRODUCTS);

  const existingProduct = products.find((product) => {
    const currentName = normalizeText(product.name);
    const currentDescription = normalizeText(product.description);
    return currentName === normalizedName || currentDescription === normalizedDescription;
  });

  if (existingProduct) {
    const quotes = upsertQuote(existingProduct.quotes, trimmedCompany, numericPrice, normalizedCurrency);

    await updateDocument(COLLECTIONS.PRODUCTS, existingProduct.id, {
      name: trimmedName,
      category: trimmedCategory,
      description: trimmedDescription,
      quotes,
      updatedAt: serverTimestamp(),
    });

    return existingProduct.id;
  }

  return addDocument(COLLECTIONS.PRODUCTS, {
    name: trimmedName,
    category: trimmedCategory,
    description: trimmedDescription,
    quotes: upsertQuote([], trimmedCompany, numericPrice, normalizedCurrency),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Fetches products whose name or description contains the search text.
 *
 * @param {string} searchText
 * @returns {Promise<Array<import('../shared/types.js').Product>>}
 */
export async function searchProductsByDescription(searchText) {
  const term = normalizeText(searchText);

  if (!term) {
    return [];
  }

  const products = await getCollection(COLLECTIONS.PRODUCTS);

  return products.filter((product) => {
    const name = normalizeText(product.name);
    const description = normalizeText(product.description);
    return name.includes(term) || description.includes(term);
  });
}

/**
 * @returns {Promise<Array<import('../shared/types.js').Product>>}
 */
export async function getAllProducts() {
  return getCollection(COLLECTIONS.PRODUCTS);
}

/**
 * Removes a specific supplier quote from a product's `quotes` array.
 *
 * @param {string} productName
 * @param {string} description
 * @param {import('../shared/types.js').ProductQuote} quoteToDelete
 * @returns {Promise<void>}
 */
export async function deleteQuoteFromProduct(productName, description, quoteToDelete) {
  const trimmedName = productName.trim();
  const trimmedDescription = description.trim();

  if (!trimmedName || !trimmedDescription || !quoteToDelete) {
    throw new Error('Product name, description, and quote are required.');
  }

  const normalizedName = normalizeText(trimmedName);
  const normalizedDescription = normalizeText(trimmedDescription);
  const products = await getCollection(COLLECTIONS.PRODUCTS);

  const existingProduct = products.find((product) => {
    const currentName = normalizeText(product.name);
    const currentDescription = normalizeText(product.description);
    return currentName === normalizedName || currentDescription === normalizedDescription;
  });

  if (!existingProduct) {
    throw new Error('Product not found.');
  }

  const quotes = Array.isArray(existingProduct.quotes) ? existingProduct.quotes : [];
  const normalizedCompany = normalizeText(quoteToDelete.companyName);
  const quotePrice = Number(quoteToDelete.price);

  const matchingQuote = quotes.find(
    (quote) => normalizeText(quote.companyName) === normalizedCompany
      && Number(quote.price) === quotePrice,
  );

  if (!matchingQuote) {
    throw new Error('Quote not found on this product.');
  }

  await updateDocument(COLLECTIONS.PRODUCTS, existingProduct.id, {
    quotes: arrayRemove(matchingQuote),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Updates a single company's price for a specific product.
 *
 * @param {string} productName
 * @param {string} description
 * @param {string} companyName
 * @param {number} newPrice
 * @param {string} [currency]
 * @param {string} [category]
 * @returns {Promise<void>}
 */
export async function updateQuotePrice(productName, description, companyName, newPrice, currency, category) {
  const trimmedName = productName.trim();
  const trimmedDescription = description.trim();
  const trimmedCompany = companyName.trim();
  const numericPrice = Number(newPrice);
  const trimmedCategory = String(category || '').trim();

  if (!trimmedName || !trimmedDescription || !trimmedCompany || Number.isNaN(numericPrice)) {
    throw new Error('Product name, description, company name, and price are required.');
  }

  const products = await getCollection(COLLECTIONS.PRODUCTS);
  const existingProduct = products.find((product) => {
    const currentName = normalizeText(product.name);
    const currentDescription = normalizeText(product.description);
    return currentName === normalizeText(trimmedName) || currentDescription === normalizeText(trimmedDescription);
  });

  if (!existingProduct) {
    throw new Error('Product not found.');
  }

  const quotes = Array.isArray(existingProduct.quotes) ? existingProduct.quotes : [];
  const nextQuotes = quotes.map((quote) => {
    const matchesCompany = normalizeText(quote.companyName) === normalizeText(trimmedCompany);
    if (!matchesCompany) {
      return quote;
    }

    return {
      ...quote,
      price: numericPrice,
      currency: normalizeCurrency(currency ?? quote.currency),
      updatedAt: new Date(),
    };
  });

  const hasMatchingQuote = nextQuotes.some((quote) => normalizeText(quote.companyName) === normalizeText(trimmedCompany));

  if (!hasMatchingQuote) {
    throw new Error('Quote not found on this product.');
  }

  await updateDocument(COLLECTIONS.PRODUCTS, existingProduct.id, {
    quotes: nextQuotes,
    ...(trimmedCategory ? { category: trimmedCategory } : {}),
    updatedAt: serverTimestamp(),
  });
}
