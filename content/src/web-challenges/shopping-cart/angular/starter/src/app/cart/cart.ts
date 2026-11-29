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
  // TODO (task "Keep the cart in a signal"): the cart lines, as a writable signal of CartLine[].
  protected readonly lines = signal<readonly CartLine[]>([]);
  // END EDITABLE: state

  // BEGIN EDITABLE: add
  /** Adds one of the product: a new line, or one more of an existing line. */
  add(product: Product): void {
    // TODO (task "Add products to the cart")
  }
  // END EDITABLE: add

  // BEGIN EDITABLE: quantities
  /** One more of the product. */
  increase(productId: number): void {
    // TODO (task "Change quantities")
  }

  /** One less of the product; at zero, the line is removed. */
  decrease(productId: number): void {
    // TODO (task "Change quantities")
  }
  // END EDITABLE: quantities

  // BEGIN EDITABLE: remove
  /** Removes the product's line, whatever its quantity. */
  remove(productId: number): void {
    // TODO (task "Remove products")
  }
  // END EDITABLE: remove

  // BEGIN EDITABLE: totals
  /** Number of items in the cart (the sum of the quantities). */
  protected readonly itemCount = computed(() => 0); // TODO (task "Calculate the totals")
  /** Sum of price × quantity, in cents. */
  protected readonly subtotalCents = computed(() => 0); // TODO (task "Calculate the totals")
  // END EDITABLE: totals
}
