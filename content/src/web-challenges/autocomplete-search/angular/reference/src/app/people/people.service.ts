// BEGIN EDITABLE: imports
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Person } from './person';
// END EDITABLE: imports

/** Talks to the people directory API. */
@Injectable({ providedIn: 'root' })
export class PeopleService {
  private readonly http = inject(HttpClient);

  // BEGIN EDITABLE: search
  /** GET /api/people?q=<query>: the people whose name or title contains the query. */
  search(query: string): Observable<Person[]> {
    return this.http.get<Person[]>('/api/people', { params: { q: query } });
  }
  // END EDITABLE: search
}
