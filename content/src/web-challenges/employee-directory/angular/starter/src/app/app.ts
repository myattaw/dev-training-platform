import { Component } from '@angular/core';
import { EmployeeDirectory } from './employees/employee-directory';

/** The page: a heading and the directory component (provided). */
@Component({
  selector: 'app-root',
  imports: [EmployeeDirectory],
  template: `
    <h1>Brightline Logistics · Employee directory</h1>
    <app-employee-directory />
  `,
})
export class App {}
