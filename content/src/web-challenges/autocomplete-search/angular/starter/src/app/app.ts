import { Component } from '@angular/core';
import { PeopleSearch } from './people/people-search';

/** The page: a heading and the search component (provided). */
@Component({
  selector: 'app-root',
  imports: [PeopleSearch],
  template: `
    <h1>Lumen Directory</h1>
    <app-people-search />
  `,
})
export class App {}
