import type { WebChallengeSource, WebReferenceTopic } from '@pracstack/content-model';
import {
  challengeDir,
  http,
  implementation,
  json,
  readMutants,
  test,
  type Mutant,
} from '../helpers';
import { ASPNET_TOPICS } from '../references/aspnetcore';
import { HTTP_TOPICS } from '../references/http';
import { SPRING_TOPICS } from '../references/spring-boot';

/**
 * Dependency Injection Troubleshooting: a quote and notification service whose
 * container wiring is broken. The starter builds and starts, but one endpoint
 * fails with 500 (a missing registration), quotes leak lines between requests
 * (a stateful service with the wrong lifetime, captured by a singleton), and
 * the wrong discount policy is injected (two candidates, the wrong one wins).
 * ASP.NET Core and Spring Boot only: Django has no dependency injection
 * container, so this challenge is specific to those frameworks.
 */
const dir = challengeDir(import.meta.url);

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [
  HTTP_TOPICS.ok,
  HTTP_TOPICS.created,
  HTTP_TOPICS.badRequest,
  HTTP_TOPICS.serverError,
];
const JAVA = 'src/main/java/com/pracstack/quotes';
const SENDER = `${JAVA}/notifications/EmailNotificationSender.java`;
const BUILDER = `${JAVA}/pricing/QuoteBuilder.java`;
const SERVICE = `${JAVA}/pricing/QuoteService.java`;
const PILOT = `${JAVA}/pricing/PilotNoDiscountPolicy.java`;
const VOLUME = `${JAVA}/pricing/VolumeDiscountPolicy.java`;

const quote = (lines: readonly { sku: string; quantity: number }[]) => ({ lines });

export const source: WebChallengeSource = {
  challenge: {
    id: 'dependency-injection-troubleshooting',
    version: 2,
    title: 'Dependency Injection Troubleshooting',
    summary:
      'Fix the container wiring of a quote service: a missing registration, a stateful service with the wrong lifetime, and the wrong implementation injected.',
    difficulty: 'medium',
    category: 'architecture',
    estimatedMinutes: 40,
    access: 'free',
    competencies: ['dependency-injection', 'debugging', 'backend-development'],
    prerequisiteSkills: [],
    objectives: [
      'Diagnose a 500 caused by a service that was never registered with the container.',
      'Choose service lifetimes so per-request state is never shared between requests.',
      'Recognize a captive dependency: a long-lived service holding a shorter-lived one.',
      'Control which implementation is injected when several candidates exist.',
    ],
    learning: {
      primary: [
        'Registering a missing service so the container can resolve it.',
        'Choosing lifetimes (scopes) so per-request state is never shared.',
        'Avoiding a captive dependency: a singleton holding a shorter-lived service.',
        'Choosing which implementation is injected when several exist.',
      ],
      supporting: [
        'Reading the container error in the application output.',
        'Spring: ObjectProvider for a new instance per call; ASP.NET Core: AddScoped / AddSingleton / AddTransient.',
      ],
      provided: [
        'Controllers, request validation, the product catalog and the outbox.',
        'The pricing rules (volume and pilot policies) and the quote builder logic.',
        'ASP.NET Core: QuoteService and QuoteBuilder (only the registrations change).',
        'Project setup, dependencies and application startup.',
      ],
      extensions: ['Keyed services and conditional beans are not part of this assignment.'],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'The sales team uses an internal service to price quotes and notify customers. After a refactoring of the application wiring, support received three tickets: sending a notification always fails with 500 Internal Server Error, a second quote sometimes contains the lines of earlier quotes, and large orders no longer get the volume discount. The controllers, the catalog and the outbox are correct and read-only. The bugs are in how services are registered with the dependency injection container and in the classes that the container builds.',
      },
      { kind: 'heading', text: 'Requirements' },
      {
        kind: 'list',
        items: [
          '`GET /api/health` returns 200 with `{ "status": "ok" }` (already works).',
          '`POST /api/quotes` with `{ "lines": [{ "sku", "quantity" }] }` returns 200 with `lines` (each with `sku`, `quantity`, `unitPriceCents`, `lineTotalCents`), `subtotalCents`, `discountCents` and `totalCents`. Every quote contains only the lines of its own request.',
          'Unknown products, a missing or empty `lines` array, or a quantity outside 1–999 return 400 with `{ "errors": { "lines": [...] } }` (already implemented by the controller).',
          'The volume discount applies: 10% off when the subtotal is at least 10000 cents, rounded down to a whole cent; otherwise the discount is 0. `totalCents` is `subtotalCents - discountCents`. The pilot policy, which never discounts, must not be used.',
          '`POST /api/notifications` with `{ "recipient", "message" }` sends the notification by email and returns 201 with `id`, `channel` (`email`), `recipient` and `message`. A blank `recipient` or `message` returns 400 with `{ "errors": { ... } }`.',
          '`GET /api/notifications` lists every notification sent.',
          'Prices (cents): `PEN-01` 250, `NB-A5` 899, `DESK-LAMP` 4599, `CHAIR-ERG` 18900.',
        ],
      },
      { kind: 'heading', text: 'Where to look' },
      {
        kind: 'paragraph',
        text: 'In ASP.NET Core, every application service is registered in `Composition/ServiceRegistration.cs`: the three bugs are all fixed in its editable region, and the service classes are read-only. In Spring Boot, beans are discovered from their stereotype annotations (`@Component`, `@Service`), their scope and `@Primary`: you edit the annotation lines of the bean classes and how `QuoteService` gets its builder. The Tasks tab lists each fix and opens the right place. The controllers are read-only.',
      },
      {
        kind: 'list',
        items: [
          'Each quote is priced by a fresh, empty builder: two requests never share lines, however many quotes are sent.',
          'Exactly one discount policy is injected into the quote service: the volume policy. The pilot policy class stays in the project.',
          'If the container cannot decide or cannot resolve a service, the application or the request fails with a message in the Output tab (`Send requests` or `Run tests` show it): read it first.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Several tests send quotes one after another, so state that survives from one request to the next is detected. Visible tests show their requests and expectations; hidden tests report only their category. JSON is compared by value: property order does not matter.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/health',
        summary: 'Health check (already works).',
        responses: ['200 OK with { "status": "ok" }'],
      },
      {
        method: 'POST',
        path: '/api/quotes',
        summary: 'Price a quote.',
        exampleBody: JSON.stringify(
          quote([
            { sku: 'NB-A5', quantity: 2 },
            { sku: 'PEN-01', quantity: 3 },
          ]),
          null,
          2,
        ),
        responses: [
          '200 OK with the priced quote',
          '400 Bad Request with { "errors": { "lines": [...] } }',
        ],
      },
      {
        method: 'POST',
        path: '/api/notifications',
        summary: 'Send a notification by email.',
        exampleBody: JSON.stringify(
          { recipient: 'buyer@example.com', message: 'Your quote is ready.' },
          null,
          2,
        ),
        responses: [
          '201 Created with the notification',
          '400 Bad Request with { "errors": { ... } }',
        ],
      },
      {
        method: 'GET',
        path: '/api/notifications',
        summary: 'Every notification sent.',
        responses: ['200 OK with an array of notifications'],
      },
    ],
    hints: [
      'Read the application output after a failing request: the container names the service it could not resolve.',
      'A service that keeps per-request state must be created per request (scoped in ASP.NET Core, prototype or request scope in Spring), and nothing longer-lived may hold on to it.',
      'Changing the stateful class alone is not enough if a singleton received one instance at startup: the singleton keeps that instance. In Spring, ask an `ObjectProvider` for a new instance per call.',
      'With two registrations of the same interface, ASP.NET Core injects the last one. In Spring, `@Primary` or `@Qualifier` decides between candidates.',
    ],
    visibleTests: [
      test('health', 'reading', 'The health check returns HTTP 200 with status ok', [
        http.get('/api/health', { status: 200, json: [json.equals('status', 'ok')] }),
      ]),
      test(
        'prices-a-quote',
        'pricing',
        'Pricing a small quote returns its lines and totals, without discount',
        [
          http.post(
            '/api/quotes',
            quote([
              { sku: 'NB-A5', quantity: 2 },
              { sku: 'PEN-01', quantity: 3 },
            ]),
            {
              status: 200,
              json: [
                json.equals('lines.length', 2),
                json.contains('lines', {
                  sku: 'NB-A5',
                  quantity: 2,
                  unitPriceCents: 899,
                  lineTotalCents: 1798,
                }),
                json.contains('lines', { sku: 'PEN-01', quantity: 3, lineTotalCents: 750 }),
                json.equals('subtotalCents', 2548),
                json.equals('discountCents', 0),
                json.equals('totalCents', 2548),
              ],
            },
          ),
        ],
      ),
      test(
        'quotes-are-independent',
        'pricing',
        'Two quotes in a row each contain only their own lines',
        [
          http.post('/api/quotes', quote([{ sku: 'NB-A5', quantity: 1 }]), {
            status: 200,
            json: [json.equals('lines.length', 1)],
          }),
          http.post('/api/quotes', quote([{ sku: 'DESK-LAMP', quantity: 2 }]), {
            status: 200,
            json: [
              json.equals('lines.length', 1),
              json.notContains('lines', { sku: 'NB-A5' }),
              json.equals('subtotalCents', 9198),
            ],
          }),
        ],
      ),
      test('volume-discount', 'pricing', 'A large order gets the 10% volume discount', [
        http.post('/api/quotes', quote([{ sku: 'CHAIR-ERG', quantity: 1 }]), {
          status: 200,
          json: [
            json.equals('lines.length', 1),
            json.equals('subtotalCents', 18900),
            json.equals('discountCents', 1890),
            json.equals('totalCents', 17010),
          ],
        }),
      ]),
      test(
        'sends-notification',
        'notifications',
        'Sending a notification returns HTTP 201 with the email channel',
        [
          http.post(
            '/api/notifications',
            { recipient: 'buyer@example.com', message: 'Your quote is ready.' },
            {
              status: 201,
              json: [
                json.type('id', 'number'),
                json.equals('channel', 'email'),
                json.equals('recipient', 'buyer@example.com'),
                json.equals('message', 'Your quote is ready.'),
              ],
            },
          ),
        ],
      ),
    ],
  },
  hiddenTests: [
    test('repeated-quote-is-stable', 'state-leak', 'returns the same quote for the same request', [
      http.post('/api/quotes', quote([{ sku: 'DESK-LAMP', quantity: 1 }]), {
        status: 200,
        json: [json.equals('lines.length', 1), json.equals('subtotalCents', 4599)],
      }),
      http.post('/api/quotes', quote([{ sku: 'DESK-LAMP', quantity: 1 }]), {
        status: 200,
        json: [
          json.equals('lines.length', 1),
          json.equals('subtotalCents', 4599),
          json.equals('totalCents', 4599),
        ],
      }),
    ]),
    test(
      'quotes-do-not-share-lines',
      'state-leak',
      'never includes lines from an earlier request',
      [
        http.post('/api/quotes', quote([{ sku: 'NB-A5', quantity: 1 }]), {
          status: 200,
          json: [json.equals('lines.length', 1)],
        }),
        http.post('/api/quotes', quote([{ sku: 'PEN-01', quantity: 2 }]), {
          status: 200,
          json: [
            json.equals('lines.length', 1),
            json.notContains('lines', { sku: 'NB-A5' }),
            json.equals('subtotalCents', 500),
          ],
        }),
      ],
    ),
    test(
      'discount-threshold',
      'wrong-implementation',
      'starts the discount at exactly 10000 cents',
      [
        http.post('/api/quotes', quote([{ sku: 'PEN-01', quantity: 40 }]), {
          status: 200,
          json: [
            json.equals('subtotalCents', 10000),
            json.equals('discountCents', 1000),
            json.equals('totalCents', 9000),
          ],
        }),
        http.post('/api/quotes', quote([{ sku: 'PEN-01', quantity: 39 }]), {
          status: 200,
          json: [json.equals('subtotalCents', 9750), json.equals('discountCents', 0)],
        }),
      ],
    ),
    test('discount-rounding', 'wrong-implementation', 'rounds the discount down to a whole cent', [
      http.post('/api/quotes', quote([{ sku: 'DESK-LAMP', quantity: 3 }]), {
        status: 200,
        json: [
          json.equals('subtotalCents', 13797),
          json.equals('discountCents', 1379),
          json.equals('totalCents', 12418),
        ],
      }),
    ]),
    test(
      'notification-is-recorded',
      'dependency-resolution',
      'records a sent notification in the outbox',
      [
        http.post(
          '/api/notifications',
          { recipient: '  procurement@example.org ', message: 'Quote 2 was updated.' },
          {
            status: 201,
            json: [
              json.equals('recipient', 'procurement@example.org'),
              json.equals('channel', 'email'),
            ],
            capture: { id: 'id' },
          },
        ),
        http.get('/api/notifications', {
          status: 200,
          json: [
            json.contains('', {
              recipient: 'procurement@example.org',
              channel: 'email',
              message: 'Quote 2 was updated.',
            }),
          ],
        }),
      ],
    ),
    test('notification-validation', 'validation', 'rejects a notification without a recipient', [
      http.post(
        '/api/notifications',
        { recipient: '   ', message: 'Hello' },
        { status: 400, json: [json.exists('errors.recipient')] },
      ),
      http.get('/api/notifications', {
        status: 200,
        json: [json.notContains('', { message: 'Hello' })],
      }),
    ]),
    test('quote-validation', 'validation', 'rejects unknown products and invalid quantities', [
      http.post('/api/quotes', quote([{ sku: 'SOFA-XL', quantity: 1 }]), {
        status: 400,
        json: [json.exists('errors.lines')],
      }),
      http.post('/api/quotes', quote([{ sku: 'PEN-01', quantity: 0 }]), {
        status: 400,
        json: [json.exists('errors.lines')],
      }),
      http.post('/api/quotes', { lines: [] }, { status: 400, json: [json.exists('errors.lines')] }),
      http.post('/api/quotes', quote([{ sku: 'NB-A5', quantity: 1 }]), {
        status: 200,
        json: [json.equals('lines.length', 1), json.equals('subtotalCents', 899)],
      }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'aspnetcore',
      status: 'available',
      runtime: '.NET 10 · ASP.NET Core 10 (controllers)',
      database: 'in-memory',
      editable: ['Composition/ServiceRegistration.cs'],
      configuration: ['QuoteApi.csproj', 'Program.cs'],
      entryFile: 'Composition/ServiceRegistration.cs',
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'register-sender',
            title: 'Register the notification sender',
            description:
              '`POST /api/notifications` fails with 500: the controller asks the container for an `INotificationSender` that was never registered. Register the email channel.',
            file: 'Composition/ServiceRegistration.cs',
            region: 'registrations',
            acceptance: [
              '`POST /api/notifications` returns 201 with `channel` `email`.',
              'The notification is listed by `GET /api/notifications`.',
            ],
            concepts: ['Service registration', 'Resolving an interface to an implementation'],
            hints: [
              'Send a notification and read the application output: the container names the service it cannot resolve.',
              '`services.AddSingleton<TService, TImplementation>()` maps an interface to a class. `EmailNotificationSender` implements `INotificationSender` and only needs the (singleton) outbox.',
              '`services.AddSingleton<INotificationSender, EmailNotificationSender>();`',
            ],
            references: ['aspnet-dependency-injection', 'project-quote-services'],
            verifiedBy: ['sends-notification', 'hidden:dependency-resolution'],
          },
          {
            id: 'own-builder',
            title: 'Give each quote its own builder',
            description:
              '`QuoteBuilder` keeps the lines of one quote. Make sure every request prices its quote with a new builder, even though `QuoteService` depends on it.',
            file: 'Composition/ServiceRegistration.cs',
            region: 'registrations',
            acceptance: [
              'Sending the same quote twice returns the same lines and totals.',
              'A quote never contains lines from an earlier request.',
            ],
            concepts: ['Service lifetimes', 'Captive dependencies'],
            hints: [
              'A service can only be as short-lived as the longest-lived service that holds it: look at the lifetime of the service that receives the builder.',
              'Scoped services live for one request; a singleton is created once and keeps whatever it received in its constructor, scoped or not.',
              'Keep `QuoteBuilder` scoped and register `QuoteService` with `AddScoped` instead of `AddSingleton`.',
            ],
            references: ['aspnet-dependency-injection', 'project-quote-services'],
            verifiedBy: ['prices-a-quote', 'quotes-are-independent', 'hidden:state-leak'],
          },
          {
            id: 'volume-discount',
            title: 'Inject the volume discount',
            description:
              'Two classes are registered as `IDiscountPolicy`. Make the quote service get the volume policy; the pilot policy is not part of the current rules.',
            file: 'Composition/ServiceRegistration.cs',
            region: 'registrations',
            acceptance: [
              'A subtotal of 10000 cents or more gets 10% off, rounded down.',
              'A subtotal below 10000 cents gets no discount.',
            ],
            concepts: ['Multiple registrations of one service type'],
            hints: [
              'When one interface is registered several times, a constructor that asks for just one receives a particular one of them: which?',
              'ASP.NET Core injects the LAST registration for a single `IDiscountPolicy` parameter.',
              'Remove the `PilotNoDiscountPolicy` registration so `VolumeDiscountPolicy` is the only (and therefore the last) one.',
            ],
            references: ['aspnet-dependency-injection', 'project-quote-services'],
            verifiedBy: ['volume-discount', 'hidden:wrong-implementation'],
          },
        ],
        references: [
          ASPNET_TOPICS.dependencyInjection,
          {
            id: 'project-quote-services',
            title: 'The quote services (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`QuoteService(QuoteBuilder builder, IDiscountPolicy discounts)` prices a quote with the builder it receives. `QuoteBuilder` collects the lines of one quote (it keeps state). `VolumeDiscountPolicy` is the current rule; `PilotNoDiscountPolicy` never discounts. `EmailNotificationSender(Outbox outbox)` implements `INotificationSender`. Program.cs registers `ProductCatalog` and `Outbox` as singletons.',
            signatures: [
              'sealed class QuoteService(QuoteBuilder builder, IDiscountPolicy discounts)',
              'sealed class QuoteBuilder',
              'class VolumeDiscountPolicy : IDiscountPolicy',
              'class PilotNoDiscountPolicy : IDiscountPolicy',
              'sealed class EmailNotificationSender(Outbox outbox) : INotificationSender',
            ],
          },
          ...HTTP_REFERENCES,
        ],
      },
    }),
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC)',
      database: 'in-memory',
      editable: [
        'src/main/java/com/pracstack/quotes/pricing/QuoteService.java',
        'src/main/java/com/pracstack/quotes/pricing/QuoteBuilder.java',
        'src/main/java/com/pracstack/quotes/pricing/VolumeDiscountPolicy.java',
        'src/main/java/com/pracstack/quotes/pricing/PilotNoDiscountPolicy.java',
        'src/main/java/com/pracstack/quotes/notifications/EmailNotificationSender.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/quotes/QuotesApplication.java',
      ],
      entryFile: 'src/main/java/com/pracstack/quotes/pricing/QuoteService.java',
      spring: { mainClass: 'com.pracstack.quotes.QuotesApplication', librarySet: 'core' },
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'register-sender',
            title: 'Register the notification sender',
            description:
              '`POST /api/notifications` fails with 500: no bean implements `NotificationSender`. Make `EmailNotificationSender` a Spring bean.',
            file: SENDER,
            region: 'sender-annotations',
            acceptance: [
              '`POST /api/notifications` returns 201 with `channel` `email`.',
              'The notification is listed by `GET /api/notifications`.',
            ],
            concepts: ['Component scanning', 'Stereotype annotations'],
            hints: [
              'Read the application output after a failing request (or at startup): Spring names the type it found no bean for.',
              'Spring only creates beans for classes annotated with a stereotype such as `@Component` or `@Service` (in packages below the application class).',
              'Annotate the class with `@Service` (and import `org.springframework.stereotype.Service`).',
            ],
            references: ['spring-constructor-injection', 'project-quote-beans'],
            verifiedBy: ['sends-notification', 'hidden:dependency-resolution'],
          },
          {
            id: 'builder-scope',
            title: 'Make the builder one per quote',
            description:
              '`QuoteBuilder` keeps the lines of one quote, but as a default (singleton) bean the whole application shares one. Give it a scope that creates a new instance whenever one is requested.',
            file: BUILDER,
            region: 'builder-scope',
            acceptance: [
              'Each time the container is asked for a `QuoteBuilder`, it creates a new one.',
            ],
            concepts: ['Bean scopes', 'Prototype beans'],
            hints: [
              'Beans are singletons unless you say otherwise; a class that keeps per-quote state cannot be one.',
              '`@Scope(ConfigurableBeanFactory.SCOPE_PROTOTYPE)` makes a new instance per request to the container.',
              'Add `@Scope(ConfigurableBeanFactory.SCOPE_PROTOTYPE)` next to `@Component`. On its own this is not enough: see the next task.',
            ],
            references: ['spring-scopes', 'project-quote-beans'],
            verifiedBy: ['quotes-are-independent', 'hidden:state-leak'],
          },
          {
            id: 'fresh-builder',
            title: 'Use a fresh builder for every quote',
            description:
              '`QuoteService` is a singleton: it receives one builder when it is created and keeps it, even if the builder is a prototype. Get a new builder for each call to `price`.',
            file: SERVICE,
            region: 'builder-injection',
            acceptance: [
              'Sending the same quote twice returns the same lines and totals.',
              'A quote never contains lines from an earlier request.',
            ],
            concepts: ['Captive dependencies', 'ObjectProvider'],
            hints: [
              'A prototype is created when it is injected: injecting it once into a singleton gives that singleton one builder for its whole life.',
              'Inject `ObjectProvider<QuoteBuilder>` instead of `QuoteBuilder`; `getObject()` returns a new prototype instance on every call.',
              'Store an `ObjectProvider<QuoteBuilder> builders` field, and at the start of `price` write `QuoteBuilder builder = builders.getObject();`.',
            ],
            references: ['spring-scopes', 'spring-constructor-injection', 'project-quote-beans'],
            verifiedBy: ['prices-a-quote', 'quotes-are-independent', 'hidden:state-leak'],
          },
          {
            id: 'pilot-not-primary',
            title: 'Inject the volume discount',
            description:
              'Two beans implement `DiscountPolicy`, and the pilot policy (which never discounts) is marked as the one to inject. It must stay a bean (its own tests use it by name), but not the default.',
            file: PILOT,
            region: 'pilot-annotations',
            acceptance: [
              '`PilotNoDiscountPolicy` is still a bean, and no longer the primary candidate.',
            ],
            concepts: ['@Primary', 'Several candidates for one type'],
            hints: [
              'When several beans fit an injection point, one annotation decides which wins by default.',
              '`@Primary` marks the default candidate. Only one candidate of a type should have it.',
              'Remove `@Primary` here (keep `@Component`), then mark the volume policy instead: next task.',
            ],
            references: ['spring-primary-qualifier', 'project-quote-beans'],
            verifiedBy: ['volume-discount', 'hidden:wrong-implementation'],
          },
          {
            id: 'volume-primary',
            title: 'Make the volume policy the default',
            description:
              'With two equal candidates the application cannot start. Mark `VolumeDiscountPolicy` as the one injected wherever a `DiscountPolicy` is needed (or name it with `@Qualifier` where it is injected).',
            file: VOLUME,
            region: 'volume-annotations',
            acceptance: [
              'A subtotal of 10000 cents or more gets 10% off, rounded down.',
              'A subtotal below 10000 cents gets no discount.',
            ],
            concepts: ['@Primary', '@Qualifier'],
            hints: [
              'Spring needs exactly one obvious candidate for a `DiscountPolicy` parameter.',
              '`@Primary` on a bean class makes it the default; `@Qualifier("volumeDiscountPolicy")` on the parameter picks one by bean name.',
              'Add `@Primary` next to `@Component` on `VolumeDiscountPolicy` (import `org.springframework.context.annotation.Primary`).',
            ],
            references: ['spring-primary-qualifier', 'project-quote-beans'],
            verifiedBy: ['volume-discount', 'hidden:wrong-implementation'],
          },
        ],
        references: [
          SPRING_TOPICS.constructorInjection,
          SPRING_TOPICS.scopes,
          SPRING_TOPICS.primaryQualifier,
          {
            id: 'project-quote-beans',
            title: 'The quote beans (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`QuoteService` prices a quote with a `QuoteBuilder` (which keeps the lines of one quote) and a `DiscountPolicy`. `VolumeDiscountPolicy` is the current rule; `PilotNoDiscountPolicy` never discounts. `EmailNotificationSender` implements `NotificationSender` and uses the `Outbox` bean. The controllers, catalog and outbox are read-only.',
            signatures: [
              'void QuoteBuilder.add(Product product, int quantity)',
              'Quote QuoteBuilder.build(DiscountPolicy discounts)',
              'long DiscountPolicy.discountFor(long subtotalCents)',
              'Notification NotificationSender.send(String recipient, String message)',
            ],
          },
          ...HTTP_REFERENCES,
        ],
      },
    }),
  ],
};

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'aspnetcore'),
  ...readMutants(dir, 'spring-boot'),
];
