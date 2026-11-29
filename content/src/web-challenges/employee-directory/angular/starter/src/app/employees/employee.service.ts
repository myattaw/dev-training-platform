import { HttpClient } from '@angular/common/http';
import { computed, Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import type { Employee } from './employee';

/**
 * Loads the employees once from GET /api/employees and exposes them as
 * signals (provided: loading data is not part of this assignment).
 */
@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private readonly http = inject(HttpClient);
  private readonly response = toSignal(this.http.get<Employee[]>('/api/employees'));

  /** True once the list has arrived. */
  readonly loaded = computed(() => this.response() !== undefined);
  /** Every employee (empty until the list has arrived). */
  readonly employees = computed<readonly Employee[]>(() => this.response() ?? []);
}
