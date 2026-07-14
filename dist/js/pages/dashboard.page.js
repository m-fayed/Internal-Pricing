/**
 * dashboard.page.js
 * -----------------------------------------------------------------------
 * Single-page internal pricing & comparison dashboard.
 * Orchestrates auth, form submission, live search, tab switching, and inline editing.
 * -----------------------------------------------------------------------
 */

import { auth } from '../firebase/firebase-app.js';
import { signIn, signOutUser, watchAuthState } from '../firebase/auth.service.js';
import {
  deleteQuoteFromProduct,
  saveOrUpdateProductPrice,
  searchProductsByDescription,
  updateQuotePrice,
} from '../firebase/products.repository.js';
import { formatFirestoreDate } from '../utils/date-formatter.js';
import { createCurrencySelect, formatPrice, normalizeCurrency } from '../utils/currency-formatter.js';

const authGate = document.getElementById('authGate');
const dashboard = document.getElementById('dashboard');
const appShell = document.getElementById('appShell');
const appLoader = document.getElementById('appLoader');
const loginForm = document.getElementById('loginForm');
const loginEmail = document.getElementById('loginEmail');
const loginPassword = document.getElementById('loginPassword');
const loginStatus = document.getElementById('loginStatus');
const userEmail = document.getElementById('userEmail');
const signOutButton = document.getElementById('signOutButton');

const priceForm = document.getElementById('priceForm');
const productCategoryInput = document.getElementById('productCategory');
const productNameInput = document.getElementById('productName');
const productDescriptionInput = document.getElementById('productDescription');
const companyNameInput = document.getElementById('companyName');
const productPriceInput = document.getElementById('productPrice');
const productCurrencySelect = document.getElementById('productCurrency');
const savePriceButton = document.getElementById('savePriceButton');
const formStatus = document.getElementById('formStatus');

const searchInput = document.getElementById('searchInput');
const searchMeta = document.getElementById('searchMeta');
const comparisonTableBody = document.getElementById('comparisonTableBody');
const searchTabButton = document.getElementById('searchTabButton');
const searchTabPanel = document.getElementById('searchTabPanel');

let searchDebounceId = null;
let isSaving = false;
let activeTab = 'search';
const SESSION_STORAGE_KEY = 'internal-pricing:user';

function readPersistedSession() {
  try {
    const storedValue = window.localStorage.getItem(SESSION_STORAGE_KEY);
    return storedValue ? JSON.parse(storedValue) : null;
  } catch (error) {
    console.warn('[dashboard] Failed to read persisted session:', error);
    return null;
  }
}

function persistSession(user) {
  if (!user) {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }

  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
    uid: user.uid || '',
    email: user.email || '',
  }));
}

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
        category: product.category || '—',
        productName: product.name || '—',
        description: product.description || '—',
        price: Number(quote.price) || 0,
        currency: normalizeCurrency(quote.currency),
        updatedAt: quote.updatedAt ? quote.updatedAt : new Date(),
        quote,
        product,
      });
    });
  });

  return rows.sort((left, right) => right.price - left.price);
}

/**
 * @param {HTMLElement} tableBody
 * @param {string} message
 */
function renderEmptyState(tableBody, message) {
  tableBody.innerHTML = '';
  const emptyRow = document.createElement('tr');
  const emptyCell = document.createElement('td');
  emptyCell.colSpan = 7;
  emptyCell.className = 'empty-state';
  emptyCell.textContent = message;
  emptyRow.appendChild(emptyCell);
  tableBody.appendChild(emptyRow);
}

/**
 * @param {HTMLElement} priceCell
 * @param {import('../shared/types.js').ComparisonRow} row
 */
function renderPriceView(priceCell, row) {
  priceCell.classList.remove('price-cell--editing');
  priceCell.innerHTML = '';

  const priceValue = document.createElement('span');
  priceValue.className = 'price-value';
  priceValue.textContent = formatPrice(row.price, row.currency).replace(`${row.currency} `, '');

  const currencyBadge = document.createElement('span');
  currencyBadge.className = 'currency-badge';
  currencyBadge.textContent = row.currency;

  const priceContent = document.createElement('div');
  priceContent.className = 'price-cell-content';
  priceContent.appendChild(priceValue);
  priceContent.appendChild(currencyBadge);
  priceCell.appendChild(priceContent);
}

/**
 * @param {HTMLElement} priceCell
 * @param {HTMLElement} actionsCell
 * @param {import('../shared/types.js').ComparisonRow} row
 */
function startInlineEdit(priceCell, actionsCell, row) {
  if (priceCell.querySelector('.price-edit-input')) {
    return;
  }

  priceCell.classList.add('price-cell--editing');
  priceCell.innerHTML = '';
  actionsCell.innerHTML = '';

  const priceInput = document.createElement('input');
  priceInput.type = 'number';
  priceInput.min = '0';
  priceInput.step = '0.01';
  priceInput.className = 'price-edit-input';
  priceInput.value = String(row.price);

  const currencySelect = createCurrencySelect(row.currency, 'currency-select currency-select--inline');

  const editFields = document.createElement('div');
  editFields.className = 'price-edit-row';
  editFields.appendChild(priceInput);
  editFields.appendChild(currencySelect);

  const actionGroup = document.createElement('div');
  actionGroup.className = 'edit-action-group';

  const saveButton = document.createElement('button');
  saveButton.type = 'button';
  saveButton.className = 'btn-save-inline';
  saveButton.textContent = 'Save';
  saveButton.addEventListener('click', async () => {
    const nextPrice = Number(priceInput.value);

    if (Number.isNaN(nextPrice) || nextPrice < 0) {
      setStatus(formStatus, 'Please enter a valid price.', 'error');
      return;
    }

    try {
      setStatus(formStatus, 'Updating price...', 'loading');
      await updateQuotePrice(
        row.productName,
        row.description,
        row.companyName,
        nextPrice,
        currencySelect.value,
      );
      await refreshProducts();
      setStatus(formStatus, 'Price updated successfully.', 'success');
    } catch (error) {
      console.error('[dashboard] Failed to update price:', error);
      setStatus(formStatus, error.message || 'Failed to update price.', 'error');
      renderPriceView(priceCell, row);
      renderActionsView(actionsCell, priceCell, row);
    }
  });

  const cancelButton = document.createElement('button');
  cancelButton.type = 'button';
  cancelButton.className = 'btn-cancel-inline';
  cancelButton.textContent = 'Cancel';
  cancelButton.addEventListener('click', () => {
    renderPriceView(priceCell, row);
    renderActionsView(actionsCell, priceCell, row);
  });

  actionGroup.appendChild(saveButton);
  actionGroup.appendChild(cancelButton);
  priceCell.appendChild(editFields);
  actionsCell.appendChild(actionGroup);
  priceInput.focus();
  priceInput.select();
}

function renderActionsView(actionsCell, priceCell, row) {
  actionsCell.innerHTML = '';

  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.className = 'btn-edit';
  editButton.textContent = 'Edit';
  editButton.addEventListener('click', () => {
    startInlineEdit(priceCell, actionsCell, row);
  });

  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'btn-delete';
  deleteButton.textContent = 'Delete';
  deleteButton.addEventListener('click', async () => {
    if (deleteButton.disabled || !confirm('هل أنت متأكد من حذف سعر هذه الشركة؟')) {
      return;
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

  actionsCell.appendChild(editButton);
  actionsCell.appendChild(deleteButton);
}

/**
 * @param {HTMLElement} tableBody
 * @param {Array<import('../shared/types.js').ComparisonRow>} rows
 * @param {{allowEdit?: boolean}} [options]
 */
function renderRows(tableBody, rows) {
  tableBody.innerHTML = '';

  if (!rows.length) {
    const message = activeTab === 'all'
      ? 'No products are currently stored.'
      : (searchInput.value.trim()
        ? 'No matching products or quotes found.'
        : 'No search results yet.');
    renderEmptyState(tableBody, message);
    return;
  }

  rows.forEach((row) => {
    const tableRow = document.createElement('tr');

    const companyCell = document.createElement('td');
    companyCell.dataset.label = 'Company Name';
    companyCell.textContent = row.companyName;

    const categoryCell = document.createElement('td');
    categoryCell.dataset.label = 'Category';
    categoryCell.textContent = row.category;

    const nameCell = document.createElement('td');
    nameCell.dataset.label = 'Product Name';
    nameCell.textContent = row.productName;

    const descriptionCell = document.createElement('td');
    descriptionCell.dataset.label = 'Technical Description';
    descriptionCell.className = 'description-cell';
    descriptionCell.textContent = row.description;

    const priceCell = document.createElement('td');
    priceCell.dataset.label = 'Price';
    priceCell.className = 'price-cell';
    renderPriceView(priceCell, row);

    const updatedCell = document.createElement('td');
    updatedCell.dataset.label = 'Last Updated';
    updatedCell.textContent = formatFirestoreDate(row.updatedAt);

    const actionsCell = document.createElement('td');
    actionsCell.dataset.label = 'Actions';
    actionsCell.className = 'actions-cell';

    renderActionsView(actionsCell, priceCell, row);

    tableRow.appendChild(companyCell);
    tableRow.appendChild(categoryCell);
    tableRow.appendChild(nameCell);
    tableRow.appendChild(descriptionCell);
    tableRow.appendChild(priceCell);
    tableRow.appendChild(updatedCell);
    tableRow.appendChild(actionsCell);
    tableBody.appendChild(tableRow);
  });
}

/**
 * @param {Array<import('../shared/types.js').Product>} products
 */
function updateSearchMeta(products) {
  const query = searchInput.value.trim();

  if (!query) {
    searchMeta.textContent = 'Use the search box to filter the comparison table.';
    return;
  }

  searchMeta.textContent = `Found ${products.length} matching product${products.length === 1 ? '' : 's'} for "${query}".`;
}

/**
 * @param {Array<import('../shared/types.js').Product>} products
 */
function renderComparisonTable(products) {
  const rows = flattenProductsToRows(products);
  renderRows(comparisonTableBody, rows);
  updateSearchMeta(rows);
}

async function refreshProducts() {
  const query = searchInput.value.trim();

  if (!query) {
    renderComparisonTable([]);
    return [];
  }

  const products = await searchProductsByDescription(query);
  renderComparisonTable(products);
  return products;
}

function setSavingState(isLoading) {
  isSaving = isLoading;
  savePriceButton.disabled = isLoading;
  savePriceButton.textContent = isLoading ? 'Saving...' : 'Save / Update Price';
}

function finishInitialRender() {
  appLoader.classList.add('is-hidden');
  appShell.classList.add('is-visible');
  document.body.classList.remove('app-loading');
  document.body.classList.add('app-ready');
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

  finishInitialRender();
}

/**
 * @param {import('firebase/auth').User|null} user
 */
function handleAuthenticatedUser(user) {
  if (!user) {
    const persistedSession = readPersistedSession();
    if (persistedSession) {
      persistSession(persistedSession);
      setViewState(true, { email: persistedSession.email, uid: persistedSession.uid });
      return;
    }

    setViewState(false);
    setStatus(loginStatus, '');
    setStatus(formStatus, '');
    return;
  }

  persistSession(user);
  setViewState(true, user);
  refreshProducts().catch((error) => {
    console.error('[dashboard] Failed to load products:', error);
    setStatus(formStatus, 'Failed to load products.', 'error');
  });
}

const persistedSession = readPersistedSession();
if (auth.currentUser) {
  handleAuthenticatedUser(auth.currentUser);
} else if (persistedSession) {
  handleAuthenticatedUser({ email: persistedSession.email, uid: persistedSession.uid });
} else {
  setViewState(false);
  setStatus(loginStatus, '');
  setStatus(formStatus, '');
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
    persistSession(null);
    window.location.href = '/index.html';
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
  const category = productCategoryInput.value;
  const description = productDescriptionInput.value.trim();
  const companyName = companyNameInput.value.trim();
  const price = Number(productPriceInput.value);
  const currency = productCurrencySelect.value;

  if (!category || !productName || !description || !companyName || Number.isNaN(price)) {
    setStatus(formStatus, 'Please complete all fields with a valid price.', 'error');
    return;
  }

  try {
    setSavingState(true);
    setStatus(formStatus, 'Saving price...', 'loading');

    await saveOrUpdateProductPrice(productName, description, companyName, price, currency, category);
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
    if (activeTab !== 'search') {
      return;
    }

    refreshProducts().catch((error) => {
      console.error('[dashboard] Search failed:', error);
      setStatus(formStatus, 'Search failed. Please try again.', 'error');
    });
  }, 250);
});

searchTabButton.addEventListener('click', () => {
  activeTab = 'search';
  searchTabButton.classList.add('is-active');
  searchTabPanel.classList.remove('is-hidden');
  searchTabPanel.hidden = false;
});

function setActiveTab(tabName) {
  activeTab = tabName;
  searchTabButton.classList.toggle('is-active', tabName === 'search');
  searchTabPanel.classList.toggle('is-hidden', tabName !== 'search');
  searchTabPanel.hidden = tabName !== 'search';
}

setActiveTab(activeTab);
