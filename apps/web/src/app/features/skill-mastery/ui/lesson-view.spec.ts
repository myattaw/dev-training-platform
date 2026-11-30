import { TestBed } from '@angular/core/testing';
import { FIXTURE_LESSON } from '../../../../testing/content-fixtures';
import { LessonView } from './lesson-view';
import { SkillReference } from './skill-reference';

const hostile = {
  ...FIXTURE_LESSON,
  summary: 'x',
  introduction: [
    { kind: 'paragraph' as const, text: 'Use `<img src=x onerror="alert(1)">` and <b>bold</b>.' },
    {
      kind: 'code' as const,
      code: { language: 'html' as const, source: '<script>alert(1)</script>' },
    },
  ],
  docs: [{ title: 'Docs', url: 'https://angular.dev/guide/templates' }],
};

describe('LessonView', () => {
  it('renders every section in order, with an output for checked samples', async () => {
    const fixture = TestBed.createComponent(LessonView);
    fixture.componentRef.setInput('lesson', FIXTURE_LESSON);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect([...el.querySelectorAll('h2')].map((h) => h.textContent?.trim())).toEqual([
      'Introduction',
      'Key concepts',
      'Worked examples',
      'Common mistakes',
      'API reference',
      'Official documentation',
    ]);
    expect(el.querySelector('.output')?.textContent).toContain('4');
    const link = el.querySelector<HTMLAnchorElement>('.docs a');
    expect(link?.rel).toBe('noopener noreferrer');
    expect(link?.target).toBe('_blank');
  });

  it('renders content as text: markup in a lesson never becomes elements', async () => {
    const fixture = TestBed.createComponent(LessonView);
    fixture.componentRef.setInput('lesson', hostile);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('img, script, b')).toBeNull();
    expect(el.textContent).toContain('<img src=x onerror="alert(1)">');
    expect(el.textContent).toContain('<script>alert(1)</script>');
  });
});

describe('SkillReference', () => {
  it('searches across sections', async () => {
    const many = {
      ...FIXTURE_LESSON,
      concepts: Array.from({ length: 8 }, (_, i) => ({ term: `Term ${i}`, text: `Text ${i}` })),
    };
    const fixture = TestBed.createComponent(SkillReference);
    fixture.componentRef.setInput('lesson', many);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('input[type="search"]');
    expect(input).not.toBeNull();
    input!.value = 'counting';
    input!.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(el.textContent).toContain('1 matching entry');
    expect(el.textContent).toContain('Counting items');
  });
});
