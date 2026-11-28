/**
 * Value formatting helpers.
 *
 * Money rule copied from the Android app (util/MoneyUtils.kt): every amount is
 * stored in paise (1 taka = 100) and formatted with "৳" + US grouping, showing
 * decimals only when the paise part is non-zero.
 */

const WHOLE = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});
const FRACTION = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
const DATE_ONLY = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric"
});
const DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true
});

export function money(paise) {
  const value = Number(paise) || 0;
  const taka = value / 100;
  return "\u09F3 " + (value % 100 === 0 ? WHOLE : FRACTION).format(taka);
}

/** Compact label for chart axes, e.g. "৳ 12.4k". */
export function moneyCompact(paise) {
  const taka = (Number(paise) || 0) / 100;
  if (taka >= 100000) return "\u09F3 " + (taka / 100000).toFixed(1) + "L";
  if (taka >= 1000) return "\u09F3 " + (taka / 1000).toFixed(1) + "k";
  return "\u09F3 " + Math.round(taka);
}

export function plainNumber(value) {
  return WHOLE.format(Number(value) || 0);
}

export function percent(part, whole) {
  if (!whole) return "—";
  return ((part / whole) * 100).toFixed(1) + "%";
}

/**
 * Firestore hands back numbers for Kotlin `Long` fields but Timestamp objects
 * for `updatedAt` / `lastActive`. Accept all three shapes.
 */
export function toDate(value) {
  if (value == null) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === "number") return value > 0 ? new Date(value) : null;
  if (typeof value.toDate === "function") return value.toDate();
  if (typeof value.seconds === "number") return new Date(value.seconds * 1000);
  if (typeof value === "string") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export function timeValue(value) {
  const date = toDate(value);
  return date ? date.getTime() : 0;
}

export function formatDate(value) {
  const date = toDate(value);
  return date ? DATE_ONLY.format(date) : "—";
}

export function formatDateTime(value) {
  const date = toDate(value);
  return date ? DATE_TIME.format(date) : "—";
}

export function startOfDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function endOfDay(date) {
  const copy = new Date(date);
  copy.setHours(23, 59, 59, 999);
  return copy;
}

export function today() {
  return startOfDay(new Date());
}

export function daysAgo(count) {
  const date = today();
  date.setDate(date.getDate() - count);
  return date;
}

/** yyyy-mm-dd in local time, for <input type="date">. */
export function dateInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parses yyyy-mm-dd as a local date; returns null for an empty input. */
export function parseDateInput(value) {
  if (!value) return null;
  const parts = value.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** True when the value falls inside [from, to] (either bound may be null). */
export function withinRange(value, from, to) {
  const millis = timeValue(value);
  if (!millis) return false;
  if (from && millis < startOfDay(from).getTime()) return false;
  if (to && millis > endOfDay(to).getTime()) return false;
  return true;
}
