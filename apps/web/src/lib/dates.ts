// src/lib/dates.ts
// The date and the month of the user, in local time. toISOString() gives UTC:
// in Peru (UTC-5) that is already the next day, or the next month, from 7 pm.

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** YYYY-MM */
export function localMonth(date = new Date()): string {
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}`;
}

/** YYYY-MM-DD */
export function localDate(date = new Date()): string {
  return `${localMonth(date)}-${twoDigits(date.getDate())}`;
}
