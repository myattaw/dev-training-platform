/** An employee as the API returns it (provided). */
export interface Employee {
  readonly id: number;
  readonly name: string;
  readonly jobTitle: string;
  readonly department: string;
  readonly email: string;
  /** The manager's id, or null for the top of the organization. */
  readonly managerId: number | null;
  readonly managerName: string | null;
}

/** The fields the edit form changes. */
export type EmployeeChanges = Pick<Employee, 'name' | 'jobTitle' | 'department' | 'email'>;

/** The departments the form offers. */
export const DEPARTMENTS: readonly string[] = [
  'Engineering',
  'Finance',
  'Operations',
  'People',
  'Sales',
];
