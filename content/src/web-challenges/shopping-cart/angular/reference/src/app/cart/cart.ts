// BEGIN EDITABLE: imports
import { Component, computed, signal } from '@angular/core';
import { formatPrice } from '../catalog/format-price';
import type { CartLine, Product } from '../catalog/product';
import { PRODUCTS } from '../catalog/products';
// END EDITABLE: imports

@Component({
  selector: 'app-cart',
  templateUrl: './cart.html',
  styleUrl: './cart.css',
})
export class Cart {
  /** The products to show (provided). */
  protected readonly products = PRODUCTS;
  /** Use it in the template: {{ formatPrice(cents) }}. */
  protected readonly formatPrice = formatPrice;

  // BEGIN EDITABLE: state
  protected readonly lines = signal<readonly CartLine[]>([]);
  // END EDITABLE: state

  // BEGIN EDITABLE: add
  /** Adds one of the product: a new line, or one more of an existing line. */
  add(product: Product): void {
    this.lines.update((lines) =>
      lines.some((l) => l.product.id === product.id)
        ? lines.map((l) => (l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l))
        : [...lines, { product, quantity: 1 }],
    );
  }
  // END EDITABLE: add

  // BEGIN EDITABLE: quantities
  /** One more of the product. */
  increase(productId: number): void {
    this.lines.update((lines) =>
      lines.map((l) => (l.product.id === productId ? { ...l, quantity: l.quantity + 1 } : l)),
    );
  }

  /** One less of the product; at zero, the line is removed. */
  decrease(productId: number): void {
    this.lines.update((lines) =>
      lines
        .map((l) => (l.product.id === productId ? { ...l, quantity: l.quantity - 1 } : l))
        .filter((l) => l.quantity > 0),
    );
  }
  // END EDITABLE: quantities

  // BEGIN EDITABLE: remove
  /** Removes the product's line, whatever its quantity. */
  remove(productId: number): void {
    this.lines.update((lines) => lines.filter((l) => l.product.id !== productId));
  }
  // END EDITABLE: remove

  // BEGIN EDITABLE: totals
  /** Number of items in the cart (the sum of the quantities). */
  protected readonly itemCount = computed(() =>
    this.lines().reduce((sum, l) => sum + l.quantity, 0),
  );
  /** Sum of price × quantity, in cents. */
  protected readonly subtotalCents = computed(() =>
    this.lines().reduce((sum, l) => sum + l.product.priceCents * l.quantity, 0),
  );
  // END EDITABLE: totals
}
