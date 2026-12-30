// How numbers and dates are written, the same on every page.

export const seconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)} s`;

export function dollars(usd: number): string {
  if (usd === 0) return "$0";
  return usd < 0.0001 ? "under $0.0001" : `$${usd.toFixed(4)}`;
}

export const pct = (share: number, digits = 1) => `${(share * 100).toFixed(digits)}%`;

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
