// BEGIN EDITABLE: imports
import { Component, computed, input, output, signal } from '@angular/core';
import { type Column, type Row, type SortDirection, cellText, compareValues } from './table-types';
// END EDITABLE: imports

/**
 * A reusable, presentational table: it knows nothing about employees or
 * departments. The parent gives it rows and columns and listens to rowSelected.
 */
@Component({
  selector: 'app-data-table',
  templateUrl: './data-table.html',
  styleUrl: './data-table.css',
})
export class DataTable {
  /** The table's accessible name, e.g. "Employees" (provided). */
  readonly caption = input.required<string>();
  /** Use it in the template: {{ cellText(row, column) }}. */
  protected readonly cellText = cellText;

  // BEGIN EDITABLE: api
  /** The rows to show. */
  readonly rows = input.required<readonly Row[]>();
  /** The columns to show, in order. */
  readonly columns = input.required<readonly Column[]>();
  /** Rows per page. */
  readonly pageSize = input(5);
  /** Emits the row whose Select button was clicked. */
  readonly rowSelected = output<Row>();
  // END EDITABLE: api

  // BEGIN EDITABLE: sorting
  /** The key of the column the rows are sorted by, or null (the rows' own order). */
  protected readonly sortKey = signal<string | null>(null);
  protected readonly sortDirection = signal<SortDirection>('ascending');

  /** A click on a sortable column's header button. */
  protected sortBy(column: Column): void {
    if (this.sortKey() === column.key) {
      this.sortDirection.update((d) => (d === 'ascending' ? 'descending' : 'ascending'));
    } else {
      this.sortKey.set(column.key);
      this.sortDirection.set('ascending');
    }
    this.page.set(1);
  }

  /** The header's aria-sort: null for columns that cannot sort. */
  protected ariaSort(column: Column): SortDirection | 'none' | null {
    if (!column.sortable) return null;
    return this.sortKey() === column.key ? this.sortDirection() : 'none';
  }

  /** The rows in sort order. */
  protected readonly sortedRows = computed(() => {
    const key = this.sortKey();
    const rows = this.rows();
    if (key === null) return rows;
    const sign = this.sortDirection() === 'ascending' ? 1 : -1;
    const column = this.columns().find((c) => c.key === key) ?? { key, header: key };
    return [...rows].sort((a, b) => sign * cellText(a, column).localeCompare(cellText(b, column)));
  });
  // END EDITABLE: sorting

  // BEGIN EDITABLE: paging
  /** The current page, from 1. */
  protected readonly page = signal(1);
  /** At least 1, also when there are no rows. */
  protected readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.sortedRows().length / this.pageSize())),
  );
  /** The rows of the current page. */
  protected readonly visibleRows = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.sortedRows().slice(start, start + this.pageSize());
  });

  protected previous(): void {
    this.page.update((p) => Math.max(1, p - 1));
  }

  protected next(): void {
    this.page.update((p) => Math.min(this.pageCount(), p + 1));
  }
  // END EDITABLE: paging

  // BEGIN EDITABLE: select
  /** A click on a row's Select button. */
  protected select(row: Row): void {
    this.rowSelected.emit(row);
  }
  // END EDITABLE: select
}
