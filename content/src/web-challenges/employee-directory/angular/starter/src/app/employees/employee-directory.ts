// BEGIN EDITABLE: imports
import { Component, computed, inject, signal } from '@angular/core';
import type { Employee } from './employee';
import { EmployeeCard } from './employee-card/employee-card';
import { EmployeeService } from './employee.service';
// END EDITABLE: imports

@Component({
  selector: 'app-employee-directory',
  imports: [EmployeeCard],
  templateUrl: './employee-directory.html',
  styleUrl: './employee-directory.css',
})
export class EmployeeDirectory {
  private readonly service = inject(EmployeeService);
  /** Every employee from GET /api/employees (provided; empty until loaded). */
  protected readonly employees = this.service.employees;
  /** True once the list has arrived (provided). */
  protected readonly loaded = this.service.loaded;

  // BEGIN EDITABLE: filters
  /** The search text, as typed (the template's search field writes it). */
  protected readonly query = signal('');
  /** The selected department; '' means "All departments" (the select writes it). */
  protected readonly department = signal('');

  /** Resets the search and the department, so every employee shows again. */
  protected clearFilters(): void {
    // TODO (task "Clear the filters")
  }
  // END EDITABLE: filters

  // BEGIN EDITABLE: departments
  /** The departments of the loaded employees: each once, in alphabetical order. */
  protected readonly departments = computed<readonly string[]>(() => []); // TODO (task "Offer the departments")
  // END EDITABLE: departments

  // BEGIN EDITABLE: visible
  /**
   * The employees that match both filters: the search (case-insensitive, ignoring
   * surrounding spaces) in the name or the job title, and the selected department.
   */
  protected readonly visibleEmployees = computed<readonly Employee[]>(() => []); // TODO (task "Filter the employees")
  // END EDITABLE: visible
}
