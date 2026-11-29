import { Component } from '@angular/core';
import { TaskManager } from './tasks/task-manager';

/** The page: a heading and the task manager component (provided). */
@Component({
  selector: 'app-root',
  imports: [TaskManager],
  template: `
    <h1>Crestview Studio · Team tasks</h1>
    <app-task-manager />
  `,
})
export class App {}
