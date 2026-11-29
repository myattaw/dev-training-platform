/** A task on the team's list (provided). */
export interface Task {
  readonly id: number;
  readonly title: string;
  readonly done: boolean;
}

/** Which tasks the list shows. */
export type TaskFilter = 'all' | 'active' | 'completed';

/** The filter buttons, in order (provided). */
export const FILTERS: readonly { readonly value: TaskFilter; readonly label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
];

/** The tasks the list starts with (provided). */
export const SEED_TASKS: readonly Task[] = [
  { id: 1, title: 'Review the homepage mockups', done: false },
  { id: 2, title: 'Update onboarding docs', done: false },
  { id: 3, title: 'Book team lunch', done: true },
];
