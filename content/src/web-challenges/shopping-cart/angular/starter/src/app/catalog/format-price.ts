/** Formats a price in cents as US dollars, e.g. 2400 → "$24.00" (provided). */
export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}
