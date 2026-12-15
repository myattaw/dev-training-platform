import type { TrackSource } from '@pracstack/content-model';
import { agileSdlcFamilies } from './agile';
import { ciCdFamilies } from './ci-cd';
import { documentationFamilies } from './documentation';
import { fileOrganizationFamilies } from './file-organization';
import { gitWorkflowFamilies } from './git';
import { secureCodingFamilies } from './security';
import { systemsAnalysisFamilies } from './systems-analysis';
import { testPlanningFamilies } from './test-planning';
import { testingFamilies } from './testing';
import { xmlFamilies } from './xml';

/**
 * Software engineering practices: scenario questions built around realistic
 * artifacts (git output, GitHub Actions workflows and run logs, test code, user
 * stories, vulnerable code). C# snippets are compiled and run by the real C#
 * runner; everything else is reviewed by hand. See builders.ts.
 */
export const engineeringTrack: TrackSource = {
  id: 'engineering-practices',
  name: 'Engineering practices',
  category: 'enterprise',
  description:
    'Practical scenarios from day-to-day development: Git workflows, CI/CD with GitHub Actions, testing and test planning, secure coding, agile delivery, systems analysis and design, program documentation, file organization and XML.',
  topics: [
    {
      id: 'eng-version-control-delivery',
      name: 'Version control and delivery',
      description: 'Collaborate through Git and ship changes safely with automated pipelines.',
      skills: [
        {
          id: 'eng-git-workflow',
          name: 'Git workflow and code review',
          description:
            'Reading `git status` and `git log`, merge versus rebase, resolving conflicts, reverting versus resetting, cherry-pick, pull requests and branching strategies.',
          questions: gitWorkflowFamilies,
        },
        {
          id: 'eng-ci-cd',
          prerequisites: ['eng-git-workflow'],
          name: 'CI/CD with GitHub Actions',
          description:
            'Triggers, jobs and `needs`, least-privilege permissions, secrets and OIDC, environments, artifacts, caching, matrices, and release strategies such as canary and blue-green.',
          questions: ciCdFamilies,
        },
      ],
    },
    {
      id: 'eng-code-quality-security',
      name: 'Testing and secure coding',
      description: 'Write tests that catch real problems, and code that resists common attacks.',
      skills: [
        {
          id: 'eng-testing',
          name: 'Testing practices',
          description:
            'The test pyramid, Arrange-Act-Assert, test doubles, flaky tests, TDD and BDD, coverage limits and regression tests.',
          questions: testingFamilies,
        },
        {
          id: 'eng-test-planning',
          prerequisites: ['eng-testing'],
          name: 'Test plans and test execution',
          description:
            'Test plans and their scope, test cases with preconditions and expected results, traceability to requirements, entry and exit criteria, manual and user acceptance testing, defect reports, severity versus priority, and choosing regression tests.',
          questions: testPlanningFamilies,
        },
        {
          id: 'eng-secure-coding',
          name: 'Secure coding',
          description:
            'OWASP Top 10 risks in code: injection, XSS, CSRF, broken access control, secrets, vulnerable dependencies, password storage, logging, threat modeling and incident response.',
          questions: secureCodingFamilies,
        },
      ],
    },
    {
      id: 'eng-agile-delivery',
      name: 'Agile delivery and the SDLC',
      description: 'Plan, refine and improve the work as a team.',
      skills: [
        {
          id: 'eng-agile-sdlc',
          name: 'Agile practices and the SDLC',
          description:
            'Scrum events, accountabilities and commitments, Kanban flow, user stories and acceptance criteria, estimation, retrospectives, requirements, decision records and change management.',
          questions: agileSdlcFamilies,
        },
      ],
    },
    {
      id: 'eng-analysis-documentation',
      name: 'Systems analysis and documentation',
      description:
        'Turn a business need into a design, and document programs so others can run and change them.',
      skills: [
        {
          id: 'eng-systems-analysis',
          prerequisites: ['eng-agile-sdlc'],
          name: 'Systems analysis and design',
          description:
            'Feasibility and the phases of a development project, functional and non-functional requirements, use cases, context and data flow diagrams, entity-relationship models, process and interface design, and design specifications.',
          questions: systemsAnalysisFamilies,
        },
        {
          id: 'eng-documentation',
          prerequisites: ['eng-agile-sdlc'],
          name: 'Program documentation',
          description:
            'Comments that explain why, API documentation comments, README files, runbooks and operating procedures, change logs and release notes, design specifications and user guides, and writing for the audience.',
          questions: documentationFamilies,
        },
      ],
    },
    {
      id: 'eng-files-data-formats',
      name: 'Files and data formats',
      description: 'Organize, read and exchange data in files.',
      skills: [
        {
          id: 'eng-file-organization',
          name: 'File organization and access methods',
          description:
            'Records, fields and fixed versus variable length, sequential, indexed and direct (hashed) organization, B-tree indexes, CSV and fixed-width files, buffering, locking and safe file updates.',
          questions: fileOrganizationFamilies,
        },
        {
          id: 'eng-xml',
          name: 'XML',
          description:
            'Well-formed versus valid documents, elements, attributes and escaping, namespaces, XSD schemas, XPath, XSLT, XML in SQL Server, and secure parsing (XXE).',
          questions: xmlFamilies,
        },
      ],
    },
  ],
};
