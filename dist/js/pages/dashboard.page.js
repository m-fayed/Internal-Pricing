/**
 * dashboard.page.js
 * -----------------------------------------------------------------------
 * Single-page internal pricing & comparison dashboard.
 * Orchestrates auth, form submission, live search, and comparison table.
 * -----------------------------------------------------------------------
 */

import { APP_CONFIG } from '../config/app.config.js';
import { signIn, signOutUser, watchAuthState } from '../firebase/auth.service.js';
import {
  deleteQuoteFromProduct,
  getAllProducts,
  saveOrUpdateProductPrice,
  searchProductsByDescription,
} from '../firebase/products.repository.js';
import { formatFirestoreDate } from '../utils/date-formatter.js';

const authGate = document.getElementById('authGate');
const dashboard = document.getElementById('dashboard');
const loginForm = document.getElementById('loginForm');
const loginEmail = document.getElementById('loginEmail');
const loginPassword = document.getElementById('loginPassword');
const loginStatus = document.getElementById('loginStatus');
const userEmail = document.getElementById('userEmail');
const signOutButton = document.getElementById('signOutButton');

const priceForm = document.getElementById('priceForm');
const productNameInput = document.getElementById('productName');
const productDescriptionInput = document.getElementById('productDescription');
const companyNameInput = document.getElementById('companyName');
const productPriceInput = document.getElementById('productPrice');
const savePriceButton = document.getElementById('savePriceButton');
const formStatus = document.getElementById('formStatus');

const searchInput = document.getElementById('searchInput');
const searchMeta = document.getElementById('searchMeta');
const comparisonTableBody = document.getElementById('comparisonTableBody');

const EGP_FORMATTER = new Intl.NumberFormat(APP_CONFIG.currency.locale, {
  style: 'currency',
  currency: APP_CONFIG.currency.code,
  maximumFractionDigits: 2,
});

let searchDebounceId = null;
let isSaving = false;

/**
 * @param {HTMLElement} element
 * @param {string} message
 * @param {''|'loading'|'success'|'error'} type
 */
function setStatus(element, message, type = '') {
  element.textContent = message;
  element.className = `status ${type}`.trim();
}

/**
 * @param {Array<import('../shared/types.js').Product>} products
 * @returns {Array<import('../shared/types.js').ComparisonRow>}
 */
function flattenProductsToRows(products) {
  /** @type {Array<import('../shared/types.js').ComparisonRow>} */
  const rows = [];

  products.forEach((product) => {
    const quotes = Array.isArray(product.quotes) ? product.quotes : [];

    quotes.forEach((quote) => {
      rows.push({
        companyName: quote.companyName || '—',
        productName: product.name || '—',
        description: product.description || '—',
        price: Number(quote.price) || 0,
        updatedAt: quote.updatedAt ? quote.updatedAt : new Date(),
        quote,
      });
    });
  });

  return rows.sort((left, right) => right.price - left.price);
}

/**
 * @param {Array<import('../shared/types.js').ComparisonRow>} rows
 */
function renderComparisonTable(rows) {
  comparisonTableBody.innerHTML = '';

  if (!rows.length) {
    const emptyRow = document.createElement('tr');
    const emptyCell = document.createElement('td');
    emptyCell.colSpan = 6;
    emptyCell.className = 'empty-state';
    emptyCell.textContent = searchInput.value.trim()
      ? 'No matching products or quotes found.'
      : 'No products saved yet. Add the first supplier price above.';
    emptyRow.appendChild(emptyCell);
    comparisonTableBody.appendChild(emptyRow);
    return;
  }

  rows.forEach((row) => {
    const tableRow = document.createElement('tr');

    const companyCell = document.createElement('td');
    companyCell.dataset.label = 'Company Name';
    companyCell.textContent = row.companyName;

    const nameCell = document.createElement('td');
    nameCell.dataset.label = 'Product Name';
    nameCell.textContent = row.productName;

    const descriptionCell = document.createElement('td');
    descriptionCell.dataset.label = 'Technical Description';
    descriptionCell.className = 'description-cell';
    descriptionCell.textContent = row.description;

    const priceCell = document.createElement('td');
    priceCell.dataset.label = 'Price (EGP)';
    priceCell.className = 'price-cell';
    priceCell.textContent = EGP_FORMATTER.format(row.price);

    const updatedCell = document.createElement('td');
    updatedCell.dataset.label = 'Last Updated';
    updatedCell.textContent = formatFirestoreDate(row.updatedAt);

    const actionsCell = document.createElement('td');
    actionsCell.dataset.label = 'Actions';
    actionsCell.className = 'actions-cell';

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'btn-delete';
    deleteButton.textContent = 'Delete';
    deleteButton.addEventListener('click', async () => {
      if (deleteButton.disabled) {
        return;
      }

      // ⚠️ السطر الجديد اللي هيظهر الديلوج التأكيدي
      if (!confirm('هل أنت متأكد من حذف سعر هذه الشركة؟')) {
        return; // لو داس Cancel هيخرج برة الدالة ومفيش حاجة هتمسح
      }

      deleteButton.disabled = true;
      deleteButton.textContent = 'Deleting...';

      try {
        await deleteQuoteFromProduct(row.productName, row.description, row.quote);
        await refreshProducts();
        setStatus(formStatus, 'Quote deleted successfully.', 'success');
      } catch (error) {
        console.error('[dashboard] Failed to delete quote:', error);
        setStatus(formStatus, error.message || 'Failed to delete quote.', 'error');
        deleteButton.disabled = false;
        deleteButton.textContent = 'Delete';
      }
    });

    actionsCell.appendChild(deleteButton);

    tableRow.appendChild(companyCell);
    tableRow.appendChild(nameCell);
    tableRow.appendChild(descriptionCell);
    tableRow.appendChild(priceCell);
    tableRow.appendChild(updatedCell);
    tableRow.appendChild(actionsCell);
    comparisonTableBody.appendChild(tableRow);
  });
}

/**
 * @param {Array<import('../shared/types.js').Product>} products
 */
function updateSearchMeta(products) {
  const query = searchInput.value.trim();

  if (!query) {
    searchMeta.textContent = `Showing all products (${products.length}).`;
    return;
  }

  searchMeta.textContent = `Found ${products.length} matching product${products.length === 1 ? '' : 's'} for "${query}".`;
}

/**
 * @param {Array<import('../shared/types.js').Product>} products
 */
function renderProducts(products) {
  updateSearchMeta(products);
  renderComparisonTable(flattenProductsToRows(products));
}

async function refreshProducts() {
  const query = searchInput.value.trim();
  const products = query
    ? await searchProductsByDescription(query)
    : await getAllProducts();

  renderProducts(products);
  return products;
}

function setSavingState(isLoading) {
  isSaving = isLoading;
  savePriceButton.disabled = isLoading;
  savePriceButton.textContent = isLoading ? 'Saving...' : 'Save / Update Price';
}

/**
 * @param {boolean} isAuthenticated
 * @param {import('firebase/auth').User|null} [user]
 */
function setViewState(isAuthenticated, user = null) {
  authGate.hidden = isAuthenticated;
  authGate.classList.toggle('is-hidden', isAuthenticated);
  dashboard.hidden = !isAuthenticated;
  dashboard.classList.toggle('is-hidden', !isAuthenticated);

  if (isAuthenticated && user) {
    userEmail.textContent = user.email || 'Signed in';
  }
}

/**
 * @param {import('firebase/auth').User|null} user
 */
function handleAuthenticatedUser(user) {
  if (!user) {
    setViewState(false);
    setStatus(loginStatus, '');
    setStatus(formStatus, '');
    return;
  }

  setViewState(true, user);
  refreshProducts().catch((error) => {
    console.error('[dashboard] Failed to load products:', error);
    setStatus(formStatus, 'Failed to load products.', 'error');
    renderComparisonTable([]);
  });
}

watchAuthState((user) => {
  handleAuthenticatedUser(user);
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  try {
    setStatus(loginStatus, 'Signing in...', 'loading');
    const credential = await signIn(loginEmail.value.trim(), loginPassword.value);
    handleAuthenticatedUser(credential.user);
    setStatus(loginStatus, 'Signed in successfully.', 'success');
    loginForm.reset();
  } catch (error) {
    console.error('[dashboard] Sign in failed:', error);
    setStatus(loginStatus, 'Invalid email or password.', 'error');
  }
});

signOutButton.addEventListener('click', async () => {
  try {
    await signOutUser();
  } catch (error) {
    console.error('[dashboard] Sign out failed:', error);
    setStatus(formStatus, 'Failed to sign out.', 'error');
  }
});

priceForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (isSaving) {
    return;
  }

  const productName = productNameInput.value.trim();
  const description = productDescriptionInput.value.trim();
  const companyName = companyNameInput.value.trim();
  const price = Number(productPriceInput.value);

  if (!productName || !description || !companyName || Number.isNaN(price)) {
    setStatus(formStatus, 'Please complete all fields with a valid price.', 'error');
    return;
  }

  try {
    setSavingState(true);
    setStatus(formStatus, 'Saving price...', 'loading');

    await saveOrUpdateProductPrice(productName, description, companyName, price);
    await refreshProducts();

    setStatus(formStatus, 'Price saved successfully.', 'success');
    productPriceInput.value = '';
  } catch (error) {
    console.error('[dashboard] Failed to save price:', error);
    setStatus(formStatus, error.message || 'Failed to save price.', 'error');
  } finally {
    setSavingState(false);
  }
});

searchInput.addEventListener('input', () => {
  window.clearTimeout(searchDebounceId);

  searchDebounceId = window.setTimeout(() => {
    refreshProducts().catch((error) => {
      console.error('[dashboard] Search failed:', error);
      setStatus(formStatus, 'Search failed. Please try again.', 'error');
    });
  }, 250);
});
