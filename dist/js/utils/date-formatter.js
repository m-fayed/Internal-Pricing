/**
 * date-formatter.js
 * -----------------------------------------------------------------------
 * Converts Firestore Timestamps, ISO strings, and Date objects into a
 * readable Egyptian local date string: DD/MM/YYYY - HH:MM (en-GB, Latin digits)
 * -----------------------------------------------------------------------
 */

const DISPLAY_LOCALE = 'en-GB';
const DISPLAY_TIME_ZONE = 'Africa/Cairo';
const DISPLAY_NUMBERING = 'latn';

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

  const datePart = date.toLocaleDateString(DISPLAY_LOCALE, {
    timeZone: DISPLAY_TIME_ZONE,
    numberingSystem: DISPLAY_NUMBERING,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const timePart = date.toLocaleTimeString(DISPLAY_LOCALE, {
    timeZone: DISPLAY_TIME_ZONE,
    numberingSystem: DISPLAY_NUMBERING,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return `${datePart} - ${timePart}`;
}
