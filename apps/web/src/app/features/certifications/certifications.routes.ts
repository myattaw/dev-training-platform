import { inject } from '@angular/core';
import type { CanDeactivateFn, ResolveFn, Routes } from '@angular/router';
import { requireSignIn } from '../../core/auth/require-sign-in.guard';
import { CertificationsApi } from './data-access/certifications-api';

/** Implemented by the exam page: leaving a running timed exam asks first. */
export interface ConfirmsLeave {
  confirmLeave(): boolean;
}

const confirmLeave: CanDeactivateFn<ConfirmsLeave> = (page) => page.confirmLeave();

/** Never rejects: a failed lookup must not block navigation (the page shows the error). */
const certificationTitle: ResolveFn<string> = (route) =>
  inject(CertificationsApi)
    .catalog()
    .then(
      (file) => {
        const c = file.certifications.find((x) => x.id === route.paramMap.get('certificationId'));
        return c ? `${c.title} (${c.examCode})` : 'Certification not found';
      },
      () => 'Certification',
    );

/**
 * Certification preparation. The catalog and each syllabus are public content
 * and work signed out; practice exams record results, so they need an account
 * (or local mode).
 */
export const CERTIFICATION_ROUTES: Routes = [
  {
    path: '',
    title: 'Certifications',
    loadComponent: () =>
      import('./pages/catalog/certification-catalog').then((m) => m.CertificationCatalog),
  },
  {
    path: ':certificationId',
    title: certificationTitle,
    loadComponent: () =>
      import('./pages/detail/certification-detail').then((m) => m.CertificationDetail),
  },
  {
    path: ':certificationId/exams/:attemptId',
    title: 'Practice exam',
    canActivate: [requireSignIn],
    canDeactivate: [confirmLeave],
    loadComponent: () => import('./pages/exam/exam-session').then((m) => m.ExamSession),
  },
];
