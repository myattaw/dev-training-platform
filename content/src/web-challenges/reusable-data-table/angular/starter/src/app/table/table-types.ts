/** Types and helpers of the data table (provided). */

/** A value in a cell. */
export type CellValue = string | number;

/** One row: an id and any named values. */
export type Row = { readonly id: number } & { readonly [key: string]: CellValue };

/** A column the table shows. */
export interface Column {
  /** The row field this column shows, e.g. 'name'. */
  readonly key: string;
  /** The header text (and the sort button's name), e.g. 'Name'. */
  readonly header: string;
  /** Whether the header is a sort button. */
  readonly sortable?: boolean;
  /** Turns the value into the cell text (default: the value as text). */
  readonly format?: (value: CellValue) => string;
}

export type SortDirection = 'ascending' | 'descending';

/** The text of a row's cell in a column: {{ cellText(row, column) }}. */
export function cellText(row: Row, column: Column): string {
  const value = row[column.key] ?? '';
  return column.format ? column.format(value) : String(value);
}

/**
 * Compares two cell values for an ascending sort: numbers by size,
 * text alphabetically (case-insensitive). Negative: a comes first.
 */
export function compareValues(a: CellValue | undefined, b: CellValue | undefined): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a ?? '').localeCompare(String(b ?? ''), 'en', { sensitivity: 'base' });
}
