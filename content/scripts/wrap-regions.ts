/**
 * Moves an implementation's reference solution and mutants onto the editable
 * regions of its starter project (authoring tool).
 *
 *   npx tsx content/scripts/wrap-regions.ts <challenge> <framework> [--write]
 *
 * After region markers are added to a starter's editable files, the reference
 * and mutant files (whole files, written before the markers) must become "the
 * starter with only the regions changed". For each such file, the protected
 * blocks of the starter (the code between regions, markers left out) are found
 * in order in the old file; what lies between them is the region's content.
 * When a protected block is not found, the old file changed code outside the
 * regions: the regions (or the solution) must be fixed by hand, and the tool
 * says where. Without --write it only reports.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fillRegions, parseRegions } from '@pracstack/content-model';
import { readProject } from '../src/web-challenges/helpers';

const [challenge, framework, flag] = process.argv.slice(2);
if (!challenge || !framework) {
  console.error('usage: wrap-regions.ts <challenge> <framework> [--write]');
  process.exit(2);
}
const write = flag === '--write';
const base = join(
  fileURLToPath(new URL('../src/web-challenges/', import.meta.url)),
  challenge,
  framework,
);
const starter = readProject(join(base, 'starter'));

/** Region contents of `old` for a marked template, or a reason it does not fit. */
function wrap(
  template: string,
  old: string,
): { contents: Map<string, string> } | { error: string } {
  const parsed = parseRegions(template);
  if (!parsed.ok) return { error: `template: ${parsed.message}` };
  const lines = template.replace(/\r\n/g, '\n').split('\n');
  const regions = parsed.regions;
  // Protected blocks, as lines, without the marker lines.
  const blocks: string[][] = [];
  let from = 0;
  for (const r of regions) {
    blocks.push(lines.slice(from, r.startLine - 2));
    from = r.endLine + 1;
  }
  blocks.push(lines.slice(from));
  const target = old.replace(/\r\n/g, '\n').split('\n');
  const matchAt = (block: string[], at: number) => block.every((l, i) => target[at + i] === l);
  const first = blocks[0] ?? [];
  if (!matchAt(first, 0))
    return { error: `the start of the file (before region "${regions[0]?.id}") differs` };
  let cursor = first.length;
  const contents = new Map<string, string>();
  for (let i = 0; i < regions.length; i++) {
    const next = blocks[i + 1] ?? [];
    const last = i === regions.length - 1;
    let at = -1;
    if (last) {
      const candidate = target.length - next.length;
      if (candidate >= cursor && matchAt(next, candidate)) at = candidate;
    } else if (next.length === 0) {
      at = cursor;
    } else {
      for (let k = cursor; k + next.length <= target.length; k++) {
        if (matchAt(next, k)) {
          at = k;
          break;
        }
      }
    }
    if (at < 0) {
      return {
        error: `the code after region "${regions[i]?.id}" (from "${(next.find((l) => l.trim()) ?? '').trim()}") is not found in order`,
      };
    }
    const body = target.slice(cursor, at);
    // A region keeps at least one line.
    contents.set(regions[i]!.id, body.length === 0 ? '' : body.join('\n'));
    cursor = at + next.length;
  }
  return { contents };
}

let failures = 0;
const variants: [string, string][] = [['reference', join(base, 'reference')]];
for (const name of existsSync(join(base, 'mutants'))
  ? Object.keys(readProject(join(base, 'mutants'))).map((p) => p.split('/')[0]!)
  : []) {
  if (!variants.some(([v]) => v === `mutant ${name}`))
    variants.push([`mutant ${name}`, join(base, 'mutants', name)]);
}
for (const [variant, dir] of variants) {
  const files = readProject(dir);
  for (const [path, old] of Object.entries(files)) {
    const template = starter[path];
    if (template === undefined) continue;
    const parsed = parseRegions(template);
    if (!parsed.ok || parsed.regions.length === 0) continue;
    const current = parseRegions(old);
    if (current.ok && current.regions.length > 0) continue; // already on regions
    const result = wrap(template, old);
    if ('error' in result) {
      failures++;
      console.log(`✗ ${variant} ${path}: ${result.error}`);
      continue;
    }
    const text = fillRegions(template, result.contents);
    console.log(`✓ ${variant} ${path}: ${[...result.contents.keys()].join(', ')}`);
    if (write) writeFileSync(join(dir, path), text);
  }
}
process.exit(failures === 0 ? 0 : 1);
