import { Component } from '@angular/core';
import { ExpenseTracker } from './expenses/expense-tracker';

/** The page: a heading and the expense tracker component (provided). */
@Component({
  selector: 'app-root',
  imports: [ExpenseTracker],
  template: `
    <h1>Harbor &amp; Pine Consulting · Expenses</h1>
    <app-expense-tracker />
  `,
})
export class App {}
