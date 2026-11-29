/** Prints per-track counts for docs/skill-mastery-curriculum.md: npx tsx content/scripts/curriculum-stats.ts angular html css */
import { TRACKS } from '../src/skill-mastery';
for (const id of process.argv.slice(2)) {
  const t = TRACKS.find((x) => x.id === id);
  if (!t) continue;
  const qs = t.topics.flatMap((x) => x.skills.flatMap((s) => s.questions));
  const checked = qs.filter(
    (q) =>
      q.format === 'predict-output' ||
      q.format === 'fill-in-blank' ||
      (q.format === 'multiple-choice' && q.typeCheck !== undefined),
  ).length;
  const families = new Set(qs.map((q) => q.family ?? q.id)).size;
  const skills = t.topics.reduce((n, x) => n + x.skills.length, 0);
  console.log(
    `| ${t.name} | ${t.topics.length} | ${skills} | ${qs.length} | ${families} | ${checked} | ${qs.length - checked} |`,
  );
}
