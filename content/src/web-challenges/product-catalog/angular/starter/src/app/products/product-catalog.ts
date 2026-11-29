// BEGIN EDITABLE: imports
import { Component, inject, signal } from '@angular/core';
import { formatPrice } from './format-price';
import type { Product } from './product';
import { ProductService } from './product.service';
// END EDITABLE: imports

@Component({
  selector: 'app-product-catalog',
  templateUrl: './product-catalog.html',
  styleUrl: './product-catalog.css',
})
export class ProductCatalog {
  private readonly productService = inject(ProductService);
  /** Use it in the template: {{ formatPrice(cents) }}. */
  protected readonly formatPrice = formatPrice;

  // BEGIN EDITABLE: state
  // TODO (task "Keep the request state in signals"): the loaded products, whether a request
  // is in flight, and whether the last request failed.
  protected readonly products = signal<readonly Product[]>([]);
  protected readonly loading = signal(false);
  protected readonly failed = signal(false);
  // END EDITABLE: state

  constructor() {
    this.load();
  }

  // BEGIN EDITABLE: load
  /** Loads the products (on start, and again when "Try again" is clicked). */
  load(): void {
    // TODO (tasks "Load the products" and "Try again"): set the loading state, call
    // productService.list() once, and store the products or the failure when it answers.
  }
  // END EDITABLE: load
}
