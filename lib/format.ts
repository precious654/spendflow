// All formatting pins the locale and time zone so server and browser
// render identical strings (no hydration mismatches).

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const currencyWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const currencyCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatCurrency(value: number, opts: { compact?: boolean; whole?: boolean } = {}) {
  if (opts.compact && Math.abs(value) >= 10_000) return currencyCompact.format(value);
  if (opts.whole) return currencyWhole.format(value);
  return currency.format(value);
}

const dateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const shortDateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const monthShortFmt = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const monthLongFmt = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function toDate(iso: string) {
  return new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
}

export const formatDate = (iso: string) => dateFmt.format(toDate(iso));
export const formatShortDate = (iso: string) => shortDateFmt.format(toDate(iso));
export const monthKey = (iso: string) => iso.slice(0, 7);
export const formatMonthShort = (key: string) => monthShortFmt.format(toDate(`${key}-01`));
export const formatMonthLong = (key: string) => monthLongFmt.format(toDate(`${key}-01`));

export function addDays(iso: string, days: number) {
  const d = toDate(iso.slice(0, 10));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string) {
  return Math.round((toDate(b.slice(0, 10)).getTime() - toDate(a.slice(0, 10)).getTime()) / 86_400_000);
}

/** The `count` month keys ending at `endKey`, oldest first. */
export function lastMonths(endKey: string, count: number) {
  const [y, m] = endKey.split("-").map(Number);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}

export function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function percent(value: number, digits = 0) {
  return `${(value * 100).toFixed(digits)}%`;
}

/** Clean axis maximum and tick list for a value range starting at zero. */
export function niceTicks(max: number, count = 4) {
  if (max <= 0) return { max: 1, ticks: [0, 1] };
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw) ?? 10 * mag;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return { max: top, ticks };
}

export function formatTick(v: number) {
  if (v >= 10_000) return `$${Math.round(v / 1000)}K`;
  return `$${v.toLocaleString("en-US")}`;
}
