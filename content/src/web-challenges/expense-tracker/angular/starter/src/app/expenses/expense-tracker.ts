// BEGIN EDITABLE: imports
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CATEGORIES, type Category, type CategoryTotal, type Expense } from './expense';
import { ExpenseService } from './expense.service';
import { FIELD_LABELS, validationMessage } from './validation-messages';
// END EDITABLE: imports

@Component({
  selector: 'app-expense-tracker',
  imports: [ReactiveFormsModule, CurrencyPipe, DatePipe],
  templateUrl: './expense-tracker.html',
  styleUrl: './expense-tracker.css',
})
export class ExpenseTracker {
  private readonly service = inject(ExpenseService);
  /** The category options, in order (provided). */
  protected readonly categories = CATEGORIES;
  /** The expenses shown, oldest first (provided: loaded from GET /api/expenses). */
  protected readonly expenses = signal<readonly Expense[]>([]);
  /** A message for a failed save or delete, shown in the alert above the table (provided). */
  protected readonly problem = signal<string | null>(null);

  constructor() {
    this.service.list().subscribe((list) => this.expenses.set(list));
  }

  // BEGIN EDITABLE: form
  // TODO (task "Define the form"): make the controls non-nullable (amount stays
  // number | null and starts empty) and add the validators:
  //  - description: required, at most 80 characters
  //  - amount: required, at least 0.01
  //  - category: a Category, starting as 'Travel'
  //  - date: required ("yyyy-MM-dd", from the date field)
  protected readonly form = new FormGroup({
    description: new FormControl(''),
    amount: new FormControl<number | null>(null),
    category: new FormControl('Travel'),
    date: new FormControl(''),
  });
  // END EDITABLE: form

  // BEGIN EDITABLE: feedback
  /**
   * The message to show under a field: validationMessage(FIELD_LABELS[name], errors)
   * once the field is touched (left by the user, or marked on submit); otherwise null.
   */
  protected errorFor(name: 'description' | 'amount' | 'date'): string | null {
    return null; // TODO (task "Show validation messages")
  }
  // END EDITABLE: feedback

  // BEGIN EDITABLE: save
  /**
   * Add expense: when the form is invalid, mark every control touched (so the
   * messages show) and send nothing. Otherwise POST it with ExpenseService.create,
   * then add the saved expense (with its new id) to the list and reset the form.
   * On failure: problem "Could not save the expense. Try again."
   */
  protected save(): void {
    // TODO (task "Save expenses")
  }
  // END EDITABLE: save

  // BEGIN EDITABLE: remove
  /**
   * Deletes the expense with ExpenseService.remove, then takes it out of the list.
   * On failure: the expense stays, problem "Could not delete the expense. Try again."
   */
  protected remove(expense: Expense): void {
    // TODO (task "Delete expenses")
  }
  // END EDITABLE: remove

  // BEGIN EDITABLE: totals
  /** The sum of every expense's amount. */
  protected readonly total = computed(() => 0); // TODO (task "Calculate the totals")
  /** One entry per category that has expenses, in CATEGORIES order, with its sum. */
  protected readonly categoryTotals = computed<readonly CategoryTotal[]>(() => []); // TODO (task "Calculate the totals")
  // END EDITABLE: totals
}
