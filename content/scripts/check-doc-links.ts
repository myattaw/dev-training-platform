/**
 * Authoring aid, not part of the build (the build never uses the network):
 * fetches every documentation link in the lessons and reports links that do
 * not load or that land on a "not found" page.
 *
 *   npx tsx content/scripts/check-doc-links.ts [skillId ...]
 */
import { LESSONS } from '../src/lessons';

const only = process.argv.slice(2);
const links = new Map<string, string[]>();
for (const l of LESSONS) {
  if (only.length && !only.includes(l.skillId)) continue;
  for (const d of l.docs) links.set(d.url, [...(links.get(d.url) ?? []), l.skillId]);
}

const NOT_FOUND = /<title>[^<]*(not found|404|page missing)[^<]*<\/title>/i;

const titleOf = (body: string): string => /<title>([^<]*)<\/title>/i.exec(body)?.[1]?.trim() ?? '';

/** Single-page documentation sites answer unknown paths with 200 and a fallback page. */
const fallbackTitles = new Map<string, Promise<string>>();
function fallbackTitle(host: string): Promise<string> {
  let title = fallbackTitles.get(host);
  if (!title) {
    title = fetch(`https://${host}/pracstack-link-check-missing-page`, {
      signal: AbortSignal.timeout(20_000),
    })
      .then(async (r) => (r.ok ? titleOf(await r.text()) : ''))
      .catch(() => '');
    fallbackTitles.set(host, title);
  }
  return title;
}

async function check(url: string): Promise<string | undefined> {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { 'user-agent': 'pracstack-link-check' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return `HTTP ${res.status}`;
    const body = await res.text();
    if (NOT_FOUND.test(body)) return 'page title says not found';
    const fallback = await fallbackTitle(new URL(url).hostname);
    if (fallback !== '' && titleOf(body) === fallback && new URL(url).pathname !== '/')
      return `fallback page ("${fallback}"): the path does not exist`;
    return undefined;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

let bad = 0;
const urls = [...links.keys()];
for (let i = 0; i < urls.length; i += 8) {
  const batch = urls.slice(i, i + 8);
  const results = await Promise.all(batch.map(check));
  batch.forEach((url, j) => {
    const problem = results[j];
    if (problem) {
      bad++;
      console.log(`BAD  ${url}  (${problem})  in ${links.get(url)?.join(', ')}`);
    }
  });
}
console.log(`${urls.length} link(s), ${bad} problem(s)`);
process.exit(bad ? 1 : 0);
