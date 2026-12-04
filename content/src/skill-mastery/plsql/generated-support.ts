import type { QuestionDifficulty, QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rendered, type Rng } from '../generated';

/**
 * Shared pieces of the generated PL/SQL versions (see ../generated.ts). Every
 * version runs on Oracle Database Free in a fresh schema with the practice
 * tables (checks/plsql-snippets.spec.ts), so each answer computed here is
 * checked against the real database.
 */

const PROMPT = 'What does this print? (Server output is on.)';

/** The same description of the practice tables as the hand-written questions (builders.ts). */
const TABLES =
  'The `employees` table (`id`, `name`, `dept_id`, `salary`) holds: 1 Ada (dept 10, 5000), ' +
  '2 Linus (dept 10, 4000), 3 Grace (dept 20, 4500) and 4 Alan (dept 30, 3000).';

export interface Employee {
  readonly id: number;
  readonly name: string;
  readonly dept: number;
  readonly salary: number;
}

/** The rows of PLSQL_SETUP (builders.ts). */
export const EMPLOYEES: readonly Employee[] = [
  { id: 1, name: 'Ada', dept: 10, salary: 5000 },
  { id: 2, name: 'Linus', dept: 10, salary: 4000 },
  { id: 3, name: 'Grace', dept: 20, salary: 4500 },
  { id: 4, name: 'Alan', dept: 30, salary: 3000 },
];

/** A WHERE condition on `employees`, with the same test in JavaScript. */
export interface Condition {
  readonly sql: string;
  readonly test: (e: Employee) => boolean;
}

export const CONDITIONS: readonly Condition[] = [
  ...[10, 20, 30, 40].map((d) => ({ sql: `dept_id = ${d}`, test: (e: Employee) => e.dept === d })),
  ...[2500, 3500, 4000, 4200, 4500, 4800, 5000].flatMap((t) => [
    { sql: `salary > ${t}`, test: (e: Employee) => e.salary > t },
    { sql: `salary >= ${t}`, test: (e: Employee) => e.salary >= t },
    { sql: `salary < ${t}`, test: (e: Employee) => e.salary < t },
  ]),
  { sql: 'dept_id IN (10, 30)', test: (e) => e.dept === 10 || e.dept === 30 },
  { sql: 'dept_id <> 10', test: (e) => e.dept !== 10 },
  { sql: 'id > 1', test: (e) => e.id > 1 },
];

export const names = (rows: readonly Employee[]): string =>
  rows.length === 0 ? 'no employee' : list(rows.map((e) => `${e.name} (${e.salary})`));

/** "a", "a and b", "a, b and c". */
export const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** Oracle's text for a NUMBER (`TO_CHAR`, `||`, `PUT_LINE`): no leading zero, so 0.5 is `.5`. */
export function oraNum(n: number): string {
  const clean = Number(n.toFixed(10));
  if (clean === 0) return '0';
  return String(clean).replace(/^(-?)0\./, '$1.');
}

/** Rounds like Oracle (halves away from zero) to `digits` decimals. */
export function oraRound(n: number, digits = 0): number {
  const f = 10 ** digits;
  const scaled = Number((Math.abs(n) * f).toFixed(8));
  return (Math.sign(n) * Math.round(scaled)) / f;
}

/** Truncates like Oracle's TRUNC to `digits` decimals. */
export function oraTrunc(n: number, digits = 0): number {
  const f = 10 ** digits;
  const scaled = Number((Math.abs(n) * f).toFixed(8));
  return (Math.sign(n) * Math.floor(scaled)) / f;
}

export interface PlsqlTemplate<P> {
  readonly family: string;
  readonly difficulty: QuestionDifficulty;
  readonly hints: readonly string[];
  readonly count: number;
  /** The code reads the practice tables: describe them in the prompt. */
  readonly tables?: boolean;
  readonly exclude: readonly string[];
  readonly params: (r: Rng) => P | undefined;
  readonly render: (p: P) => Rendered;
}

/** Generated "What does this print?" versions of a PL/SQL family, prompted like the hand-written ones. */
export const plsqlGenerated = <P>(t: PlsqlTemplate<P>): QuestionSource[] =>
  generatedOutputs({
    family: t.family,
    difficulty: t.difficulty,
    language: 'sql',
    hints: t.hints,
    count: t.count,
    exclude: t.exclude,
    params: t.params,
    render: t.render,
    question: t.tables ? `${PROMPT} ${TABLES}` : PROMPT,
  });
