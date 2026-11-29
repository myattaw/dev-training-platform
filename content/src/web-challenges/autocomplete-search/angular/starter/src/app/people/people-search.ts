// BEGIN EDITABLE: imports
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { type Observable, map } from 'rxjs';
import { PeopleService } from './people.service';
import { IDLE, MIN_QUERY_LENGTH, type SearchState } from './search-state';
// END EDITABLE: imports

@Component({
  selector: 'app-people-search',
  imports: [ReactiveFormsModule],
  templateUrl: './people-search.html',
  styleUrl: './people-search.css',
})
export class PeopleSearch {
  private readonly people = inject(PeopleService);
  /** The search field (provided; bound in the template). */
  protected readonly query = new FormControl('', { nonNullable: true });

  // BEGIN EDITABLE: queries
  /** The queries to search for: trimmed, after a 300 ms pause in typing, without repeats. */
  private readonly queries$: Observable<string> =
    this.query.valueChanges.pipe(
      // TODO (task "Wait for a pause in typing"): trim, debounceTime(300), distinctUntilChanged().
    );
  // END EDITABLE: queries

  // BEGIN EDITABLE: search
  /** One SearchState per query: idle, loading, then done or error. */
  private readonly state$: Observable<SearchState> = this.queries$.pipe(
    // TODO (tasks "Search for each query", "Show that a search is running" and "Recover from
    // errors"): short queries are idle; others switch to people.search(query).
    map(() => IDLE),
  );
  // END EDITABLE: search

  /** What the template shows (provided). */
  protected readonly state = toSignal(this.state$, { initialValue: IDLE });
}
