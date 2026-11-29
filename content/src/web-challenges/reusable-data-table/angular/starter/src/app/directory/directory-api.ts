import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Department, Employee } from './directory';

/** The directory API (provided). */
@Injectable({ providedIn: 'root' })
export class DirectoryApi {
  private readonly http = inject(HttpClient);

  /** GET /api/employees: every employee. */
  employees(): Observable<Employee[]> {
    return this.http.get<Employee[]>('/api/employees');
  }

  /** GET /api/departments: every department. */
  departments(): Observable<Department[]> {
    return this.http.get<Department[]>('/api/departments');
  }
}
