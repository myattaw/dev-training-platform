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
  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(NAME_MAX_LENGTH)]],
    email: ['', [Validators.required, Validators.email]],
    department: ['', Validators.required],
    startDate: ['', Validators.required],
    employeeId: ['', [Validators.required, employeeIdValidator]],
  });
  // END EDITABLE: form

  /** The message for the field's first error (provided): {{ errorFor('name') }}. */
  protected errorFor(field: EmployeeField): string | null {
    return errorMessage(field, this.form.controls[field].errors);
  }

  // BEGIN EDITABLE: show-error
  /** Whether the template shows the field's error message now. */
  protected showError(field: EmployeeField): boolean {
    const control = this.form.controls[field];
    return control.invalid && control.touched;
  }
  // END EDITABLE: show-error

  // BEGIN EDITABLE: submit
  /** Called by (ngSubmit). */
  protected submit(): void {
    this.registered.set(null);
    this.serverError.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.api.register(this.form.getRawValue()).subscribe({
      next: (employee) => {
        this.saving.set(false);
        this.registered.set(employee.name);
        this.form.setValue({ name: '', email: '', department: '', startDate: '', employeeId: '' });
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.serverError.set(error.status === 409 ? DUPLICATE_EMAIL_MESSAGE : SAVE_FAILED_MESSAGE);
      },
    });
  }
  // END EDITABLE: submit
}
