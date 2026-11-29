import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DEPARTMENT_COLUMNS, EMPLOYEE_COLUMNS } from './directory/directory';
import { DirectoryApi } from './directory/directory-api';
import { DataTable } from './table/data-table';
import type { Row } from './table/table-types';

/** The directory page (provided): the same table component twice, with different data and columns. */
@Component({
  selector: 'app-root',
  imports: [DataTable],
  template: `
    <h1>Northwind Directory</h1>
    <section aria-labelledby="employees-heading">
      <h2 id="employees-heading">Employees</h2>
      <app-data-table
        caption="Employees"
        [rows]="employees()"
        [columns]="employeeColumns"
        (rowSelected)="selectedEmployee.set($event)"
      />
      <p class="selected" data-testid="selected-employee">
        @if (selectedEmployee(); as e) {
          Selected: {{ e['name'] }} ({{ e['department'] }})
        } @else {
          No employee selected
        }
      </p>
    </section>
    <section aria-labelledby="departments-heading">
      <h2 id="departments-heading">Departments</h2>
      <app-data-table
        caption="Departments"
        [rows]="departments()"
        [columns]="departmentColumns"
        [pageSize]="3"
        (rowSelected)="selectedDepartment.set($event)"
      />
      <p class="selected" data-testid="selected-department">
        @if (selectedDepartment(); as d) {
          Selected: {{ d['name'] }} ({{ d['location'] }})
        } @else {
          No department selected
        }
      </p>
    </section>
  `,
})
export class App {
  private readonly api = inject(DirectoryApi);
  protected readonly employees = toSignal(this.api.employees(), { initialValue: [] });
  protected readonly departments = toSignal(this.api.departments(), { initialValue: [] });
  protected readonly employeeColumns = EMPLOYEE_COLUMNS;
  protected readonly departmentColumns = DEPARTMENT_COLUMNS;
  protected readonly selectedEmployee = signal<Row | null>(null);
  protected readonly selectedDepartment = signal<Row | null>(null);
}
