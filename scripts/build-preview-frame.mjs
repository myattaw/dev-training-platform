// Bundles the workspace preview frame's script (apps/web/src/preview-frame/frame.ts,
// with the mock API) into apps/web/public/preview/frame.js, a classic script the
// sandboxed frame loads from PracStack's origin. Runs before `start` and `build`.
import { build } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
await build({
  entryPoints: [join(root, 'apps/web/src/preview-frame/frame.ts')],
  outfile: join(root, 'apps/web/public/preview/frame.js'),
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: true,
  legalComments: 'none',
  logLevel: 'warning',
});
console.log('Preview frame script built.');
