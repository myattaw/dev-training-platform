// BEGIN EDITABLE: imports
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type Observable, of } from 'rxjs';
import type { Product } from './product';
// END EDITABLE: imports

/** Talks to the product API. */
@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);

  // BEGIN EDITABLE: list
  /** GET /api/products: every product of the catalog. */
  list(): Observable<Product[]> {
    // TODO (task "Fetch the products"): send GET /api/products with this.http, typed as Product[].
    return of([]);
  }
  // END EDITABLE: list
}
