/** Lesson coverage by technology: npx tsx content/scripts/lesson-coverage.ts */
import { lessonCode, readingMinutes } from '@pracstack/content-model';
import { isCheckedLessonCode } from '../src/checks/lesson-code';
import { LESSONS } from '../src/lessons';
import { TRACKS } from '../src/skill-mastery';

const bySkill = new Map(LESSONS.map((l) => [l.skillId, l]));
console.log(
  '| Technology | Skills with a lesson | Lessons | Samples (compiled or run) | Avg. minutes |',
);
console.log('| --- | --- | --- | --- | --- |');
let skills = 0;
let lessons = 0;
for (const t of TRACKS) {
  const ids = t.topics.flatMap((x) => x.skills.map((s) => s.id));
  const own = ids.flatMap((id) => (bySkill.has(id) ? [bySkill.get(id)!] : []));
  const samples = own.flatMap(lessonCode);
  const checked = samples.filter((s) => isCheckedLessonCode(s.code)).length;
  const avg = own.length
    ? Math.round(own.reduce((n, l) => n + readingMinutes(l), 0) / own.length)
    : 0;
  skills += ids.length;
  lessons += own.length;
  console.log(
    `| ${t.name} | ${own.length} of ${ids.length} | ${own.map((l) => l.skillId).join(', ') || '—'} | ${samples.length} (${checked}) | ${avg || '—'} |`,
  );
}
console.log(`\n${lessons} lessons for ${skills} skills.`);
