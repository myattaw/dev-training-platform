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
  protected readonly form = new FormGroup({
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(80)],
    }),
    amount: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    category: new FormControl<Category>('Travel', { nonNullable: true }),
    date: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  // END EDITABLE: form

  // BEGIN EDITABLE: feedback
  /**
   * The message to show under a field: validationMessage(FIELD_LABELS[name], errors)
   * once the field is touched (left by the user, or marked on submit); otherwise null.
   */
  protected errorFor(name: 'description' | 'amount' | 'date'): string | null {
    const control = this.form.controls[name];
    return control.touched ? validationMessage(FIELD_LABELS[name], control.errors) : null;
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
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { description, amount, category, date } = this.form.getRawValue();
    this.problem.set(null);
    this.service
      .create({ description: description.trim(), amount: amount ?? 0, category, date })
      .subscribe({
        next: () => {
          const saved: Expense = {
            id: Date.now(),
            description,
            amount: amount ?? 0,
            category,
            date,
          };
          this.expenses.update((list) => [...list, saved]);
          this.form.reset();
        },
        error: () => this.problem.set('Could not save the expense. Try again.'),
      });
  }
  // END EDITABLE: save

  // BEGIN EDITABLE: remove
  /**
   * Deletes the expense with ExpenseService.remove, then takes it out of the list.
   * On failure: the expense stays, problem "Could not delete the expense. Try again."
   */
  protected remove(expense: Expense): void {
    this.problem.set(null);
    this.service.remove(expense.id).subscribe({
      next: () => this.expenses.update((list) => list.filter((e) => e.id !== expense.id)),
      error: () => this.problem.set('Could not delete the expense. Try again.'),
    });
  }
  // END EDITABLE: remove

  // BEGIN EDITABLE: totals
  /** The sum of every expense's amount. */
  protected readonly total = computed(() => this.expenses().reduce((sum, e) => sum + e.amount, 0));
  /** One entry per category that has expenses, in CATEGORIES order, with its sum. */
  protected readonly categoryTotals = computed<readonly CategoryTotal[]>(() =>
    CATEGORIES.map((category) => ({
      category,
      amount: this.expenses()
        .filter((e) => e.category === category)
        .reduce((sum, e) => sum + e.amount, 0),
    })).filter((line) => this.expenses().some((e) => e.category === line.category)),
  );
  // END EDITABLE: totals
}
