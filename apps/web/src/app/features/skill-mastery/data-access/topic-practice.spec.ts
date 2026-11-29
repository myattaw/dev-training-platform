import type { TaxonomyTerm, WebChallengeSummary } from '@pracstack/content-model';
import { describe, expect, it } from 'vitest';
import { topicPractice } from './topic-practice';

const web = (id: string, prerequisiteSkills: string[]): WebChallengeSummary => ({
  id,
  version: 1,
  title: id,
  summary: '',
  difficulty: 'easy',
  category: 'frontend',
  estimatedMinutes: 30,
  access: 'free',
  competencies: [],
  stack: 'frontend',
  frameworks: ['angular'],
  comingSoon: [],
  prerequisiteSkills,
});
const term = (id: string, tracks: string[], practice: TaxonomyTerm['practice']): TaxonomyTerm =>
  ({ id, label: id, category: 'framework', aliases: [], practice, tracks }) as TaxonomyTerm;

describe('topicPractice', () => {
  const terms = [
    term(
      'angular',
      ['angular'],
      [
        { kind: 'skill', skillId: 'ng-signals' },
        { kind: 'web-challenge', challengeId: 'employee-directory', framework: 'angular' },
        { kind: 'challenge', challengeId: 'pangram', language: 'typescript' },
      ],
    ),
    term(
      'forms',
      ['angular'],
      [
        { kind: 'skill', skillId: 'ng-reactive-forms' },
        { kind: 'web-challenge', challengeId: 'registration', framework: 'angular' },
      ],
    ),
    // Another technology's term never counts.
    term(
      'java',
      ['java'],
      [
        { kind: 'skill', skillId: 'ng-signals' },
        { kind: 'challenge', challengeId: 'java-only', language: 'java' },
      ],
    ),
  ];
  const webChallenges = [
    web('shopping-cart', ['angular/ng-signals', 'angular/ng-for-track']),
    web('registration', ['angular/ng-reactive-forms']),
  ];

  it('puts challenges that name the topic’s skills first, then the taxonomy’s', () => {
    expect(topicPractice('angular', ['ng-signals'], { terms, webChallenges })).toEqual([
      { kind: 'web-challenge', challengeId: 'shopping-cart', framework: 'angular' },
      { kind: 'web-challenge', challengeId: 'employee-directory', framework: 'angular' },
      { kind: 'challenge', challengeId: 'pangram', language: 'typescript' },
    ]);
  });

  it('finds nothing for a topic without links, and never repeats an assignment', () => {
    expect(topicPractice('angular', ['ng-testing'], { terms, webChallenges })).toEqual([]);
    const forms = topicPractice('angular', ['ng-reactive-forms'], { terms, webChallenges });
    expect(forms).toEqual([
      { kind: 'web-challenge', challengeId: 'registration', framework: 'angular' },
    ]);
  });
});
