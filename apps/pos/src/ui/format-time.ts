/** Times are stored in UTC and shown in the store's time zone. */
const LOCALE = 'en-AU';

export function formatStoreTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, timeStyle: 'short' }).format(new Date(iso));
}

/** A calendar day such as `2026-11-20`, written out. It names a day, so no time zone moves it. */
export function formatCalendarDate(date: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', dateStyle: 'long' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

export function formatStoreDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}
