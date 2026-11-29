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
  { path: '', pathMatch: 'full', redirectTo: 'employees' },
  { path: 'employees', component: EmployeeList },
  { path: 'employees/:id', component: EmployeeDetails },
  { path: 'employees/:id/edit', component: EmployeeEdit },
  { path: '**', component: NotFound },
  // END EDITABLE: routes
];
