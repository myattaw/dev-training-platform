/** The expense categories, in the order the totals list them (provided). */
export const CATEGORIES = ['Travel', 'Meals', 'Office supplies', 'Software'] as const;
export type Category = (typeof CATEGORIES)[number];

/** An expense, as the API stores it. `amount` is in US dollars; `date` is "yyyy-MM-dd". */
export interface Expense {
  readonly id: number;
  readonly description: string;
  readonly amount: number;
  readonly category: Category;
  readonly date: string;
}

/** What POST /api/expenses takes: an expense without its id (the API assigns it). */
export type NewExpense = Omit<Expense, 'id'>;

/** One line of the totals: a category and the sum of its amounts. */
export interface CategoryTotal {
  readonly category: Category;
  readonly amount: number;
}
