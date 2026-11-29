// BEGIN EDITABLE: imports
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, EMPTY, switchMap } from 'rxjs';
import type { Employee } from './employee';
import { EmployeeApi } from './employee-api';
import { NotFound } from './not-found';
// END EDITABLE: imports

/** /employees/:id: one employee's details. */
@Component({
  selector: 'app-employee-details',
  imports: [RouterLink, NotFound],
  templateUrl: './employee-details.html',
})
export class EmployeeDetails {
  private readonly api = inject(EmployeeApi);
  /** The employee shown (undefined while loading). */
  protected readonly employee = signal<Employee | undefined>(undefined);
  /** True when the API answered 404: the template shows "Employee not found". */
  protected readonly notFound = signal(false);

  // BEGIN EDITABLE: load
  // TODO (task "Load the employee from the route"):
  //  - declare the route parameter as an input: readonly id = input.required<string>();
  //  - whenever the id changes (a link can go from one employee to another while this
  //    component stays on the page), load the employee with this.api.get(...) and set
  //    `employee`; on a 404 response, set `notFound` to true instead.
  // END EDITABLE: load
}
