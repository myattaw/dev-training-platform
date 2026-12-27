/**
 * Checks one Skill Mastery track without building everything: structure
 * (the same validation as the content build), its lessons, and a quality
 * audit of its multiple-choice bank.
 *
 *   npx tsx content/scripts/check-track.ts aws-foundations
 *   npx tsx content/scripts/check-track.ts aws-foundations awsf-compute awsf-storage   only these skills
 *
 * Exit code 1 on any error. Audit findings marked "audit" are errors too:
 * they are the bank-quality rules of docs/certification-expansion.
 */
import {
  readingMinutes,
  validateLessons,
  validateTracks,
  visibleText,
  type QuestionSource,
} from '@pracstack/content-model';
import { LESSONS } from '../src/lessons';
import { TRACKS } from '../src/skill-mastery';
import { auditChoiceBank } from '../src/checks/question-bank-audit';

const [trackId, ...only] = process.argv.slice(2);
const track = TRACKS.find((t) => t.id === trackId);
if (!track) {
  console.error(`Unknown track "${trackId}". Tracks: ${TRACKS.map((t) => t.id).join(', ')}`);
  process.exit(2);
}

const skills = track.topics
  .flatMap((t) => t.skills)
  .filter((s) => only.length === 0 || only.includes(s.id));
const skillIds = new Set(skills.map((s) => s.id));
const inScope = (path: string): boolean =>
  only.length === 0 || [...skillIds].some((id) => path.includes(id));

const lessons = LESSONS.filter((l) => skillIds.has(l.skillId));
const issues = [
  ...validateTracks([track]).filter((i) => inScope(i.path)),
  ...validateLessons(lessons, TRACKS),
];

let auditErrors = 0;
for (const skill of skills) {
  const questions: readonly QuestionSource[] = skill.questions;
  const families = new Set(questions.map((q) => q.family ?? q.id));
  const multi = questions.filter(
    (q) => q.format === 'multiple-choice' && q.selection === 'multiple',
  ).length;
  const lesson = lessons.find((l) => l.skillId === skill.id);
  console.log(
    `${skill.id}: ${questions.length} questions, ${families.size} families, ${multi} multiple-response, ` +
      `difficulties ${[...new Set(questions.map((q) => q.difficulty))].sort().join('')}, ` +
      (lesson ? `lesson ${readingMinutes(lesson)} min` : 'NO LESSON'),
  );
  // Mastery needs questions at every tier (content.spec.ts, docs/scoring.md).
  const at = (d: number): number => questions.filter((q) => q.difficulty === d).length;
  for (const d of [1, 2, 3, 4, 5]) {
    if (at(d) < 2) {
      auditErrors++;
      console.log(`audit   ${skill.id}: ${at(d)} question(s) at difficulty ${d} (needs 2)`);
    }
  }
  if (at(4) + at(5) < 7) {
    auditErrors++;
    console.log(
      `audit   ${skill.id}: ${at(4) + at(5)} question(s) at difficulties 4 and 5 (needs 7)`,
    );
  }
  if (questions.length < 15) {
    auditErrors++;
    console.log(`audit   ${skill.id}: ${questions.length} questions (needs 15)`);
  }
  for (const finding of auditChoiceBank(questions)) {
    auditErrors++;
    console.log(`audit   ${skill.id}/${finding.questionId}: ${finding.message}`);
  }
}

const all = skills.flatMap((s) => s.questions);
const single = all.filter((q) => q.format === 'multiple-choice' && q.selection === 'single');
const position = new Map<string, number>();
for (const q of single) {
  if (q.format !== 'multiple-choice') continue;
  const id = q.answer.correct[0] ?? '?';
  position.set(id, (position.get(id) ?? 0) + 1);
}
console.log(
  `correct-option positions (single answer): ${[...position.entries()]
    .sort()
    .map(([k, v]) => `${k}=${v}`)
    .join(' ')}`,
);
const words = all.reduce(
  (n, q) =>
    n + (q.format === 'multiple-choice' ? q.options.map((o) => visibleText(o.text)).length : 0),
  0,
);
console.log(`${all.length} questions, ${words} options`);

for (const i of issues) console.log(`${i.severity.padEnd(7)} ${i.path}: ${i.message}`);
const errors = issues.filter((i) => i.severity === 'error').length + auditErrors;
console.log(`${skills.length} skill(s), ${lessons.length} lesson(s), ${errors} error(s)`);
process.exit(errors ? 1 : 0);
