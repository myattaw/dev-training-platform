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
  /** The employee to show (required: <app-employee-card [employee]="…" />). */
  readonly employee = input.required<Employee>();
  // END EDITABLE: input
}
