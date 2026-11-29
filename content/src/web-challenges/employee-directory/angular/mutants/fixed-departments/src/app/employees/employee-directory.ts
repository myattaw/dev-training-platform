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
    this.query.set('');
    this.department.set('');
  }
  // END EDITABLE: filters

  // BEGIN EDITABLE: departments
  /** The departments of the loaded employees: each once, in alphabetical order. */
  protected readonly departments = computed(() => [
    'Design',
    'Engineering',
    'Finance',
    'Marketing',
    'People Operations',
    'Sales',
  ]);
  // END EDITABLE: departments

  // BEGIN EDITABLE: visible
  /**
   * The employees that match both filters: the search (case-insensitive, ignoring
   * surrounding spaces) in the name or the job title, and the selected department.
   */
  protected readonly visibleEmployees = computed(() => {
    const query = this.query().trim().toLowerCase();
    const department = this.department();
    return this.employees().filter(
      (e) =>
        (department === '' || e.department === department) &&
        (query === '' ||
          e.name.toLowerCase().includes(query) ||
          e.title.toLowerCase().includes(query)),
    );
  });
  // END EDITABLE: visible
}
