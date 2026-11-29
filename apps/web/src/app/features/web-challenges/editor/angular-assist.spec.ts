import { describe, expect, it } from 'vitest';
import { exportIndex, importEdit, namesInScope } from './angular-imports';
import { componentMembers } from './angular-templates';

describe('Angular auto-imports', () => {
  const files = {
    'node_modules/@angular/core/index.d.ts': "export * from './types/core';\n",
    'node_modules/@angular/core/types/core.d.ts':
      "export { signal, computed, ɵinternal } from './_chunk.js';\nexport declare class Component {}\n",
    'node_modules/@angular/forms/index.d.ts': "export * from './types/forms';\n",
    'node_modules/@angular/forms/types/forms.d.ts':
      'export { FormControl, Validators as Validators };\n',
    'node_modules/rxjs/index.d.ts': "export * from './dist/types/index';\n",
    'node_modules/rxjs/dist/types/index.d.ts':
      "export { switchMap } from './internal/operators/switchMap';\n",
  };

  it('indexes the public exports of each module', () => {
    const index = exportIndex(files);
    expect(index.get('signal')).toBe('@angular/core');
    expect(index.get('Component')).toBe('@angular/core');
    expect(index.get('FormControl')).toBe('@angular/forms');
    expect(index.get('switchMap')).toBe('rxjs');
    expect(index.has('ɵinternal')).toBe(false);
  });

  it('merges into an existing import of the module', () => {
    const source =
      "// BEGIN EDITABLE: imports\nimport { Component, signal } from '@angular/core';\n// END EDITABLE: imports\n";
    expect(importEdit(source, 'computed', '@angular/core')).toEqual({
      replaceLine: 2,
      text: "import { Component, computed, signal } from '@angular/core';",
    });
  });

  it('adds a new import inside the imports region', () => {
    const source =
      "// BEGIN EDITABLE: imports\nimport { Component } from '@angular/core';\n// END EDITABLE: imports\nexport class A {}\n";
    expect(importEdit(source, 'switchMap', 'rxjs')).toEqual({
      line: 3,
      column: 1,
      text: "import { switchMap } from 'rxjs';\n",
    });
  });

  it('does not offer names already imported or declared', () => {
    const scope = namesInScope(
      "import { signal, type Signal } from '@angular/core';\nclass Cart {}\nconst total = 1;",
    );
    expect([...scope].sort()).toEqual(['Cart', 'Signal', 'signal', 'total']);
  });
});

describe('Angular template members', () => {
  it('lists the members a template can use, with signals as calls', () => {
    const members = componentMembers(`
export class Cart {
  protected readonly products = PRODUCTS;
  protected readonly lines = signal<readonly CartLine[]>([]);
  readonly total = computed(() => 0);
  private readonly secret = 1;
  constructor() {}
  add(product: Product): void {}
  protected remove(id: number) {}
  ngOnInit(): void {}
}`);
    expect(members.map((m) => [m.name, m.kind])).toEqual([
      ['products', 'field'],
      ['lines', 'signal'],
      ['total', 'signal'],
      ['add', 'method'],
      ['remove', 'method'],
    ]);
  });
});
