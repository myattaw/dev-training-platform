import type { JobRole } from '@pracstack/content-model';
import { challenge, scenario, skills, webChallenge } from './activities';

/*
 * Job roles. Available roles are ordered preparation paths through content
 * that exists today. A competency with no practice yet has no activities
 * (shown as "No practice on PracStack yet"). Coming-soon roles carry only a
 * title, summary and technologies. The content build validates every
 * reference (packages/content-model/src/roles.ts).
 *
 * Enterprise Scenarios (kind: 'scenario') are not registered yet; until they
 * are, scenario steps point at the enterprise coding challenges.
 */
export const ROLES: readonly JobRole[] = [
  {
    id: 'dotnet-backend-developer',
    version: 1,
    status: 'available',
    title: '.NET Backend Developer',
    summary:
      'Server-side C# and .NET: the language, SQL Server, ASP.NET Core APIs, testing and delivery.',
    description:
      'Builds and maintains the server side of business applications in C# on .NET: domain logic, data access with SQL Server, HTTP APIs on ASP.NET Core, automated tests, security and delivery pipelines. The path starts with the C# language and SQL, then builds up to a realistic API graded over real HTTP.',
    technologies: [
      'csharp',
      'dotnet',
      'linq',
      'sql',
      'sql-server',
      'rest',
      'aspnet-core',
      'entity-framework',
      'unit-testing',
      'security',
      'cicd',
      'git',
    ],
    competencies: [
      {
        id: 'csharp-fundamentals',
        name: 'C# fundamentals',
        description:
          'Value and reference types, nullable reference types and pattern matching: the core of reading and writing modern C#.',
        activities: [
          ...skills('cs-value-reference-types', 'cs-nullable-types', 'cs-pattern-matching'),
          challenge('reverse-string', 'csharp'),
          challenge('balanced-brackets', 'csharp'),
        ],
      },
      {
        id: 'collections-linq',
        name: 'Collections and LINQ',
        description:
          'Choosing the right collection, querying it with LINQ, and knowing when a query actually runs.',
        activities: [
          ...skills('cs-collections', 'cs-linq', 'cs-linq-execution'),
          challenge('pangram', 'csharp'),
          challenge('merge-intervals', 'csharp'),
        ],
      },
      {
        id: 'object-oriented-programming',
        name: 'Object-oriented programming',
        description:
          'Classes, interfaces, records, generics and delegates: how .NET codebases are structured.',
        activities: [
          ...skills(
            'cs-oop',
            'cs-records-immutability',
            'cs-generics-methods',
            'cs-delegates-events',
          ),
          challenge('lru-cache', 'csharp'),
          challenge('undo-redo-history', 'csharp'),
        ],
      },
      {
        id: 'exceptions-async',
        name: 'Exceptions and async',
        description:
          'Exception handling, resource cleanup and async/await, which every request handler depends on.',
        activities: skills('cs-exceptions', 'cs-async'),
      },
      {
        id: 'sql-fundamentals',
        name: 'SQL fundamentals',
        description:
          'Filtering, sorting, aggregating, joining and subqueries, practiced on a real PostgreSQL database.',
        activities: skills(
          'pg-select-where',
          'pg-order-limit',
          'pg-functions-case',
          'pg-group-by',
          'pg-joins-basics',
          'pg-subqueries-basics',
        ),
      },
      {
        id: 'sql-server-tsql',
        name: 'SQL Server and T-SQL',
        description:
          'The SQL Server dialect: T-SQL querying, window functions, stored procedures and transactions.',
        activities: skills(
          'mssql-querying',
          'mssql-joins-aggregation',
          'mssql-advanced-queries',
          'mssql-programming',
          'mssql-transactions',
        ),
      },
      {
        id: 'rest-apis',
        name: 'REST APIs',
        description: 'Resource design, HTTP methods and status codes, idempotency and pagination.',
        activities: [
          ...skills('aspnet-http-rest'),
          webChallenge('employee-rest-api', 'aspnetcore'),
        ],
      },
      {
        id: 'aspnet-core',
        name: 'ASP.NET Core',
        description:
          'Minimal APIs and routing, middleware, dependency injection, validation and data access with EF Core.',
        activities: skills(
          'aspnet-minimal-apis-routing',
          'aspnet-middleware-pipeline',
          'aspnet-dependency-injection-config',
          'aspnet-validation-errors',
          'aspnet-data-access-efcore',
        ),
      },
      {
        id: 'testing',
        name: 'Automated testing',
        description: 'Unit and integration tests for .NET code, and designing code to be testable.',
        activities: skills(
          'cs-unit-testing',
          'cs-solid-di',
          'eng-testing',
          'aspnet-testing-architecture',
        ),
      },
      {
        id: 'security',
        name: 'Application security',
        description:
          'Authentication, authorization and the common web vulnerabilities (OWASP Top 10).',
        activities: [
          ...skills('aspnet-security', 'eng-secure-coding'),
          challenge('secure-customer-api', 'csharp'),
        ],
      },
      {
        id: 'ci-cd',
        name: 'CI/CD',
        description: 'Source control workflows, build pipelines and automated deployment.',
        activities: skills('eng-git-workflow', 'eng-ci-cd', 'az-devops-pipelines'),
      },
      {
        id: 'enterprise-scenario',
        name: 'Enterprise development scenario',
        description:
          'Putting it together: a realistic ASP.NET Core API for a business system, graded over real HTTP.',
        activities: [
          scenario('employee-management-api'),
          scenario('transaction-processing'),
          scenario('secure-customer-api'),
          scenario('legacy-modernization'),
        ],
      },
    ],
  },
  {
    id: 'fullstack-angular-dotnet-developer',
    version: 2,
    status: 'available',
    title: 'Full-Stack Angular + .NET Developer',
    summary: 'TypeScript and Angular in the browser, C#, ASP.NET Core and SQL on the server.',
    description:
      'Builds features end to end: Angular front ends written in TypeScript, C# services on ASP.NET Core and the SQL behind them. The path alternates between the two sides so each new concept has practice on both, then ends with the API the front end calls and how to test it.',
    technologies: [
      'typescript',
      'angular',
      'csharp',
      'dotnet',
      'sql',
      'rest',
      'aspnet-core',
      'unit-testing',
      'git',
    ],
    competencies: [
      {
        id: 'typescript',
        name: 'TypeScript',
        description:
          'The type system Angular code depends on: unions, narrowing, objects, generics.',
        activities: skills(
          'ts-primitive-types',
          'ts-union-types',
          'ts-typeof-narrowing',
          'ts-discriminated-unions',
          'ts-object-types',
          'ts-function-types',
          'ts-generics',
          'ts-utility-types',
        ),
      },
      {
        id: 'angular',
        name: 'Angular',
        description:
          'Components, templates and signals, services, forms and the HttpClient, practiced in real Angular applications.',
        activities: [
          ...skills(
            'ng-standalone-components',
            'ng-for-track',
            'ng-signals',
            'ng-component-io',
            'ng-services-inject',
            'ng-reactive-forms',
            'ng-http-client',
          ),
          webChallenge('shopping-cart', 'angular'),
          webChallenge('employee-registration-form', 'angular'),
          webChallenge('employee-directory', 'angular'),
        ],
      },
      {
        id: 'csharp',
        name: 'C# for the back end',
        description:
          'The C# needed for services: types, nullability, classes, collections, LINQ, exceptions and async.',
        activities: skills(
          'cs-value-reference-types',
          'cs-nullable-types',
          'cs-oop',
          'cs-collections',
          'cs-linq',
          'cs-exceptions',
          'cs-async',
        ),
      },
      {
        id: 'problem-solving',
        name: 'Problem solving on both sides',
        description:
          'Stateful coding challenges solved in TypeScript and in C#, graded by hidden tests.',
        activities: [
          challenge('text-cursor-buffer', 'typescript'),
          challenge('apply-edit-commands', 'typescript'),
          challenge('undo-redo-history', 'csharp'),
          challenge('lru-cache', 'csharp'),
        ],
      },
      {
        id: 'sql',
        name: 'SQL',
        description: 'Queries the back end runs: filtering, joins and aggregation.',
        activities: skills('pg-select-where', 'pg-joins-basics', 'pg-group-by'),
      },
      {
        id: 'web-apis',
        name: 'Web APIs with ASP.NET Core',
        description: 'Designing and building the HTTP API the Angular app calls.',
        activities: [
          ...skills('aspnet-http-rest', 'aspnet-minimal-apis-routing', 'aspnet-validation-errors'),
          challenge('employee-api', 'csharp'),
          webChallenge('employee-rest-api', 'aspnetcore'),
        ],
      },
      {
        id: 'testing',
        name: 'Automated testing',
        description: 'Testing practices and testable API design.',
        activities: skills('cs-unit-testing', 'eng-testing', 'aspnet-testing-architecture'),
      },
    ],
  },
  {
    id: 'junior-angular-developer',
    version: 1,
    status: 'available',
    title: 'Junior Angular Developer',
    summary:
      'The Angular a first frontend role needs: templates, signals, components, forms and HTTP.',
    description:
      'Builds features in an existing Angular application with guidance: components and templates, signal state, forms, calling an API and showing loading and error states. The path starts with TypeScript and HTML, then builds real Angular applications graded in a browser.',
    technologies: [
      'angular',
      'typescript',
      'html',
      'css',
      'angular-signals',
      'angular-forms',
      'angular-http',
      'git',
    ],
    competencies: [
      {
        id: 'typescript-html',
        name: 'TypeScript and HTML',
        description: 'The types Angular code uses, and semantic, accessible markup.',
        activities: skills(
          'ts-union-types',
          'ts-object-types',
          'ts-generics',
          'html-semantic-elements',
          'html-forms',
          'html-labels',
        ),
      },
      {
        id: 'components-templates',
        name: 'Components and templates',
        description: 'Standalone components, bindings, events and built-in control flow.',
        activities: [
          ...skills(
            'ng-app-structure',
            'ng-standalone-components',
            'ng-interpolation-binding',
            'ng-event-binding',
            'ng-if-switch',
            'ng-for-track',
          ),
          webChallenge('employee-directory', 'angular'),
        ],
      },
      {
        id: 'signals-state',
        name: 'Signals and state',
        description:
          'Writable and computed signals, immutable updates and component communication.',
        activities: [
          ...skills('ng-signals', 'ng-signal-immutability', 'ng-component-io', 'ng-model-inputs'),
          webChallenge('shopping-cart', 'angular'),
          webChallenge('task-manager', 'angular'),
        ],
      },
      {
        id: 'forms',
        name: 'Forms',
        description: 'Typed reactive forms, validators and showing errors at the right time.',
        activities: [
          ...skills('ng-reactive-forms', 'ng-validators', 'ng-form-state'),
          webChallenge('employee-registration-form', 'angular'),
        ],
      },
      {
        id: 'http',
        name: 'Calling APIs',
        description: 'Services with the HttpClient, loading and error states.',
        activities: [
          ...skills('ng-services-inject', 'ng-http-client', 'ng-http-states'),
          webChallenge('product-catalog', 'angular'),
        ],
      },
    ],
  },
  {
    id: 'frontend-developer',
    version: 1,
    status: 'available',
    title: 'Frontend Developer (Angular)',
    summary:
      'HTML, CSS and accessibility, then Angular applications with routing, forms, RxJS and tests.',
    description:
      'Owns the browser side of business applications: semantic, accessible and responsive pages, Angular components and state, routing, forms, API integration and automated tests. Every Angular step ends in a real application checked by a browser.',
    technologies: [
      'html',
      'css',
      'web-accessibility',
      'angular',
      'rxjs',
      'angular-routing',
      'angular-forms',
      'angular-testing',
      'typescript',
    ],
    competencies: [
      {
        id: 'html-css',
        name: 'HTML and CSS',
        description:
          'Document structure, forms and labels, the box model, flexbox, grid and responsive layouts.',
        activities: skills(
          'html-document-structure',
          'html-forms',
          'css-box-model',
          'css-flexbox',
          'css-grid',
          'css-responsive',
        ),
      },
      {
        id: 'accessibility',
        name: 'Accessibility',
        description: 'Accessible names, keyboard use and ARIA where it helps.',
        activities: [
          ...skills('html-labels', 'html-accessibility', 'ng-security-a11y'),
          webChallenge('reusable-data-table', 'angular'),
        ],
      },
      {
        id: 'angular-core',
        name: 'Angular components and state',
        description: 'Templates, control flow, signals and reusable components.',
        activities: [
          ...skills(
            'ng-standalone-components',
            'ng-for-track',
            'ng-signals',
            'ng-component-io',
            'ng-content-projection',
            'ng-component-design',
          ),
          webChallenge('shopping-cart', 'angular'),
          webChallenge('task-manager', 'angular'),
        ],
      },
      {
        id: 'routing-forms',
        name: 'Routing and forms',
        description: 'Routes, parameters and guards; typed forms and validation.',
        activities: [
          ...skills('ng-routes', 'ng-route-params', 'ng-reactive-forms', 'ng-validators'),
          webChallenge('employee-management-portal', 'angular'),
          webChallenge('employee-registration-form', 'angular'),
        ],
      },
      {
        id: 'data-rxjs',
        name: 'APIs and RxJS',
        description: 'HttpClient, loading and error states, and streams for search and user input.',
        activities: [
          ...skills('ng-http-client', 'ng-http-states', 'ng-rxjs-basics', 'ng-rxjs-search'),
          webChallenge('product-catalog', 'angular'),
          webChallenge('autocomplete-search', 'angular'),
        ],
      },
      {
        id: 'testing',
        name: 'Testing',
        description: 'Component and service tests with TestBed, and HTTP tests.',
        activities: skills('ng-testing-components', 'ng-testing-services', 'ng-http-testing'),
      },
    ],
  },
  {
    id: 'enterprise-angular-developer',
    version: 1,
    status: 'available',
    title: 'Enterprise Angular Developer',
    summary:
      'Large Angular applications: DI, state, interceptors, guards, performance, security and migration.',
    description:
      'Maintains and grows large Angular applications in a team: dependency injection and provider scope, shared state, HTTP interceptors and authentication, route guards, change detection and performance, security and accessibility, and migrating NgModule code to modern Angular.',
    technologies: [
      'enterprise-angular',
      'angular',
      'rxjs',
      'angular-http',
      'angular-routing',
      'angular-testing',
      'ngrx',
      'typescript',
    ],
    competencies: [
      {
        id: 'di-state',
        name: 'Dependency injection and state',
        description: 'Providers, injection tokens, injector scope and signal-based state services.',
        activities: [
          ...skills('ng-providers', 'ng-injector-scope', 'ng-state-management'),
          webChallenge('task-manager', 'angular'),
        ],
      },
      {
        id: 'http-auth',
        name: 'HTTP, interceptors and authentication',
        description: 'Interceptors for tokens, errors and loading; guards for navigation.',
        activities: [
          ...skills('ng-http-interceptors', 'ng-route-guards', 'ng-security-a11y'),
          webChallenge('http-interceptor', 'angular'),
          webChallenge('employee-management-portal', 'angular'),
        ],
      },
      {
        id: 'rxjs',
        name: 'RxJS in services',
        description: 'Flattening operators, combining streams and converting to signals.',
        activities: [
          ...skills('ng-rxjs-flattening', 'ng-rxjs-combining', 'ng-rxjs-interop'),
          webChallenge('autocomplete-search', 'angular'),
        ],
      },
      {
        id: 'performance',
        name: 'Change detection and performance',
        description: 'OnPush and zoneless change detection, deferrable views and lazy loading.',
        activities: skills('ng-change-detection', 'ng-lazy-loading', 'ng-architecture'),
      },
      {
        id: 'legacy',
        name: 'Legacy code and migration',
        description:
          'NgModules, decorator inputs and constructor injection, and moving to standalone and signals.',
        activities: skills('ng-ngmodules', 'ng-migration'),
      },
      {
        id: 'testing',
        name: 'Testing',
        description: 'Service, router and HTTP tests.',
        activities: skills('ng-testing-services', 'ng-http-testing'),
      },
    ],
  },
  {
    id: 'fullstack-angular-java-developer',
    version: 1,
    status: 'available',
    title: 'Full-Stack Angular + Java Developer',
    summary: 'Angular in the browser, Java and Spring Boot on the server.',
    description:
      'Builds features end to end on the most common enterprise stack: an Angular frontend and a Spring Boot REST API over the same contract. Each half is graded with real applications (the API over HTTP, the frontend in a browser against a mock of that API); projects that connect both are planned.',
    technologies: [
      'angular',
      'typescript',
      'java',
      'spring-boot',
      'rest',
      'angular-forms',
      'angular-routing',
      'git',
    ],
    competencies: [
      {
        id: 'angular',
        name: 'Angular',
        description: 'Components, signals, forms, routing and the HttpClient.',
        activities: [
          ...skills(
            'ng-standalone-components',
            'ng-signals',
            'ng-component-io',
            'ng-reactive-forms',
            'ng-routes',
            'ng-http-client',
          ),
          webChallenge('employee-directory', 'angular'),
          webChallenge('employee-registration-form', 'angular'),
          webChallenge('employee-management-portal', 'angular'),
        ],
      },
      {
        id: 'typescript',
        name: 'TypeScript',
        description: 'The types Angular code relies on.',
        activities: skills('ts-union-types', 'ts-object-types', 'ts-generics'),
      },
      {
        id: 'java',
        name: 'Java for the back end',
        description: 'Classes, interfaces, collections and generics.',
        activities: skills(
          'java-classes-objects',
          'java-inheritance-interfaces',
          'java-collections',
          'java-generics',
        ),
      },
      {
        id: 'spring-api',
        name: 'The Spring Boot API',
        description:
          'The REST API the Angular application calls: endpoints, validation and errors.',
        activities: [
          webChallenge('employee-rest-api', 'spring-boot'),
          webChallenge('user-registration', 'spring-boot'),
        ],
      },
    ],
  },
  {
    id: 'csharp-dotnet-developer',
    version: 1,
    status: 'available',
    title: 'C# / .NET Developer',
    summary: 'Deep, practical C#: the language features .NET work relies on, and problem solving.',
    description:
      'Writes and maintains C# code of any kind: services, tools, libraries or desktop applications. The path goes through the whole C# track in learning order, then applies it to coding challenges solved in C#, the SQL most C# work needs, and testing.',
    technologies: ['csharp', 'dotnet', 'linq', 'oop', 'data-structures', 'sql', 'unit-testing'],
    competencies: [
      {
        id: 'language-fundamentals',
        name: 'Language fundamentals',
        description: 'Value and reference types, nullability and pattern matching.',
        activities: [
          ...skills('cs-value-reference-types', 'cs-nullable-types', 'cs-pattern-matching'),
          challenge('reverse-string', 'csharp'),
        ],
      },
      {
        id: 'types-and-objects',
        name: 'Types and objects',
        description: 'Classes, interfaces, inheritance, records, structs and immutability.',
        activities: skills('cs-oop', 'cs-records-immutability'),
      },
      {
        id: 'generics-delegates',
        name: 'Generics and delegates',
        description: 'Generic methods and types, lambdas, delegates and events.',
        activities: skills('cs-generics-methods', 'cs-delegates-events'),
      },
      {
        id: 'collections-linq',
        name: 'Collections and LINQ',
        description: 'Collections, LINQ queries and deferred execution.',
        activities: [
          ...skills('cs-collections', 'cs-linq', 'cs-linq-execution'),
          challenge('pangram', 'csharp'),
          challenge('merge-intervals', 'csharp'),
        ],
      },
      {
        id: 'errors-async',
        name: 'Errors and asynchronous code',
        description: 'Exceptions, using and dispose, async and await.',
        activities: skills('cs-exceptions', 'cs-async'),
      },
      {
        id: 'problem-solving',
        name: 'Problem solving in C#',
        description: 'Stacks, caches and stateful editors, graded on the server by hidden tests.',
        activities: [
          challenge('balanced-brackets', 'csharp'),
          challenge('lru-cache', 'csharp'),
          challenge('apply-edit-commands', 'csharp'),
          challenge('text-cursor-buffer', 'csharp'),
          challenge('undo-redo-history', 'csharp'),
        ],
      },
      {
        id: 'sql-for-csharp',
        name: 'SQL for C# developers',
        description: 'The queries C# code sends: filtering, joins and aggregation.',
        activities: skills('pg-select-where', 'pg-joins-basics', 'pg-group-by'),
      },
      {
        id: 'unit-testing',
        name: 'Unit testing',
        description: 'Writing and maintaining tests for C# code, and keeping it easy to change.',
        activities: skills('cs-unit-testing', 'cs-solid-di', 'cs-refactoring', 'eng-testing'),
      },
    ],
  },
  {
    id: 'aspnet-core-backend-developer',
    version: 1,
    status: 'available',
    title: 'ASP.NET Core Backend Developer',
    summary:
      'HTTP APIs on ASP.NET Core: routing, dependency injection, data access, security and testing.',
    description:
      'Designs and builds HTTP APIs on ASP.NET Core. The path assumes working C#, then goes from HTTP and REST design through the framework (routing, middleware, dependency injection, validation), data access with EF Core and SQL Server, security and testing, and ends with two APIs graded over real HTTP.',
    technologies: [
      'aspnet-core',
      'csharp',
      'rest',
      'entity-framework',
      'sql-server',
      'unit-testing',
      'security',
    ],
    competencies: [
      {
        id: 'csharp-essentials',
        name: 'C# essentials for APIs',
        description:
          'Nullability, classes and records, LINQ and async: the C# every endpoint uses.',
        activities: skills('cs-nullable-types', 'cs-records-immutability', 'cs-linq', 'cs-async'),
      },
      {
        id: 'http-rest',
        name: 'HTTP and REST design',
        description: 'Methods, status codes, idempotency, resource design and problem details.',
        activities: skills('aspnet-http-rest'),
      },
      {
        id: 'framework',
        name: 'Routing, middleware and dependency injection',
        description: 'How a request flows through ASP.NET Core and how services are wired.',
        activities: skills(
          'aspnet-minimal-apis-routing',
          'aspnet-middleware-pipeline',
          'aspnet-dependency-injection-config',
        ),
      },
      {
        id: 'validation-errors',
        name: 'Validation and error handling',
        description: 'Rejecting bad input clearly and never leaking internals in errors.',
        activities: skills('aspnet-validation-errors'),
      },
      {
        id: 'data-access',
        name: 'Data access',
        description: 'EF Core and the SQL Server queries behind it.',
        activities: skills(
          'aspnet-data-access-efcore',
          'mssql-querying',
          'mssql-joins-aggregation',
        ),
      },
      {
        id: 'security',
        name: 'API security',
        description: 'Authentication, authorization, BOLA/IDOR and the OWASP Top 10 in code.',
        activities: [
          ...skills('aspnet-security', 'eng-secure-coding'),
          challenge('secure-customer-api', 'csharp'),
        ],
      },
      {
        id: 'testing-architecture',
        name: 'Testing and architecture',
        description: 'Unit and integration tests, and structuring an API so it stays testable.',
        activities: skills('aspnet-testing-architecture', 'eng-testing'),
      },
      {
        id: 'build-an-api',
        name: 'Build an API',
        description: 'A complete API for a business system, graded over real HTTP.',
        activities: [scenario('employee-management-api'), scenario('secure-customer-api')],
      },
    ],
  },
  {
    id: 'sql-server-database-developer',
    version: 1,
    status: 'available',
    title: 'SQL Server Database Developer',
    summary: 'T-SQL querying and programming, transactions, performance and schema design.',
    description:
      'Writes and tunes the T-SQL behind business applications: queries and reports, stored procedures, transactions under concurrency, indexes and schema design, plus the ETL, scheduling and reporting around them (SSIS, SQL Server Agent, SSRS). SSIS, Agent and SSRS are knowledge questions: packages, jobs and reports are not built on a real server.',
    technologies: ['sql-server', 'sql', 'data-modeling', 'ssis', 'sql-server-agent', 'ssrs'],
    competencies: [
      {
        id: 'querying',
        name: 'Querying data',
        description: 'Filtering, sorting, NULLs, joins and aggregation in T-SQL.',
        activities: skills('mssql-querying', 'mssql-joins-aggregation'),
      },
      {
        id: 'advanced-queries',
        name: 'Advanced queries',
        description: 'Subqueries, CTEs and window functions.',
        activities: skills('mssql-advanced-queries'),
      },
      {
        id: 'programmability',
        name: 'T-SQL programming',
        description: 'Stored procedures, functions, error handling and safe dynamic SQL.',
        activities: skills('mssql-programming'),
      },
      {
        id: 'transactions',
        name: 'Transactions and concurrency',
        description: 'Isolation levels, blocking and deadlocks.',
        activities: skills('mssql-transactions'),
      },
      {
        id: 'performance',
        name: 'Performance tuning',
        description: 'Indexes, SARGable predicates, statistics and parameter sniffing.',
        activities: [...skills('mssql-performance'), scenario('sql-performance-investigation')],
      },
      {
        id: 'design',
        name: 'Database design',
        description: 'Keys, constraints, normalization and data types.',
        activities: skills('mssql-data-modeling'),
      },
      {
        id: 'etl-reporting',
        name: 'ETL, scheduling and reporting (SSIS, Agent, SSRS)',
        description:
          'Integration Services packages, SQL Server Agent jobs and environments, and Reporting Services reports.',
        activities: skills('mssql-ssis', 'mssql-agent-jobs', 'mssql-ssrs'),
      },
    ],
  },
  {
    id: 'azure-developer',
    version: 1,
    status: 'available',
    title: 'Azure Developer',
    summary: 'Building and running .NET workloads on Microsoft Azure.',
    description:
      'Builds cloud applications on Azure with C#: secure identity and secrets, serverless functions, messaging and integration, and delivery through Azure DevOps. The path starts with the C# that cloud code depends on.',
    technologies: [
      'azure',
      'azure-functions',
      'azure-logic-apps',
      'azure-service-bus',
      'azure-devops',
      'csharp',
    ],
    competencies: [
      {
        id: 'csharp-for-cloud',
        name: 'C# for cloud code',
        description: 'Async code and failure handling, which every cloud call needs.',
        activities: skills('cs-async', 'cs-exceptions'),
      },
      {
        id: 'identity-security',
        name: 'Identity, access and secrets',
        description: 'Entra ID, RBAC, managed identities and Key Vault.',
        activities: skills('az-identity-security'),
      },
      {
        id: 'functions',
        name: 'Azure Functions',
        description: 'Triggers and bindings, retries, idempotency and hosting.',
        activities: skills('az-functions'),
      },
      {
        id: 'messaging',
        name: 'Messaging with Service Bus',
        description: 'Queues and topics, settlement, dead-lettering and idempotent consumers.',
        activities: skills('az-service-bus'),
      },
      {
        id: 'integration',
        name: 'Logic Apps and integration',
        description: 'Connectors, error handling and choosing the right integration service.',
        activities: skills('az-logic-apps-integration'),
      },
      {
        id: 'delivery',
        name: 'Delivery with Azure DevOps',
        description: 'Source control and YAML pipelines with environments and approvals.',
        activities: [
          ...skills('eng-git-workflow', 'az-devops-pipelines'),
          scenario('cicd-pipeline-failure'),
        ],
      },
    ],
  },
  {
    id: 'aws-developer',
    version: 1,
    status: 'available',
    title: 'AWS Developer',
    summary: 'Building serverless, event-driven applications on Amazon Web Services.',
    description:
      'Builds and runs applications on AWS: least-privilege IAM, Lambda functions behind API Gateway, DynamoDB data models, queues and events, and infrastructure as code delivered through CI/CD. The path starts with the TypeScript and async code most AWS samples use.',
    technologies: ['aws', 'typescript', 'cicd', 'github-actions', 'microservices'],
    competencies: [
      {
        id: 'typescript-for-cloud',
        name: 'TypeScript for cloud code',
        description: 'Types, narrowing and generics for handlers and infrastructure code.',
        activities: skills('ts-primitive-types', 'ts-union-types', 'ts-generics'),
      },
      {
        id: 'iam-security',
        name: 'IAM, access and secrets',
        description: 'Roles instead of keys, policy evaluation, least privilege and secrets.',
        activities: skills('aws-iam-security', 'eng-secure-coding'),
      },
      {
        id: 'serverless',
        name: 'Serverless with Lambda',
        description: 'Cold starts, timeouts, event sources, idempotency and observability.',
        activities: skills('aws-lambda-serverless'),
      },
      {
        id: 'apis-data',
        name: 'APIs and data',
        description: 'API Gateway, DynamoDB key design and conditional writes, and S3 access.',
        activities: skills('aws-api-data', 'aspnet-http-rest'),
      },
      {
        id: 'events',
        name: 'Queues and events',
        description: 'SQS, SNS, EventBridge and idempotent consumers.',
        activities: skills('aws-messaging-events'),
      },
      {
        id: 'delivery',
        name: 'Infrastructure as code and delivery',
        description: 'CloudFormation and CDK, safe releases, and CI/CD to AWS with OIDC.',
        activities: [...skills('aws-iac-delivery', 'eng-ci-cd'), scenario('cicd-pipeline-failure')],
      },
    ],
  },
  {
    id: 'power-platform-developer',
    version: 1,
    status: 'available',
    title: 'Power Platform Developer',
    summary: 'Apps, flows and data on the Microsoft Power Platform.',
    description:
      'Builds business solutions on the Power Platform: canvas and model-driven apps, automated flows, Dataverse data models and security, Dynamics 365 extensions, reports and the application lifecycle that moves them between environments.',
    technologies: [
      'power-platform',
      'power-apps',
      'power-automate',
      'dataverse',
      'dynamics-365',
      'power-bi',
    ],
    competencies: [
      {
        id: 'power-apps',
        name: 'Power Apps',
        description: 'Canvas and model-driven apps, Power Fx, delegation and components.',
        activities: skills('pp-power-apps'),
      },
      {
        id: 'power-automate',
        name: 'Power Automate',
        description: 'Cloud flows, expressions, error handling and approvals.',
        activities: [...skills('pp-power-automate'), scenario('leave-approval-workflow')],
      },
      {
        id: 'dataverse',
        name: 'Dataverse',
        description: 'Tables, relationships, business logic and security.',
        activities: skills('pp-dataverse'),
      },
      {
        id: 'dynamics-365',
        name: 'Extending Dynamics 365',
        description: 'Forms, business process flows, plug-ins and the Web API.',
        activities: skills('pp-dynamics-365'),
      },
      {
        id: 'reporting',
        name: 'Power BI reporting',
        description: 'Data models and DAX measures.',
        activities: skills('pp-power-bi'),
      },
      {
        id: 'alm',
        name: 'ALM and governance',
        description: 'Solutions, environments, pipelines and DLP policies.',
        activities: skills('pp-alm-governance'),
      },
    ],
  },
  {
    id: 'java-backend-developer',
    version: 1,
    status: 'available',
    title: 'Java Backend Developer',
    summary:
      'Server-side Java 21 and Spring Boot: the language, REST APIs, data access, testing and security.',
    description:
      'Builds the server side of business applications in Java with Spring Boot: domain logic, REST controllers, validation, data access with Spring Data JPA, tests and security. The path starts with modern Java, then Spring Boot concepts, then a real Spring Boot application built and graded over HTTP.',
    technologies: [
      'java',
      'spring',
      'spring-boot',
      'spring-mvc',
      'spring-data-jpa',
      'rest',
      'sql',
      'unit-testing',
      'security',
      'backend-development',
    ],
    competencies: [
      {
        id: 'java-language',
        name: 'Java language',
        description:
          'Types, equality, classes, interfaces and records: reading and writing modern Java.',
        activities: [
          ...skills(
            'java-types-operators',
            'java-equality-control-flow',
            'java-classes-objects',
            'java-inheritance-interfaces',
            'java-records-enums',
          ),
          challenge('balanced-brackets', 'java'),
        ],
      },
      {
        id: 'collections-streams',
        name: 'Collections, generics and streams',
        description:
          'Choosing collections, equals and hashCode, generics, lambdas, streams and Optional.',
        activities: [
          ...skills(
            'java-collections',
            'java-generics',
            'java-lambdas',
            'java-streams',
            'java-optional',
          ),
          challenge('merge-intervals', 'java'),
          challenge('lru-cache', 'java'),
        ],
      },
      {
        id: 'exceptions-concurrency',
        name: 'Exceptions and concurrency',
        description:
          'Checked and unchecked exceptions, try-with-resources, executors and thread safety.',
        activities: skills('java-exceptions', 'java-concurrency'),
      },
      {
        id: 'spring-boot-fundamentals',
        name: 'Spring Boot and dependency injection',
        description:
          'Application startup, beans, auto-configuration, constructor injection and configuration.',
        activities: skills(
          'sb-boot-startup',
          'sb-beans-context',
          'sb-dependency-injection',
          'sb-configuration',
        ),
      },
      {
        id: 'rest-apis',
        name: 'REST APIs with Spring MVC',
        description:
          'Controllers, status codes, ResponseEntity, DTOs, validation and consistent error responses.',
        activities: [
          ...skills(
            'sb-rest-controllers',
            'sb-http-behavior',
            'sb-dtos-validation',
            'sb-exception-handling',
          ),
          webChallenge('employee-rest-api', 'spring-boot'),
        ],
      },
      {
        id: 'data-access',
        name: 'Data access',
        description:
          'Spring Data JPA repositories, queries, pagination and transactions, plus SQL.',
        activities: [...skills('sb-data-jpa', 'sb-transactions', 'pg-joins-basics', 'pg-group-by')],
      },
      {
        id: 'testing',
        name: 'Testing',
        description: 'JUnit 5, AssertJ and Mockito; controller tests with MockMvc.',
        activities: skills('java-testing', 'sb-testing'),
      },
      {
        id: 'security',
        name: 'Security',
        description:
          'Authentication versus authorization, password hashing and endpoint access rules.',
        activities: skills('sb-security'),
      },
    ],
  },
  {
    id: 'python-backend-developer',
    version: 1,
    status: 'available',
    title: 'Python Backend Developer',
    summary:
      'Python 3 with Django and Django REST Framework: the language, the ORM, APIs and testing.',
    description:
      'Builds web backends in Python with Django and Django REST Framework: models and the ORM, views and serializers, validation, authentication and tests. The path starts with Python itself, then Django and DRF, then a real API built and graded over HTTP.',
    technologies: [
      'python',
      'django',
      'django-rest-framework',
      'rest',
      'sql',
      'unit-testing',
      'backend-development',
    ],
    competencies: [
      {
        id: 'python-language',
        name: 'Python language',
        description: 'Types, strings, collections, functions and scope, comprehensions.',
        activities: skills(
          'py-types-operators',
          'py-strings',
          'py-collections',
          'py-mutability-copying',
          'py-functions',
          'py-comprehensions',
        ),
      },
      {
        id: 'python-oop-errors',
        name: 'Classes, errors and iteration',
        description:
          'Classes and dataclasses, exceptions and context managers, generators, type hints.',
        activities: skills(
          'py-classes',
          'py-dataclasses-dunders',
          'py-exceptions',
          'py-iterators-generators',
          'py-type-hints',
        ),
      },
      {
        id: 'django-core',
        name: 'Django',
        description: 'Project structure, URL routing, views, models, the ORM and migrations.',
        activities: skills(
          'dj-fundamentals',
          'dj-url-routing',
          'dj-views',
          'dj-models',
          'dj-orm',
          'dj-migrations',
        ),
      },
      {
        id: 'drf-apis',
        name: 'APIs with Django REST Framework',
        description: 'Serializers and validation, API views, routers, pagination and permissions.',
        activities: [
          ...skills('dj-drf-serializers', 'dj-drf-views'),
          webChallenge('employee-rest-api', 'django'),
        ],
      },
      {
        id: 'data-performance',
        name: 'Data and performance',
        description:
          'Query efficiency (N+1, select_related, prefetch_related), transactions, and SQL.',
        activities: [...skills('dj-performance', 'pg-joins-basics', 'pg-group-by')],
      },
      {
        id: 'testing',
        name: 'Testing',
        description: 'unittest and Django test tools, the test client, API tests.',
        activities: skills('py-testing-debugging', 'dj-testing'),
      },
      {
        id: 'security-auth',
        name: 'Authentication and security settings',
        description: 'Users, permissions, CSRF and deployment security settings.',
        activities: skills('dj-auth', 'dj-middleware', 'dj-operations'),
      },
    ],
  },
  {
    id: 'swift-developer-fundamentals',
    version: 1,
    status: 'available',
    title: 'Swift Language Fundamentals',
    summary:
      'The Swift 6 language: optionals, value types, protocols, generics, errors, memory and concurrency. Not iOS app development.',
    description:
      'Strong Swift language fundamentals, as needed before (or alongside) learning Apple platform development. PracStack runs Swift on Linux: SwiftUI, UIKit, Xcode and the iOS SDK are not covered, so this path is not complete iOS developer preparation.',
    technologies: ['swift', 'oop', 'data-structures', 'unit-testing', 'ios'],
    competencies: [
      {
        id: 'swift-basics',
        name: 'Swift basics and optionals',
        description:
          'Constants and variables, strings, optionals and safe unwrapping, collections.',
        activities: skills(
          'swift-basics',
          'swift-strings',
          'swift-optionals',
          'swift-collections',
          'swift-control-flow',
        ),
      },
      {
        id: 'functions-closures',
        name: 'Functions and closures',
        description: 'Argument labels, inout, function types, closures and capture.',
        activities: skills('swift-functions', 'swift-closures'),
      },
      {
        id: 'types-protocols',
        name: 'Types and protocol-oriented programming',
        description:
          'Structs versus classes, enums with associated values, protocols, extensions and generics.',
        activities: skills(
          'swift-structs-classes',
          'swift-enums',
          'swift-protocols',
          'swift-generics',
        ),
      },
      {
        id: 'errors-memory-concurrency',
        name: 'Errors, memory and concurrency',
        description:
          'Throwing functions and Result, ARC and retain cycles, async/await, tasks and actors.',
        activities: skills('swift-error-handling', 'swift-memory', 'swift-concurrency'),
      },
      {
        id: 'testing-debugging',
        name: 'Testing and debugging',
        description: 'Testable design, assertions and compiler diagnostics.',
        activities: skills('swift-testing-debugging'),
      },
      {
        id: 'ios-platform',
        name: 'iOS platform (not covered)',
        description: 'SwiftUI, UIKit, Xcode and the iOS SDK are not practiced on PracStack.',
        activities: [],
      },
    ],
  },
  {
    id: 'associate-software-engineer',
    version: 1,
    status: 'available',
    title: 'Associate Software Engineer',
    summary:
      'Entry-level breadth: one language, OOP, SQL, APIs, testing, debugging, Git and agile basics.',
    description:
      'A first software engineering job asks for breadth more than depth: a solid language, object-oriented design, SQL, how web APIs work, testing and debugging, Git and the team process. Pick your language: the path uses Java, with Python and C# equivalents available in Skill Mastery.',
    technologies: [
      'java',
      'python',
      'oop',
      'sql',
      'rest',
      'unit-testing',
      'debugging',
      'git',
      'agile',
      'cloud',
    ],
    competencies: [
      {
        id: 'programming-fundamentals',
        name: 'Programming fundamentals',
        description: 'Types, control flow, collections and functions in one language.',
        activities: [
          ...skills(
            'java-types-operators',
            'java-collections',
            'py-types-operators',
            'py-collections',
          ),
          challenge('reverse-string', 'java'),
          challenge('pangram', 'java'),
        ],
      },
      {
        id: 'oop',
        name: 'Object-oriented programming',
        description: 'Classes, interfaces, inheritance versus composition.',
        activities: skills('java-classes-objects', 'java-inheritance-interfaces', 'py-classes'),
      },
      {
        id: 'sql',
        name: 'SQL',
        description: 'Selecting, joining and grouping data.',
        activities: skills('pg-joins-basics', 'pg-group-by'),
      },
      {
        id: 'apis',
        name: 'Web APIs',
        description: 'HTTP methods, status codes and a first REST API.',
        activities: [webChallenge('employee-rest-api')],
      },
      {
        id: 'testing-debugging',
        name: 'Testing and debugging',
        description: 'Unit tests, reading stack traces and fixing common bugs.',
        activities: skills('java-testing', 'py-testing-debugging'),
      },
    ],
  },
  {
    id: 'programmer-analyst',
    version: 1,
    status: 'available',
    title: 'Programmer Analyst',
    summary:
      'Classic application programming: analysis and design, structured programs, documentation, testing, operating systems, files, and databases on Red Hat Enterprise Linux.',
    description:
      'The all-round application developer that public-sector and enterprise IT shops hire: analyzes what the business needs, designs, writes, tests, debugs, documents and maintains application programs, and works close to the operating system, files and databases. This path covers the knowledge such postings list, with Linux and RHEL database administration and ODBC for the many that run on Red Hat. Business-domain knowledge, communication and teamwork come from experience, not practice here.',
    technologies: [
      'structured-programming',
      'sdlc',
      'systems-analysis',
      'technical-documentation',
      'software-testing',
      'debugging',
      'os-fundamentals',
      'file-organization',
      'linux',
      'rhel',
      'database-administration',
      'odbc',
    ],
    competencies: [
      {
        id: 'development-cycle',
        name: 'The project development cycle',
        description:
          'Every phase of a development project, what each one produces, and how agile teams run them.',
        activities: skills('eng-agile-sdlc'),
      },
      {
        id: 'systems-analysis',
        name: 'Systems analysis and design',
        description:
          'Requirements, use cases, data flow and entity-relationship models, and design specifications.',
        activities: skills('eng-systems-analysis'),
      },
      {
        id: 'structured-programming',
        name: 'Structured programming and problem solving',
        description:
          'Sequence, selection and loops applied to real problems, in the language you choose.',
        activities: [
          challenge('reverse-string'),
          challenge('balanced-brackets'),
          challenge('apply-edit-commands'),
        ],
      },
      {
        id: 'testing-debugging',
        name: 'Testing and debugging',
        description:
          'Test plans and test cases, defect reports, automated tests, and finding and fixing bugs.',
        activities: [
          ...skills('eng-test-planning', 'eng-testing'),
          webChallenge('fix-broken-task-api'),
        ],
      },
      {
        id: 'documentation',
        name: 'Program documentation',
        description:
          'Comments, READMEs, runbooks, change logs and user documentation written for their audience.',
        activities: skills('eng-documentation'),
      },
      {
        id: 'operating-system',
        name: 'Operating system facilities',
        description: 'The Linux shell, files, users and permissions, processes, services and logs.',
        activities: skills(
          'linux-shell-files',
          'linux-users-permissions',
          'linux-processes-services',
        ),
      },
      {
        id: 'file-organization',
        name: 'File organization and access',
        description:
          'Sequential, indexed and hashed files, record layouts, and the indexes databases build on them.',
        activities: skills('eng-file-organization'),
      },
      {
        id: 'rhel-databases',
        name: 'RHEL and database administration (preferred)',
        description:
          'Administering Red Hat Enterprise Linux, running database servers on it, and connecting applications through ODBC.',
        activities: skills('linux-rhel-admin', 'linux-rhel-database-admin', 'linux-odbc'),
      },
      {
        id: 'version-control',
        name: 'Working in a project team',
        description: 'Sharing and reviewing code through Git and pull requests.',
        activities: skills('eng-git-workflow'),
      },
    ],
  },
  {
    id: 'sql-server-power-platform-developer',
    version: 1,
    status: 'available',
    title: 'SQL Server and Power Platform Application Developer',
    summary:
      'SQL Server with SSIS and Agent jobs, IIS-hosted web applications, Power Automate, Power BI and Microsoft 365, with test plans and GitHub.',
    description:
      'Supports and extends the business applications of a Microsoft shop: writes ad-hoc queries and analyzes stored procedures, runs SSIS packages on SQL Server Agent schedules across environments, installs and configures web applications on IIS, automates processes with Power Automate, Forms and SharePoint, reports with Power BI, and plans and runs the tests. Working with end users, training and customer relationships are part of such roles and come from experience, not practice here.',
    technologies: [
      'sql-server',
      'stored-procedures',
      'ssis',
      'sql-server-agent',
      'iis',
      'power-platform',
      'power-automate',
      'power-bi',
      'microsoft-forms',
      'microsoft-365',
      'test-planning',
      'git',
      'xml',
    ],
    competencies: [
      {
        id: 'sql-querying',
        name: 'SQL Server querying',
        description: 'Ad-hoc queries: filtering, joins, aggregation, CTEs and window functions.',
        activities: skills('mssql-querying', 'mssql-joins-aggregation', 'mssql-advanced-queries'),
      },
      {
        id: 'stored-procedures',
        name: 'Stored procedures and functions',
        description:
          'Reading and analyzing stored procedures and functions, error handling and transactions.',
        activities: skills('mssql-programming', 'mssql-transactions'),
      },
      {
        id: 'ssis-scheduling',
        name: 'SSIS, job scheduling and environments',
        description:
          'Integration Services packages, SQL Server Agent jobs and schedules, and environments from development to production.',
        activities: skills('mssql-ssis', 'mssql-agent-jobs'),
      },
      {
        id: 'iis-web-apps',
        name: 'Web applications on IIS',
        description:
          'Installing and configuring IIS sites and application pools, and the Microsoft web stack they host.',
        activities: [
          ...skills('aspnet-iis-hosting', 'aspnet-http-rest'),
          webChallenge('employee-rest-api', 'aspnetcore'),
        ],
      },
      {
        id: 'power-platform',
        name: 'Power Automate and Power BI',
        description: 'Cloud flows, and data models and DAX for reports.',
        activities: skills('pp-power-automate', 'pp-power-bi'),
      },
      {
        id: 'microsoft-365',
        name: 'Forms, SharePoint and Microsoft 365',
        description: 'Microsoft Forms, SharePoint lists, Teams and Outlook in apps and flows.',
        activities: skills('pp-m365-integration'),
      },
      {
        id: 'testing',
        name: 'Test plans and testing methods',
        description: 'Writing and executing test plans and test cases, and reporting defects.',
        activities: skills('eng-test-planning', 'eng-testing'),
      },
      {
        id: 'github-xml',
        name: 'GitHub and XML',
        description: 'Git and pull requests on GitHub, and reading and querying XML.',
        activities: skills('eng-git-workflow', 'eng-xml'),
      },
    ],
  },
  {
    id: 'enterprise-application-developer',
    version: 1,
    status: 'coming-soon',
    title: 'Enterprise Application Developer',
    summary:
      'Changing large business systems safely: integration, messaging and the delivery process.',
    technologies: [
      'csharp',
      'dotnet',
      'microservices',
      'azure-service-bus',
      'sdlc',
      'requirements-gathering',
    ],
  },
  {
    id: 'power-platform-solution-architect',
    version: 1,
    status: 'coming-soon',
    title: 'Power Platform Solution Architect',
    summary: 'Designing Power Platform and Dynamics 365 solutions from business requirements.',
    technologies: [
      'power-platform',
      'dataverse',
      'dynamics-365',
      'power-bi',
      'requirements-gathering',
      'systems-analysis',
    ],
  },
];
