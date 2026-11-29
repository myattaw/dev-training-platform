// BEGIN EDITABLE: imports
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { EMPTY, type Observable } from 'rxjs';
import type { Employee } from './employee';
// END EDITABLE: imports

/** The employees REST API: GET /api/employees, GET /api/employees/:id, PUT /api/employees/:id. */
@Injectable({ providedIn: 'root' })
export class EmployeeApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/employees';

  /** Every employee (provided: use it as an example). */
  list(): Observable<Employee[]> {
    return this.http.get<Employee[]>(this.baseUrl);
  }

  // BEGIN EDITABLE: requests
  /** One employee: GET /api/employees/:id (the API answers 404 for an unknown id). */
  get(id: number): Observable<Employee> {
    return this.http.get<Employee>(`${this.baseUrl}/${id}`);
  }

  /** Replaces the employee: PUT /api/employees/:id with the whole employee as the body. */
  update(employee: Employee): Observable<Employee> {
    const { name, jobTitle, department, email } = employee;
    return this.http.put<Employee>(`${this.baseUrl}/${employee.id}`, {
      name,
      jobTitle,
      department,
      email,
    });
  }
  // END EDITABLE: requests
}
