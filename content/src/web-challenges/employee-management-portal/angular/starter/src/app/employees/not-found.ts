import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Shown for unknown pages and unknown employees (provided). */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <h2>Employee not found</h2>
    <p class="muted">The page or employee you are looking for does not exist.</p>
    <a routerLink="/employees">Back to employees</a>
  `,
})
export class NotFound {}
