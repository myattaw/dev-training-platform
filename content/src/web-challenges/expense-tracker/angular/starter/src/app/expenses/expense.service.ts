import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Expense, NewExpense } from './expense';

/** The expenses API (provided). Each method sends one request when subscribed to. */
@Injectable({ providedIn: 'root' })
export class ExpenseService {
  private readonly http = inject(HttpClient);

  /** GET /api/expenses: every expense. */
  list(): Observable<Expense[]> {
    return this.http.get<Expense[]>('/api/expenses');
  }

  /** POST /api/expenses: saves the expense and emits it with the id the API gave it. */
  create(expense: NewExpense): Observable<Expense> {
    return this.http.post<Expense>('/api/expenses', expense);
  }

  /** DELETE /api/expenses/:id: emits once the expense is deleted. */
  remove(id: number): Observable<void> {
    return this.http.delete<void>(`/api/expenses/${id}`);
  }
}
