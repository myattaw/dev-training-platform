import type { CertificationObjective, ObjectiveDepth } from '@pracstack/content-model';
import { objective, skill } from './helpers';

/**
 * CKA and CKAD are performance-based: every competency is tested by doing
 * tasks at a command line on live clusters. PracStack has no cluster for
 * learners, so every objective needs a hands-on lab that does not exist, and
 * neither exam can be listed as available. Lessons and questions (reading
 * manifests, commands and output) are counted separately as content and
 * practice.
 */
export const competency = (
  id: string,
  domain: string,
  title: string,
  summary: string,
  skillIds: readonly string[],
  depth: ObjectiveDepth = 'apply',
): CertificationObjective => ({
  ...objective(
    id,
    `${domain} competency`,
    title,
    summary,
    depth,
    skillIds.map((s) => skill(s, depth)),
  ),
  requiresHandsOn: true,
});

export const HANDS_ON_NOTE =
  'This exam is performance-based: you solve tasks at a command line on live clusters. PracStack has lessons and practice questions for every competency, but no cluster to practice on, so it cannot prepare you for the exam by itself and offers no practice exam for it. Use the lessons and questions to learn the concepts, and practice every task on a cluster of your own.';

export const K8S_EXAM_NOTES: readonly string[] = [
  'A score of 66% or above passes. The number of tasks is not published.',
  'Taken online with a proctor, in a remote desktop with a terminal. The registration includes one retake.',
  'Scored automatically; the result is emailed within 24 hours.',
];
