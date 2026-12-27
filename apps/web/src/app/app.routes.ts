import { type Routes } from '@angular/router';

/**
 * Every feature is lazy-loaded, so each becomes its own JavaScript chunk.
 * Monaco is only downloaded when a coding workspace opens.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Dashboard',
    loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'skills',
    loadChildren: () =>
      import('./features/skill-mastery/skill-mastery.routes').then((m) => m.SKILL_MASTERY_ROUTES),
  },
  {
    path: 'challenges',
    loadChildren: () =>
      import('./features/challenges/challenges.routes').then((m) => m.CHALLENGE_ROUTES),
  },
  {
    path: 'web-challenges',
    loadChildren: () =>
      import('./features/web-challenges/web-challenges.routes').then((m) => m.WEB_CHALLENGE_ROUTES),
  },
  {
    path: 'scenarios',
    loadChildren: () =>
      import('./features/scenarios/scenarios.routes').then((m) => m.SCENARIO_ROUTES),
  },
  {
    path: 'certifications',
    loadChildren: () =>
      import('./features/certifications/certifications.routes').then((m) => m.CERTIFICATION_ROUTES),
  },
  {
    path: 'companies',
    loadChildren: () =>
      import('./features/companies/companies.routes').then((m) => m.COMPANY_ROUTES),
  },
  {
    path: 'roles',
    loadChildren: () => import('./features/roles/roles.routes').then((m) => m.ROLE_ROUTES),
  },
  {
    path: 'account',
    loadChildren: () => import('./features/account/account.routes').then((m) => m.ACCOUNT_ROUTES),
  },
  {
    path: 'progress',
    title: 'My Progress',
    loadComponent: () =>
      import('./features/account/pages/progress-page').then((m) => m.ProgressPage),
  },
  {
    path: 'auth/callback',
    title: 'Signing in',
    loadComponent: () => import('./core/auth/auth-callback').then((m) => m.AuthCallback),
  },
  // Links from before the Coding Challenges rename keep working.
  { path: 'exercises', pathMatch: 'full', redirectTo: 'challenges' },
  { path: 'exercises/:id', redirectTo: 'challenges/:id/workspace' },
  {
    path: '**',
    title: 'Page not found',
    loadComponent: () => import('./core/not-found/not-found').then((m) => m.NotFound),
  },
];
