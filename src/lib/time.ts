/**
 * Small date and time helpers, built on the browser/Node `Intl` API so no
 * date library is needed.
 * Docs: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat
 */

/** Weekday names for the opening-days checkboxes, ISO order (1 = Monday). */
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Every time zone this server knows, for the business settings dropdown
 * and for checking the submitted value. Node's list leaves out "UTC" (the
 * form's default), so it's added first.
 * Docs: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/supportedValuesOf
 */
const SUPPORTED = Intl.supportedValuesOf("timeZone");
export const TIME_ZONES = SUPPORTED.includes("UTC") ? SUPPORTED : ["UTC", ...SUPPORTED];

/** Today's date as `YYYY-MM-DD` in a time zone ("en-CA" formats dates that way). */
export function todayIn(timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
}

/** Customers can book up to this many days ahead. */
export const MAX_DAYS_AHEAD = 90;

/** The last date that can be booked, given today's date (both `YYYY-MM-DD`). */
export function lastBookableDate(today: string) {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + MAX_DAYS_AHEAD);
  return date.toISOString().slice(0, 10);
}

/** True for a real calendar date written `YYYY-MM-DD`. */
export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // Rejects e.g. 2027-13-45, which isn't a date at all (`toISOString` would
  // throw), and 2027-02-31, which `Date` would roll over to March.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** e.g. "Mon, Jan 4, 9:30 AM", shown in the business's time zone. */
export function formatDateTime(date: Date, timeZone: string) {
  return date.toLocaleString("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** e.g. "9:30 AM", in the business's time zone. */
export function formatTime(date: Date, timeZone: string) {
  return date.toLocaleTimeString("en-US", { timeZone, hour: "numeric", minute: "2-digit" });
}
