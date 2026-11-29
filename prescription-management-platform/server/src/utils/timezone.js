/**
 * Phase 7 — IANA Timezone & UTC Date Utilities
 *
 * Uses built-in Node.js Intl.DateTimeFormat to convert between
 * patient local wall-clock times (in any IANA timezone, with DST) and UTC Date objects.
 */

/**
 * Validate whether a string is a valid IANA timezone identifier.
 * @param {string} tz
 * @returns {boolean}
 */
function isValidTimezone(tz) {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Get the UTC offset in milliseconds for a given UTC Date in a specific IANA timezone.
 * Handles Daylight Saving Time transitions automatically.
 *
 * @param {Date} date
 * @param {string} timezone
 * @returns {number} Offset in milliseconds (local - UTC)
 */
function getTimezoneOffsetMs(date, timezone = 'Asia/Kolkata') {
  const safeTz = isValidTimezone(timezone) ? timezone : 'Asia/Kolkata';

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const map = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }

  // Handle "24" hour edge case in some Intl implementations
  const hour = map.hour === '24' ? 0 : parseInt(map.hour, 10);
  const localAsUtc = Date.UTC(
    parseInt(map.year, 10),
    parseInt(map.month, 10) - 1,
    parseInt(map.day, 10),
    hour,
    parseInt(map.minute, 10),
    parseInt(map.second, 10)
  );

  // Truncate seconds/ms comparison cleanly
  const utcSeconds = Math.floor(date.getTime() / 1000) * 1000;
  return localAsUtc - utcSeconds;
}

/**
 * Get the YYYY-MM-DD local date string for a UTC Date in a given IANA timezone.
 *
 * @param {Date} date
 * @param {string} timezone
 * @returns {string} YYYY-MM-DD
 */
function getLocalDateString(date, timezone = 'Asia/Kolkata') {
  const safeTz = isValidTimezone(timezone) ? timezone : 'Asia/Kolkata';
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

/**
 * Convert a local YYYY-MM-DD date and HH:MM wall-clock time in an IANA timezone to a UTC Date.
 *
 * @param {string} localDateStr - YYYY-MM-DD
 * @param {string} timeStr - HH:MM (24-hour)
 * @param {string} timezone - IANA timezone identifier
 * @returns {Date} UTC Date
 */
function localDateTimeToUtc(localDateStr, timeStr, timezone = 'Asia/Kolkata') {
  const safeTz = isValidTimezone(timezone) ? timezone : 'Asia/Kolkata';
  const [year, month, day] = localDateStr.split('-').map(Number);
  const [hours, minutes] = timeStr.split(':').map(Number);

  // Initial guess treating local wall-clock as UTC
  const guessUtc = new Date(Date.UTC(year, month - 1, day, hours, minutes, 0, 0));
  const offset1 = getTimezoneOffsetMs(guessUtc, safeTz);
  const adjustedUtc = new Date(guessUtc.getTime() - offset1);

  // Second pass handles DST boundary transitions accurately
  const offset2 = getTimezoneOffsetMs(adjustedUtc, safeTz);
  if (offset2 !== offset1) {
    return new Date(guessUtc.getTime() - offset2);
  }
  return adjustedUtc;
}

/**
 * Get the UTC start and end bounds [startUtc, endUtc) for a patient-local calendar day.
 *
 * @param {Date} referenceDate
 * @param {string} timezone
 * @returns {{ startUtc: Date, endUtc: Date, localDate: string }}
 */
function getLocalDayBoundsUtc(referenceDate = new Date(), timezone = 'Asia/Kolkata') {
  const safeTz = isValidTimezone(timezone) ? timezone : 'Asia/Kolkata';
  const localDate = getLocalDateString(referenceDate, safeTz);
  const startUtc = localDateTimeToUtc(localDate, '00:00', safeTz);

  // Next local day
  const [y, m, d] = localDate.split('-').map(Number);
  const nextDayGuess = new Date(Date.UTC(y, m - 1, d + 1));
  const nextLocalDate = nextDayGuess.toISOString().split('T')[0];
  const endUtc = localDateTimeToUtc(nextLocalDate, '00:00', safeTz);

  return { startUtc, endUtc, localDate };
}

module.exports = {
  isValidTimezone,
  getTimezoneOffsetMs,
  getLocalDateString,
  localDateTimeToUtc,
  getLocalDayBoundsUtc,
};
