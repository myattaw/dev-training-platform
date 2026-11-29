// BEGIN EDITABLE: imports
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, EMPTY, switchMap } from 'rxjs';
import { DEPARTMENTS, type Employee } from './employee';
import { EmployeeApi } from './employee-api';
import { NotFound } from './not-found';
// END EDITABLE: imports

/** /employees/:id/edit: the edit form. */
@Component({
  selector: 'app-employee-edit',
  imports: [ReactiveFormsModule, RouterLink, NotFound],
  templateUrl: './employee-edit.html',
})
export class EmployeeEdit {
  private readonly api = inject(EmployeeApi);
  protected readonly departments = DEPARTMENTS;
  /** The employee being edited, as loaded (undefined while loading). */
  protected readonly employee = signal<Employee | undefined>(undefined);
  /** True when the API answered 404: the template shows "Employee not found". */
  protected readonly notFound = signal(false);
  /** True after a failed save: the template shows the error message. */
  protected readonly saveError = signal(false);

  // BEGIN EDITABLE: form
  // TODO (task "Validate the form"): name, jobTitle and department are required;
  // email is required and must be a valid email address (Validators.email).
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    jobTitle: new FormControl('', { nonNullable: true }),
    department: new FormControl('', { nonNullable: true }),
    email: new FormControl('', { nonNullable: true }),
  });
  // END EDITABLE: form

  // BEGIN EDITABLE: load
  // TODO (task "Fill the form"): declare the id input (readonly id = input.required<string>()),
  // load the employee whenever the id changes, set `employee` and put its name, jobTitle,
  // department and email into the form; on a 404 response, set `notFound` to true.
  // END EDITABLE: load

  // BEGIN EDITABLE: save
  // TODO (task "Save and show the details"): inject the Router here.

  /** "Save changes" (the form's submit). */
  save(): void {
    // TODO: if the form is invalid, show every error (markAllAsTouched) and stop.
    // Otherwise PUT the whole employee with the form's values; when the API answers,
    // navigate to /employees/<id>. If it fails, set saveError to true and stay here.
  }
  // END EDITABLE: save
}
