import { beforeAll, describe, expect, it } from 'vitest';
import { angularProject } from '../testing/projects';
import { AngularProjectCompiler } from './compiler';
import { nodeEnvironment } from './node-environment';

describe('AngularProjectCompiler (real ngtsc over memory)', () => {
  let compiler: AngularProjectCompiler;
  const cart = angularProject('shopping-cart');

  beforeAll(() => {
    compiler = new AngularProjectCompiler(nodeEnvironment());
  });

  it('compiles the Shopping Cart reference to CommonJS modules', () => {
    const result = compiler.compile(cart.reference);
    expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.entry).toBe('src/main.js');
    expect(Object.keys(result.modules)).toEqual(
      expect.arrayContaining(['src/main.js', 'src/app/app.js', 'src/app/cart/cart.js']),
    );
    // AOT output: the template is compiled into the component definition.
    expect(result.modules['src/app/cart/cart.js']).toContain('ɵɵdefineComponent');
    expect(result.modules['src/app/cart/cart.js']).toContain('require("@angular/core")');
    expect(result.styles.length).toBeGreaterThan(0);
  }, 120_000);

  it('compiles the starter (it builds; the tasks are incomplete, not broken)', () => {
    const result = compiler.compile(cart.starter);
    expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(result.ok).toBe(true);
  }, 60_000);

  it('reports a TypeScript error with its file and line', () => {
    const files = { ...cart.reference };
    files['src/app/cart/cart.ts'] = (files['src/app/cart/cart.ts'] ?? '').replace(
      /computed\(/,
      'computedd(',
    );
    const result = compiler.compile(files);
    expect(result.ok).toBe(false);
    const error = result.diagnostics.find((d) => d.code === 'TS2552' || d.code === 'TS2304');
    expect(error?.file).toBe('src/app/cart/cart.ts');
    expect(error?.line).toBeGreaterThan(0);
  }, 60_000);

  it('reports template errors in the .html file (strict templates)', () => {
    const files = { ...cart.reference };
    files['src/app/cart/cart.html'] =
      `${files['src/app/cart/cart.html'] ?? ''}\n<p>{{ notAMember() }}</p>\n`;
    const result = compiler.compile(files);
    expect(result.ok).toBe(false);
    const error = result.diagnostics.find((d) => d.file === 'src/app/cart/cart.html');
    expect(error?.code).toBe('TS2339');
    expect(error?.message).toContain('notAMember');
    expect(error?.line).toBe((files['src/app/cart/cart.html'] ?? '').split('\n').length - 1);
  }, 60_000);

  it('resolves cross-file imports and rejects a wrong one', () => {
    const files = { ...cart.reference };
    files['src/app/cart/cart.ts'] = (files['src/app/cart/cart.ts'] ?? '').replace(
      "'../catalog/product'",
      "'../catalog/prodct'",
    );
    const result = compiler.compile(files);
    const error = result.diagnostics.find((d) => d.code === 'TS2307');
    expect(error?.file).toBe('src/app/cart/cart.ts');
  }, 60_000);

  it('recovers after a failed build (warm, reusing the previous program)', () => {
    const result = compiler.compile(cart.reference);
    expect(result.ok).toBe(true);
    expect(result.timings.analyzeMs).toBeLessThan(30_000);
  }, 60_000);
});
