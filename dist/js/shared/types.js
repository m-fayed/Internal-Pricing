/**
 * types.js
 * -----------------------------------------------------------------------
 * JSDoc typedefs only — no runtime code.
 * -----------------------------------------------------------------------
 */

/**
 * @typedef {Object} ProductQuote
 * @property {string} companyName
 * @property {number} price
 * @property {'EGP'|'USD'|'SAR'=} currency
 * @property {import('firebase/firestore').Timestamp|string|Date} updatedAt
 */

/**
 * @typedef {Object} Product
 * @property {string} id
 * @property {string} name
 * @property {string=} category
 * @property {string} description
 * @property {Array<ProductQuote>} quotes
 * @property {import('firebase/firestore').Timestamp|string|Date=} createdAt
 * @property {import('firebase/firestore').Timestamp|string|Date=} updatedAt
 */

/**
 * @typedef {Object} ComparisonRow
 * @property {string} companyName
 * @property {string} productName
 * @property {string} category
 * @property {string} description
 * @property {number} price
 * @property {'EGP'|'USD'|'SAR'} currency
 * @property {import('firebase/firestore').Timestamp|string|Date} updatedAt
 * @property {ProductQuote} quote
 */

export {};
