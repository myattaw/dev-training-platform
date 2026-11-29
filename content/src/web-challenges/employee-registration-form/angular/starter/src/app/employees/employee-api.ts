import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Employee, NewEmployee } from './employee';

/** The HR API (provided). */
@Injectable({ providedIn: 'root' })
export class EmployeeApi {
  private readonly http = inject(HttpClient);

  /**
   * POST /api/employees with the new employee as the JSON body.
   * Answers 201 with the saved employee, or an HttpErrorResponse:
   * 409 when an employee with the same email exists, 5xx when the server fails.
   */
  register(employee: NewEmployee): Observable<Employee> {
    return this.http.post<Employee>('/api/employees', employee);
  }
}
