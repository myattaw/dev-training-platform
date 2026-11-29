/** An employee, as GET /api/employees returns it (provided). */
export interface Employee {
  readonly id: number;
  readonly name: string;
  readonly title: string;
  readonly department: string;
  readonly email: string;
  readonly location: string;
}
