/**
 * currency-formatter.js
 * -----------------------------------------------------------------------
 * Multi-currency helpers for EGP, USD, and SAR display and validation.
 * -----------------------------------------------------------------------
 */

export const DEFAULT_CURRENCY = 'EGP';

/** @type {Array<{code: string, label: string}>} */
export const SUPPORTED_CURRENCIES = [
  { code: 'EGP', label: 'Egyptian Pound (EGP)' },
  { code: 'USD', label: 'US Dollar (USD)' },
  { code: 'SAR', label: 'Saudi Riyal (SAR)' },
];

const AMOUNT_FORMATTER = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  numberingSystem: 'latn',
});

/**
 * @param {string|null|undefined} value
 * @returns {string}
 */
export function normalizeCurrency(value) {
  const code = String(value || DEFAULT_CURRENCY).trim().toUpperCase();
  return SUPPORTED_CURRENCIES.some((currency) => currency.code === code)
    ? code
    : DEFAULT_CURRENCY;
}

/**
 * @param {number|string} amount
 * @param {string|null|undefined} currencyCode
 * @returns {string}
 */
export function formatPrice(amount, currencyCode) {
  const currency = normalizeCurrency(currencyCode);
  const numericAmount = Number(amount);

  if (Number.isNaN(numericAmount)) {
    return `${currency} —`;
  }

  return `${currency} ${AMOUNT_FORMATTER.format(numericAmount)}`;
}

/**
 * @param {string|null|undefined} selectedCurrency
 * @param {string} [className]
 * @returns {HTMLSelectElement}
 */
export function createCurrencySelect(selectedCurrency, className = 'currency-select') {
  const select = document.createElement('select');
  select.className = className;

  SUPPORTED_CURRENCIES.forEach(({ code, label }) => {
    const option = document.createElement('option');
    option.value = code;
    option.textContent = label;

    if (code === normalizeCurrency(selectedCurrency)) {
      option.selected = true;
    }

    select.appendChild(option);
  });

  return select;
}
