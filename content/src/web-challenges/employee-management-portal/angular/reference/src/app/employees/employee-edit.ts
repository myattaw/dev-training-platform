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
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    jobTitle: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    department: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
  });
  // END EDITABLE: form

  // BEGIN EDITABLE: load
  /** The :id route parameter (bound by withComponentInputBinding). */
  readonly id = input.required<string>();

  constructor() {
    toObservable(this.id)
      .pipe(
        switchMap((id) =>
          this.api.get(Number(id)).pipe(
            catchError((error: HttpErrorResponse) => {
              if (error.status === 404) this.notFound.set(true);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((employee) => {
        this.employee.set(employee);
        this.form.setValue({
          name: employee.name,
          jobTitle: employee.jobTitle,
          department: employee.department,
          email: employee.email,
        });
      });
  }
  // END EDITABLE: load

  // BEGIN EDITABLE: save
  private readonly router = inject(Router);

  /** "Save changes" (the form's submit). */
  save(): void {
    const current = this.employee();
    if (!current) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saveError.set(false);
    // PUT replaces the record: send the whole employee, with the form's values on top.
    this.api.update({ ...current, ...this.form.getRawValue() }).subscribe({
      next: (saved) => void this.router.navigate(['/employees', saved.id]),
      error: () => this.saveError.set(true),
    });
  }
  // END EDITABLE: save
}
