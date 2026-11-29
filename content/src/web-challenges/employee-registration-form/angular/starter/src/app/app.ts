import { Component } from '@angular/core';
import { EmployeeForm } from './employees/employee-form';

/** The page: a heading and the registration form (provided). */
@Component({
  selector: 'app-root',
  imports: [EmployeeForm],
  template: `
    <h1>Northwind HR · Onboarding</h1>
    <app-employee-form />
  `,
})
export class App {}
