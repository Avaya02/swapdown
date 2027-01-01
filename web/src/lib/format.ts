// How numbers and dates are written, the same on every page.

export const seconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)} s`;

export function dollars(usd: number): string {
  if (usd === 0) return "$0";
  return usd < 0.0001 ? "under $0.0001" : `$${usd.toFixed(4)}`;
}

/** Dollars with cents. Amounts under a cent keep the digits that say something. */
export const cents = (usd: number) => (usd > 0 && usd < 0.01 ? dollars(usd) : `$${usd.toFixed(2)}`);

/** A month's bill, without cents once they stop mattering. */
export const bill = (usd: number) => (usd < 10 ? cents(usd) : `$${Math.round(usd).toLocaleString("en-US")}`);

export const pct = (share: number, digits = 1) => `${(share * 100).toFixed(digits)}%`;

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
