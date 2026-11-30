/**
 * Checks lessons without building everything: structure, links, leaks of
 * question text, and lesson code (TypeScript and Angular are compiled and run
 * here; Java, Python, Swift and C# need Docker: see lesson-code.spec.ts).
 *
 *   npx tsx content/scripts/check-lessons.ts                 all lessons
 *   npx tsx content/scripts/check-lessons.ts ng-signals ...  only these skills
 */
import { readingMinutes, validateLessons } from '@pracstack/content-model';
import { checkAngularSnippets } from '../src/checks/angular-snippets';
import { isCheckedLessonCode, lessonCodeTracks, lessonIssuePaths } from '../src/checks/lesson-code';
import { checkTypeScriptSnippets } from '../src/checks/typescript-snippets';
import { LESSONS } from '../src/lessons';
import { TRACKS } from '../src/skill-mastery';
import { lessonCode } from '@pracstack/content-model';

const only = process.argv.slice(2);
const lessons = only.length ? LESSONS.filter((l) => only.includes(l.skillId)) : LESSONS;
const technologyOf = new Map(
  TRACKS.flatMap((t) => t.topics.flatMap((x) => x.skills.map((s) => [s.id, t.id] as const))),
);
const tracks = lessonCodeTracks(lessons, (id) => technologyOf.get(id));

const issues = [
  ...validateLessons(lessons, TRACKS),
  ...lessonIssuePaths(checkTypeScriptSnippets(tracks), lessons),
  // No cache: the shared cache keeps only the last call's snippets (the full build's).
  ...lessonIssuePaths(await checkAngularSnippets(tracks, { cache: false }), lessons),
];

for (const l of lessons) {
  const samples = lessonCode(l);
  const checked = samples.filter((s) => isCheckedLessonCode(s.code)).length;
  console.log(
    `${l.skillId}: ${readingMinutes(l)} min, ${samples.length} samples (${checked} compiled or run)`,
  );
}
for (const i of issues) console.log(`${i.severity.padEnd(7)} ${i.path}: ${i.message}`);
const errors = issues.filter((i) => i.severity === 'error').length;
console.log(`${lessons.length} lesson(s), ${errors} error(s)`);
process.exit(errors ? 1 : 0);
