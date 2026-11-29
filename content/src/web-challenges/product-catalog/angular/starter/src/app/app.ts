import { Component } from '@angular/core';
import { ProductCatalog } from './products/product-catalog';

/** The page: a heading and the catalog component (provided). */
@Component({
  selector: 'app-root',
  imports: [ProductCatalog],
  template: `
    <h1>Fieldline Outdoor Gear</h1>
    <app-product-catalog />
  `,
})
export class App {}
