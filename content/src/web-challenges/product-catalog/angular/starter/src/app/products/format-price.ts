/** Formats a price in cents as US dollars, e.g. 123456 → "$1,234.56" (provided). */
export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}
