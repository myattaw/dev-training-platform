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
  /** The :id route parameter (bound by withComponentInputBinding). */
  readonly id = input.required<string>();

  constructor() {
    toObservable(this.id)
      .pipe(
        switchMap((id) => {
          this.notFound.set(false);
          return this.api.get(Number(id)).pipe(
            catchError((error: HttpErrorResponse) => {
              if (error.status === 404) {
                this.employee.set(undefined);
                this.notFound.set(true);
              }
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((employee) => this.employee.set(employee));
  }
  // END EDITABLE: load
}
