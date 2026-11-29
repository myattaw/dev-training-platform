import type { Column } from '../table/table-types';

/** The directory's records and the columns the page shows (provided). */

export type Employee = {
  readonly id: number;
  readonly name: string;
  readonly department: string;
  /** ISO date, e.g. 2021-04-12 (sorts correctly as text). */
  readonly startDate: string;
  /** Yearly salary in US dollars. */
  readonly salary: number;
};

export type Department = {
  readonly id: number;
  readonly name: string;
  readonly location: string;
  readonly headcount: number;
};

/** 128000 → '$128,000'. */
export const formatUsd = (value: string | number): string =>
  `$${Number(value).toLocaleString('en-US')}`;

export const EMPLOYEE_COLUMNS: readonly Column[] = [
  { key: 'name', header: 'Name', sortable: true },
  { key: 'department', header: 'Department', sortable: true },
  { key: 'startDate', header: 'Start date', sortable: true },
  { key: 'salary', header: 'Salary', sortable: true, format: formatUsd },
];

export const DEPARTMENT_COLUMNS: readonly Column[] = [
  { key: 'name', header: 'Department', sortable: true },
  { key: 'location', header: 'Location' },
  { key: 'headcount', header: 'Headcount', sortable: true },
];
