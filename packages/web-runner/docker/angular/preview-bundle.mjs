// Turns the Angular build output into one self-contained preview bundle for the
// learner's sandboxed preview frame (which cannot load files by URL): every
// chunk is bundled into a single ES module (lazy routes become inlined dynamic
// imports), and every stylesheet is concatenated.
//
//   node preview-bundle.mjs <dist/app/browser> <out.json>
//
// Output: { "script": "...", "styles": "...", "bytes": n }
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from '/opt/workspace/node_modules/esbuild/lib/main.js';

const [dir, out] = process.argv.slice(2);
const files = readdirSync(dir);
const main = files.find((f) => /^main-[A-Za-z0-9_-]+\.js$/.test(f));
if (!main) {
  console.error('preview: no main bundle in the build output');
  process.exit(1);
}
const result = await build({
  entryPoints: [join(dir, main)],
  bundle: true,
  write: false,
  format: 'esm',
  splitting: false,
  minify: true,
  legalComments: 'none',
  logLevel: 'error',
  target: 'es2022',
});
const script = result.outputFiles[0].text;
const styles = files
  .filter((f) => f.endsWith('.css'))
  .sort()
  .map((f) => readFileSync(join(dir, f), 'utf8'))
  .join('\n');
const json = JSON.stringify({ script, styles });
writeFileSync(out, json);
console.log(`preview bundle: ${Math.round(json.length / 1024)} KB`);
