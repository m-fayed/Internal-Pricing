/**
 * date-formatter.js
 * -----------------------------------------------------------------------
 * Converts Firestore Timestamps, ISO strings, and Date objects into a
 * readable Egyptian local date string: DD/MM/YYYY - HH:MM
 * -----------------------------------------------------------------------
 */

/**
 * @param {import('firebase/firestore').Timestamp|string|Date|number|null|undefined} value
 * @returns {Date|null}
 */
export function toDate(value) {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  if (typeof value.toDate === 'function') {
    const parsed = value.toDate();
    return parsed instanceof Date && !Number.isNaN(parsed.getTime()) ? parsed : null;
  }

  return null;
}

/**
 * @param {import('firebase/firestore').Timestamp|string|Date|number|null|undefined} value
 * @returns {string}
 */
export function formatFirestoreDate(value) {
  const date = toDate(value);

  if (!date) {
    return '—';
  }

  const formatter = new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${lookup.day}/${lookup.month}/${lookup.year} - ${lookup.hour}:${lookup.minute}`;
}
