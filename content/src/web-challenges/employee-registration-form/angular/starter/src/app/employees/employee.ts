/** The departments new employees can join (provided). */
export const DEPARTMENTS = ['Engineering', 'Finance', 'Marketing', 'Operations', 'Sales'] as const;

/** What POST /api/employees expects (provided). */
export interface NewEmployee {
  readonly name: string;
  readonly email: string;
  readonly department: string;
  /** ISO date, e.g. 2027-01-04 (what a date input gives). */
  readonly startDate: string;
  /** EMP- followed by four digits, e.g. EMP-1042. */
  readonly employeeId: string;
}

/** A registered employee, as the API returns it. */
export interface Employee extends NewEmployee {
  readonly id: number;
}
