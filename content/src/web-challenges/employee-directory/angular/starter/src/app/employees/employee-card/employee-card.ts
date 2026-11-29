// BEGIN EDITABLE: imports
import { Component, input } from '@angular/core';
import type { Employee } from '../employee';
// END EDITABLE: imports

/** Shows one employee (a presentational component: it only displays its input). */
@Component({
  selector: 'app-employee-card',
  templateUrl: './employee-card.html',
  styleUrl: './employee-card.css',
})
export class EmployeeCard {
  // BEGIN EDITABLE: input
  // TODO (task "Give the card an input"): a required signal input named `employee`
  // of type Employee, so the directory can write <app-employee-card [employee]="…" />.
  // END EDITABLE: input
}
