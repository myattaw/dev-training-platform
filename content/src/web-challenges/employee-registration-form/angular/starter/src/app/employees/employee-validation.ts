import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import type { NewEmployee } from './employee';

/** Validation rules and messages of the registration form (provided). */

/** The longest full name HR accepts. Use it with Validators.maxLength. */
export const NAME_MAX_LENGTH = 100;

const EMPLOYEE_ID = /^EMP-\d{4}$/;

/**
 * Employee IDs look like EMP-1042: "EMP-" and exactly four digits.
 * An empty value is left to Validators.required. Error key: `employeeId`.
 */
export const employeeIdValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = String(control.value ?? '');
  if (value === '') return null;
  return EMPLOYEE_ID.test(value) ? null : { employeeId: true };
};

/** The form's fields: the keys of NewEmployee. */
export type EmployeeField = keyof NewEmployee;

/** Messages per field and error key, in the order they are checked. */
const MESSAGES: Readonly<Record<EmployeeField, Readonly<Record<string, string>>>> = {
  name: {
    required: 'Full name is required.',
    maxlength: `Full name must be ${NAME_MAX_LENGTH} characters or fewer.`,
  },
  email: {
    required: 'Work email is required.',
    email: 'Enter a valid work email.',
  },
  department: { required: 'Choose a department.' },
  startDate: { required: 'Start date is required.' },
  employeeId: {
    required: 'Employee ID is required.',
    employeeId: 'Employee ID must look like EMP-1234.',
  },
};

/** The message for a field's first error, or null when it has none. */
export function errorMessage(field: EmployeeField, errors: ValidationErrors | null): string | null {
  if (!errors) return null;
  const messages = MESSAGES[field];
  for (const key of Object.keys(messages)) {
    if (key in errors) return messages[key] ?? null;
  }
  return null;
}

/** Shown when the API answers 409 Conflict. */
export const DUPLICATE_EMAIL_MESSAGE = 'An employee with this email already exists.';

/** Shown for any other failed request. */
export const SAVE_FAILED_MESSAGE = 'The employee could not be registered. Please try again.';
