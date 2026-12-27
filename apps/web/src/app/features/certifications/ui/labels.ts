import type { CertificationAttemptMode } from '@pracstack/api-contracts';
import type {
  CertificationAvailability,
  CertificationLevel,
  ObjectiveCoverage,
  ObjectiveDepth,
} from '@pracstack/content-model';
import type { BadgeColor } from '../../../shared/ui/badge/badge';

export const LEVEL_LABELS: Readonly<Record<CertificationLevel, string>> = {
  foundational: 'Foundational',
  associate: 'Associate',
  professional: 'Professional',
  specialty: 'Specialty',
  'performance-based': 'Performance-based',
};

/** What PracStack offers for an exam, in a word, and the badge color for it. */
export const AVAILABILITY: Readonly<
  Record<CertificationAvailability, { readonly label: string; readonly color: BadgeColor }>
> = {
  available: { label: 'Available', color: 'green' },
  'in-progress': { label: 'In progress', color: 'blue' },
  planned: { label: 'Planned', color: 'grey' },
  'not-offered': { label: 'Not offered', color: 'grey' },
};

export const AVAILABILITY_NOTES: Readonly<Record<CertificationAvailability, string>> = {
  available:
    'Every objective has a lesson and practice questions, and full practice exams can be taken.',
  'in-progress':
    'Being written. The syllabus below shows exactly which objectives are covered so far; practice exams open when all of them are.',
  planned:
    'Not written yet. The syllabus below is the current official outline, with any related PracStack material marked as such.',
  'not-offered': 'PracStack does not offer preparation for this exam.',
};

export const DEPTH_LABELS: Readonly<Record<ObjectiveDepth, string>> = {
  awareness: 'Recognize',
  explain: 'Explain and choose',
  apply: 'Apply',
  troubleshoot: 'Troubleshoot',
  execute: 'Perform hands-on',
};

export const MODE_LABELS: Readonly<Record<CertificationAttemptMode, string>> = {
  mock: 'Mock exam',
  diagnostic: 'Diagnostic',
  domain: 'Domain quiz',
  'weak-areas': 'Weak-areas quiz',
};

/** One word for an objective's overall coverage. */
export function objectiveStatus(c: ObjectiveCoverage): {
  readonly label: string;
  readonly type: 'success' | 'in-progress' | 'neutral';
} {
  const handsOn = c.handsOn === 'covered' || c.handsOn === 'not-required';
  if (c.content === 'covered' && c.practice === 'covered' && handsOn) {
    return { label: 'Covered', type: 'success' };
  }
  if (c.content === 'none' && c.practice === 'none') {
    return { label: 'Not covered', type: 'neutral' };
  }
  return { label: 'Partly covered', type: 'in-progress' };
}

/** "24%" or "25–30%". */
export function weightLabel(domain: {
  readonly officialWeightPercent?: number;
  readonly officialWeightRange?: readonly [number, number];
}): string | undefined {
  if (domain.officialWeightPercent !== undefined) return `${domain.officialWeightPercent}%`;
  const range = domain.officialWeightRange;
  return range ? `${range[0]}–${range[1]}%` : undefined;
}
