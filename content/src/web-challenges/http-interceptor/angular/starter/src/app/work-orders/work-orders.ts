import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';

/** A work order as the API returns it. */
export interface WorkOrder {
  readonly id: number;
  readonly number: string;
  readonly title: string;
  readonly site: string;
  readonly status: string;
}

/** The technician's work orders (provided): GET /api/work-orders, a protected endpoint. */
@Component({
  selector: 'app-work-orders',
  template: `
    <section aria-labelledby="work-orders-heading">
      <h2 id="work-orders-heading">Work orders</h2>
      <button type="button" (click)="load()">Refresh</button>
      @if (error()) {
        <p class="error">Could not load work orders.</p>
      }
      <ul aria-label="Work orders">
        @for (order of orders(); track order.id) {
          <li>
            <strong>{{ order.number }}</strong> {{ order.title }} · {{ order.site }} ·
            {{ order.status }}
          </li>
        }
      </ul>
    </section>
  `,
})
export class WorkOrders {
  private readonly http = inject(HttpClient);
  protected readonly orders = signal<readonly WorkOrder[]>([]);
  protected readonly error = signal(false);

  constructor() {
    this.load();
  }

  load(): void {
    this.error.set(false);
    this.http.get<WorkOrder[]>('/api/work-orders').subscribe({
      next: (orders) => this.orders.set(orders),
      error: () => this.error.set(true),
    });
  }
}
