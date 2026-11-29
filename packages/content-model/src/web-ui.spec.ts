import { describe, expect, it } from 'vitest';
import {
  checkExpectation,
  gradeUiTest,
  mockApiFor,
  type MockApiSpec,
  toUiScenario,
  type UiWebTest,
  validateUiTest,
} from './web-ui';

const spec: MockApiSpec = {
  basePath: '/api',
  latencyMs: 50,
  collections: [{ name: 'products', items: [{ id: 1, name: 'Lamp' }] }],
};

const test: UiWebTest = {
  kind: 'ui',
  id: 'adds',
  category: 'cart',
  description: 'Adding shows the line',
  api: {
    collections: { products: [] },
    behaviors: [{ path: '/api/products', status: 500, times: 1 }],
  },
  steps: [
    {
      do: { click: { role: 'button', name: 'Add Lamp to cart' } },
      expect: [
        { text: { testId: 'subtotal' }, equals: '$24.00' },
        { texts: { role: 'listitem' }, someMatch: ['Lamp\\s*×\\s*1'] },
        { requests: true, where: { method: 'POST', body: { id: 1 } }, times: 1 },
      ],
    },
  ],
};

describe('UI tests', () => {
  it('sends the probe actions and observations, never expected values', () => {
    const scenario = toUiScenario(test, spec);
    const json = JSON.stringify(scenario);
    expect(json).not.toContain('$24.00');
    expect(json).not.toContain('someMatch');
    expect(JSON.stringify(scenario.steps)).not.toContain('times');
    expect(scenario.steps[0]?.observe).toEqual([
      { text: { testId: 'subtotal' } },
      { texts: { role: 'listitem' } },
      { requests: true },
    ]);
    // The test's mock API changes are applied (fresh data, an error first).
    expect(scenario.api.collections[0]?.items).toEqual([]);
    expect(scenario.api.behaviors?.[0]?.status).toBe(500);
    expect(mockApiFor(spec, { ...test, api: {} }).collections[0]?.items).toHaveLength(1);
  });

  it('grades observations on the trusted side', () => {
    const pass = gradeUiTest(test, {
      observations: [
        [
          '$24.00',
          ['Lamp × 1  $24.00'],
          [{ method: 'POST', path: '/api/cart', query: {}, body: { id: 1 } }],
        ],
      ],
      pageErrors: [],
    });
    expect(pass.passed).toBe(true);
    const fail = gradeUiTest(test, {
      observations: [['$0.00', [], []]],
      pageErrors: [],
    });
    expect(fail.passed).toBe(false);
    expect(fail.steps[0]?.message).toContain('$0.00');
    const notFound = gradeUiTest(test, {
      observations: [],
      failedStep: {
        index: 0,
        message: 'Could not find the button "Add Lamp to cart" on the page.',
      },
      pageErrors: [],
    });
    expect(notFound.steps[0]?.message).toMatch(/Could not find/);
    expect(gradeUiTest(test, undefined).passed).toBe(false);
  });

  it('judges each kind of observation', () => {
    expect(checkExpectation({ count: { role: 'row' }, equals: 3 }, 3)).toBeUndefined();
    expect(checkExpectation({ count: { role: 'row' }, equals: 3 }, 2)).toMatch(/Expected 3/);
    expect(checkExpectation({ visible: { text: 'Empty' }, equals: false }, false)).toBeUndefined();
    expect(
      checkExpectation({ text: { testId: 'x' }, contains: 'total' }, 'TOTAL: 3'),
    ).toBeUndefined();
    expect(checkExpectation({ text: { testId: 'x' }, equals: 'a' }, null)).toMatch(/Nothing/);
    expect(
      checkExpectation({ texts: { role: 'listitem' }, inOrder: ['b', 'a'] }, ['a', 'b']),
    ).toMatch(/Item 1/);
    expect(
      checkExpectation({ requests: true, where: { query: { q: 'ad' }, aborted: true }, times: 1 }, [
        { method: 'GET', path: '/api/people', query: { q: 'ad' }, aborted: true },
      ]),
    ).toBeUndefined();
    expect(
      checkExpectation({ requests: true, where: { headers: { authorization: null } }, times: 1 }, [
        { method: 'GET', path: '/api/health', query: {}, headers: { authorization: 'Bearer t' } },
      ]),
    ).toMatch(/Expected 1/);
    expect(checkExpectation({ pageErrors: true }, ['TypeError: x'])).toMatch(/errors/);
  });

  it('rejects malformed tests', () => {
    const errors: string[] = [];
    validateUiTest('t', { ...test, steps: [{ do: { click: { role: 'Button!' } } }] }, (_, m) =>
      errors.push(m),
    );
    expect(errors).toEqual(['invalid role', 'a UI test needs at least one expectation']);
  });
});
