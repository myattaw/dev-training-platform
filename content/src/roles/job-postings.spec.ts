import {
  type ActivityLookup,
  analyzeJobDescription,
  buildStudyPlan,
  describeActivity,
  inferFocus,
  type JobAnalysis,
  type LanguageId,
  type PlanSettings,
  planRequirements,
} from '@pracstack/content-model';
import { CHALLENGES } from '../challenges';
import { SCENARIOS } from '../scenarios';
import { TRACKS } from '../skill-mastery';
import { ROLES } from './roles';
import { describe, expect, it } from 'vitest';
import {
  ASSOCIATE_ENGINEER_POSTING,
  AWS_CLOUD_DEVELOPER_POSTING,
  ENTERPRISE_DOTNET_POSTING,
  JAVA_BACKEND_POSTING,
  ORACLE_PLSQL_DEVELOPER_POSTING,
  POWER_PLATFORM_POSTING,
  PROGRAMMER_ANALYST_POSTING,
  SQL_SERVER_DEVELOPER_POSTING,
  SQL_SERVER_POWER_PLATFORM_POSTING,
} from './fixtures/job-postings';
import { TAXONOMY } from './taxonomy';

/*
 * The analyzer on realistic postings with the real taxonomy. Several postings
 * of different kinds, so the rules are not tuned to a single one.
 */

const analyze = (text: string) => analyzeJobDescription(text, TAXONOMY);
const term = (a: JobAnalysis, id: string) => a.terms.find((t) => t.term.id === id);
const levelOf = (a: JobAnalysis, id: string) => term(a, id)?.requirement;

describe('enterprise C#/.NET posting (regression fixture)', () => {
  const a = analyze(ENTERPRISE_DOTNET_POSTING);

  it('finds the explicitly required technologies as required', () => {
    for (const id of [
      'csharp',
      'dotnet-framework',
      'aspnet-mvc',
      'aspnet',
      'sql-server',
      'ssis',
      'ssrs',
      'sql',
    ])
      expect(levelOf(a, id), id).toBe('required');
  });

  it('keeps preferred qualifications preferred, not mandatory', () => {
    for (const id of ['microservices', 'apis', 'bdd', 'tdd'])
      expect(levelOf(a, id), id).toBe('preferred');
  });

  it('recognizes testing, debugging, documentation, maintenance and design as responsibilities', () => {
    for (const id of [
      'software-testing',
      'debugging',
      'technical-documentation',
      'application-maintenance',
      'requirements-gathering',
      'software-design',
      'design-walkthroughs',
    ])
      expect(levelOf(a, id), id).toBe('responsibility');
  });

  it('detects the other competencies: agile, security, CI/CD, OS facilities, files, structured programming, SDLC, systems analysis', () => {
    for (const id of [
      'agile',
      'security',
      'cicd',
      'os-fundamentals',
      'file-organization',
      'structured-programming',
      'sdlc',
      'systems-analysis',
    ])
      expect(levelOf(a, id), id).toBe('required');
  });

  it('treats Azure and AWS as examples of cloud familiarity, not two mandatory platforms', () => {
    expect(levelOf(a, 'cloud')).toBe('familiarity');
    expect(levelOf(a, 'azure')).toBe('alternative');
    expect(levelOf(a, 'aws')).toBe('alternative');
    expect(a.alternatives).toContainEqual(
      expect.objectContaining({
        kind: 'examples',
        termIds: ['azure', 'aws'],
        parentTermId: 'cloud',
      }),
    );
  });

  it('treats ADO and GitHub as examples of source control', () => {
    expect(levelOf(a, 'git')).toBe('required');
    expect(levelOf(a, 'azure-devops')).toBe('alternative');
  });

  it('keeps legacy and modern .NET distinct, and MVC and ASP.NET ambiguous', () => {
    expect(term(a, 'dotnet')).toBeUndefined();
    expect(term(a, 'aspnet-core')).toBeUndefined();
    expect(term(a, 'dotnet-framework')).toMatchObject({ coverage: 'related', ambiguous: false });
    expect(term(a, 'aspnet-mvc')).toMatchObject({ ambiguous: true, coverage: 'related' });
    expect(term(a, 'aspnet')).toMatchObject({ ambiguous: true, coverage: 'partial' });
  });

  it('reflects SSIS and SSRS as knowledge practice only, with what is not covered', () => {
    for (const id of ['ssis', 'ssrs']) {
      expect(term(a, id)?.coverage, id).toBe('conceptual');
      expect(term(a, id)?.term.gap?.notCovered, id).toMatch(/not practiced/);
    }
  });

  it('separates degrees, eligibility and communication from technical requirements', () => {
    expect(a.qualifications.map((q) => q.kind).sort()).toEqual([
      'communication',
      'education',
      'eligibility',
    ]);
    expect(a.experience).toEqual([expect.objectContaining({ minYears: 3 })]);
  });
});

describe('other postings', () => {
  it('associate engineer: one of several languages and frameworks; familiarity and nice-to-haves', () => {
    const a = analyze(ASSOCIATE_ENGINEER_POSTING);
    expect(a.alternatives.map((g) => [g.kind, g.level, g.termIds])).toEqual([
      ['or', 'required', ['java', 'python', 'javascript', 'typescript']],
      ['or', 'preferred', ['spring', 'angular', 'nodejs']],
    ]);
    expect(levelOf(a, 'git')).toBe('familiarity');
    expect(levelOf(a, 'unit-testing')).toBe('familiarity');
    expect(levelOf(a, 'docker')).toBe('familiarity');
    expect(levelOf(a, 'oop')).toBe('required');
  });

  it('Java backend: requirements, preferred cloud, and responsibilities', () => {
    const a = analyze(JAVA_BACKEND_POSTING);
    for (const id of ['java', 'sql', 'postgresql', 'docker', 'kubernetes', 'cicd'])
      expect(levelOf(a, id), id).toBe('required');
    for (const id of [
      'rest',
      'microservices',
      'integration-testing',
      'code-review',
      'troubleshooting',
      'production-support',
    ])
      expect(levelOf(a, id), id).toBe('responsibility');
    expect(levelOf(a, 'aws')).toBe('preferred');
    expect(term(a, 'csharp')).toBeUndefined();
  });

  it('Power Platform: the platform and Dynamics are required; C# or JavaScript is a preferred alternative', () => {
    const a = analyze(POWER_PLATFORM_POSTING);
    expect(levelOf(a, 'power-platform')).toBe('required');
    expect(levelOf(a, 'dynamics-365')).toBe('required');
    expect(levelOf(a, 'alm')).toBe('required');
    expect(levelOf(a, 'power-apps')).toBe('responsibility');
    expect(a.alternatives).toContainEqual(
      expect.objectContaining({ termIds: ['csharp', 'javascript'], level: 'preferred' }),
    );
  });

  it('SQL Server developer: T-SQL, SSIS and SSRS required; Power BI familiarity; ADF a plus', () => {
    const a = analyze(SQL_SERVER_DEVELOPER_POSTING);
    for (const id of ['sql-server', 'ssis', 'ssrs', 'data-modeling'])
      expect(levelOf(a, id), id).toBe('required');
    for (const id of [
      'stored-procedures',
      'data-integration',
      'report-development',
      'troubleshooting',
    ])
      expect(levelOf(a, id), id).toBe('responsibility');
    expect(levelOf(a, 'power-bi')).toBe('familiarity');
    expect(levelOf(a, 'azure-data-factory')).toBe('preferred');
  });

  it('Oracle developer: PL/SQL is found and practiced on the PL/SQL track', () => {
    const a = analyze(ORACLE_PLSQL_DEVELOPER_POSTING);
    expect(levelOf(a, 'plsql')).toBe('required');
    expect(levelOf(a, 'oracle')).toBe('required');
    expect(term(a, 'stored-procedures')).toBeDefined();
    const plsql = TAXONOMY.find((t) => t.id === 'plsql');
    expect(plsql?.tracks).toEqual(['oracle-plsql']);
    // Every PL/SQL skill it recommends exists in the catalog.
    const skillIds = new Set(
      TRACKS.flatMap((t) => t.topics.flatMap((topic) => topic.skills.map((s) => s.id))),
    );
    for (const ref of plsql?.practice ?? [])
      if (ref.kind === 'skill') expect(skillIds.has(ref.skillId), ref.skillId).toBe(true);
  });

  it('AWS cloud developer: TypeScript or Python; monitoring is a responsibility, partly covered', () => {
    const a = analyze(AWS_CLOUD_DEVELOPER_POSTING);
    expect(levelOf(a, 'aws')).toBe('required');
    expect(a.alternatives).toContainEqual(
      expect.objectContaining({ kind: 'or', termIds: ['typescript', 'python'], level: 'required' }),
    );
    expect(term(a, 'monitoring')).toMatchObject({
      requirement: 'responsibility',
      coverage: 'partial',
    });
    expect(levelOf(a, 'docker')).toBe('preferred');
  });
});

describe('false positives', () => {
  it('does not read ordinary words as technologies', () => {
    const a = analyze(
      `About us
We react quickly to customer needs and rest easy knowing our node in the network is secure.
Our spring sale runs every year. The office has a gym and free lunch.`,
    );
    expect(a.terms.map((t) => t.term.id)).toEqual([]);
  });

  it('does not count MVC or ADO without the context that makes them .NET or Azure DevOps', () => {
    const a = analyze(
      'Experience with MVC design patterns in any language. ADO is our internal acronym.',
    );
    expect(term(a, 'aspnet-mvc')).toBeUndefined();
    expect(term(a, 'azure-devops')).toBeUndefined();
  });
});

describe('study plan for the enterprise posting (real content)', () => {
  const skillIds = new Set(
    TRACKS.flatMap((t) => t.topics.flatMap((x) => x.skills.map((s) => s.id))),
  );
  const challenges = new Map(CHALLENGES.map((c) => [c.source.challenge.id, c.source.challenge]));
  const scenarios = new Map(SCENARIOS.map((s) => [s.id, s]));
  const lookup: ActivityLookup = {
    hasSkill: (id) => skillIds.has(id),
    challenge: (id) => {
      const c = challenges.get(id);
      return c
        ? {
            category: c.category,
            difficulty: c.difficulty,
            languages: Object.keys(c.languages) as LanguageId[],
          }
        : undefined;
    },
    scenario: (id) => scenarios.get(id),
  };
  const analysis = analyze(ENTERPRISE_DOTNET_POSTING);
  const requirements = planRequirements(analysis, TAXONOMY);
  const plan = (settings: PlanSettings) =>
    buildStudyPlan({
      requirements,
      taxonomy: TAXONOMY,
      settings,
      today: '2026-03-02',
      describe: (ref) => describeActivity(ref, lookup),
    });

  it('gives the required technologies high priority, and only one of Azure or AWS', () => {
    const byId = new Map(requirements.map((r) => [r.termId, r]));
    for (const id of [
      'csharp',
      'dotnet-framework',
      'aspnet-mvc',
      'aspnet',
      'sql-server',
      'ssis',
      'ssrs',
    ])
      expect(byId.get(id)?.priority, id).toBe('high');
    for (const id of ['microservices', 'apis', 'bdd', 'tdd'])
      expect(byId.get(id)?.priority, id).toBe('medium');
    expect([byId.has('azure'), byId.has('aws')].filter(Boolean)).toHaveLength(1);
  });

  it('a 7-day plan at 2 hours a day stays within 14 hours', () => {
    const p = plan({ format: 'enterprise', interviewDate: '2026-03-09', dailyMinutes: 120 });
    expect(p.days).toHaveLength(7);
    expect(p.plannedMinutes).toBeLessThanOrEqual(14 * 60);
    for (const d of p.days) expect(d.minutes, d.date).toBeLessThanOrEqual(120);
  });

  it('does not let general algorithm challenges dominate an enterprise plan', () => {
    const p = plan({ format: 'enterprise', interviewDate: '2026-03-09', dailyMinutes: 120 });
    const scheduled = p.days.flatMap((d) => d.items);
    const firstTen = scheduled.slice(0, 10);
    // At most one short algorithm challenge, used to fill the end of a day.
    expect(firstTen.filter((i) => i.style === 'algorithm').length).toBeLessThanOrEqual(1);
    expect(scheduled.some((i) => i.style === 'enterprise')).toBe(true);
    const keys = scheduled.map((i) => i.key);
    for (const k of ['challenge:reverse-string:csharp', 'challenge:balanced-brackets:csharp']) {
      const at = keys.indexOf(k);
      if (at >= 0)
        expect(at, k).toBeGreaterThan(keys.indexOf('challenge:transaction-batch:csharp'));
    }
  });

  it('keeps unsupported requirements visible as external study', () => {
    const p = plan({ format: 'enterprise' });
    const keys = p.path.map((i) => i.key);
    for (const id of [
      'dotnet-framework',
      'aspnet-mvc',
      'os-fundamentals',
      'technical-documentation',
    ])
      expect(keys, id).toContain(`external:${id}`);
    // Systems analysis and file organization now have their own practice.
    for (const key of ['skill:eng-systems-analysis', 'skill:eng-file-organization'])
      expect(keys, key).toContain(key);
    expect(keys).not.toContain('external:systems-analysis');
    const mvc = p.path.find((i) => i.key === 'external:aspnet-mvc');
    expect(mvc?.resources?.[0]?.url).toMatch(/^https:\/\/learn\.microsoft\.com\//);
  });

  it('links only to content that exists', () => {
    const p = plan({ format: 'enterprise' });
    for (const item of p.path) {
      if (!item.ref) continue;
      expect(describeActivity(item.ref, lookup), item.key).toBeDefined();
    }
  });

  it('schedules algorithm practice early for a live coding interview', () => {
    const p = plan({ format: 'live-coding' });
    const firstAlgorithm = p.path.findIndex((i) => i.style === 'algorithm');
    expect(firstAlgorithm).toBeGreaterThanOrEqual(0);
    expect(firstAlgorithm).toBeLessThan(8);
  });

  it('infers an enterprise or .NET focus, labeled as an inference', () => {
    const focus = inferFocus(requirements, ROLES);
    expect(focus?.matchedTermIds.length).toBeGreaterThanOrEqual(2);
    expect([
      'enterprise-application-developer',
      'programmer-analyst',
      'dotnet-backend-developer',
      'sql-server-database-developer',
      'csharp-dotnet-developer',
    ]).toContain(focus?.role.id);
  });
});

describe('public-sector programmer analyst posting (knowledge statements, preferences)', () => {
  const a = analyze(PROGRAMMER_ANALYST_POSTING);

  it('finds every knowledge statement PracStack can practice, as required', () => {
    for (const id of [
      'os-fundamentals',
      'file-organization',
      'technical-documentation',
      'structured-programming',
      'sdlc',
      'systems-analysis',
      'software-testing',
      'debugging',
      'application-maintenance',
    ])
      expect(levelOf(a, id), id).toBe('required');
  });

  it('keeps RHEL database administration and ODBC preferred', () => {
    for (const id of ['rhel', 'database-administration', 'odbc'])
      expect(levelOf(a, id), id).toBe('preferred');
    expect(term(a, 'linux')).toBeUndefined();
  });

  it('has direct practice for every detected term', () => {
    for (const t of a.terms) expect(t.term.practice.length, t.term.id).toBeGreaterThan(0);
  });

  it('lists communication as a qualification, not practice', () => {
    expect(a.qualifications.map((q) => q.kind)).toContain('communication');
  });

  it('infers the Programmer Analyst role', () => {
    const focus = inferFocus(planRequirements(a, TAXONOMY), ROLES);
    expect(focus?.role.id).toBe('programmer-analyst');
  });
});

describe('SQL Server and Power Platform posting', () => {
  const a = analyze(SQL_SERVER_POWER_PLATFORM_POSTING);

  it('finds SQL Server, SSIS, job scheduling, stored procedures, IIS and test plans as required', () => {
    for (const id of [
      'sql-server',
      'ssis',
      'job-scheduling',
      'stored-procedures',
      'iis',
      'test-planning',
      'power-platform',
    ])
      expect(levelOf(a, id), id).toBe('required');
  });

  it('finds GitHub, XML and Microsoft 365 as familiarity', () => {
    for (const id of ['git', 'xml', 'microsoft-365'])
      expect(levelOf(a, id), id).toBe('familiarity');
  });

  it('reads "Forms" as Microsoft Forms next to Power Platform words', () => {
    expect(term(a, 'microsoft-forms')).toMatchObject({ confidence: 'low' });
    expect(term(analyze('Experience building web forms.'), 'microsoft-forms')).toBeUndefined();
  });

  it('has direct practice for every detected term', () => {
    for (const t of a.terms) expect(t.term.practice.length, t.term.id).toBeGreaterThan(0);
  });

  it('infers the SQL Server and Power Platform role', () => {
    const focus = inferFocus(planRequirements(a, TAXONOMY), ROLES);
    expect(focus?.role.id).toBe('sql-server-power-platform-developer');
  });
});
