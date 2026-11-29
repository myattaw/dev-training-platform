import type { ValidationErrors } from '@angular/forms';

/** The fields' names as the messages show them (provided). */
export const FIELD_LABELS = {
  description: 'Description',
  amount: 'Amount',
  date: 'Date',
} as const;

/**
 * The message for a control's validation errors, or null when there are none
 * (provided), e.g. "Amount is required.", "Amount must be at least 0.01.",
 * "Description must be at most 80 characters.".
 */
export function validationMessage(label: string, errors: ValidationErrors | null): string | null {
  if (!errors) return null;
  if (errors['required']) return `${label} is required.`;
  if (errors['min']) return `${label} must be at least ${errors['min'].min}.`;
  if (errors['maxlength']) {
    return `${label} must be at most ${errors['maxlength'].requiredLength} characters.`;
  }
  return `${label} is not valid.`;
}
