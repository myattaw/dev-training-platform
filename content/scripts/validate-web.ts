/**
 * Structural validation of web challenges (no Docker), registered or not:
 *   npx tsx content/scripts/validate-web.ts [challenge-id …]
 */
import { validateWebChallenges, type WebChallengeSource } from '@pracstack/content-model';
import { WEB_CHALLENGES } from '../src/web-challenges';

const ids = process.argv.slice(2);
const sources: WebChallengeSource[] = [];
for (const id of ids.length ? ids : WEB_CHALLENGES.map((e) => e.source.challenge.id)) {
  const known = WEB_CHALLENGES.find((e) => e.source.challenge.id === id);
  const mod = known ?? ((await import(`../src/web-challenges/${id}/challenge.ts`)) as typeof known);
  if (mod) sources.push(mod.source);
}
const issues = validateWebChallenges(sources);
for (const i of issues) console.log(`${i.severity} ${i.path}: ${i.message}`);
console.log(`${sources.length} challenges, ${issues.length} issues`);
process.exit(issues.some((i) => i.severity === 'error') ? 1 : 0);
