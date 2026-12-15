import type { ScenarioSource } from '@pracstack/content-model';
import { plain, text, ts } from '../skill-mastery/helpers';
import { blanks, multiple, questionTask, single } from './builders';

const ID = 'design-notification-system';

export const designNotificationSystem: ScenarioSource = {
  id: ID,
  version: 1,
  title: 'Design a Notification System',
  summary:
    'A sale-day campaign delayed password resets by two hours and checkout sent duplicate texts: design a push, email, SMS and in-app platform for 100 million notifications a day.',
  difficulty: 'medium',
  estimatedMinutes: 45,
  technologies: ['System design', 'Message queues', 'Push notifications', 'Email', 'SMS'],
  relatedSkillIds: [
    'sd-interview-method',
    'sd-web-tier',
    'sd-caching',
    'sd-data-storage',
    'sd-consistency',
    'sd-messaging',
    'sd-reliability',
  ],
  context: [
    ...text(
      'Thistledown Market (a fictional online marketplace) has 30 million monthly active users; 18 million of them have the mobile app with push notifications enabled. It notifies people on four channels: mobile push (through Apple Push Notification service and Firebase Cloud Messaging), email, SMS and an in-app inbox. Some notifications are transactional (password resets, sign-in codes, order confirmed, order shipped) and some are marketing (sale announcements, price-drop alerts, weekly picks).',
      'On an ordinary day the platform sends about 25 million transactional and 75 million marketing notifications, 100 million in total. The biggest campaigns reach 12 million phones at once, and marketing wants them delivered within 20 minutes of launch. Users are spread over time zones from Tokyo to Los Angeles and read messages in English, Spanish, German or Japanese.',
      'Today checkout sends its own email, SMS and push inside the order request, and everything else goes through one shared queue built by a colleague who has since moved teams. Last month’s Harvest Sale exposed the problems (see the incident timeline). You are asked to design the replacement in a design review: work through it as you would in a system design interview.',
    ),
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  shopper["Shopper app and website"] --> checkout["Checkout service"]
  checkout -->|"email, SMS and push, inside the request"| providers["Providers: email, SMS, APNs, FCM"]
  account["Account service (password reset)"] --> queue[["One shared notifications queue"]]
  campaign["Campaign tool"] -->|"all recipients at launch"| queue
  queue --> workers["Notification workers"]
  workers --> providers
  workers --> db[("PostgreSQL: users, tokens, send log")]`,
      caption:
        'The current architecture: the checkout service calls the email, SMS and push providers directly while the shopper waits. The account service and the campaign tool put every other message, password resets and full campaign audiences alike, into one shared queue; a pool of workers reads it, looks users up in PostgreSQL and calls the same providers.',
    },
  ],
  requirements: [
    { kind: 'heading', text: 'Functional' },
    {
      kind: 'list',
      items: [
        'Other services ask for a notification by user and template (for example `order-shipped` with the order number); the platform picks the channels, language and wording.',
        'Templates are versioned and localized; each user receives messages in their own language.',
        'Users choose channels per category (orders, security, marketing), set quiet hours, and can unsubscribe from marketing on every channel.',
        'Marketing SMS goes only to numbers with recorded opt-in; a STOP reply opts the number out.',
        'Campaigns can be scheduled for a local time (for example 10:00 in each user’s time zone).',
        'Delivery, bounce and open events are recorded per notification and available to campaign reports within 15 minutes.',
        'The in-app inbox shows the last 90 days of notifications.',
      ],
    },
    { kind: 'heading', text: 'Non-functional' },
    {
      kind: 'list',
      items: [
        'Security messages (password resets, sign-in codes) are handed to a provider within 5 seconds at the 99th percentile, even while the largest campaign is going out.',
        'Order updates are handed to a provider within 1 minute; marketing within the campaign’s delivery window.',
        'Checkout latency must not depend on any notification provider.',
        'No customer receives the same notification twice because of a retry; every transactional notification is either sent or ends up in a dead-letter queue where someone sees it.',
        'Provider rate limits are never exceeded, and losing one SMS provider does not stop SMS.',
      ],
    },
  ],
  acceptanceCriteria: [
    'Estimates for the average rate, campaign peak and SMS throughput are correct, and the design recognizes that provider limits, not servers, bound throughput.',
    'Producers hand notifications off asynchronously without losing them, and checkout no longer waits for providers.',
    'Transactional and marketing traffic are separated per channel so that a campaign cannot delay a password reset.',
    'Retries are safe: duplicates are suppressed by a stable notification id, failures are classified, a secondary provider takes over, and exhausted messages land in a dead-letter queue.',
    'Scheduling, quiet hours, preferences, consent and unsubscribes are applied correctly, and device tokens and delivery events are managed.',
  ],
  artifacts: [
    {
      id: 'checkout-send-code',
      title: 'Checkout: notifications sent inside the request',
      description: 'An excerpt of the order service as it runs today.',
      snippet: ts(`// order-service/src/checkout.ts (excerpt)
export async function placeOrder(req: CheckoutRequest): Promise<OrderConfirmation> {
  const order = await db.transaction(async (tx) => {
    const created = await orders.insert(tx, req);
    await payments.capture(tx, created);
    return created;
  });

  // Notify before responding, so the customer hears about the order right away.
  const user = await users.get(order.userId);
  await withRetry({ attempts: 3, timeoutMs: 10_000 }, () =>
    emailClient.send({
      to: user.email,
      subject: \`Order \${order.number} confirmed\`,
      html: renderOrderEmail(order, 'en-US'),
    }),
  );
  if (user.phone) {
    await withRetry({ attempts: 3, timeoutMs: 10_000 }, () =>
      smsClient.send({
        to: user.phone,
        body: \`Thistledown: order \${order.number} confirmed, total \${order.total}\`,
      }),
    );
  }
  for (const token of user.deviceTokens) {
    await pushClient.send(token, { title: 'Order confirmed', body: order.summary });
  }
  return toConfirmation(order);
}`),
    },
    {
      id: 'harvest-sale-incident',
      title: 'Incident timeline: Harvest Sale (all times UTC)',
      description: 'What happened on the busiest day of the year, from the on-call notes.',
      snippet: plain(`09:00  Campaign tool launches "Harvest Sale": 12.0 M push + 9.0 M email
       = 21.0 M messages appended to the shared notifications queue.
09:04  Queue depth 21.0 M; workers drain ~2,500 messages/s (provider limits).
09:05  Password-reset emails from now on queue behind the campaign.
09:30  Support: "I never got my reset email" tickets climb (412 by 10:00).
10:12  SMS provider latency rises to ~9 s; some requests time out at 10 s.
10:14  Checkout p99 latency 31 s (normally 0.8 s); cart abandonment triples.
10:15  Customers report 2-3 copies of the same "order confirmed" text:
       the provider had accepted requests whose responses timed out,
       and withRetry sent them again. ~64,000 duplicate SMS in total.
10:40  On-call turns off SMS in checkout with a feature flag.
11:24  Queue drained; last delayed password resets delivered.
       Also: 2.1 M push sends failed with "device token no longer valid";
       each was retried 3 times and the tokens are still stored.`),
    },
    {
      id: 'provider-limits',
      title: 'Provider contracts and limits',
      description:
        'The providers Thistledown has accounts with (fictional SMS and email vendors), from the procurement wiki.',
      snippet:
        plain(`Channel  Provider              Rate limit (per account)      Price               Notes
-------  --------------------  ----------------------------  ------------------  -----------------------------
SMS      Signalpost (primary)  300 messages/s                $0.008 per message  idempotency key supported;
                                                                                 delivery receipts by webhook
SMS      Relaymark (backup)    150 messages/s                $0.011 per message  no idempotency key; status
                                                                                 lookup by client reference
Email    Postwise              1,000 messages/s              $0.40 per 1,000     bounce, complaint and open
                                                                                 webhooks; 429 with Retry-After
Push     APNs                  no fixed account limit; 429   free                410 Unregistered = token
                               if one device gets too many                       no longer valid
Push     FCM                   no fixed account limit; 429   free                UNREGISTERED = token no
                               if one device gets too many                       longer valid
In-app   own service           -                             -                   inbox plus a live update
                                                                                 if the app is open`),
    },
  ],
  tasks: [
    questionTask(
      'clarify-requirements',
      'Clarify the requirements',
      multiple({
        id: `${ID}-clarify-requirements`,
        difficulty: 2,
        prompt:
          'Before drawing any boxes, which questions are worth settling with the interviewer (or Product) because the answers change the design? Select all that apply.',
        options: [
          {
            text: 'Which notifications are transactional and which are marketing, and how quickly must each kind arrive?',
            correct: true,
          },
          {
            text: 'How many notifications go out per day on each channel, and how large is the biggest single campaign?',
            correct: true,
          },
          {
            text: 'Which channels need user opt-in, and do quiet hours or per-user limits apply?',
            correct: true,
          },
          {
            text: 'Which HTML email editor the marketing team prefers for writing campaigns',
            correct: false,
          },
          {
            text: 'How many threads each notification worker process should run',
            correct: false,
          },
        ],
        hint: 'A good clarifying question has an answer that would make you draw a different architecture.',
        why: 'Whether a message is transactional or marketing decides its latency target, its queue and whether preferences and quiet hours apply to it, which is the core of this design. Daily volume and the largest campaign drive every estimate and show whether provider limits become the bottleneck. Consent and quiet-hour rules decide where preference checks and scheduling sit in the pipeline. The editor marketing uses is a product choice that does not change the back end, and a worker’s thread count is a tuning detail that follows from estimates you have not made yet.',
      }),
    ),
    questionTask(
      'capacity-estimates',
      'Estimate the load',
      blanks({
        id: `${ID}-capacity-estimates`,
        difficulty: 3,
        prompt: 'Use the numbers in the context and the provider table. Answer with plain numbers.',
        template: plain(`notifications per day:                                    100,000,000
average notifications per second (nearest hundred):       {{blank:average}}
push sends per second to deliver 12 million in 20 minutes: {{blank:campaign}}
minutes to send a 1.8-million SMS campaign at 300/s:      {{blank:smsminutes}}
cost of that SMS campaign at $0.008 per message (USD):    {{blank:smscost}}`),
        accepted: {
          average: ['1200', '1,200', '~1200', '~1,200', '1200/s', '1,200/s'],
          campaign: ['10000', '10,000', '~10000', '~10,000', '10000/s', '10,000/s', '10k', '10K'],
          smsminutes: ['100', '~100', '100 min', '100 minutes', '100min'],
          smscost: [
            '14400',
            '14,400',
            '$14400',
            '$14,400',
            '14400.00',
            '14,400.00',
            '$14400.00',
            '$14,400.00',
            '14.4k',
            '14.4K',
            '$14.4k',
            '$14.4K',
          ],
        },
        hint: 'A day has 86,400 seconds and 20 minutes has 1,200. For the SMS campaign, divide by the rate, then convert seconds to minutes.',
        why: [
          {
            kind: 'list',
            items: [
              'Average: 100,000,000 / 86,400 s = 1,157 per second, about 1,200. That is modest; the averages are not what makes this system hard.',
              'Campaign: 12,000,000 / (20 x 60 = 1,200 s) = 10,000 push sends per second, more than 8 times the daily average, all arriving at once. Bursts, not averages, size the senders.',
              'SMS: 1,800,000 / 300 per second = 6,000 s = 100 minutes, and during those 100 minutes the campaign would use the primary provider’s entire quota, leaving nothing for sign-in codes. Reserving 100 per second for transactional SMS caps marketing at 200 per second, which stretches the campaign to 9,000 s = 150 minutes.',
              'Cost: 1,800,000 x $0.008 = $14,400. SMS is the only channel where every message costs real money, so duplicates matter: the incident’s 64,000 duplicate texts cost 64,000 x $0.008 = $512 and, worse, customer trust.',
            ],
          },
        ],
      }),
    ),
    questionTask(
      'decouple-checkout',
      'Take notifications out of checkout',
      single({
        id: `${ID}-decouple-checkout`,
        difficulty: 3,
        prompt:
          'Checkout waits for the email, SMS and push providers before it responds (see the checkout code). Which change makes checkout independent of the providers without losing a confirmation if a server crashes?',
        correct:
          'Write an "order placed" event to an outbox table in the same database transaction as the order; a relay publishes it to the message broker, and the notification platform sends the messages asynchronously',
        wrong: [
          'Keep sending inside the request but lower the SMS timeout to 1 second and remove the retries, so checkout can never be slow',
          'Start the sends on a background thread inside the checkout process and return to the shopper without waiting for them',
          'Send the notifications before the order transaction commits, so the customer hears about the order as early as possible',
        ],
        hint: 'Two things must be true at once: the shopper never waits for a provider, and a crash at any moment after the order commits still results in a confirmation.',
        why: 'Inside the request, checkout latency is the sum of the provider calls: three attempts of up to 10 s each is 30 s, which is exactly the 31 s p99 seen at 10:14, and checkout availability becomes the product of every provider’s availability. The outbox row commits atomically with the order, so an order without its event (or the reverse) cannot exist; the relay publishes at least once and the platform takes it from there, with its own retries. A 1-second timeout still couples checkout to the provider, drops confirmations whenever the provider is slow, and still duplicates texts the provider accepted. A background thread loses its work when the process crashes or is redeployed, and it has no durable retry. Sending before commit notifies customers about orders whose payment later fails and rolls back.',
      }),
    ),
    questionTask(
      'separate-priorities',
      'Keep campaigns from delaying password resets',
      multiple({
        id: `${ID}-separate-priorities`,
        difficulty: 4,
        prompt:
          'At 09:05 on sale day, password-reset emails joined the shared queue behind 21 million campaign messages. Which changes belong in the new design? Select all that apply.',
        options: [
          {
            text: 'Give each channel its own queues, with separate transactional and marketing queues and worker pools, so a campaign backlog never sits in front of a password reset',
            correct: true,
          },
          {
            text: 'Enforce each provider account’s rate limit with one shared token bucket per account, and reserve part of it for transactional traffic, for example 100 of Signalpost’s 300 SMS per second',
            correct: true,
          },
          {
            text: 'Have the campaign service release its audience in paced batches instead of enqueuing every recipient at launch',
            correct: true,
          },
          {
            text: 'Keep the one queue and add workers until the campaign backlog clears quickly enough',
            correct: false,
          },
          {
            text: 'Keep the one queue and add a `priority: high` field to password-reset messages, while workers keep taking messages in arrival order',
            correct: false,
          },
        ],
        hint: 'Work out how long the 09:05 reset waited, and ask what actually limited the workers to 2,500 messages per second.',
        why: 'A first-in, first-out queue serves a message only after everything ahead of it: 21,000,000 / 2,500 per second = 8,400 s = 140 minutes, which matches the resets arriving around 11:24. Separate queues (and separate workers) per channel and priority give security messages their own short line. The workers were not the bottleneck, the provider limits were, so more workers only produce more 429 responses; a shared token bucket per provider account keeps the whole fleet under the limit, and reserving capacity means a campaign can never consume the quota that sign-in codes need. Pacing the audience keeps marketing queues short, so preferences and quiet hours are checked close to send time and a cancelled campaign can still be stopped. A priority field that nobody reads changes nothing: the message still waits its turn.',
      }),
    ),
    questionTask(
      'prevent-duplicates',
      'Stop duplicate texts',
      single({
        id: `${ID}-prevent-duplicates`,
        difficulty: 5,
        prompt:
          'At 10:15 the SMS provider accepted requests whose responses then timed out, and retries texted customers up to three times. Events in the new pipeline are delivered at least once. Which design prevents duplicate SMS?',
        correct:
          'Derive a notification id from the source event id, the template and the recipient; claim it with a conditional insert before sending, skip ids already sent, and pass the id to providers as their idempotency key or client reference',
        wrong: [
          'Turn on the message broker’s exactly-once delivery; then no consumer ever sees a message twice, so the sender needs no checks of its own',
          'Generate a new random UUID for every send attempt and use it as the deduplication key at the provider',
          'Never retry an SMS after a timeout, because a missing confirmation text is better than a duplicate one',
        ],
        hint: 'A duplicate can come from the broker redelivering an event or from the sender retrying a call. Which key stays the same across both?',
        why: [
          ...text(
            'The id must be the same every time the same notification is attempted, so it is derived from the inputs that define it (for example a hash of event id, template, channel and recipient). The conditional insert (put if absent) lets exactly one worker claim it; a redelivered event finds the id already claimed or sent and is dropped. Passing the id to Signalpost as its idempotency key makes a retry after a timeout safe at the provider too. Relaymark has no idempotency key, so before resending through it the sender looks up the client reference to see whether the earlier attempt went through.',
            'Broker exactly-once guarantees stop at the broker: a worker can call the provider and crash before acknowledging the message, and the redelivered message triggers a second call. A random UUID per attempt differs on every retry, so it deduplicates nothing. Giving up after a timeout breaks the requirement that every transactional notification is sent or dead-lettered; a timeout means "unknown", not "failed".',
          ),
        ],
      }),
    ),
    questionTask(
      'retries-failover',
      'Retry, fail over and dead-letter',
      multiple({
        id: `${ID}-retries-failover`,
        difficulty: 4,
        prompt:
          'Provider calls fail in different ways: timeouts, 429s, 5xx errors, invalid numbers, unregistered device tokens. Which rules belong in the senders? Select all that apply.',
        options: [
          {
            text: 'Retry timeouts, 429s and 5xx errors with exponential backoff and jitter, honoring `Retry-After`, up to a maximum number of attempts per message',
            correct: true,
          },
          {
            text: 'Do not retry permanent errors such as an invalid phone number or an unregistered device token; record the outcome and act on it',
            correct: true,
          },
          {
            text: 'When a circuit breaker opens on the primary SMS provider, send new SMS through the backup provider, keeping the same notification id',
            correct: true,
          },
          {
            text: 'Move messages that run out of attempts to a dead-letter queue per channel, alert on its size, and offer a tool to replay them after a fix',
            correct: true,
          },
          {
            text: 'Retry every failure immediately in a loop until the provider accepts the message',
            correct: false,
          },
          {
            text: 'Send every SMS through both providers at the same time, so that at least one of them delivers it',
            correct: false,
          },
        ],
        hint: 'Sort the failures into those that might succeed later and those that never will, and think about what a struggling provider needs from its clients.',
        why: 'Transient failures deserve retries, but spaced out: with a 1 s base doubling each time (1, 2, 4, 8, 16 s) five retries span about half a minute, and jitter keeps thousands of senders from retrying in lockstep. Permanent failures never succeed, so retrying them only burns quota; the incident’s 2.1 million dead tokens retried 3 times each wasted 6.3 million calls. A circuit breaker notices a failing provider quickly and moves traffic to the backup, whose 150 per second can carry transactional SMS (marketing SMS can wait for the primary). Keeping the notification id across providers lets the deduplication check still work. The dead-letter queue turns a silent loss into something visible and recoverable. Immediate retry loops hammer a provider that is already failing. Sending through both providers doubles the cost and guarantees a duplicate whenever both succeed. Messages with a deadline, such as a sign-in code valid for 10 minutes, should also be dropped rather than retried once that deadline has passed.',
      }),
    ),
    questionTask(
      'schedule-local-time',
      'Schedule by local time',
      blanks({
        id: `${ID}-schedule-local-time`,
        difficulty: 3,
        prompt:
          'A campaign is scheduled for 10:00 local time on December 15 in every user’s time zone. In December, Tokyo is UTC+9, New York is UTC-5 and Los Angeles is UTC-8. Marketing quiet hours are 21:00 to 08:00 local time. Fill in the times as HH:MM on a 24-hour clock.',
        template: plain(`UTC send time for users in Tokyo:        {{blank:tokyo}}
UTC send time for users in New York:     {{blank:newyork}}
UTC send time for users in Los Angeles:  {{blank:losangeles}}

A price-drop alert (marketing) is triggered at 22:30 local time
for a user in quiet hours. It is held until {{blank:release}} local time.`),
        accepted: {
          tokyo: [
            '01:00',
            '1:00',
            '0100',
            '01:00 UTC',
            '1:00 UTC',
            '01:00Z',
            '1am',
            '1 am',
            '1AM',
            '1 AM',
          ],
          newyork: ['15:00', '1500', '15:00 UTC', '15:00Z', '3pm', '3 pm', '3PM', '3 PM'],
          losangeles: ['18:00', '1800', '18:00 UTC', '18:00Z', '6pm', '6 pm', '6PM', '6 PM'],
          release: ['08:00', '8:00', '0800', '8am', '8 am', '8AM', '8 AM'],
        },
        hint: 'UTC = local time minus the offset: subtract a positive offset, add the size of a negative one.',
        why: [
          {
            kind: 'list',
            items: [
              'Tokyo: 10:00 - 9 h = 01:00 UTC on December 15. New York: 10:00 + 5 h = 15:00 UTC. Los Angeles: 10:00 + 8 h = 18:00 UTC. One campaign therefore goes out in waves over 17 hours (01:00 to 18:00 UTC across these three cities), so the scheduler releases each time zone’s slice of the audience when that zone reaches 10:00.',
              'The alert at 22:30 falls inside the 21:00 to 08:00 window, so it waits until 08:00 the next morning. Quiet hours apply to marketing only: a password reset requested at 22:30 is sent at once, because the user is evidently awake and waiting for it.',
              'Store each user’s IANA time zone (such as `America/New_York`), not a fixed offset: New York is UTC-4 in summer, and a stored offset would send at the wrong hour for half the year.',
            ],
          },
        ],
      }),
    ),
    questionTask(
      'tokens-and-tracking',
      'Manage device tokens and delivery events',
      multiple({
        id: `${ID}-tokens-and-tracking`,
        difficulty: 3,
        prompt:
          'Which practices for push tokens and delivery tracking are right? Select all that apply.',
        options: [
          {
            text: 'When APNs answers 410 Unregistered or FCM reports UNREGISTERED, delete that device token so it is never used again',
            correct: true,
          },
          {
            text: 'Have the app register its token on every launch, store tokens per user and device with a last-seen time, and remove tokens not seen for months',
            correct: true,
          },
          {
            text: 'Verify the signature of provider webhooks, store each event once by its provider event id, and publish it to an event stream for reporting',
            correct: true,
          },
          {
            text: 'Treat the email provider’s 202 Accepted response as proof that the message reached the inbox',
            correct: false,
          },
          {
            text: 'Count email opens from the tracking pixel and report that count as exact',
            correct: false,
          },
        ],
        hint: 'Consider what each provider response really tells you, and who else could call a public webhook URL.',
        why: 'A token the push service reports as unregistered (the app was uninstalled, or the token rotated) never works again; deleting it stops the waste seen in the incident, where 2.1 million dead tokens were retried. Tokens change when apps are reinstalled or restored, so registering on each launch and expiring stale ones keeps the table accurate, and one user can have several devices. Webhooks arrive at a public URL, so signatures stop forged events; providers redeliver webhooks, so storing by event id makes processing idempotent. A 202 means only that the provider accepted the message; delivery, bounce and complaint arrive later by webhook. Pixel opens are estimates: images may be blocked, and some mail apps prefetch images, which registers an open that never happened.',
      }),
    ),
    questionTask(
      'preferences-compliance',
      'Honor preferences and consent',
      multiple({
        id: `${ID}-preferences-compliance`,
        difficulty: 3,
        prompt:
          'Which rules about preferences, consent and limits belong in the design? Select all that apply.',
        options: [
          {
            text: 'Check the user’s preferences, consents and quiet hours when each message is about to be sent, not only when the campaign is created',
            correct: true,
          },
          {
            text: 'Record each SMS marketing opt-in (when, where and the wording shown) and opt a number out of marketing as soon as it replies STOP',
            correct: true,
          },
          {
            text: 'Add one-click unsubscribe headers (`List-Unsubscribe` and `List-Unsubscribe-Post`) to marketing email and apply unsubscribes promptly',
            correct: true,
          },
          {
            text: 'Cap marketing per user (for example 2 marketing pushes a day across all campaigns) and limit security messages separately, such as 5 password resets per account per hour',
            correct: true,
          },
          {
            text: 'Send marketing SMS to every customer with a phone number on file, since they gave the number at checkout',
            correct: false,
          },
          {
            text: 'Apply unsubscribe requests in a weekly batch job, since campaigns rarely run more often than that',
            correct: false,
          },
        ],
        hint: 'A user can change their mind between the moment a campaign is planned and the moment their message goes out.',
        why: 'Campaigns are planned days ahead and released over hours, so a check made at planning time is stale by send time; checking just before sending honors an unsubscribe made a minute earlier. SMS marketing requires prior express consent in many jurisdictions (in the US, under the TCPA and carrier rules), and the record of how it was given is the evidence if a complaint comes; STOP must take effect immediately. Large mailbox providers expect one-click unsubscribe on bulk mail and penalize senders who ignore it, which would hurt the deliverability of password resets sent from the same domain. Frequency caps protect users from fatigue, and a separate limit on security messages stops an attacker from flooding someone with reset codes. A number given for delivery updates is not consent to marketing, and a week of delay means people keep receiving messages they asked to stop.',
      }),
    ),
  ],
  limitations:
    'This case study is assessed by the structured questions only: each checks one design decision against a fixed answer. Your own free-form design (diagrams, estimates, the trade-offs you would argue in an interview) is not graded. Sketch it first, then compare it with the model answer, which shows one good design among several reasonable ones.',
  modelAnswer: [
    { kind: 'heading', text: 'Scope' },
    ...text(
      'In scope: accepting notification requests from other services and from campaigns, choosing channels from preferences, rendering localized templates, scheduling, sending through providers on four channels, retries and failover, delivery tracking, and the in-app inbox. Out of scope for this round: the campaign authoring tool, audience segmentation and the reporting UI.',
      'The hard parts are not raw throughput. They are fairness between urgent and bulk traffic, staying inside external rate limits, and never sending the same message twice while still guaranteeing delivery.',
    ),
    { kind: 'heading', text: 'Estimates' },
    {
      kind: 'list',
      items: [
        'Volume: 100 million notifications a day is close to 1,160 a second when spread evenly, but the day is far from even.',
        'Campaign burst: 12 million pushes in a 20-minute window is 10,000 a second, the figure the push senders are sized for. APNs and FCM have no fixed account limit, so this is a matter of enough HTTP/2 connections and sender instances.',
        'Email: Postwise allows 1,000 a second, so a 9-million email campaign needs at least 9,000 s, two and a half hours. Email campaigns are therefore planned as multi-hour sends, which also suits local-time scheduling.',
        'SMS: Signalpost allows 300 a second. With 100 a second held back for security and order texts, a 1.8-million-recipient SMS campaign takes 150 minutes and costs about $14,400. Relaymark’s 150 a second is enough to carry transactional SMS alone during a failover.',
        'Storage: at roughly 500 bytes per notification record, 100 million a day is about 50 GB a day, or 4.5 TB for the 90 days the inbox and reports need, before replication.',
        'Delivery events: several per notification (accepted, delivered, opened, bounced), so 200 to 300 million small events a day flow into the event stream.',
      ],
    },
    { kind: 'heading', text: 'API' },
    {
      kind: 'code',
      code: `POST /v1/notifications                 (service credentials; Idempotency-Key = source event id)
  { userId, template: "order-shipped", data: { orderNumber, carrier, eta },
    category: "orders", priority: "transactional", deadline? }
  202 Accepted   { notificationId }
  409 Conflict   same Idempotency-Key with a different body

POST /v1/campaigns/{id}/launch          (campaign service; audience is read in pages)
GET  /v1/users/{userId}/inbox?before=   (app; in-app inbox, newest first)
PUT  /v1/users/{userId}/preferences     (app; channels per category, quiet hours, time zone)
POST /v1/devices                        (app; { deviceId, platform, token, appVersion })
POST /v1/webhooks/{provider}            (providers; signature verified)`,
    },
    ...text(
      'Most producers do not call the API directly: checkout and the account service write events to an outbox in their own database, and a relay publishes them to the event bus, so a crash right after the order commits still yields a confirmation. The HTTP endpoint exists for services without an outbox and returns 202, because the work happens later.',
    ),
    { kind: 'heading', text: 'Architecture' },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  checkout["Checkout service"] -->|"order events via outbox"| bus["Event bus"]
  account["Account service"] -->|"security events via outbox"| bus
  campaigns["Campaign service"] -->|"paced audience pages"| bus
  bus --> router["Notification router"]
  router --> prefs[("Preferences, consents and device tokens")]
  router --> render["Template renderer, per locale"]
  router --> tq[["Transactional queues, one per channel"]]
  router --> sched["Scheduler: local time and quiet hours"]
  sched --> mq[["Marketing queues, one per channel"]]
  tq --> senders["Channel senders with provider token buckets"]
  mq --> senders
  senders --> state[("Notification state and dedup")]
  senders --> push["APNs and FCM"]
  senders --> sms["SMS: Signalpost, Relaymark backup"]
  senders --> email["Email: Postwise"]
  senders --> inbox[("In-app inbox")]
  senders --> dlq[["Dead-letter queues"]]
  sms -.->|"webhooks"| hooks["Webhook receiver"]
  email -.->|"webhooks"| hooks
  hooks --> events["Delivery event stream"]
  events --> state
  events --> reports[("Campaign reporting store")]`,
      caption:
        'Final architecture: checkout and the account service publish events through outboxes, and the campaign service publishes paced audience pages, onto an event bus. A notification router reads preferences, consents and tokens, renders localized templates and places each message on a transactional queue for its channel, or hands marketing messages to a scheduler that applies local time and quiet hours before they reach marketing queues. Channel senders, limited by a token bucket per provider, record state for deduplication and call APNs and FCM, two SMS providers, the email provider, or the in-app inbox; exhausted messages go to dead-letter queues. Provider webhooks flow through a webhook receiver into a delivery event stream that updates notification state and the campaign reporting store.',
    },
    ...text(
      'The router is stateless. For each request it loads the user’s preferences (cached in Redis for a few minutes, with the cache entry deleted on every change), decides which channels qualify for the category, renders the template in the user’s locale with a fallback to English, and computes a notification id per channel from the event id, template, channel and recipient. Security and order messages go straight to their channel’s transactional queue; marketing goes through the scheduler.',
      'Queues are split by channel and by priority, eight in all, each with its own consumers. A slow email provider then backs up email only, and a campaign backlog never sits in front of a reset code. Senders take a token from a Redis-backed bucket for the provider account before each call; the transactional bucket is a reserved share, and marketing gets what is left, so the total never exceeds the contract.',
    ),
    { kind: 'heading', text: 'Sending one SMS safely' },
    {
      kind: 'diagram',
      mermaid: `sequenceDiagram
  participant O as Order service
  participant B as Event bus
  participant R as Router
  participant S as SMS sender
  participant D as Notification state
  participant P1 as Signalpost
  participant P2 as Relaymark
  participant W as Webhook receiver
  O->>B: OrderShipped, event id e-981
  B->>R: deliver (at least once)
  R->>R: preferences allow SMS, render in user locale
  R->>S: notification n-7f3 via transactional SMS queue
  S->>D: claim n-7f3 if absent
  D-->>S: claimed
  S->>P1: send with idempotency key n-7f3
  P1-->>S: timeout
  S->>P1: retry after backoff, same key
  P1-->>S: 503
  Note over S,P1: circuit opens after repeated failures
  S->>P2: look up client reference n-7f3
  P2-->>S: not found
  S->>P2: send with client reference n-7f3
  P2-->>S: accepted, message id m-55
  S->>D: n-7f3 sent via Relaymark
  P2-)W: delivery receipt for m-55
  W->>D: n-7f3 delivered
  B->>R: same event delivered again
  R->>S: notification n-7f3 again
  S->>D: claim n-7f3 if absent
  D-->>S: already sent, drop`,
      caption:
        'Sequence of one order-shipped text: the router turns the event into notification n-7f3 and queues it; the SMS sender claims the id in the notification state store, calls Signalpost with the id as idempotency key, retries once after a timeout, and when the circuit opens checks and then sends through Relaymark with the same id as client reference. A delivery receipt arrives by webhook and marks it delivered. When the event bus redelivers the same event, the sender finds the id already sent and drops the copy.',
    },
    ...text(
      'The claim is a conditional write on the notification state with a lease: if a sender dies mid-call, the lease expires and another sender resumes, first asking the provider whether the earlier attempt went through. This narrows the duplicate window to almost nothing; it cannot be closed completely against a provider that offers neither idempotency keys nor status lookups, which is a reason to prefer providers that do.',
      'Retries use exponential backoff with full jitter and respect `Retry-After`. Errors are classified per provider: invalid numbers, hard bounces and unregistered tokens are final and update the user’s record; throttling and server errors are retried; messages past their deadline are dropped and recorded as expired. After the last attempt a message lands in its channel’s dead-letter queue, which pages the on-call when its depth or age grows and can be replayed once the cause is fixed.',
    ),
    { kind: 'heading', text: 'Data model' },
    {
      kind: 'code',
      code: `notifications (key-value store, key = notification_id, item TTL 90 days)
  notification_id  hash(event id, template, channel, recipient)
  user_id, channel, category, priority
  template_id, template_version, locale
  state            claimed | sent | delivered | bounced | failed | expired | suppressed
  provider, provider_message_id, attempts, lease_until
  scheduled_for, created_at, updated_at

inbox (partition = user_id, sort = created_at desc, TTL 90 days)
user_preferences (user_id) -> time_zone (IANA), locale, quiet_hours,
                              channels per category, marketing caps
consents (user_id, channel, category) -> granted_at, source, wording_version, revoked_at
device_tokens (user_id, device_id) -> platform, token, app_version, last_seen_at
templates (template_id, version, locale, channel) -> subject, body
delivery_events (provider_event_id) -> notification_id, type, occurred_at`,
    },
    ...text(
      'Notification state and the inbox live in a managed key-value store (DynamoDB or Cassandra): writes are single-key and conditional, the volume is about 50 GB a day, and per-item expiry removes old records for free. Preferences, consents, device tokens and templates are small and relational in shape, so they stay in PostgreSQL with read replicas and a cache in front. Delivery events go to a stream and are aggregated into a columnar store for campaign reports, within the 15-minute freshness target.',
    ),
    { kind: 'heading', text: 'Scheduling, preferences and compliance' },
    {
      kind: 'list',
      items: [
        'The scheduler keeps campaign slices keyed by UTC minute. A campaign set for 10:00 local is split by time zone into slices that become due as each zone reaches 10:00, and each slice is released in pages at the marketing rate.',
        'Quiet hours, frequency caps and unsubscribes are re-checked by the sender just before the provider call, because hours may pass between planning and sending. Messages blocked by quiet hours are rescheduled for the end of the window; those blocked by caps or opt-outs are recorded as suppressed.',
        'Security and order messages ignore quiet hours and marketing caps but have their own abuse limits per account.',
        'SMS marketing requires a consent record; inbound STOP replies arrive by webhook and revoke it immediately. Marketing email carries one-click unsubscribe headers and a footer link, both handled within minutes.',
        'Templates are versioned per locale; a send records the version it used, so support can see exactly what a customer received.',
      ],
    },
    { kind: 'heading', text: 'Device tokens and tracking' },
    ...text(
      'The app reports its token on each launch; tokens are stored per device and replaced when they change. Responses saying a token is no longer registered delete it at once, and a weekly job removes tokens not seen for 180 days. Webhooks are authenticated by signature, deduplicated by provider event id and turned into delivery events. Open rates are shown as estimates, since image blocking and image prefetching both distort them.',
    ),
    { kind: 'heading', text: 'Monitoring' },
    {
      kind: 'list',
      items: [
        'Age of the oldest message in each queue, with a tight alert on the transactional queues (the 5-second target) and a looser one on marketing.',
        'Provider error rates, latency and circuit-breaker state; token bucket usage against each contract.',
        'Dead-letter queue depth, duplicate suppressions per hour, and SMS spend per day against a budget alarm.',
      ],
    },
    { kind: 'heading', text: 'Trade-offs' },
    {
      kind: 'list',
      items: [
        'At-least-once delivery plus deduplication accepts a tiny residual risk of a duplicate with providers that cannot be queried, in exchange for never silently losing a transactional message.',
        'Reserved provider capacity makes campaigns slower than the contract would allow (150 instead of 100 minutes for the big SMS send) so that security messages always have room.',
        'Checking preferences at send time costs a lookup per message, mostly served from cache, but means a change is honored within minutes.',
        'Eight queues and per-provider buckets are more moving parts than one queue; the payoff is isolation, so one slow provider or one huge campaign degrades only its own lane.',
        'A backup SMS provider costs more per message (1.1 cents against 0.8) and has a lower limit, so it carries transactional SMS by default and marketing only when the primary is down for long.',
      ],
    },
    { kind: 'heading', text: 'What I would do at 10x' },
    ...text(
      'At a billion notifications a day, the average is about 11,600 a second and a campaign to 120 million phones in 20 minutes means 100,000 pushes a second.',
    ),
    {
      kind: 'list',
      items: [
        'Partition the queues and senders by user id hash, so each shard owns a slice of users and its own deduplication state.',
        'Negotiate higher SMS and email limits and add a second email provider; at this scale provider capacity, not servers, sets the campaign length.',
        'Run the platform in two regions, each serving its own users, with notification state replicated so a regional outage does not cause resends.',
        'Move campaign audiences to precomputed, time-zone-bucketed files so the scheduler streams them rather than querying segments at send time.',
      ],
    },
  ],
  designRound: {
    minutes: 45,
    prompt: text(
      'Design a notification system for an online marketplace with 30 million monthly users. It sends mobile push, email, SMS and in-app messages: transactional ones such as password resets and order updates, and marketing campaigns that reach millions of people at once. How would you build it?',
    ),
    plan: [
      { phase: 'Clarify requirements and scope', minutes: 5 },
      { phase: 'Estimate volume, peaks and provider limits', minutes: 5 },
      { phase: 'API and high-level architecture', minutes: 10 },
      { phase: 'Deep dive: priorities, deduplication and retries', minutes: 12 },
      { phase: 'Preferences, scheduling, tokens and tracking', minutes: 8 },
      { phase: 'Failure modes, monitoring and wrap-up', minutes: 5 },
    ],
    rubric: [
      {
        criterion: 'Requirements and estimates',
        lookFor: [
          'Separates transactional from marketing messages and gives each a latency target (seconds for reset codes, a delivery window for campaigns).',
          'Computes an average near 1,200 a second and a campaign burst near 10,000 a second, and explains that bursts size the system.',
          'Notices that provider rate limits, such as 300 SMS a second, bound throughput more than servers do.',
        ],
      },
      {
        criterion: 'Decoupling and priority isolation',
        lookFor: [
          'Producers hand off through an outbox or durable queue, so checkout never waits on a provider and no confirmation is lost on a crash.',
          'Separate queues and consumers per channel and per priority, so a campaign backlog cannot delay a password reset.',
          'Provider quota shared across the fleet and partly reserved for transactional traffic; campaign audiences released at a controlled pace.',
        ],
      },
      {
        criterion: 'Delivery guarantees',
        lookFor: [
          'A deterministic notification id claimed with a conditional write, plus provider idempotency keys, to stop duplicate sends.',
          'Retries with backoff and jitter for transient errors only; permanent errors recorded and not retried; deadlines for time-limited codes.',
          'Failover to a second SMS provider behind a circuit breaker, and dead-letter queues that alert and can be replayed.',
        ],
      },
      {
        criterion: 'Preferences, scheduling and compliance',
        lookFor: [
          'Preferences, caps and quiet hours checked at send time, with quiet hours applied to marketing only.',
          'Local-time campaigns using each user’s IANA time zone, released in slices as zones reach the target hour.',
          'Recorded SMS opt-in, immediate STOP handling and one-click email unsubscribe.',
        ],
      },
      {
        criterion: 'Devices and delivery tracking',
        lookFor: [
          'Device tokens stored per device, refreshed on app launch and deleted when the push service reports them unregistered.',
          'Signed webhooks processed idempotently into an event stream that updates notification state and reports.',
          'Acknowledges that provider acceptance is not delivery and that open tracking is approximate.',
        ],
      },
      {
        criterion: 'Data model and operations',
        lookFor: [
          'A notification record with a state machine, provider message id and expiry, plus versioned, localized templates.',
          'Monitoring of queue age per priority, provider error rates, dead-letter depth and SMS spend.',
          'States trade-offs out loud, such as slower campaigns in exchange for reserved capacity.',
        ],
      },
    ],
  },
};
