// BEGIN EDITABLE: imports
import type { Routes } from '@angular/router';
import { EmployeeDetails } from './employees/employee-details';
import { EmployeeEdit } from './employees/employee-edit';
import { EmployeeList } from './employees/employee-list';
import { NotFound } from './employees/not-found';
// END EDITABLE: imports

/** The application's routes (used by provideRouter in app.config.ts). */
export const routes: Routes = [
  // BEGIN EDITABLE: routes
  // TODO (task "Define the routes"), in this order:
  //   ''                    redirects to 'employees' (pathMatch: 'full')
  //   'employees'           EmployeeList
  //   'employees/:id'       EmployeeDetails
  //   'employees/:id/edit'  EmployeeEdit
  //   '**'                  NotFound
  // END EDITABLE: routes
];
