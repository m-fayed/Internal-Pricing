/**
 * products.page.js
 * -----------------------------------------------------------------------
 * Full-screen catalog page with inline price editing for the product table.
 * -----------------------------------------------------------------------
 */

import { signOutUser, watchAuthState } from '../firebase/auth.service.js';
import { getAllProducts, updateQuotePrice, deleteQuoteFromProduct } from '../firebase/products.repository.js';
import { formatFirestoreDate } from '../utils/date-formatter.js';
import { createCurrencySelect, formatPrice, normalizeCurrency } from '../utils/currency-formatter.js';

const productsTableBody = document.getElementById('productsTableBody');
const signOutButton = document.getElementById('signOutButton');
const userEmail = document.getElementById('userEmail');

function renderEmptyState(message) {
  productsTableBody.innerHTML = '';
  const emptyRow = document.createElement('tr');
  const emptyCell = document.createElement('td');
  emptyCell.colSpan = 6;
  emptyCell.className = 'empty-state';
  emptyCell.textContent = message;
  emptyRow.appendChild(emptyCell);
  productsTableBody.appendChild(emptyRow);
}

function renderPriceView(priceCell, row) {
  priceCell.classList.remove('price-cell--editing');
  priceCell.innerHTML = '';

  const priceValue = document.createElement('span');
  priceValue.className = 'price-value';
  priceValue.textContent = formatPrice(row.price, row.currency);

  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.className = 'btn-edit';
  editButton.textContent = 'Edit';
  editButton.addEventListener('click', () => {
    startInlineEdit(priceCell, row);
  });

  priceCell.appendChild(priceValue);
  priceCell.appendChild(editButton);
}

function startInlineEdit(priceCell, row) {
  if (priceCell.querySelector('.price-edit-input')) {
    return;
  }

  priceCell.classList.add('price-cell--editing');
  priceCell.innerHTML = '';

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
      return;
    }

    try {
      await updateQuotePrice(
        row.productName,
        row.description,
        row.companyName,
        nextPrice,
        currencySelect.value,
      );
      await loadProducts();
    } catch (error) {
      console.error('[products] Failed to update price:', error);
      renderPriceView(priceCell, row);
    }
  });

  const cancelButton = document.createElement('button');
  cancelButton.type = 'button';
  cancelButton.className = 'btn-cancel-inline';
  cancelButton.textContent = 'Cancel';
  cancelButton.addEventListener('click', () => {
    renderPriceView(priceCell, row);
  });

  actionGroup.appendChild(saveButton);
  actionGroup.appendChild(cancelButton);
  priceCell.appendChild(editFields);
  priceCell.appendChild(actionGroup);
  priceInput.focus();
  priceInput.select();
}

function flattenProductsToRows(products) {
  const rows = [];

  products.forEach((product) => {
    const quotes = Array.isArray(product.quotes) ? product.quotes : [];

    quotes.forEach((quote) => {
      rows.push({
        companyName: quote.companyName || '—',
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

function renderProducts(products) {
  const rows = flattenProductsToRows(products);

  if (!rows.length) {
    renderEmptyState('No products are currently stored.');
    return;
  }

  productsTableBody.innerHTML = '';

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
    priceCell.dataset.label = 'Price';
    priceCell.className = 'price-cell';
    renderPriceView(priceCell, row);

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
      if (!confirm('هل أنت متأكد من حذف سعر هذه الشركة؟')) {
        return;
      }

      deleteButton.disabled = true;
      deleteButton.textContent = 'Deleting...';

      try {
        await deleteQuoteFromProduct(row.productName, row.description, row.quote);
        await loadProducts();
      } catch (error) {
        console.error('[products] Failed to delete quote:', error);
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
    productsTableBody.appendChild(tableRow);
  });
}

async function loadProducts() {
  try {
    const products = await getAllProducts();
    renderProducts(products);
  } catch (error) {
    console.error('[products] Failed to load products:', error);
    renderEmptyState('Unable to load products right now.');
  }
}

watchAuthState((user) => {
  if (user) {
    userEmail.textContent = user.email || 'Signed in';
    loadProducts();
    return;
  }

  userEmail.textContent = '';
});

signOutButton.addEventListener('click', async () => {
  try {
    await signOutUser();
    window.location.href = '/index.html';
  } catch (error) {
    console.error('[products] Sign out failed:', error);
  }
});

loadProducts();
