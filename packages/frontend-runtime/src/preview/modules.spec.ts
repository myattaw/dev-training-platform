import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import { loopGuard } from '../angular/loop-guard';
import { applicationScript, installModuleRunner } from './modules';

/*
 * The preview's module runner and the loop guard the compiler adds. The
 * application script runs here with `new Function` (Node); in the frame it is
 * a classic script from a blob: URL (no eval).
 */
const g = globalThis as Record<string, unknown>;
afterEach(() => {
  delete g['__pracstackStart'];
  delete g['__pracstackLoop'];
  delete g['__pracstackVendor'];
});

const run = (script: string) => new Function(script)();

describe('module runner', () => {
  it('links relative modules, the pinned packages, and cycles like CommonJS', () => {
    g['__pracstackVendor'] = { '@angular/core': { VERSION: '22.3.0' } };
    const errors: unknown[] = [];
    installModuleRunner((e) => errors.push(e));
    run(
      applicationScript({
        entry: 'src/main.js',
        modules: {
          'src/main.js':
            'const core = require("@angular/core"); const a = require("./app/a"); globalThis.__out = [core.VERSION, a.name(), require("./app/b").fromA];',
          'src/app/a.js': 'exports.name = () => "a"; const b = require("./b");',
          'src/app/b.js': 'exports.fromA = require("./a").name();',
        },
      }),
    );
    expect(errors).toEqual([]);
    expect(g['__out']).toEqual(['22.3.0', 'a', 'a']);
    delete g['__out'];
  });

  it('says clearly when a package is not part of the pinned dependencies', () => {
    g['__pracstackVendor'] = {};
    const errors: unknown[] = [];
    installModuleRunner((e) => errors.push(e));
    run(
      applicationScript({ entry: 'src/main.js', modules: { 'src/main.js': 'require("lodash");' } }),
    );
    expect(String(errors[0])).toContain("does not include the package 'lodash'");
  });
});

describe('loop guard', () => {
  const guarded = (code: string) =>
    ts.transpileModule(code, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      transformers: { before: [loopGuard] },
    }).outputText;

  it('adds a check to every kind of loop', () => {
    const out = guarded(
      'while (a) x(); do { y(); } while (b); for (let i = 0; i < 3; i++) {} for (const v of l) {} for (const k in o) {}',
    );
    expect(out.match(/__pracstackLoop\(\)/g)).toHaveLength(5);
  });

  it('stops an endless loop once the page has not yielded for the limit', () => {
    const errors: unknown[] = [];
    installModuleRunner((e) => errors.push(e));
    const started = Date.now();
    run(
      applicationScript({
        entry: 'm.js',
        modules: { 'm.js': guarded('let n = 0; while (true) { n++; }') },
      }),
    );
    expect(String(errors[0])).toContain('A loop ran for more than 3 seconds');
    expect(Date.now() - started).toBeLessThan(10_000);
  }, 15_000);
});
