import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

/** The layout (provided): a header with the main navigation and the router outlet. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <header>
      <h1>Brightline People Directory</h1>
      <nav aria-label="Main">
        <a routerLink="/employees">Employees</a>
      </nav>
    </header>
    <main>
      <router-outlet />
    </main>
  `,
})
export class App {}
