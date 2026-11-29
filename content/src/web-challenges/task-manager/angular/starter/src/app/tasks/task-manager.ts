// BEGIN EDITABLE: imports
import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FILTERS, SEED_TASKS, type Task, type TaskFilter } from './task';
// END EDITABLE: imports

@Component({
  selector: 'app-task-manager',
  imports: [FormsModule],
  templateUrl: './task-manager.html',
  styleUrl: './task-manager.css',
})
export class TaskManager {
  /** The filter buttons to show (provided). */
  protected readonly filters = FILTERS;

  // BEGIN EDITABLE: state
  // TODO (task "Hold the state in signals"): three writable signals:
  //  - tasks: readonly Task[], starting with SEED_TASKS
  //  - newTitle: the New task field's text, starting as ''
  //  - filter: a TaskFilter, starting as 'all'
  // END EDITABLE: state

  // BEGIN EDITABLE: add
  /** Adds a task with the trimmed title of the field; ignores empty titles. */
  protected add(): void {
    // TODO (task "Add tasks")
  }
  // END EDITABLE: add

  // BEGIN EDITABLE: changes
  /** Marks the task done, or not done again. */
  protected toggle(id: number): void {
    // TODO (task "Complete and delete tasks")
  }

  /** Deletes the task. */
  protected remove(id: number): void {
    // TODO (task "Complete and delete tasks")
  }
  // END EDITABLE: changes

  // BEGIN EDITABLE: derived
  /** The tasks the selected filter shows. */
  protected readonly visibleTasks = computed<readonly Task[]>(() => []); // TODO (task "Filter the tasks")
  /** "2 tasks left", "1 task left", "0 tasks left": the tasks not done yet. */
  protected readonly remainingLabel = computed(() => ''); // TODO (task "Count what is left")
  // END EDITABLE: derived
}
