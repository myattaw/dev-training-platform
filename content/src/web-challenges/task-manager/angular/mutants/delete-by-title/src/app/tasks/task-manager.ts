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
  /** Every task, oldest first. */
  protected readonly tasks = signal<readonly Task[]>(SEED_TASKS);
  /** The New task field's text. */
  protected readonly newTitle = signal('');
  /** The selected filter. */
  protected readonly filter = signal<TaskFilter>('all');
  // END EDITABLE: state

  // BEGIN EDITABLE: add
  /** The id the next task gets (never reused, even after a delete). */
  private nextId = Math.max(0, ...SEED_TASKS.map((t) => t.id)) + 1;

  /** Adds a task with the trimmed title of the field; ignores empty titles. */
  protected add(): void {
    const title = this.newTitle().trim();
    if (!title) return;
    const task: Task = { id: this.nextId++, title, done: false };
    this.tasks.update((tasks) => [...tasks, task]);
    this.newTitle.set('');
  }
  // END EDITABLE: add

  // BEGIN EDITABLE: changes
  /** Marks the task done, or not done again. */
  protected toggle(id: number): void {
    this.tasks.update((tasks) => tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }

  /** Deletes the task. */
  protected remove(id: number): void {
    const title = this.tasks().find((t) => t.id === id)?.title;
    this.tasks.update((tasks) => tasks.filter((t) => t.title !== title));
  }
  // END EDITABLE: changes

  // BEGIN EDITABLE: derived
  /** The tasks the selected filter shows. */
  protected readonly visibleTasks = computed(() => {
    const filter = this.filter();
    return this.tasks().filter((t) =>
      filter === 'active' ? !t.done : filter === 'completed' ? t.done : true,
    );
  });
  /** "2 tasks left", "1 task left", "0 tasks left": the tasks not done yet. */
  protected readonly remainingLabel = computed(() => {
    const left = this.tasks().filter((t) => !t.done).length;
    return `${left} ${left === 1 ? 'task' : 'tasks'} left`;
  });
  // END EDITABLE: derived
}
