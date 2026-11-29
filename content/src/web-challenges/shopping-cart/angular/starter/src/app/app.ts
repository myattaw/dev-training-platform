import { Component } from '@angular/core';
import { Cart } from './cart/cart';

/** The page: a heading and the cart component (provided). */
@Component({
  selector: 'app-root',
  imports: [Cart],
  template: `
    <h1>Northwind Office Supplies</h1>
    <app-cart />
  `,
})
export class App {}
