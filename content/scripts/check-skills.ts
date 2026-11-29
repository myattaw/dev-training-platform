/**
 * Checks some Skill Mastery skills quickly, while writing questions:
 * validation, compile and run checks, and a summary per skill.
 *
 *   npx tsx content/scripts/check-skills.ts angular ng-for-track ng-if-switch
 *   npx tsx content/scripts/check-skills.ts html            # every skill of a track
 *
 * Runs the same checks as the content build for those skills only (the full
 * build still runs them all). Exits 1 when there is an error.
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { type TrackSource, validateTracks } from '@pracstack/content-model';
import { checkAngularSnippets } from '../src/checks/angular-snippets';
import { checkTypeScriptSnippets } from '../src/checks/typescript-snippets';
import { TRACKS } from '../src/skill-mastery';

const [trackId, ...skillIds] = process.argv.slice(2);
const track = TRACKS.find((t) => t.id === trackId);
if (!track) {
  console.error(`Unknown track "${trackId}". Tracks: ${TRACKS.map((t) => t.id).join(', ')}`);
  process.exit(2);
}
const wanted = new Set(
  skillIds.length ? skillIds : track.topics.flatMap((t) => t.skills.map((s) => s.id)),
);
const unknown = [...wanted].filter(
  (id) => !track.topics.some((t) => t.skills.some((s) => s.id === id)),
);
if (unknown.length) {
  console.error(`Unknown skills in ${track.id}: ${unknown.join(', ')}`);
  process.exit(2);
}
const only: TrackSource = {
  ...track,
  topics: track.topics
    .map((t) => ({ ...t, skills: t.skills.filter((s) => wanted.has(s.id)) }))
    .filter((t) => t.skills.length > 0),
};

// Validation runs on the whole track (prerequisites, unique ids); issues are filtered.
const inScope = (path: string) => [...wanted].some((id) => path.includes(`/${id}`));
// Inside the content package, so the snippets resolve its node_modules; one per run.
const snippetsDir = join(import.meta.dirname, '..', '.snippets');
mkdirSync(snippetsDir, { recursive: true });
const workDir = mkdtempSync(join(snippetsDir, 'check-'));
const started = Date.now();
const issues = [
  ...validateTracks(TRACKS).filter((i) => inScope(i.path) || i.path.startsWith('question:')),
  ...checkTypeScriptSnippets([only]),
  ...(await checkAngularSnippets([only], { workDir, cache: false })),
];
rmSync(workDir, { recursive: true, force: true });

const VALIDATED = (q: TrackSource['topics'][number]['skills'][number]['questions'][number]) =>
  q.format === 'predict-output' ||
  q.format === 'fill-in-blank' ||
  q.format === 'sql-query' ||
  (q.format === 'multiple-choice' &&
    (q.typeCheck !== undefined ||
      q.csharpCheck !== undefined ||
      q.codeCheck !== undefined ||
      q.plsqlCheck !== undefined));
for (const topic of only.topics) {
  for (const skill of topic.skills) {
    const qs = skill.questions;
    const families = new Set(qs.map((q) => q.family ?? q.id));
    const formats = new Map<string, number>();
    for (const q of qs) {
      const kind =
        q.format === 'multiple-choice'
          ? `${q.selection === 'multiple' ? 'multi-select' : 'choice'}${q.typeCheck ? `:${q.typeCheck.kind}` : ''}`
          : q.format;
      formats.set(kind, (formats.get(kind) ?? 0) + 1);
    }
    const byLevel = [1, 2, 3, 4, 5].map((d) => qs.filter((q) => q.difficulty === d).length);
    console.log(
      `${skill.id}: ${qs.length} questions, ${families.size} families, ${qs.filter(VALIDATED).length} checked by running or compiling; difficulty 1–5: ${byLevel.join('/')}`,
    );
    console.log(`  formats: ${[...formats].map(([k, n]) => `${k} ${n}`).join(', ')}`);
  }
}
const errors = issues.filter((i) => i.severity === 'error');
for (const i of issues) console.log(`${i.severity.toUpperCase()} ${i.path}: ${i.message}`);
console.log(
  `${errors.length} errors, ${issues.length - errors.length} warnings (${Math.round((Date.now() - started) / 1000)} s)`,
);
process.exit(errors.length ? 1 : 0);
