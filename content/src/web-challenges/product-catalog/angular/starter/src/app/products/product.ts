/** A product as GET /api/products returns it (provided). Prices are in cents. */
export interface Product {
  readonly id: number;
  readonly name: string;
  readonly category: string;
  readonly priceCents: number;
  readonly inStock: boolean;
}
