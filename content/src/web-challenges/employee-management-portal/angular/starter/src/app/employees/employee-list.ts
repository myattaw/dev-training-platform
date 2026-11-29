import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import type { Employee } from './employee';
import { EmployeeApi } from './employee-api';

/** /employees: the employee list (provided; you complete its template). */
@Component({
  selector: 'app-employee-list',
  imports: [RouterLink],
  templateUrl: './employee-list.html',
})
export class EmployeeList {
  private readonly api = inject(EmployeeApi);
  /** Every employee, loaded once (empty until the response arrives). */
  protected readonly employees = toSignal(this.api.list(), { initialValue: [] as Employee[] });
}
