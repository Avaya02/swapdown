// How numbers and dates are written, the same on every page.

export const seconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)} s`;

export const dollars = (usd: number) => (usd === 0 ? "$0" : `$${usd.toFixed(4)}`);

export const pct = (share: number, digits = 1) => `${(share * 100).toFixed(digits)}%`;

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
