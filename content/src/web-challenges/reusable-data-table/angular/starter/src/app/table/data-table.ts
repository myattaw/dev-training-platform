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
  // TODO (task "Declare the inputs and the output"): rows and columns are required inputs
  // (every table needs them); pageSize is optional with the default 5; rowSelected emits a Row.
  /** The rows to show. */
  readonly rows = input<readonly Row[]>([]);
  /** The columns to show, in order. */
  readonly columns = input<readonly Column[]>([]);
  /** Rows per page. */
  readonly pageSize = input(10);
  /** Emits the row whose Select button was clicked. */
  readonly rowSelected = output<Row>();
  // END EDITABLE: api

  // BEGIN EDITABLE: sorting
  /** The key of the column the rows are sorted by, or null (the rows' own order). */
  protected readonly sortKey = signal<string | null>(null);
  protected readonly sortDirection = signal<SortDirection>('ascending');

  /** A click on a sortable column's header button. */
  protected sortBy(column: Column): void {
    // TODO (task "Sort by a column"): the same column again toggles the direction;
    // another column sorts ascending by it. Sorting goes back to page 1.
  }

  /** The header's aria-sort: null for columns that cannot sort. */
  protected ariaSort(column: Column): SortDirection | 'none' | null {
    // TODO (task "Sort by a column"): 'ascending' / 'descending' for the sorted column,
    // 'none' for the other sortable columns, null for columns that cannot sort.
    return null;
  }

  /** The rows in sort order. */
  // TODO (task "Sort by a column"): sort a copy of rows() with compareValues.
  protected readonly sortedRows = computed(() => this.rows());
  // END EDITABLE: sorting

  // BEGIN EDITABLE: paging
  /** The current page, from 1. */
  protected readonly page = signal(1);
  /** At least 1, also when there are no rows. */
  protected readonly pageCount = computed(() => 1); // TODO (task "Paginate")
  /** The rows of the current page. */
  protected readonly visibleRows = computed((): readonly Row[] => []); // TODO (task "Paginate")

  protected previous(): void {
    // TODO (task "Paginate"): one page back, never before page 1.
  }

  protected next(): void {
    // TODO (task "Paginate"): one page on, never past the last page.
  }
  // END EDITABLE: paging

  // BEGIN EDITABLE: select
  /** A click on a row's Select button. */
  protected select(row: Row): void {
    // TODO (task "Emit the selected row"): tell the parent which row was selected.
  }
  // END EDITABLE: select
}
