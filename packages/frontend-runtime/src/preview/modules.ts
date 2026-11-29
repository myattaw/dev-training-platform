/**
 * Links and runs a browser-compiled application in the preview frame: the
 * learner's CommonJS modules (from the compiler worker) and the pinned
 * framework bundle (vendor.ts, loaded first as a classic script, which
 * registers each package entry point in `globalThis.__pracstackVendor`).
 *
 * Runs only inside the sandboxed preview frame. The modules become one classic
 * script (a blob: URL, which the frame's CSP allows): no eval. This is plumbing,
 * not a security boundary: everything here runs in the frame's opaque origin.
 */

export interface CompiledApplication {
  readonly modules: Readonly<Record<string, string>>;
  readonly entry: string;
}

type ModuleFactory = (
  require: (id: string) => unknown,
  module: { exports: unknown },
  exports: unknown,
) => void;

interface Registry {
  readonly vendor: Readonly<Record<string, unknown>>;
  readonly factories: Readonly<Record<string, ModuleFactory>>;
}

/** The one script that defines every module and starts the entry module. */
export function applicationScript(app: CompiledApplication): string {
  const defs = Object.entries(app.modules)
    .map(([id, code]) => `${JSON.stringify(id)}: function (require, module, exports) {\n${code}\n}`)
    .join(',\n');
  return `globalThis.__pracstackStart({\n${defs}\n}, ${JSON.stringify(app.entry)});\n`;
}

function dirname(id: string): string {
  const i = id.lastIndexOf('/');
  return i < 0 ? '' : id.slice(0, i);
}

function resolveRelative(from: string, spec: string): string {
  const parts = dirname(from).split('/').filter(Boolean);
  for (const part of spec.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return parts.join('/');
}

/** How long the page may run without yielding before a loop is stopped. */
export const LOOP_LIMIT_MS = 3000;

/**
 * Installs `__pracstackStart`, called by the application script, and
 * `__pracstackLoop`, the check the compiler adds to every loop of the
 * learner's code (../angular/loop-guard.ts): it throws when the page has not
 * yielded to the event loop for LOOP_LIMIT_MS.
 */
export function installModuleRunner(onError: (error: unknown) => void): void {
  const g = globalThis as {
    __pracstackVendor?: Readonly<Record<string, unknown>>;
    __pracstackStart?: (factories: Record<string, ModuleFactory>, entry: string) => void;
    __pracstackLoop?: () => void;
  };
  let lastYield = performance.now();
  setInterval(() => (lastYield = performance.now()), 100);
  let calls = 0;
  g.__pracstackLoop = () => {
    if ((++calls & 1023) !== 0) return;
    if (performance.now() - lastYield > LOOP_LIMIT_MS) {
      // lastYield stays: other loops in the same blocked task stop at once.
      throw new Error(
        `A loop ran for more than ${LOOP_LIMIT_MS / 1000} seconds without stopping, so the preview stopped it. Check the loop's condition.`,
      );
    }
  };
  g.__pracstackStart = (factories, entry) => {
    const registry: Registry = { vendor: g.__pracstackVendor ?? {}, factories };
    const cache = new Map<string, { exports: unknown }>();
    const load = (id: string): unknown => {
      const cached = cache.get(id);
      if (cached) return cached.exports;
      const factory = registry.factories[id];
      if (!factory) throw new Error(`Cannot find module '${id}'.`);
      const module = { exports: {} as unknown };
      cache.set(id, module);
      factory(requireFrom(id), module, module.exports);
      return module.exports;
    };
    const requireFrom =
      (from: string) =>
      (spec: string): unknown => {
        if (spec.startsWith('./') || spec.startsWith('../')) {
          const base = resolveRelative(from, spec);
          for (const candidate of [base, `${base}.js`, `${base}/index.js`]) {
            if (candidate in registry.factories) return load(candidate);
          }
          throw new Error(
            `Cannot find module '${spec}' (imported by ${from.replace(/\.js$/, '.ts')}).`,
          );
        }
        if (spec in registry.vendor) return registry.vendor[spec];
        throw new Error(
          `The preview does not include the package '${spec}'. Only the project's pinned dependencies are available.`,
        );
      };
    try {
      load(entry);
    } catch (err) {
      onError(err);
    }
  };
}
