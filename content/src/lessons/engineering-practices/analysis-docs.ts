import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

/*
 * Lessons for systems analysis and design, program documentation, and test
 * planning. Examples use public-sector business applications; every sample is
 * a plain-text artifact (not compiled).
 */

export const analysisDocsLessons: readonly LessonSource[] = [
  // ==================================================================== Systems analysis and design
  {
    skillId: 'eng-systems-analysis',
    version: 1,
    versions: 'Practices as of 2026',
    summary:
      'Systems analysis and design turns a business need into a system that can be built: deciding whether a project is worth doing, finding out what the system must do, and modeling its processes, data and rules precisely enough that developers and testers agree on them.',
    objectives: [
      'Name the phases of a development project, what each one produces, and the four kinds of feasibility.',
      'Write requirements that are specific and testable, and separate functional from non-functional ones.',
      'Model an interaction as a use case with actors, preconditions, a main flow and alternate flows.',
      'Read and check context diagrams, data flow diagrams and entity-relationship models.',
      'Express business rules with decision tables and check them for gaps and conflicts.',
      'Make design decisions: logical versus physical design, input design, build versus buy, and impact analysis.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Most failed systems do not fail because the code is bad. They fail because they solve the wrong problem, miss a rule the business relied on, or cannot be used by the people they were built for. Systems analysis exists to catch those problems while they are still cheap to fix: on paper, before anything is built.',
      },
      {
        kind: 'paragraph',
        text: 'Every development project passes through the same kinds of work, whether it runs as one long sequence (waterfall) or as many short cycles (iterative or agile). Iterative teams do all of this too, just a slice at a time.',
      },
      {
        kind: 'list',
        items: [
          'Initiation and feasibility: state the problem and decide whether a project is justified. Output: a feasibility study or business case.',
          'Analysis: study the current process and the users, and document the requirements. Output: a requirements specification and analysis models.',
          'Design: decide how the system will meet the requirements. Output: data models, screen and report layouts, interface definitions and a design specification.',
          'Construction: build and unit test the programs. Output: working, reviewed code.',
          'Testing: verify the system against the requirements and validate it with users. Output: test results and sign-off.',
          'Deployment: install it, convert data, train users and go live. Output: a running system and its operating documents.',
          'Maintenance: fix, adapt and improve the live system for the rest of its life, usually the longest and most expensive phase.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'A feasibility study looks at four questions. Technical: can it be built and run with available technology and skills? Economic: do the benefits justify the costs over the system’s life? Operational: will the organization actually adopt it and fit it into the way people work? Schedule: can it be ready by the date it is needed? A project that fails any one of them needs a different scope, approach or date before it starts.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Waterfall suits work whose requirements are stable and well understood, such as replacing a documented batch interface. Iterative delivery suits work where users only discover what they need by seeing something run, such as a new public website. Many public-sector projects mix both: a fixed legal core with an iterative user experience.',
      },
      {
        kind: 'paragraph',
        text: 'Requirements come from stakeholders: everyone who uses, pays for, supports, oversees or is affected by the system. Make the list wide (front-line staff, supervisors, the help desk, auditors, partner agencies, the public, the accessibility and security offices) and use more than one technique to elicit their needs: interviews, workshops, observation of real work, review of forms and procedures, and prototypes. People describe the official process in interviews; watching them reveals the shortcuts and extra checks they actually rely on.',
      },
      {
        kind: 'code',
        caption: 'Vague requirements rewritten so they can be tested.',
        code: text(`Vague                                    Testable
The site must be secure.                 Staff accounts require multi-factor sign-in;
                                         sessions end after 20 minutes of inactivity.
Searches should be fast.                 With 300 concurrent users, 95% of vehicle
                                         searches by plate number complete in 3 s.
The system handles late registrations.   A registration renewed 1-30 days after expiry
                                         adds a $15 late fee; after 30 days the owner
                                         must re-register in person.`),
      },
      {
        kind: 'paragraph',
        text: 'Each testable version gives numbers, conditions and an outcome. Write one requirement per statement, use "must" or "shall" for mandatory items, name roles rather than people, and avoid describing the implementation (which screen control, which database) unless it is a genuine constraint.',
      },
    ],
    concepts: [
      {
        term: 'Functional and non-functional requirements',
        text: 'Functional requirements describe behavior: calculations, validations, workflow steps, notifications. Non-functional requirements describe qualities and constraints: response time, capacity, availability, security, accessibility, retention, and legal or technology constraints. Both must be measurable, and non-functional ones are the most often forgotten.',
      },
      {
        term: 'Current state and future state',
        text: 'An as-is model shows how the work is done today, including delays, rework, handoffs and unwritten rules. The to-be model shows how it will work with the new system. Comparing them shows what changes for each role, which feeds training, procedures and the operational feasibility of the project.',
      },
      {
        term: 'Use cases',
        text: 'A use case describes how an actor (a role or an outside system) uses the system to reach a goal. It lists preconditions (true before it starts), a numbered main success flow, alternate and exception flows that branch from a step, and postconditions (true when it ends). It stays at the level of intent, not screen layout.',
      },
      {
        term: 'Context diagrams and data flow diagrams',
        text: 'A context diagram shows the system as one process, the external entities around it and the data crossing the boundary. Lower-level DFDs break that process into numbered processes, data stores and flows. Every flow starts or ends at a process, every process has inputs and outputs, and child diagrams must balance with their parent: the same boundary flows, in more detail.',
      },
      {
        term: 'Entity-relationship models and normalization',
        text: 'An ER model shows the things the business keeps data about, their attributes, and how they relate, with cardinality (one, many) and optionality (zero or at least one) on each end. Many-to-many relationships are resolved with an associative entity. Normalizing means each fact is stored once: no repeating groups, no attributes that depend on only part of a key, and no attributes that depend on another non-key attribute.',
      },
      {
        term: 'Decision tables',
        text: 'A decision table lists conditions in rows and rules in columns, with the actions for each rule. With n yes/no conditions there are 2 to the power n combinations. A complete table covers every combination exactly once; a dash marks a condition that does not matter for a rule. Overlapping rules with different actions are contradictions to resolve with the business.',
      },
      {
        term: 'Logical and physical design',
        text: 'Logical design describes what data and processing the system needs, independent of products. Physical design maps that onto real technology: tables and data types, indexes, files, servers, screen technology. Keeping them separate lets the business review the logical model without technical noise and lets the platform change without redoing the analysis.',
      },
    ],
    examples: [
      {
        title: 'A use case with an alternate flow',
        goal: 'Describe how a resident reserves a picnic shelter, including what happens when the date is taken.',
        code: text(`Use case UC-12: Reserve a park shelter
Primary actor:     Resident
Secondary actor:   Card processor
Preconditions:     The resident has a parks account.
Main flow:
  1. The resident chooses a park, a shelter and a date.
  2. The system shows the fee and the rules for that shelter.
  3. The resident accepts the rules and pays.
  4. The system confirms the reservation and blocks the date.
Alternate flows:
  1a. The shelter is already reserved that day:
      the system offers the nearest free dates; the flow resumes at step 1.
  3a. The payment is refused:
      the reservation is not made; the date is released.
Postconditions:    The shelter is reserved for the resident on that date.`),
        steps: [
          'The resident starts the interaction, so they are the primary actor; the card processor is outside the system and supports step 3, so it is a secondary actor.',
          'The precondition is something already true before the resident begins; paying is not a precondition because it happens inside the flow.',
          'Each alternate flow is numbered after the step it branches from and ends by saying where the flow resumes or how it ends.',
          'Fees and shelter rules are referenced, not spelled out, so the use case stays readable and the rules live in one place.',
        ],
      },
      {
        title: 'Checking a data flow diagram',
        goal: 'Review a level 1 DFD for a water utility’s meter reading process.',
        code: text(`Context:  Meter Reader -> system : readings
          system -> Customer      : bill
Level 1:
  Meter Reader     -> 1.0 Record readings  : readings
  1.0              -> D1 Readings          : validated reading
  D1 Readings      -> 2.0 Calculate bill   : current and previous reading
  D2 Rates         -> 2.0 Calculate bill   : rate schedule
  2.0              -> Customer             : bill
  2.0              -> D3 Bills             : bill record
  Billing Office   -> D2 Rates             : new rates          <-- problem 1
  4.0 Archive old readings  (no output flows)                    <-- problem 2`),
        steps: [
          'Check that every flow touches a process. "Billing Office -> D2 Rates" goes from an external entity straight into a store, so a process such as "Maintain rates" is missing.',
          'Check that every process has inputs and outputs. 4.0 has no outputs at all, so it is a black hole: it should at least write to an archive store.',
          'Check balancing. Billing Office appears on level 1 but not on the context diagram, so once a "Maintain rates" process is added, the context diagram needs that entity and flow too.',
          'Finally, confirm each process has the data it needs: 2.0 reads both the readings and the rates, so it can produce a bill.',
        ],
      },
      {
        title: 'From a rule paragraph to a decision table',
        goal: 'Turn a policy paragraph about senior bus passes into a table the business can confirm.',
        code: text(`Policy: "Residents aged 65 or over get a free pass. Residents under 65
with a disability get a half-price pass. Everyone else pays full price."

Conditions            R1   R2   R3   R4
Resident               Y    Y    Y    N
Age 65 or over         Y    N    N    -
Has a disability       -    Y    N    -
Actions
Free pass              X
Half-price pass             X
Full price                       X    X`),
        steps: [
          'Three yes/no conditions give 8 combinations; the dashes collapse them into 4 rules. Expanding R1 gives 2 combinations, R2 and R3 give 1 each, and R4 gives 4, for 8 in total, so the table is complete.',
          'No combination appears in two rules, so there are no contradictions.',
          'Writing R4 forced a question the paragraph did not answer: do non-residents over 65 pay full price? The analyst confirms it with the program owner instead of guessing.',
          'Each column now becomes at least one test case, and developers code from the table rather than from the paragraph.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Asking only the people who requested the system',
        text: 'Managers and sponsors describe what they want to see; front-line staff, support teams and oversight offices know what the system must actually do day to day. Missing them leaves requirements that surface at go-live as complaints, workarounds or blocked launches.',
      },
      {
        title: 'Automating the current process unchanged',
        text: 'Turning each paper step into a screen carries every delay and duplicate check into the new system. Use the as-is model to question each step: is it required by law or policy, or only a habit from the paper era?',
      },
      {
        title: 'Drawing control flow in a DFD',
        text: 'Decision diamonds, loops and "then" arrows belong in flowcharts or process specifications. A DFD shows where data comes from, where it goes and how it is transformed; the logic inside a process is described separately, for example with a decision table.',
      },
      {
        title: 'Storing lists inside one field',
        text: 'Putting several values in one column (such as a comma-separated list of license classes) or numbered column groups (class1, class2, class3) hides a one-to-many relationship. Model it as its own entity so it can be queried, validated and extended.',
      },
      {
        title: 'Customizing a purchased product’s core',
        text: 'Changing a commercial product’s source code to fit local habits turns every vendor upgrade into a costly merge. Prefer configuration, extensions at documented integration points, or changing the business process.',
      },
    ],
    api: [
      {
        name: 'Feasibility',
        signature: 'technical | economic | operational | schedule',
        summary: 'Can we build it, is it worth it, will it be used, can it be ready in time.',
      },
      {
        name: 'DFD symbols',
        signature: 'process | data store | external entity | data flow',
        summary: 'Transformations, data at rest, outside parties, and data in motion.',
      },
      {
        name: 'Cardinality',
        signature: '1..1 | 0..1 | 1..* | 0..*',
        summary: 'How many instances on one side relate to one instance on the other.',
      },
    ],
    patterns: [
      {
        title: 'Impact analysis before estimating a change',
        text: 'For any change request, list everything that depends on the item being changed: tables and fields, programs, screens, reports, letters, interfaces with other agencies, test cases and documents. Traceability from requirements to design, code and tests makes this list fast and reliable, and the estimate then covers the real work.',
      },
      {
        title: 'Prototypes to settle unclear screens',
        text: 'When users cannot describe a screen, a mockup reviewed in a short session produces concrete feedback. Agree up front whether the prototype is throwaway or will evolve into the product, so nobody mistakes a demo for finished software.',
      },
    ],
    docs: [
      doc(
        'Database normalization description',
        'https://learn.microsoft.com/en-us/office/troubleshoot/access/database-normalization-description',
      ),
      doc(
        'Primary and foreign key constraints',
        'https://learn.microsoft.com/en-us/sql/relational-databases/tables/primary-and-foreign-key-constraints',
      ),
      doc(
        'Architecture decision record',
        'https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record',
      ),
    ],
  },

  // ==================================================================== Program documentation
  {
    skillId: 'eng-documentation',
    version: 1,
    versions: 'Practices as of 2026',
    summary:
      'Program documentation lets people other than the author use, run, support and change a system: comments and documentation comments in the code, README files, runbooks, release notes, user guides and incident write-ups, each written for a specific reader.',
    objectives: [
      'Write comments that explain intent and constraints, and keep code readable through good names.',
      'Document public APIs with C# XML documentation comments, Javadoc or Python docstrings.',
      'Write a README and configuration documentation that let a newcomer set up, run and test the code.',
      'Write runbooks with exact steps, expected results, rollback and escalation.',
      'Write change logs, release notes and user documentation for their intended audiences.',
      'Apply plain-language techniques: put the point first, use the active voice and give concrete steps.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every document answers some reader’s question. A developer asks why this code looks the way it does. A caller asks what a method promises. A new team member asks how to get the project running. An operator at night asks what to do now that the job failed. A caseworker asks how to do a task. A director asks what happened and what it costs. Good documentation starts by naming the reader and the question, then answers it in their words.',
      },
      {
        kind: 'paragraph',
        text: 'Inside the code, names do most of the work. A variable called `daysUntilLapse` explains itself everywhere it appears; a comment can only explain one line. Comments are for what names cannot say: the reason for a surprising choice, an outside rule, a known limitation, or a warning about a trap. Comments that narrate the code ("loop through the list") add nothing and drift out of date when the code changes.',
      },
      {
        kind: 'code',
        caption: 'A comment that records a reason and an exit condition.',
        code: text(`// Vehicle records from the DMV feed use the old 7-character plate format
// until the state migration finishes (target: Q3 2027, ticket CHG-1907).
// Pad to 8 characters so lookups match; remove this once the feed is migrated.
plate = plate.PadLeft(8, '0');`),
      },
      {
        kind: 'paragraph',
        text: 'Public code that others call needs documentation comments, which tools turn into tooltips and reference pages. In C# they start with `///` and use XML tags; Java uses `/** ... */` with `@param`, `@return` and `@throws`; Python uses a docstring, the string literal that opens a function, class or module. In every language, describe the contract: what each parameter means (units, allowed values), what is returned, and which errors can occur. Leave the how to the code.',
      },
      {
        kind: 'code',
        caption: 'A C# documentation comment that states the contract.',
        code: text(`/// <summary>
/// Returns the number of calendar days a vehicle registration remains valid
/// after <paramref name="asOf"/>. Returns 0 on the expiry date itself.
/// </summary>
/// <param name="registration">An active registration; suspended ones are rejected.</param>
/// <param name="asOf">The date to measure from, in the state's local time zone.</param>
/// <exception cref="RegistrationSuspendedException">
/// The registration is suspended.
/// </exception>
public int DaysRemaining(Registration registration, DateOnly asOf)`),
      },
      {
        kind: 'paragraph',
        text: 'Outside the code, keep technical documents in the repository: the README, configuration reference, runbooks, decision records and change log. Then a pull request can update the code and its documentation together, reviewers notice when one is missing, and the docs for any version are found next to that version of the code. User-facing guides may live elsewhere, but they need an owner and a step in the release checklist.',
      },
      {
        kind: 'list',
        items: [
          'README: what the project is, who uses it, prerequisites, how to set it up, run it and run its tests, its configuration, and who owns it.',
          'Configuration reference: every setting, what it controls, allowed values, default, whether it is required, and where secret values are stored (never the secrets themselves).',
          'Dependencies: databases, file shares, partner systems, service accounts and certificates, with owners and renewal dates.',
          'Runbooks: exact steps for routine and failure procedures, the expected result of each step, rollback, and escalation contacts.',
          'Change log and release notes: what changed in each version, for developers and for users respectively.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Version control already records who changed what and when. Hand-maintained change histories in file headers and commented-out blocks of old code duplicate it badly. Keep a short header with the program’s purpose if your standard asks for one, and write good commit messages instead.',
      },
    ],
    concepts: [
      {
        term: 'Write for the audience',
        text: 'Business users need tasks in their vocabulary. Managers need impact, options, cost and dates first. Support staff need symptoms, causes, actions they are allowed to take, and when to escalate. Developers need contracts, design reasons and setup steps. One document rarely serves two of these well.',
      },
      {
        term: 'Plain language',
        text: 'Address the reader as you, use common words, keep sentences short, and state actions with deadlines. Use the active voice so the reader knows who acts. Define any term the reader may not know, and expand an acronym only when the idea itself is needed; spelling out jargon does not make it clear.',
      },
      {
        term: 'Front-load the point',
        text: 'Put the conclusion, request or impact in the first sentence and the background afterward. Busy readers decide from the opening whether to read on, and a status update that starts with history makes them hunt for what matters.',
      },
      {
        term: 'Runbooks',
        text: 'A runbook is followed under pressure by someone who may never have done the task. Each step names the exact command, menu path or screen, then says what the reader should see if it worked. Risky steps are marked, with the backup to take first and the point after which undoing means restoring data.',
      },
      {
        term: 'Change logs and release notes',
        text: 'A change log lists changes per version for developers, with breaking changes and migration steps called out. Release notes describe what users can now do differently and anything they must do, in their terms. Both are written for a reader, not generated by pasting commit messages.',
      },
      {
        term: 'Incident write-ups',
        text: 'A good write-up has a timeline, the impact on users and the business, the root cause and the conditions that allowed it, and follow-up actions with owners and dates. It is blameless: it asks how the process let a mistake through, not who to blame.',
      },
    ],
    examples: [
      {
        title: 'A README a newcomer can follow',
        goal: 'Document a small service that schedules restaurant health inspections.',
        code: text(`Inspection Scheduler
Schedules routine restaurant inspections and sends inspectors their daily routes.
Used by the Environmental Health division. Owner: Health Apps team (#health-apps).

Prerequisites
  .NET 10 SDK, Docker Desktop, access to the "health-dev" secret vault

Set up and run
  1. docker compose up -d db          starts a local SQL Server with sample data
  2. dotnet run --project src/Api     the API listens on https://localhost:7180
  3. Open https://localhost:7180/health; it should show "Healthy"

Run the tests
  dotnet test

Configuration (environment variables)
  ROUTE_START_HOUR   Hour routes are emailed, 0-23. Default 6.
  SMTP_HOST          Mail relay host. Required. Dev value in the vault.
  MAX_STOPS          Inspections per route, 1-15. Default 8.`),
        steps: [
          'The first lines say what it is, who uses it and who owns it, so a reader knows if they are in the right place and whom to ask.',
          'Setup steps are numbered commands, each with what it does or what success looks like.',
          'Every setting has a meaning, an allowed range and a default; the secret is referenced by where it lives, not pasted in.',
          'Anything longer (architecture, decisions, runbooks) is linked from here rather than crammed in.',
        ],
      },
      {
        title: 'A runbook step that can be verified',
        goal: 'Rewrite a vague step for resending a nightly file of court fines to the state.',
        code: text(`Before:  5. Resend the file if needed.

After:   5. Check whether the state received last night's file.
            Run: Get-ChildItem \\\\fs01\\outbound\\fines\\sent -Filter *.csv | Sort LastWriteTime
            Expected: a file named FINES_<yesterday's date>.csv
         5a. If it is missing, open the scheduler, select job FINES-EXPORT,
             choose Run now, and wait for status "Succeeded" (about 4 minutes).
         5b. If the job fails twice, stop. Call the Revenue Systems on-call
             number in the contacts table and give the job log path.`),
        steps: [
          'The step starts with a check, so the operator does not resend a file that already arrived.',
          'The exact command and the expected file name let anyone confirm the state.',
          'The recovery action names the screen, the job and how long success takes.',
          'A limit on retries and a named escalation path stop guesswork when the step itself fails.',
        ],
      },
      {
        title: 'The same change for three audiences',
        goal: 'Announce that parking permit renewals now accept a mobile wallet payment.',
        code: text(`Residents (website banner)
  You can now pay for your parking permit renewal with Apple Pay or Google Pay.

Customer service (internal note)
  Wallet payments show as "WALLET" in the Payment Method column. Refunds work
  the same as card refunds. If a resident sees error PAY-207, ask them to use
  a card and report the time of the error to the Parking Systems queue.

Developers (CHANGELOG)
  2.8.0 (2026-09-14)
  Added: wallet payments via the payment provider's hosted page (PAYMENTS-311).
  Changed: PaymentMethod enum gains Wallet; reports filtering on Card need review.`),
        steps: [
          'Residents get one sentence about what they can now do.',
          'Customer service gets what they will see, what stays the same, and what to do when something goes wrong.',
          'Developers get the version, date, linked work item, and a change that could affect their code.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Comments that narrate the code',
        text: 'Comments such as "increment the counter" or "call the service" repeat what the code says and add reading time. Improve names and structure first; write comments for reasons, constraints and warnings.',
      },
      {
        title: 'Letting comments and code disagree',
        text: 'When behavior changes, the nearby comment often does not. Readers trust the comment and are misled. Update comments in the same change as the code, and remove ones that no longer earn their place.',
      },
      {
        title: 'Documentation that only the author can use',
        text: 'Steps such as "configure as usual" or "fix and rerun" rely on knowledge in the author’s head. Test your document by having someone who has never done the task follow it exactly.',
      },
      {
        title: 'Writing for the wrong reader',
        text: 'Class names and exception types in user release notes, or protocol details in a note to a director, leave the reader with nothing to act on. Decide who will read it and what they will do next.',
      },
      {
        title: 'Secrets in documentation',
        text: 'Passwords and keys pasted into READMEs, wikis or runbooks spread to everyone who can read them and stay in history. Document where the secret is kept and how to request access.',
      },
    ],
    api: [
      {
        name: 'C# XML documentation tags',
        signature: '<summary> <param> <returns> <exception> <remarks> <paramref>',
        summary: 'Describe a member’s contract; shown in IntelliSense and generated docs.',
      },
      {
        name: 'Javadoc tags',
        signature: '@param, @return, @throws in a doc comment',
        summary: 'The Java equivalent, processed by the javadoc tool.',
      },
      {
        name: 'Python docstring',
        signature: 'def f(): """Summary line. ..."""',
        summary: 'First statement of a function, class or module; stored in `__doc__`.',
      },
    ],
    patterns: [
      {
        title: 'Documentation in the Definition of Done',
        text: 'Teams add "README, configuration reference and runbook updated if affected" to the pull request template. Reviewers check it like any other part of the change, so documentation never falls a release behind.',
      },
      {
        title: 'Troubleshooting guides built from real tickets',
        text: 'Support leads turn repeated help desk tickets into guide entries of symptom, likely cause, allowed action and escalation details. The guide grows from what actually happens rather than from what developers expect to happen.',
      },
    ],
    docs: [
      doc(
        'Microsoft Writing Style Guide',
        'https://learn.microsoft.com/en-us/style-guide/welcome/',
      ),
      doc(
        'XML documentation comments (C#)',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/xmldoc/',
      ),
      doc(
        'Python tutorial: documentation strings',
        'https://docs.python.org/3/tutorial/controlflow.html#documentation-strings',
      ),
      doc(
        'About READMEs',
        'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes',
      ),
    ],
  },

  // ==================================================================== Test plans and test execution
  {
    skillId: 'eng-test-planning',
    version: 1,
    versions: 'Practices as of 2026',
    summary:
      'Test planning and execution decide what to test and how, design test cases that find defects efficiently, record results as evidence, report defects so they can be fixed, and give the business the information it needs to approve a release.',
    objectives: [
      'Write a test plan with scope, approach, environments, data, roles, schedule, entry and exit criteria, and risks.',
      'Write test cases with preconditions, data, steps and an observable expected result.',
      'Design tests with equivalence partitioning, boundary value analysis and decision tables.',
      'Trace tests to requirements, and choose between smoke, system, integration, regression and acceptance testing.',
      'Record results and write defect reports with steps, expected and actual results, severity and priority.',
      'Choose tests by risk when time is short, manage test data safely, and support sign-off.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Unit tests written by developers check small pieces of code. Test planning covers the rest of the picture: testing a whole system and its interfaces against the requirements, often manually and with business users, and deciding when it is ready to release. The work is planned before execution starts, so that scope, environments, data and the definition of finished are agreed rather than argued about at the end.',
      },
      {
        kind: 'list',
        items: [
          'Scope: features and requirements in scope, and those explicitly out of scope with the reason.',
          'Approach: test levels and types, techniques, what is manual and what is automated.',
          'Environments and data: where testing happens, which builds, and how test data is created or masked.',
          'Roles and schedule: who writes, runs and reviews tests, who fixes defects, who signs off, and when.',
          'Entry criteria: when testing can start, such as a deployed build that passes a smoke test.',
          'Exit criteria: when testing is finished, such as all planned tests run and no open critical defects.',
          'Risks: what could stop testing or let defects through, and what will be done about it.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'A test case is the smallest unit of planned testing. It needs an identifier, the requirement it checks, preconditions (the state the system must be in), the test data, numbered steps, and an expected result that anyone can observe and judge in the same way. One test case checks one behavior, so a failure points at one thing.',
      },
      {
        kind: 'code',
        caption: 'A test case for a food truck permit application.',
        code: text(`ID:             TC-FT-014           Requirement: REQ-FT-06
Title:          Permit refused when the fire inspection certificate has expired
Preconditions:  Business account "Taco Wagon LLC" exists; its fire certificate
                expired 2026-02-28.
Data:           Permit type: Mobile food vendor, 12 months
Steps:          1. Sign in as the Taco Wagon LLC owner.
                2. Start a new mobile food vendor permit application.
                3. Select Submit.
Expected:       The application is not submitted. The message "Your fire
                inspection certificate expired on 02/28/2026. Upload a current
                certificate to continue." appears above the Submit button.`),
      },
      {
        kind: 'paragraph',
        text: 'Test levels answer different questions. A smoke test checks quickly that a new build is stable enough to test. System testing checks the whole system against its specification. Integration testing checks that systems exchange data correctly. Regression testing checks that changes did not break what worked before. User acceptance testing (UAT) lets business users confirm the system supports their real work. Exploratory testing, guided by a charter with a target and a time box, finds the problems nobody thought to script.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Never copy production personal data into a test environment. Generate synthetic data, or use a masked copy that keeps realistic shapes (name lengths, address formats, date ranges) without identifying anyone.',
      },
    ],
    concepts: [
      {
        term: 'Equivalence partitioning',
        text: 'Divide each input into groups the system should treat the same, valid and invalid, and test one value from each group. A field that accepts 1 to 12 months has partitions for below 1, 1 to 12, above 12, and values that are not whole numbers at all.',
      },
      {
        term: 'Boundary value analysis',
        text: 'Defects gather at the edges of partitions, where `<` and `<=` are confused. Test each boundary and its neighbor on the other side, using the smallest step the data allows: one day for dates, one cent for money, one for whole numbers.',
      },
      {
        term: 'Decision-table testing',
        text: 'When outcomes depend on combinations of conditions, list the rules in a decision table and write at least one test per rule. Gaps in the table become questions for the business, and each rule becomes a traceable test.',
      },
      {
        term: 'Traceability',
        text: 'A requirements traceability matrix links each requirement to its test cases and, during execution, to results and defects. It shows requirements without tests, tests without requirements, and which tests to revise when a requirement changes.',
      },
      {
        term: 'Recording results',
        text: 'Mark each execution Passed, Failed or Blocked (could not run), with the build, environment, date, tester, actual result and evidence. Not run is a status too; a summary must say how many tests were not run and why.',
      },
      {
        term: 'Severity and priority',
        text: 'Severity is how badly the defect affects the system, usually assessed by the tester. Priority is how soon the business wants it fixed, decided by the product owner or business lead. A cosmetic error on a high-visibility page can be urgent; a serious failure in a feature nobody uses until next year can wait.',
      },
      {
        term: 'Retesting and regression testing',
        text: 'After a fix, retesting reruns the failed test to confirm the defect is gone. Regression testing reruns selected tests around the change to catch side effects. Impact analysis and traceability decide which regression tests to select.',
      },
    ],
    examples: [
      {
        title: 'Designing boundary tests for a rule',
        goal: 'Test the rule "Senior fishing licenses are for residents aged 65 or older; licenses for ages 16 to 64 cost $25; under 16 needs no license."',
        code: text(`Partitions (age in whole years)
  P1  under 16      no license needed
  P2  16 to 64      standard license, $25
  P3  65 or older   senior license
  P4  invalid       blank, negative, not a number

Boundary tests
  Age 15  -> no license needed        Age 16  -> standard, $25
  Age 64  -> standard, $25            Age 65  -> senior
Partition tests
  Age 40  -> standard, $25            Age -3  -> validation message
  Age "x" -> validation message       Age 80  -> senior`),
        steps: [
          'Start from the rule and name every partition, including invalid input, before choosing values.',
          'For each edge between partitions, pick the last value of one and the first of the next: 15/16 and 64/65.',
          'Add one representative value inside each partition, plus each kind of invalid input.',
          'Write the expected outcome next to each value; these lines become the expected results of the test cases.',
        ],
      },
      {
        title: 'A defect report a developer can act on',
        goal: 'Report a wrong refund amount found during system testing of a parks reservation system.',
        code: text(`ID:          DEF-2291
Title:       Cancellation refund ignores the 48-hour rule for weekend bookings
Build/env:   4.6.0-rc2, SYSTEST-2, Edge 131
Severity:    High (customers are refunded the wrong amount)
Priority:    Set by the product owner
Steps:       1. Book shelter 7 at Lakeside Park for Saturday 2026-06-13, fee $80.
             2. On Thursday 2026-06-11 at 10:00, cancel the booking.
Expected:    Refund $40 (cancellations within 48 hours refund 50%, REQ-PK-19)
Actual:      Refund $80
Evidence:    screenshot-2291.png, booking ID BK-55810
Notes:       Weekday bookings cancelled within 48 hours refund correctly (TC-PK-33).`),
        steps: [
          'The title states the symptom and the condition, so the defect can be found and triaged from the list alone.',
          'Build, environment and exact data let a developer reproduce it on the first try.',
          'Expected cites the requirement, which settles whether this is a defect or a misunderstanding.',
          'The note narrows the cause: it only happens for weekend bookings, which saves debugging time.',
        ],
      },
      {
        title: 'Choosing tests when time is cut',
        goal: 'Pick what to run when a tax refund release loses half its test window.',
        code: text(`Area                       Changed?  Impact if broken      Run?
Refund calculation         yes       wrong payments        first
Direct deposit file        yes       payments not sent     first
Taxpayer address update    no        letters misdirected   second
Account sign-in            no        nobody can file       smoke only
Help pages                 no        minor                 not run (reported)
Print layout of notices    no        cosmetic              not run (reported)`),
        steps: [
          'Rate each area by likelihood of failure (changed or complex) and impact (money, legal, number of users).',
          'Run high-likelihood, high-impact areas first so that whatever happens to the schedule, they are covered.',
          'Keep a quick smoke check of critical paths that did not change.',
          'List what was not run in the test summary so the business owner can accept or reject that risk explicitly.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expected results that need interpretation',
        text: '"Works correctly" or "displays properly" turns every verdict into an opinion. Name the exact value, message, status or record that should appear.',
      },
      {
        title: 'Treating a pass rate as the exit criterion',
        text: 'A high percentage of passing tests can hide one defect that stops a payment or a legal decision. Exit criteria combine coverage, results and open defects by severity, and all of them must be met or explicitly waived.',
      },
      {
        title: 'Testing only the happy path',
        text: 'Most defects live in invalid input, boundaries, interruptions and error handling. For every positive test, ask what the negative tests are: missing data, wrong format, duplicate submission, expired session.',
      },
      {
        title: 'Writing defect reports nobody can reproduce',
        text: '"It sometimes fails" forces the developer to guess. Give the data, steps, build, environment and time, and say what you expected and what you saw.',
      },
      {
        title: 'Confusing severity with priority',
        text: 'Setting both to the same value for every defect loses information. Let severity describe impact and let the business set priority based on timing and visibility.',
      },
    ],
    api: [
      {
        name: 'Execution statuses',
        signature: 'Passed | Failed | Blocked | Not run',
        summary: 'What happened when a test was (or could not be) executed.',
      },
      {
        name: 'Test case fields',
        signature: 'ID, requirement, preconditions, data, steps, expected result',
        summary: 'The parts that make a test case repeatable and judgeable.',
      },
      {
        name: 'Exploratory charter',
        signature: 'Explore <target> with <resources> to discover <information>',
        summary: 'A focused, time-boxed mission for unscripted testing.',
      },
    ],
    patterns: [
      {
        title: 'Test summary report for sign-off',
        text: 'At the end of a cycle, the test lead summarizes scope tested and not tested, results against each exit criterion, open defects with workarounds, and the risks being accepted. The business owner signs off on that document, so the approval is informed and recorded.',
      },
      {
        title: 'Test plans in the work tracking tool',
        text: 'Teams keep test plans, suites and cases in the same tool as requirements and defects, such as Azure Test Plans. Links between work items give traceability and live progress reports without a separate spreadsheet.',
      },
    ],
    docs: [
      doc(
        'What is Azure Test Plans?',
        'https://learn.microsoft.com/en-us/azure/devops/test/overview',
      ),
      doc(
        'Create test plans and test suites',
        'https://learn.microsoft.com/en-us/azure/devops/test/create-a-test-plan',
      ),
      doc(
        'Create manual test cases',
        'https://learn.microsoft.com/en-us/azure/devops/test/create-test-cases',
      ),
      doc(
        'End-to-end traceability',
        'https://learn.microsoft.com/en-us/azure/devops/cross-service/end-to-end-traceability',
      ),
      doc(
        'User acceptance testing',
        'https://learn.microsoft.com/en-us/azure/devops/test/user-acceptance-testing',
      ),
    ],
  },
];
