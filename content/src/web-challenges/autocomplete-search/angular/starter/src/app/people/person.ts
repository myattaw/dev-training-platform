/** A person as GET /api/people returns them (provided). */
export interface Person {
  readonly id: number;
  readonly name: string;
  readonly title: string;
}
