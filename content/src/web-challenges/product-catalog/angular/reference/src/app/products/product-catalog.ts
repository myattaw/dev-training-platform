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
    this.loading.set(true);
    this.failed.set(false);
    this.productService.list().subscribe({
      next: (products) => {
        this.products.set(products);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }
  // END EDITABLE: load
}
