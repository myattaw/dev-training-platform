import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ProgressResponse } from '@pracstack/api-contracts';
import { provideTestContent } from '../../../../../testing/content-fixtures';
import { FakeApiClient, provideFakeApi } from '../../../../../testing/fake-api';
import { TechnologyOverview } from './technology-overview';

async function setup(
  api: FakeApiClient,
  technologyId = 'typescript',
  inputs: { topic?: string; view?: string } = {},
) {
  await TestBed.configureTestingModule({
    imports: [TechnologyOverview],
    providers: [provideRouter([]), provideTestContent(), provideFakeApi(api)],
  }).compileComponents();
  const fixture = TestBed.createComponent(TechnologyOverview);
  fixture.componentRef.setInput('technologyId', technologyId);
  if (inputs.topic) fixture.componentRef.setInput('topic', inputs.topic);
  if (inputs.view) fixture.componentRef.setInput('view', inputs.view);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

const progress: ProgressResponse = {
  technologyId: 'typescript',
  sqlComingSoon: [],
  skills: [
    { skillId: 'primitives', score: 100, tier: 5, mastered: true, attempts: 20 },
    { skillId: 'unions', score: 42, tier: 3, mastered: false, attempts: 6 },
  ],
};
const squash = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim();
const rowsOf = (el: HTMLElement) =>
  [...el.querySelectorAll('tbody tr')].map((tr) => ({
    name: tr.querySelector('.name a')?.textContent?.trim(),
    score: tr.querySelector('[role="meter"]')?.getAttribute('aria-valuenow'),
    status: tr.querySelector('app-skill-status')?.textContent?.trim(),
    action: tr.querySelector('.action a:not(.lesson-link)')?.textContent?.trim().split(/\s+/)[0],
  }));

describe('TechnologyOverview', () => {
  it('draws the roadmap: topics in stages, with each topic’s mastery', async () => {
    const el = await setup(new FakeApiClient().on('GET /skill-mastery/progress', () => progress));
    const stages = [...el.querySelectorAll('.graph .stage')].map((s) => ({
      name: squash(s.querySelector('.stage-name')),
      topics: [...s.querySelectorAll('.node .name')].map((n) => n.textContent?.trim()),
    }));
    // Narrowing builds on Basics (typeof narrowing builds on Union types).
    expect(stages).toEqual([
      { name: '1 Foundations', topics: ['Basics'] },
      { name: '2 Applying it', topics: ['Narrowing'] },
    ]);
    const basics = el.querySelector('.graph [data-topic="basics"]');
    expect(squash(basics?.querySelector('.count'))).toBe('1/2 mastered');
    expect(basics?.classList).toContain('in-progress');
    expect(el.textContent).toContain('1 of 3 skills mastered');
  });

  it('opens on the recommended topic and lists only its skills', async () => {
    const el = await setup(new FakeApiClient().on('GET /skill-mastery/progress', () => progress));
    // Union types is in progress: its topic (Basics) is selected and marked "Next".
    expect(el.querySelector('#selected-topic')?.textContent?.trim()).toBe('Basics');
    expect(el.querySelector('.graph [data-topic="basics"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(squash(el.querySelector('.graph .next .next-flag'))).toBe('Next');
    expect(rowsOf(el)).toEqual([
      { name: 'Primitive types', score: '100', status: 'Mastered', action: 'Continue' },
      { name: 'Union types', score: '42', status: 'In progress', action: 'Continue' },
    ]);
    expect(squash(el.querySelector('[data-testid="topic-lessons"]'))).toBe('1 of 2 skills');
    expect(el.querySelector('tbody tr .lesson-link')?.getAttribute('href')).toBe(
      '/primitives/lesson',
    );
    expect(squash(el.querySelector('.topic-facts'))).toContain('Leads to Narrowing');
    const next = el.querySelector('.next');
    expect(next?.querySelector('.next-label')?.textContent?.trim()).toBe('Continue');
    expect(squash(next)).toContain('mastery 42');
    expect(next?.querySelector('a.btn')?.getAttribute('href')).toBe('/unions/practice');
  });

  it('shows the topic in the URL, with what it builds on', async () => {
    const el = await setup(
      new FakeApiClient().on('GET /skill-mastery/progress', () => progress),
      'typescript',
      { topic: 'narrowing' },
    );
    expect(el.querySelector('#selected-topic')?.textContent?.trim()).toBe('Narrowing');
    expect(rowsOf(el).map((r) => r.name)).toEqual(['typeof narrowing']);
    expect(squash(el.querySelector('.topic-facts'))).toContain('Builds on Basics');
    const rows = el.querySelectorAll('tbody tr');
    expect(squash(rows[0]?.querySelector('.skill-meta'))).toBe(
      '5 questions · Builds on Union types',
    );
  });

  it('lists every skill in the All skills view, with tiers for skills in progress', async () => {
    const el = await setup(
      new FakeApiClient().on('GET /skill-mastery/progress', () => progress),
      'typescript',
      { view: 'all' },
    );
    const topics = [...el.querySelectorAll('app-panel h2')].map((h) => h.textContent?.trim());
    expect(topics).toEqual(['Basics', 'Narrowing']);
    expect(el.querySelector('app-learning-roadmap')).toBeNull();
    expect(rowsOf(el)).toHaveLength(3);
    const rows = el.querySelectorAll('tbody tr');
    expect(rows[1]?.querySelector('.tier-name')?.textContent?.trim()).toBe('Intermediate');
    expect(rows[0]?.querySelector('.tier-name')).toBeNull();
  });

  it('still shows the roadmap and skills when progress cannot be loaded, with a warning', async () => {
    const el = await setup(new FakeApiClient());
    expect(el.querySelectorAll('.graph .node')).toHaveLength(2);
    expect(el.querySelector('.next')).toBeNull();
    // Without progress, the first topic is selected.
    expect(el.querySelector('#selected-topic')?.textContent?.trim()).toBe('Basics');
    expect(el.querySelector('app-alert')?.textContent).toContain(
      'Your progress could not be loaded',
    );
  });

  it('says query writing is coming soon for SQL dialects this server cannot run', async () => {
    const el = await setup(
      new FakeApiClient().on('GET /skill-mastery/progress', () => ({
        ...progress,
        sqlComingSoon: ['SQL Server'],
      })),
    );
    const note = el.querySelector('.sql-coming-soon');
    expect(note?.textContent).toContain('Coming soon');
    expect(note?.textContent).toContain('run them on a real SQL Server database');
  });

  it('shows not found for an unknown technology', async () => {
    const el = await setup(new FakeApiClient(), 'cobol');
    expect(el.textContent).toContain('Technology not found');
  });
});
