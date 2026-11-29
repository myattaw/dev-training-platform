/** A product of the store (provided). Prices are in cents, so totals are exact. */
export interface Product {
  readonly id: number;
  readonly name: string;
  readonly priceCents: number;
}

/** One line of the cart: a product and how many of it. */
export interface CartLine {
  readonly product: Product;
  readonly quantity: number;
}
