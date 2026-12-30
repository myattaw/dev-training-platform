import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideFakeApi } from '../../../testing/fake-api';
import { StudyPlanReturn } from './study-plan-return';
import { TopNav } from './top-nav/top-nav';

@Component({ template: '' })
class Blank {}

describe('Back to study plan', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [TopNav],
      providers: [provideRouter([{ path: '**', component: Blank }]), provideFakeApi()],
    }).compileComponents();
    const fixture = TestBed.createComponent(TopNav);
    const router = TestBed.inject(Router);
    const go = async (url: string) => {
      await router.navigateByUrl(url);
      await fixture.whenStable();
      return (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.plan-back');
    };
    return { go, plan: TestBed.inject(StudyPlanReturn) };
  }

  it('links back from every page of an activity opened from a plan, not on the plan', async () => {
    const { go, plan } = await setup();
    expect(await go('/roles/plans/p1')).toBeNull();
    plan.remember({ id: 'p1', title: 'Contoso interview' });
    const link = await go('/skills/csharp/collections');
    expect(link?.getAttribute('href')).toBe('/roles/plans/p1');
    expect(link?.textContent).toContain('Back to study plan');
    expect(await go('/skills/csharp/collections/practice?mode=check')).not.toBeNull();
    expect(await go('/challenges/pangram/workspace')).not.toBeNull();
    expect(await go('/roles/plans/p1')).toBeNull();
    expect(await go('/skills/csharp/linq')).not.toBeNull();
  });

  it('does not appear without a plan, and ends when the learner goes elsewhere', async () => {
    const { go, plan } = await setup();
    expect(await go('/skills/csharp/collections')).toBeNull();
    await go('/roles/plans/p1');
    plan.remember({ id: 'p1', title: 'Contoso interview' });
    await go('/progress');
    expect(await go('/skills/csharp/collections')).toBeNull();
    expect(sessionStorage.length).toBe(0);
  });
});
