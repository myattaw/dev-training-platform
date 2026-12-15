import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Systems analysis and design: project phases and feasibility, requirements
 * and stakeholders, process analysis, use cases, context and data flow
 * diagrams, entity-relationship models, decision tables, and design choices
 * (logical versus physical, input design, build versus buy, impact analysis,
 * prototyping, design specifications). Public-sector scenarios, reviewed by hand.
 */

const permitUseCase = plain(`Use case UC-07: Submit building permit application
Primary actor:   Applicant
Preconditions:   The applicant is signed in to the permit portal.
Main flow:
  1. The applicant selects "New permit" and chooses the permit type.
  2. The system shows the application form for that permit type.
  3. The applicant enters the project details and uploads site plans.
  4. The applicant pays the application fee by card.
  5. The system records the application, assigns a permit number
     and emails a receipt.
Postconditions:  The application has the status "Submitted".`);

const renewalDfd = plain(`Level 1 DFD: Professional license renewal

External entities:  Licensee, State Treasury
Processes:          1.0 Validate renewal, 2.0 Calculate fee, 3.0 Issue license
Data stores:        D1 Licenses, D2 Payments

Data flows (from -> to : data)
  Licensee        -> 1.0 Validate renewal : renewal request
  D1 Licenses     -> 1.0 Validate renewal : license record
  1.0             -> 2.0 Calculate fee    : valid renewal
  2.0             -> State Treasury       : fee due notice
  State Treasury  -> D2 Payments          : payment confirmation
  D2 Payments     -> 3.0 Issue license    : paid renewal
  3.0             -> Licensee             : renewed license`);

export const systemsAnalysisFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- Project phases
  ...scenarioFamily(
    'eng-sa-project-phases',
    1,
    'Each phase answers a different question: should we, what is needed, how will it work, build it, does it work, put it live, keep it running.',
    [
      {
        key: 'design-phase',
        question:
          'The requirements for a new vehicle registration system have been approved. The team now produces screen layouts, report layouts, database table definitions and module specifications. Which phase of the project is this?',
        correct: 'Design',
        wrong: ['Initiation and feasibility', 'Analysis', 'Maintenance'],
        why: 'Design turns approved requirements (what the system must do) into a description of how it will do it: screens, reports, data structures and program modules. Feasibility decides whether to start at all, analysis discovers and documents the requirements, and maintenance changes a system that is already in production.',
      },
      {
        key: 'analysis-output',
        question: 'What is the main deliverable of the analysis phase?',
        correct:
          'A requirements specification, agreed with stakeholders, describing what the new system must do and how well',
        wrong: [
          'The source code for the first release',
          'A go-live checklist for the deployment weekend',
          'The physical database schema and the screen layouts',
        ],
        why: 'Analysis studies the business problem and the current process and documents the requirements: the functions the system must provide and the qualities it must have. Screen layouts and the physical schema answer "how" and belong to design; code belongs to construction; a go-live checklist belongs to deployment.',
      },
      {
        key: 'maintenance',
        difficulty: 2,
        question:
          'Eight months after a fishing license system went live, the legislature raises the annual fee, and users report that receipts round the total incorrectly. Which phase does this work belong to?',
        correct:
          'Maintenance: the fee change is adaptive maintenance and the rounding fix is corrective maintenance',
        wrong: [
          'Deployment, because the changes will have to be released',
          'Testing, because the rounding problem is a defect',
          'Initiation, because every change to a live system starts a new project',
        ],
        why: 'Once a system is in production, fixing its defects (corrective), adapting it to new rules or environments (adaptive) and improving it (perfective) are maintenance. Each change still goes through small rounds of analysis, build, test and deployment, but that does not make the work belong to those phases, and routine changes do not need a new project.',
      },
      {
        key: 'iterative-fit',
        difficulty: 2,
        question:
          'Which situation most favors an iterative approach over a sequential (waterfall) one?',
        correct:
          'Residents will use a new self-service portal, nobody is sure what they need, and feedback on working pieces will shape it',
        wrong: [
          'A stable, well-documented nightly batch job is being rewritten with identical inputs and outputs',
          'A contract requires every design document to be signed off before any construction starts',
          'Requirements are fixed in detail by regulation and are not expected to change',
        ],
        why: 'Iterative development pays off when requirements are uncertain and feedback on working software reduces that uncertainty. The other three situations are where a sequential approach works reasonably well: requirements are known and stable, or the contract itself demands a phase-by-phase sign-off.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Feasibility
  ...scenarioFamily(
    'eng-sa-feasibility',
    2,
    'Technical: can it be built and run? Economic: is it worth it? Operational: will it be used? Schedule: can it be ready in time?',
    [
      {
        key: 'economic',
        difficulty: 1,
        question: 'Which question belongs to economic feasibility?',
        correct:
          "Do the expected benefits and savings over the system's life outweigh the cost of building and running it?",
        wrong: [
          'Can the existing database server handle the extra load?',
          'Can the system be live before the new law takes effect on July 1?',
          'Will permit clerks accept and actually use the new process?',
        ],
        why: 'Economic feasibility compares costs (development, licenses, hardware, training, operation) with benefits over the life of the system, often as a cost-benefit analysis or payback period. Server capacity is technical feasibility, the July 1 date is schedule feasibility, and acceptance by clerks is operational feasibility.',
      },
      {
        key: 'operational',
        question:
          'A new case management system is technically sound and would pay for itself in two years. However, caseworkers say they will keep their paper forms because the new screens need twice as many steps, and the union objects to a mandatory productivity dashboard. Which type of feasibility is in question?',
        correct: 'Operational feasibility',
        wrong: ['Economic feasibility', 'Technical feasibility', 'Schedule feasibility'],
        why: 'Operational feasibility asks whether the system will work in the organization: whether people will use it, whether it fits how they work, and whether policies and labor agreements allow it. The scenario already says the technology works and the money adds up; the risk is that the system is built and then not used.',
      },
      {
        key: 'schedule',
        difficulty: 3,
        question:
          'A new statute requires online license applications from January 1. It is now March, and the only viable vendor estimates 14 months for the full system. What should the feasibility study do with this?',
        correct:
          'Report that the full scope is not feasible by January 1, and present alternatives such as a smaller first release that meets the legal minimum',
        wrong: [
          'Report the project as feasible, because the technology exists and the budget is approved',
          'Leave the legal date out of the study, since deadlines are a management concern',
          'Plan to shorten the testing phase until the dates fit',
        ],
        why: 'Schedule feasibility asks whether the system can be delivered when it is needed. A fixed legal date that the estimate misses is exactly what the study must surface, together with options the sponsors can choose from, such as reduced scope or an interim manual process. Cutting testing hides the problem and moves the risk into production.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Requirements and stakeholders
  ...scenarioFamily(
    'eng-sa-requirements',
    2,
    'A requirement is testable when two people can check it independently and reach the same verdict.',
    [
      {
        key: 'functional-payroll',
        difficulty: 1,
        question: 'Which of these is a functional requirement for a payroll system?',
        correct:
          'The system pays overtime at 1.5 times the hourly rate for hours over 40 in a workweek',
        wrong: [
          'A payroll run for 12,000 employees completes within 2 hours',
          'Pay data is encrypted when stored',
          'The system is available 99.9% of the time during business hours',
        ],
        why: 'A functional requirement states something the system does, here a calculation rule. Run time, encryption and availability describe how well, how securely or how reliably the system must work, so they are non-functional requirements, even though they are just as important.',
      },
      {
        key: 'testable-eligibility',
        question: 'Which requirement for a benefits eligibility system is testable as written?',
        correct:
          'The system denies an application when household income exceeds 200% of the federal poverty guideline for the household size',
        wrong: [
          'The system shall be user-friendly for applicants',
          'The system shall process applications quickly',
          'The system shall handle all eligibility cases appropriately',
        ],
        why: 'The eligibility rule names the inputs (household income and size), a precise threshold and the outcome, so a tester can design cases at and around the threshold and anyone gets the same result. "User-friendly", "quickly" and "appropriately" are opinions until someone turns them into measurable criteria.',
      },
      {
        key: 'stakeholder-missed',
        difficulty: 4,
        question:
          'Requirements for a new benefits portal were gathered from program managers and IT. At go-live, the call center is flooded because its staff cannot see the application status that applicants see online, and the accessibility office blocks the launch. What went wrong?',
        correct:
          'Stakeholder identification missed groups affected by the system, such as call center staff and the accessibility office, so their requirements were never captured',
        wrong: [
          'Too many stakeholders were interviewed, so the requirements became unfocused',
          'The developers did not test enough, so they missed these defects',
          'The requirements were written as a list instead of as use cases',
        ],
        why: 'A stakeholder is anyone who affects or is affected by the system, not only those who requested it. Listing stakeholders systematically (users, support staff, oversight bodies, partner agencies, the public) is how requirements like support visibility and accessibility compliance get found in analysis. Testing checks the system against the requirements it was given; it cannot reveal requirements nobody wrote down.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Process analysis and elicitation
  ...scenarioFamily(
    'eng-sa-process-analysis',
    3,
    'Understand how the work is really done today before designing how it should be done.',
    [
      {
        key: 'current-state',
        question:
          'Before designing an online renewal process for professional licenses, the analyst maps how renewals work today: a paper form, the mail room, data entry, a supervisor check of continuing-education hours, and a printed license. What is the main value of this current-state (as-is) analysis?',
        correct:
          'It reveals delays, duplicate steps and hidden business rules, such as the supervisor check, that the future-state design must keep, automate or deliberately drop',
        wrong: [
          'It is the design for the new system, which should reproduce each current step as a screen',
          'It is needed only when the old system is going to be decommissioned',
          'It makes interviews with the people who do the work unnecessary',
        ],
        why: 'The as-is model shows where time and errors come from and which rules the organization actually applies, some of which exist nowhere else in writing. The future-state (to-be) design then improves on it. Copying the current steps onto screens automates the inefficiency, and the map is built from interviews and observation, not instead of them.',
      },
      {
        key: 'elicitation',
        question:
          'In interviews, eligibility clerks say they "just check the application". When the analyst watches them work, they also look the applicant up in two other systems and phone the county office for some cases. Which technique revealed this, and why does it matter?',
        correct:
          'Observation (job shadowing): people leave out steps they do automatically, so watching the work exposes tacit steps and workarounds that interviews miss',
        wrong: [
          'A questionnaire: it reaches more clerks than interviews do',
          'Document analysis: the procedures manual lists every step clerks take',
          'Prototyping: clerks reacted to mockups of the new screens',
        ],
        why: 'The analyst learned this by watching, which is observation. Experienced staff often do not mention routine lookups and workarounds because they no longer think of them as steps, and a procedures manual describes the official process, not these extra checks. Those hidden lookups are requirements: the new system must provide that information or an interface to it.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Use cases
  ...scenarioFamily(
    'eng-sa-use-cases',
    3,
    'A use case describes an interaction from the actor’s point of view: who starts it, what must already be true, the main success path, and the variations.',
    [
      {
        key: 'secondary-actor',
        difficulty: 2,
        question:
          'In UC-07, the card payment in step 4 is processed by an external payment gateway. How should the gateway appear in the use case model?',
        code: permitUseCase,
        correct:
          'As a secondary (supporting) actor outside the system boundary that the system interacts with in step 4',
        wrong: [
          'As the primary actor, because it handles the money',
          'As a step inside the system boundary, because the system calls it',
          'Not at all, because only people can be actors',
        ],
        why: 'An actor is any role outside the system that interacts with it, including other systems. The primary actor starts the use case to reach a goal (the applicant); a secondary actor is one the system relies on to complete it. The gateway is outside the permit system, so it is not a step inside the boundary.',
      },
      {
        key: 'alternate-flow',
        question: 'Where does "the card payment is declined" belong in UC-07?',
        code: permitUseCase,
        correct:
          'In an alternate (exception) flow that branches from step 4 and says what the system does and where the flow resumes or ends',
        wrong: [
          'As a new step 6 at the end of the main flow',
          'As a precondition: "The applicant has a valid card"',
          'Nowhere, because use cases describe only the successful path',
        ],
        why: 'The main flow is the normal success path. Variations and failures are written as alternate or exception flows, each referring to the step where it branches (for example "4a. The payment is declined") and stating the outcome. Errors are where many requirements hide, so leaving them out is a common gap. A precondition must be true before the use case starts and cannot be checked in advance for a card that may be declined.',
      },
      {
        key: 'precondition',
        difficulty: 4,
        question:
          'A reviewer adds a second precondition to UC-07: "The application fee has been paid." What is wrong with this?',
        code: permitUseCase,
        correct:
          'The fee is paid during this use case (step 4), so it cannot be a precondition, which must be true before the use case starts',
        wrong: [
          'Preconditions may only describe whether the actor is signed in',
          'Nothing; preconditions list what must be true when the use case ends',
          'Fees are business rules, which must never appear in a use case',
        ],
        why: 'Preconditions state what must already be true for the use case to begin; postconditions state what is true when it ends successfully. Paying the fee is an outcome of step 4, so the reviewer has put a postcondition-like fact in the wrong place, and it contradicts the flow. Preconditions can be about any relevant state, and use cases often refer to business rules.',
      },
      {
        key: 'ui-detail',
        difficulty: 4,
        question:
          'A reviewer wants step 3 of UC-07 rewritten as "The applicant clicks the blue Upload button in the top-right corner and selects PDF files of up to 10 MB." What is the best response?',
        code: permitUseCase,
        correct:
          'Keep the step about the intent (the applicant uploads site plans); put the screen layout in the interface design, and record the file type and size limits as a business rule or requirement that the step refers to',
        wrong: [
          'Accept it, because the more interface detail a use case has, the more testable it is',
          'Accept it, and add the exact color code of the button for consistency',
          'Delete step 3, since uploads are an interface concern rather than a requirement',
        ],
        why: 'Use cases describe what the actor and system do, independent of a particular screen design, so they stay valid when the layout changes. Button positions and colors belong in the interface design. The file limits are real rules, though, so they are captured as requirements and referenced, not lost.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Context and data flow diagrams
  ...scenarioFamily(
    'eng-sa-data-flow',
    3,
    'In a DFD, data moves only between a process and something else: external entities and data stores never exchange data directly.',
    [
      {
        key: 'context',
        difficulty: 2,
        question: 'What does a context diagram show?',
        correct:
          'The whole system as a single process, with the external entities it exchanges data with and the main data flows between them',
        wrong: [
          'Every process and data store in the system, numbered by level',
          'The database tables and the relationships between them',
          'The order in which screens appear to the user',
        ],
        why: 'The context diagram (level 0) defines the system boundary: what is inside the system, which outside parties it talks to and what data crosses the boundary. Internal processes and data stores appear on the lower-level DFDs, tables belong to an entity-relationship model, and screen order is part of interface design.',
      },
      {
        key: 'illegal-flow',
        question: 'Which data flow in this diagram breaks a DFD rule?',
        code: renewalDfd,
        correct:
          'State Treasury -> D2 Payments: an external entity cannot write to a data store directly; the data must pass through a process such as "Record payment"',
        wrong: [
          'Licensee -> 1.0 Validate renewal: an external entity cannot send data to a process',
          '3.0 -> Licensee: a process cannot send data outside the system',
          'D2 Payments -> 3.0 Issue license: a process cannot read from a data store',
        ],
        why: 'Every data flow must start or end at a process, because only processes transform data. A flow from an external entity straight into a data store means some processing (receiving, validating and recording the payment) is missing from the model. The other three flows are legal: entities send data to processes, processes send results to entities, and processes read from data stores.',
      },
      {
        key: 'balancing',
        difficulty: 4,
        question: [
          'The context diagram for an assistance program shows four flows: Applicant -> system (application), system -> Applicant (decision letter), system -> Federal Verification Service (verification request), and Federal Verification Service -> system (verification result).',
          'The level 1 diagram has the same flows, plus "Employer -> 2.0 Verify income: wage report". What is the problem?',
        ],
        correct:
          'The levels are not balanced: Employer and the wage report cross the system boundary but are missing from the context diagram, so one of the two diagrams is wrong',
        wrong: [
          'Nothing: lower levels are expected to add new external entities as detail grows',
          'Level 1 diagrams must not show external entities at all',
          'Process 2.0 must be numbered 1.1, because it comes from the context diagram',
        ],
        why: 'Balancing means the inputs and outputs of a parent process equal the net inputs and outputs of its child diagram. Lower levels add internal processes, stores and flows, but every flow crossing the system boundary must already appear on the context diagram. Either employers really send wage reports and the context diagram is incomplete, or the level 1 flow is a mistake; the analyst must find out which.',
      },
      {
        key: 'missing-input',
        difficulty: 5,
        question: [
          'In a level 1 DFD, process 2.0 "Calculate monthly benefit" receives one flow, "applicant ID", from 1.0 and sends "monthly benefit amount" to 3.0. The calculation, as documented, needs household income and household size.',
          'Those values are kept in data store D1 Applications. What should the analyst change?',
        ],
        correct:
          'Add a flow from D1 Applications to 2.0 carrying household income and size, because a process can only produce outputs that can be derived from its inputs',
        wrong: [
          'Nothing: a process may read any data it needs without it being drawn',
          'Change 2.0 into a data store, since it only passes the ID along',
          'Move the calculation onto the context diagram, where all data is available',
        ],
        why: 'A DFD must show every piece of data a process uses. An output that cannot be computed from the inputs drawn (sometimes called a gray hole) means a flow is missing, and missing flows become missing interfaces or queries in the design. The process clearly transforms data, so it is not a store, and the context diagram shows no internal processes or stores.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Entity-relationship models
  ...scenarioFamily(
    'eng-sa-data-model',
    3,
    'Each fact should be stored once, in the entity it describes; a relationship that is many on both sides needs an entity of its own.',
    [
      {
        key: 'cardinality',
        difficulty: 2,
        question: 'Which statement does this model allow?',
        code: plain(`APPLICANT    (1)    ---- submits ----  (0..*)  APPLICATION
APPLICATION  (0..*) ---- is for  ----  (1)     PROGRAM`),
        correct:
          'An applicant can exist with no applications, and each application is for exactly one program',
        wrong: [
          'An application can be for two programs at once',
          'Every applicant must have at least one application',
          'An application can exist without an applicant',
        ],
        why: 'Read each end from the other side: one applicant submits zero or more applications, and each application belongs to exactly one applicant. Each application is for exactly one program, and a program can have zero or more applications. The 0 in "0..*" makes applications optional for an applicant; the 1 makes the applicant and the program mandatory for an application.',
      },
      {
        key: 'many-to-many',
        question:
          'In a training records system, an employee can attend many courses and a course has many employees. For each attendance, the registration date and the final grade must be stored. How should this be modeled?',
        correct:
          'An associative entity such as ENROLLMENT, related one-to-many to EMPLOYEE and to COURSE, holding the registration date and grade',
        wrong: [
          'A course ID attribute on EMPLOYEE, with the date and grade also on EMPLOYEE',
          'A comma-separated list of employee IDs in an attribute of COURSE',
          'Registration date and grade as attributes of COURSE',
        ],
        why: 'A many-to-many relationship cannot be implemented directly in a relational database, and here the relationship has its own attributes, which belong to neither side: the grade is for one employee in one course. An associative entity resolves it into two one-to-many relationships. A course ID on EMPLOYEE allows only one course, and a list inside a column cannot be joined, constrained or indexed properly.',
      },
      {
        key: 'transitive',
        difficulty: 4,
        question:
          'In this case management design, a client’s name and phone are repeated on every case for that client, and a phone change has to be made in many rows. What change fixes the design?',
        code: plain(`CASE (case_id PK, client_id, client_name, client_phone,
      worker_id, worker_name, opened_date, status)`),
        correct:
          'Move client attributes into a CLIENT entity and worker attributes into a WORKER entity, keeping client_id and worker_id in CASE as foreign keys',
        wrong: [
          'Add an index on client_name so the rows to update are found faster',
          'Keep the table and run a nightly job that copies the latest phone number to every case',
          'Split CASE into CASE_OPEN and CASE_CLOSED tables by status',
        ],
        why: 'client_name and client_phone depend on client_id, not on the case (a transitive dependency), which violates third normal form and causes update anomalies. The same is true of worker_name. Giving each its own entity stores every fact once. An index speeds up the multi-row update but does not remove it, and a synchronization job treats the symptom while the copies can still disagree.',
      },
      {
        key: 'partial-dependency',
        difficulty: 5,
        question:
          'Inspectors record a result for each checklist item on each inspection. The key is (inspection_id, item_code). What is wrong with this design?',
        code: plain(`INSPECTION_RESULT (inspection_id PK, item_code PK,
                   item_description, result, inspector_note)`),
        correct:
          'item_description depends on item_code alone, only part of the key, so it repeats for every inspection; it belongs in a CHECKLIST_ITEM entity',
        wrong: [
          'result depends on only part of the key, so it belongs in an INSPECTION entity',
          'The key should be inspection_id alone, so each inspection has one row',
          'Nothing; every attribute depends on the whole key, so it is in second normal form',
        ],
        why: 'Second normal form requires every non-key attribute to depend on the whole composite key. The description of item "E-12" is the same on every inspection, so it is a partial dependency and will be repeated and can drift. result and inspector_note describe one item on one inspection, so they do depend on the whole key; making inspection_id the only key would allow just one item per inspection.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Decision tables
  ...scenarioFamily(
    'eng-sa-decision-tables',
    3,
    'Each column is one rule: a combination of condition values and the actions to take. A dash means the condition does not matter for that rule.',
    [
      {
        key: 'read',
        difficulty: 2,
        question:
          'An applicant who is not a veteran has a household income of $45,000. According to this decision table, what happens?',
        code: plain(`Conditions                      R1  R2  R3  R4
Applicant is a veteran           Y   Y   N   N
Household income below $30,000   Y   N   Y   N
Actions
Waive the application fee        X   X   X
Charge the full fee                          X`),
        correct: 'Rule R4 applies: the full fee is charged',
        wrong: [
          'Rule R3 applies: the fee is waived',
          'Rule R2 applies: the fee is waived',
          'No rule applies, so the case goes to a supervisor',
        ],
        why: 'Not a veteran is N in the first row, and $45,000 is not below $30,000, so N in the second row. Only R4 has N and N, and its action is to charge the full fee. R3 is for non-veterans with low income, R2 for veterans above the income limit.',
      },
      {
        key: 'count',
        question:
          'A fee reduction rule depends on three yes/no conditions: state resident, age 65 or older, and disabled. How many rules (columns) does the complete decision table have before any simplification?',
        correct: '8',
        wrong: ['3', '6', '9'],
        why: 'Each yes/no condition doubles the number of combinations: 2 x 2 x 2 = 8. Listing them all is what makes a decision table useful, because it forces the business to state an outcome for combinations nobody thought about. Rules can then be merged with "does not matter" entries where the outcome is the same.',
      },
      {
        key: 'contradiction',
        difficulty: 5,
        question: 'What is wrong with this decision table for a hunting license fee?',
        code: plain(`Conditions               R1  R2  R3  R4
State resident            Y   Y   Y   N
Age 65 or older           Y   -   N   -
Disabled                  -   Y   N   -
Actions
Reduced fee               X
Standard fee                  X   X   X

(-) = does not matter`),
        correct:
          'R1 and R2 both match a resident who is 65 or older and disabled, and they prescribe different fees, so the table contradicts itself',
        wrong: [
          'It does not cover non-residents',
          'It is incomplete, because three conditions need 8 columns',
          'Dashes are not allowed, because every condition needs a value in every rule',
        ],
        why: 'Expand the dashes: R1 covers Y-Y-Y and Y-Y-N, R2 covers Y-Y-Y and Y-N-Y, R3 is Y-N-N and R4 covers all four non-resident combinations. All 8 combinations are covered, but Y-Y-Y appears in R1 (reduced) and R2 (standard). Overlapping rules with different actions must be resolved with the business before anyone codes or tests it.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Design decisions
  ...scenarioFamily(
    'eng-sa-design',
    3,
    'Separate what the design must achieve from how a particular technology achieves it, and look at the whole life of the system.',
    [
      {
        key: 'logical-physical',
        question: 'Which statement belongs to physical design rather than logical design?',
        correct:
          'Case notes are stored in a SQL Server table with an `nvarchar(max)` column for the text and an index on (case_id, created_at)',
        wrong: [
          'A case has many notes, and each note records who wrote it and when',
          'A caseworker can add a note to any open case assigned to them',
          'Supervisors review notes as part of the case history',
        ],
        why: 'Logical design describes data and processing independent of technology: entities, attributes, relationships and rules. Physical design decides how a specific platform implements them: database product, data types, indexes, files and servers. The other three statements would stay true whatever database the agency chose.',
      },
      {
        key: 'input-design',
        difficulty: 2,
        question:
          'Which input design is best for the "Date of birth" field on an online benefits application?',
        correct:
          'A date field that rejects impossible and future dates with a message next to the field saying what to fix, keeping everything else the applicant entered',
        wrong: [
          'A free-text box, with a nightly report of unreadable dates for staff to follow up',
          'Checking all fields only on the final page, and clearing the form if anything is wrong',
          'Three drop-downs for day, month and year that accept combinations such as February 31',
        ],
        why: 'Good input design prevents errors at the point of entry, explains them where they occur, and never makes users repeat work. Free text pushes cleanup onto staff after the fact, clearing the form punishes the user, and drop-downs that accept impossible dates still let invalid data in.',
      },
      {
        key: 'prototype',
        difficulty: 2,
        question:
          'Inspectors cannot describe what they want from a new inspection scheduling screen, and the requirements change in every meeting. What technique helps most?',
        correct:
          'Build a quick prototype, even clickable mockups, review it with inspectors, and refine the requirements from their reactions',
        wrong: [
          'Freeze the requirements as they stand today and start building',
          'Write a longer requirements document with more detail before meeting again',
          'Let the developers decide what the screen should do',
        ],
        why: 'People often cannot specify a screen in the abstract but react quickly and precisely to something they can see and click. A prototype turns vague discussion into concrete feedback cheaply. Freezing unstable requirements just moves the change requests to later, when they cost more.',
      },
      {
        key: 'build-buy',
        difficulty: 4,
        question:
          'A state agency needs a new payroll system. Commercial products meet about 90% of its requirements, including tax tables that the vendor keeps up to date. The remaining 10% are agency-specific reports. What is usually the best option?',
        correct:
          "Buy (or subscribe to) a commercial product, configure it, and produce the reports with its reporting tools or a separate add-on, without changing the vendor's core code",
        wrong: [
          'Build a custom payroll system, so that 100% of the requirements are met exactly',
          'Buy the product and modify its source code to add the reports directly',
          'Postpone the decision until a product meets every requirement',
        ],
        why: "Payroll is a common, regulated function where a vendor that maintains tax tables and compliance updates carries a large ongoing cost for you. The gap is in reporting, which can be met at the edges. Modifying a vendor's core code makes every upgrade a merge project and can void support; building from scratch takes on the whole maintenance burden for a 10% gap.",
      },
      {
        key: 'trace-fix',
        difficulty: 5,
        question:
          'During system testing of a benefits system, testers find that the household-size rule works exactly as the design specifies, but the design misread the statute. What should happen?',
        correct:
          'Correct the requirement and design at the source, then trace the change forward to the affected code and test cases so every artifact agrees again',
        wrong: [
          'Fix only the code, since the code is what runs in production',
          'Change the test case to expect the current behavior, since it matches the design',
          'Close the issue as "works as designed" and log it for a future project',
        ],
        why: 'The defect is in the design, so that is where the fix starts; otherwise the specification keeps describing the wrong rule and the next change re-introduces the error. Traceability from requirement to design, code and tests shows exactly what else must change. Adjusting the test to match a known-wrong design hides a legal compliance problem.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Select all that apply
  ...selectFamily(
    'eng-sa-artifacts-select',
    3,
    'Judge each option on its own: is it true of this artifact or this activity?',
    [
      {
        key: 'requirement-problems',
        question: 'Which problems does this requirement have?',
        code: plain(`REQ-14  The system should allow supervisors to approve or reject
        applications and notify the applicant, and it should be easy to use.`),
        right: [
          'It combines several requirements, so it cannot be traced or tested as a single unit',
          '"Easy to use" is not measurable',
          '"Should" leaves unclear whether the requirement is mandatory',
        ],
        wrong: [
          'It names a role (supervisors) instead of a specific person',
          'It does not state which programming language to use',
        ],
        why: 'A good requirement states one thing, is mandatory or optional in clear terms ("shall" or "must" by convention), and is verifiable. REQ-14 mixes approval, rejection, notification and usability, so it could be half done and still look met. Requirements should name roles, not people, and should not dictate implementation details such as the language.',
      },
      {
        key: 'impact-analysis',
        difficulty: 4,
        question:
          'A change request asks to lengthen case numbers from 8 to 10 digits. Before estimating, which of these should the impact analysis examine?',
        right: [
          'Database columns, keys and indexes that store case numbers',
          'Files and interfaces exchanged with other agencies that carry case numbers',
          'Screens, reports, letters and validation rules that display or check case numbers',
        ],
        wrong: [
          'Only the screen where new case numbers are entered',
          "The developers' workstation setup",
        ],
        why: 'Impact analysis traces everything that depends on the item being changed: data structures, other systems and partners, and every place it is displayed, printed or validated. Interfaces are the easiest to miss and the most expensive to break, because another organization has to change too. Looking only at the entry screen badly underestimates the work.',
      },
      {
        key: 'design-spec',
        question:
          'A design specification is being written for a new "Renew license" module. Which of these belong in it?',
        right: [
          'The inputs, outputs and processing rules, including how the fee is calculated',
          'The data the module reads and writes, and its interfaces to other systems',
          'How invalid input and failures are handled, and the messages users see',
        ],
        wrong: [
          'The project’s steering committee minutes',
          "Each developer's hours spent on the module",
        ],
        why: 'A design specification tells developers and testers how the module must work: inputs, outputs, processing rules, data, interfaces and error handling, traced back to the requirements. Meeting minutes and effort records are project management documents; they do not describe the design.',
      },
    ],
  ),
];
