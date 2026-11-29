// BEGIN EDITABLE: imports
import type { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DEPARTMENTS } from './employee';
import { EmployeeApi } from './employee-api';
import {
  DUPLICATE_EMAIL_MESSAGE,
  type EmployeeField,
  NAME_MAX_LENGTH,
  SAVE_FAILED_MESSAGE,
  employeeIdValidator,
  errorMessage,
} from './employee-validation';
// END EDITABLE: imports

@Component({
  selector: 'app-employee-form',
  imports: [ReactiveFormsModule],
  templateUrl: './employee-form.html',
  styleUrl: './employee-form.css',
})
export class EmployeeForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(EmployeeApi);
  /** The options of the Department select (provided). */
  protected readonly departments = DEPARTMENTS;

  /** True while the registration request is in flight. */
  protected readonly saving = signal(false);
  /** The name of the employee just registered (shows the success message), or null. */
  protected readonly registered = signal<string | null>(null);
  /** The server error to show (shows the alert), or null. */
  protected readonly serverError = signal<string | null>(null);

  // BEGIN EDITABLE: form
  // TODO (task "Build the typed form"): give every control its validators:
  //   name: required, at most NAME_MAX_LENGTH characters; email: required, a valid email;
  //   department: required; startDate: required; employeeId: required and employeeIdValidator.
  protected readonly form = this.fb.group({
    name: '',
    email: '',
    department: '',
    startDate: '',
    employeeId: '',
  });
  // END EDITABLE: form

  /** The message for the field's first error (provided): {{ errorFor('name') }}. */
  protected errorFor(field: EmployeeField): string | null {
    return errorMessage(field, this.form.controls[field].errors);
  }

  // BEGIN EDITABLE: show-error
  /** Whether the template shows the field's error message now. */
  protected showError(field: EmployeeField): boolean {
    // TODO (task "Show errors at the right time"): true when the control is invalid
    // and the user has left the field (touched) or has tried to submit.
    return false;
  }
  // END EDITABLE: show-error

  // BEGIN EDITABLE: submit
  /** Called by (ngSubmit). */
  protected submit(): void {
    // TODO (tasks "Block invalid submissions", "Submit the registration",
    // "Reset after success" and "Handle a duplicate email"):
    //   clear registered and serverError; when the form is invalid, reveal every error and stop;
    //   otherwise set saving, call this.api.register(…) with the form's values, and on success
    //   show the name, reset the form; on error show DUPLICATE_EMAIL_MESSAGE for a 409,
    //   SAVE_FAILED_MESSAGE for anything else. Either way, saving ends.
  }
  // END EDITABLE: submit
}
