// BEGIN EDITABLE: imports
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Product } from './product';
// END EDITABLE: imports

/** Talks to the product API. */
@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);

  // BEGIN EDITABLE: list
  /** GET /api/products: every product of the catalog. */
  list(): Observable<Product[]> {
    return this.http.get<Product[]>('/api/products');
  }
  // END EDITABLE: list
}
