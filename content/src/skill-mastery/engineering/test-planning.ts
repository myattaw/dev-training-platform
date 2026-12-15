import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Test planning and execution: test plans, entry and exit criteria, test case
 * design (equivalence partitioning, boundary values, decision tables),
 * traceability, test levels and types, recording results, defect reports,
 * severity and priority, retesting and regression, risk-based selection, test
 * data and sign-off. Artifacts are shown as text and reviewed by hand.
 */

const renewalRtm = plain(`Requirements traceability matrix: license renewal (release 4.2)

Req     Description                                   Test cases
REQ-01  Licensee can submit a renewal online           TC-01, TC-02
REQ-02  Renewal fee waived when income < $30,000       TC-05
REQ-03  Receipt emailed within 5 minutes of payment
REQ-04  Supervisor can reassign a renewal for review   TC-07, TC-08, TC-09`);

export const testPlanningFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- Test plans and criteria
  ...scenarioFamily(
    'eng-tp-test-plan',
    2,
    'A test plan makes the testing agreements explicit before execution starts: what, how, where, who, when, and what counts as finished.',
    [
      {
        key: 'out-of-scope',
        question:
          'The test plan for a payroll release lists "Out of scope: the state tax withholding module (unchanged in this release)". Why state this?',
        correct:
          'So everyone knows what will not be tested in this cycle, and the risk of not testing it is an explicit, agreed decision rather than an assumption',
        wrong: [
          'Because modules that are out of scope can never contain defects',
          'To show the tax team that their module does not need tests in future releases',
          'Because test plans may list only the features that will not be tested',
        ],
        why: 'Listing what is out of scope prevents stakeholders from assuming everything was tested and lets them challenge the decision before testing starts. Unchanged code can still break through shared components, which is why the decision is recorded with its rationale and limited to this cycle. A plan states both in-scope and out-of-scope items.',
      },
      {
        key: 'entry-criteria',
        difficulty: 3,
        question: 'Which of these is an entry criterion for system testing?',
        correct:
          'The build is deployed to the test environment, the smoke test passes, and the test data is loaded',
        wrong: [
          'All severity 1 and 2 defects are closed',
          'The business owner has signed off the test summary report',
          'Every planned test case has been executed',
        ],
        why: 'Entry criteria say when testing can usefully start, so testers do not waste time on a build or environment that is not ready. Closed critical defects, executed test cases and business sign-off describe the end of testing; they are exit criteria or completion steps.',
      },
      {
        key: 'exit-criteria',
        difficulty: 4,
        question: [
          'Exit criteria: 100% of planned tests executed, at least 95% passed, and no open severity 1 or 2 defects.',
          'Status: 100% executed, 97% passed, one open severity 2 defect: "Approved permits print last year’s fee schedule." The release manager wants to sign off because the pass rate is above target. What is correct?',
        ],
        correct:
          'The exit criteria are not met; release needs the defect fixed, or a documented decision by the business owner to accept the risk',
        wrong: [
          'The exit criteria are met, because 97% is above 95%',
          'Lower the defect to severity 3, so the criteria are met',
          'Remove the failing test case from the plan, so 100% of the remaining tests pass',
        ],
        why: 'Every exit criterion must be met; a high pass rate does not cancel the rule on open critical defects. If the business decides to release anyway, that is a risk acceptance by someone with authority, recorded as such. Reclassifying the defect or deleting the test to make the numbers fit hides a real problem from the people who must decide.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Test cases
  ...scenarioFamily(
    'eng-tp-test-cases',
    2,
    'Another tester should be able to run the test case without asking questions and reach the same verdict.',
    [
      {
        key: 'no-expected-result',
        difficulty: 1,
        question: 'What is the main problem with this test case?',
        code: plain(`ID:               TC-031
Title:            Test renewal
Steps:            1. Sign in.  2. Renew a license.  3. Check it works.
Expected result:  (blank)`),
        correct:
          'It has no expected result and no specific data, so two testers could judge the same outcome differently',
        wrong: [
          'It has too few steps to be a real test case',
          'Test cases should not have identifiers',
          'It must be automated before it can be run',
        ],
        why: 'Without an expected result, "check it works" is each tester’s opinion, so the case cannot reliably pass or fail. It also does not say which license, user or renewal date to use. Short test cases are fine, identifiers are needed for traceability, and manual test cases are perfectly valid.',
      },
      {
        key: 'preconditions',
        question:
          'TC-044 says: "Search for case 2024-118. Expected: the case status is Closed." In a freshly refreshed test environment it fails, because case 2024-118 does not exist. What is missing from the test case?',
        correct:
          'Preconditions and test data: what must exist before the steps run, such as a closed case and how to create it',
        wrong: [
          'More detailed steps for the search screen',
          'A screenshot of the expected search results',
          'Nothing; the environment should never be refreshed',
        ],
        why: 'A test case depends on a starting state. Stating preconditions and the data needed (or a setup step that creates it) makes the case repeatable in any environment and after any refresh. The steps were clear; the case simply assumed data that only existed in one environment at one time.',
      },
      {
        key: 'expected-result',
        question:
          'Which expected result is best for the test "Submit an application with the date of birth left blank"?',
        correct:
          'The application is not submitted; "Enter your date of birth" appears next to the field; all other entered values are kept',
        wrong: [
          'An error occurs',
          'The system handles the missing value correctly',
          'The tester checks the screen for problems',
        ],
        why: 'A good expected result is specific and observable: what the system does, what message appears and where, and what happens to the rest of the data. "An error occurs" would pass on a crash, and "handles correctly" or "checks the screen" leaves the verdict to the tester’s judgment.',
      },
      {
        key: 'multiple-behaviors',
        difficulty: 3,
        question:
          'TC-050 submits a permit application, edits it, withdraws it, and checks the refund, with one expected result at the end: "Refund issued." Testing stops at the edit step because it fails. What is the best improvement?',
        correct:
          'Split it into separate test cases for submit, edit, withdraw and refund, each with its own preconditions and expected result',
        wrong: [
          'Add more steps so the case also covers resubmission',
          'Keep it, and mark it Passed if the refund works in a later attempt',
          'Remove the expected result, since the case covers too much to have one',
        ],
        why: 'A test case that covers several behaviors with one expected result hides which behavior failed, and one failure blocks all the later checks. Separate cases report each behavior independently, trace to their own requirements, and can be rerun individually after a fix.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Test design techniques
  ...scenarioFamily(
    'eng-tp-design-techniques',
    3,
    'Values in the same partition should behave the same way; defects cluster at the edges between partitions.',
    [
      {
        key: 'partitions',
        difficulty: 2,
        question:
          'A youth employment program accepts applicants aged 16 to 24 inclusive (whole years). Using equivalence partitioning, how many partitions does the age input have, counting both valid and invalid ones?',
        correct: 'Three: under 16, 16 to 24, and 25 or older',
        wrong: [
          'One: any whole number',
          'Nine: one for each eligible age',
          'Two: ages 16 to 20 and ages 21 to 24',
        ],
        why: 'Equivalence partitioning groups inputs the system should treat the same. Ages below the range are rejected for one reason, ages above for another, and every age inside is accepted, so there are three partitions, two of them invalid. Testing each eligible age separately adds nothing, and splitting the valid range at 20 invents a distinction the rule does not make.',
      },
      {
        key: 'boundary-values',
        question:
          'For the same rule, ages 16 to 24 inclusive, which set of values does two-value boundary value analysis select?',
        correct: '15, 16, 24, 25',
        wrong: ['16 and 24', '0, 16, 24, 100', '15, 20, 25'],
        why: 'Boundary value analysis tests each boundary value and its nearest neighbor on the other side: 15 and 16 at the lower edge, 24 and 25 at the upper edge. These catch `>` written instead of `>=` and similar mistakes. Testing only 16 and 24 misses errors that wrongly accept 15 or 25; 0 and 100 are far from any boundary.',
      },
      {
        key: 'missing-partition',
        question:
          'The field "Number of dependents" accepts whole numbers from 0 to 20. The test set is 5, -1 and 21. Which partition is still untested?',
        correct: 'Input that is not a whole number at all, such as `abc`, `2.5` or an empty field',
        wrong: [
          'Another valid number, such as 6',
          'A much larger number, such as 1,000,000',
          'The number 10, in the middle of the range',
        ],
        why: '5 covers the valid partition, -1 is below the range and 21 is above it. Another valid or out-of-range number belongs to a partition that is already covered. Input that is not a whole number is a different kind of invalid input, handled by different code, so it needs its own test.',
      },
      {
        key: 'money-boundary',
        difficulty: 4,
        question:
          'A fee waiver applies when annual household income is below $30,000.00. Incomes are entered in dollars and cents. Which pair of values tests the boundary?',
        correct: '$29,999.99 and $30,000.00',
        wrong: ['$29,999.00 and $30,001.00', '$0.00 and $30,000.00', '$15,000.00 and $45,000.00'],
        why: 'The boundary lies between the highest waived amount, $29,999.99, and the lowest charged amount, $30,000.00. With cents, the smallest step is one cent, so whole-dollar values leave a gap where a wrong comparison could hide. The other pairs sit inside the partitions instead of on either side of the edge.',
      },
      {
        key: 'decision-table-gap',
        difficulty: 4,
        question: 'Which rule in this decision table has no test yet?',
        code: plain(`Expedited processing rules
Conditions             R1   R2   R3   R4
Application complete    N    Y    Y    Y
Applicant is veteran    -    Y    N    N
Medical hardship        -    -    Y    N
Expedite?               No   Yes  Yes  No

Existing tests
T1  complete = N, veteran = Y, hardship = N   -> No
T2  complete = Y, veteran = Y, hardship = N   -> Yes
T3  complete = Y, veteran = N, hardship = N   -> No`),
        correct: 'R3: complete, not a veteran, with a medical hardship, expedited',
        wrong: [
          'R1: incomplete application, not expedited',
          'R2: complete, veteran, expedited',
          'R4: complete, not a veteran, no hardship, not expedited',
        ],
        why: 'Match each test to the rule whose conditions it satisfies: T1 is incomplete (R1), T2 is a complete veteran (R2), and T3 is complete with neither veteran status nor hardship (R4). No test covers the hardship path, R3. Testing one case per rule is the minimum for decision-table testing; the hardship path is untested, even though it grants expedited processing.',
      },
      {
        key: 'date-boundaries',
        difficulty: 5,
        question:
          'Rule: a renewal received on or before the expiration date is on time; from the day after, a late fee applies; a renewal received more than 60 days after expiration is refused, because the license has lapsed. Which set of receipt dates tests every boundary?',
        correct: 'The expiration date, the day after it, 60 days after it, and 61 days after it',
        wrong: [
          'The expiration date and 60 days after it',
          'The day before the expiration date, the expiration date, and 61 days after it',
          '30 days after the expiration date and 90 days after it',
        ],
        why: 'There are two boundaries. On time versus late lies between the expiration date and the next day; late versus lapsed lies between day 60 (still late, because only "more than 60" lapses) and day 61. Each boundary needs the values on both sides. The other sets miss at least one side of a boundary, so an off-by-one error in either rule could pass.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Traceability
  ...scenarioFamily(
    'eng-tp-traceability',
    3,
    'Trace in both directions: from each requirement to its tests, and from each test back to a requirement.',
    [
      {
        key: 'coverage-gap',
        difficulty: 2,
        question: 'What does this traceability matrix show?',
        code: renewalRtm,
        correct:
          'REQ-03 has no test case, so it could be released unverified; add a test or record why it is not tested',
        wrong: [
          'REQ-04 is over-tested, so two of its test cases should be dropped',
          'REQ-01 has failed its tests',
          'The matrix is complete, because most requirements have tests',
        ],
        why: 'A traceability matrix makes gaps visible: every requirement should map to at least one test, and REQ-03 maps to none. The number of tests per requirement depends on its rules and risk, so three tests for reassignment are not a problem in themselves. The matrix shows coverage, not results; a separate execution status would show pass or fail.',
      },
      {
        key: 'requirement-change',
        question:
          'The business changes REQ-02: the fee is now waived when income is below $32,500. How does the matrix help?',
        code: renewalRtm,
        correct:
          'It points to TC-05 as the test case to update and rerun, and identifies the requirement whose tests define the regression scope for the change',
        wrong: [
          'It shows that all nine test cases must be rewritten',
          'It does not help, because matrices are only used for audits after release',
          'It shows that REQ-02 should be deleted and re-added with a new number',
        ],
        why: 'Traceability works in both directions. From a changed requirement you find the exact tests to revise (here TC-05, which must now test around $32,500) and rerun. Without the matrix, someone has to search every test case by hand and is likely to miss one.',
      },
      {
        key: 'orphan-tests',
        difficulty: 4,
        question:
          'A review finds that test cases TC-40 to TC-44 trace to no requirement in the matrix. What should happen?',
        correct:
          'Find out what they test: either link them to a requirement missing from the matrix, adding it if needed, or retire them if they check behavior nobody requires',
        wrong: [
          'Delete them immediately, because tests without requirements are always waste',
          'Keep running them and leave the matrix as it is',
          'Link them to REQ-01, since every test relates to submitting renewals',
        ],
        why: 'Backward traceability exposes two possible problems: undocumented behavior that the system really must have (a missing requirement) or effort spent testing something nobody needs. Only investigation tells which. Deleting them may lose the only check of an unwritten rule, and linking them to an arbitrary requirement makes the matrix lie.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Test levels and types
  ...scenarioFamily(
    'eng-tp-test-levels',
    2,
    'Ask who runs the test, against which build, and what question it answers.',
    [
      {
        key: 'smoke',
        difficulty: 1,
        question:
          'After each new build is deployed to the test environment, a tester spends 15 minutes checking that the application starts, users can sign in, and the main screens open, before detailed testing begins. What is this called?',
        correct: 'A smoke test',
        wrong: ['User acceptance testing', 'A full regression test', 'Performance testing'],
        why: 'A smoke test is a short, broad check that a build is stable enough to be worth testing further. If it fails, the build goes back without wasting a day of detailed testing. Regression testing is much broader, UAT is done by business users against their needs, and performance testing measures speed under load.',
      },
      {
        key: 'uat',
        question:
          'For a new unemployment claims system, who performs user acceptance testing, and what does it check?',
        correct:
          'Business users, such as claims staff and program owners, check with realistic scenarios that the system supports their work and meets the business requirements',
        wrong: [
          'Developers check that each method returns the right values',
          'The vendor’s QA team checks that the previous release’s features still work',
          'The security team checks whether the system can be broken into',
        ],
        why: 'UAT validates the system from the business side: the people who will use or own it confirm it does the job, usually as the last step before sign-off and go-live. Method-level checks are unit testing, rechecking old features is regression testing, and attempts to break in are security testing.',
      },
      {
        key: 'integration',
        question:
          'The permit system sends approved permits to the county GIS mapping system every night. Which test level checks that the file is produced in the agreed format and that the GIS system loads it correctly?',
        correct: 'Integration testing between the two systems',
        wrong: [
          'Unit testing of the export method',
          'User acceptance testing by permit clerks',
          'A smoke test of the permit system',
        ],
        why: 'Integration testing checks the interaction between components or systems, here the agreed file format on one side and the import on the other. A unit test of the export cannot show that the GIS system accepts the file, clerks do not see the interface, and a smoke test only checks that the permit system runs.',
      },
      {
        key: 'system-vs-uat',
        difficulty: 4,
        question:
          'System testing passed with no open defects. In UAT, clerks reject the release because the intake screen’s field order does not match the paper form they type from, which doubles their data entry time. What does this show?',
        correct:
          'System testing checks the system against its specification; UAT checks it against real business needs, and here it caught a requirement that analysis missed',
        wrong: [
          'System testing was done incorrectly and must be repeated',
          'The clerks should be told to test only against the specification',
          'The issue should be closed as "works as designed" with no further action',
        ],
        why: 'Verification asks "did we build the system right?" and validation asks "did we build the right system?". A system can meet its specification and still fail its users when the specification is missing something. This is exactly what UAT is for; the finding should become a requirement change, not be dismissed.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Executing tests and reporting defects
  ...scenarioFamily(
    'eng-tp-execution',
    3,
    'Results and defect reports are evidence for other people: they must be able to trust them and act on them without asking you.',
    [
      {
        key: 'blocked',
        difficulty: 1,
        question:
          'TC-12 tests paying a renewal fee by card, but the test environment’s payment service is down, so it cannot be run. How should it be recorded?',
        correct: 'Blocked, with the reason and a reference to the environment issue',
        wrong: ['Failed', 'Passed', 'Removed from the test plan'],
        why: 'Failed means the test ran and the system behaved incorrectly; here the system under test was never exercised. Blocked tells the test manager that the case still needs to be run and what is stopping it. Marking it passed or removing it would overstate how much was tested.',
      },
      {
        key: 'evidence',
        question:
          'A tester marks 40 test cases Passed in a spreadsheet, with no dates, build numbers or notes. An auditor later asks what was tested. What should have been recorded?',
        correct:
          'For each execution: the build or version, environment, date, tester, actual result, and evidence such as screenshots or record IDs',
        wrong: [
          'Only the overall pass rate, since auditors look at totals',
          'Nothing more; Passed means the expected result was seen',
          'The test steps copied again into the result column',
        ],
        why: 'A result is only meaningful for a specific build in a specific environment, and evidence lets others confirm it without rerunning the test. That matters for audits, for comparing against later builds, and for investigating defects found after release. A bare "Passed" cannot be checked or tied to what was released.',
      },
      {
        key: 'severity-priority',
        question:
          'The agency’s name is misspelled on the home page of the public portal, which launches tomorrow with press coverage. How should the defect be classified?',
        correct:
          'Low severity, because nothing malfunctions, but high priority, because it must be fixed before launch',
        wrong: [
          'High severity and high priority, because the public will see it',
          'Low severity and low priority, because it is only text',
          'Severity and priority are always set to the same level',
        ],
        why: 'Severity describes the impact on the system’s function; priority describes how urgently the business wants it fixed. A misspelling breaks nothing, but its visibility at launch makes it urgent. The opposite also happens: a severe crash in a rarely used function can wait if a workaround exists. Keeping the two separate lets each be judged on its own.',
      },
      {
        key: 'retest-regression',
        question:
          'A developer fixes defect D-88 in the late-fee calculation. What testing is needed before the fix is accepted?',
        correct:
          'Retest the D-88 scenario to confirm the fix, and run regression tests on related areas, such as other fee rules and receipts, to check nothing else broke',
        wrong: [
          'Only rerun the steps from D-88',
          'Rerun every test case in the plan for each individual fix',
          'Close D-88 based on the developer’s unit test',
        ],
        why: 'Retesting (confirmation testing) checks that this defect is gone; regression testing checks that the change did not break something that worked before. Rerunning only the defect steps misses side effects, and rerunning everything for every fix rarely fits the schedule. Independent confirmation by the tester is what closes a defect.',
      },
      {
        key: 'cannot-reproduce',
        difficulty: 4,
        question:
          'A defect report says only "Sometimes the eligibility result is wrong." The developer cannot reproduce it and closes it. What should the tester do?',
        correct:
          'Collect the specific cases where it happened, the input data, the user role, the build and environment, the time and any log entries, and reopen it with expected versus actual results',
        wrong: [
          'Reopen it unchanged and raise its priority so it gets attention',
          'Accept the closure, since defects that cannot be reproduced do not exist',
          'Ask the developer to keep trying different inputs until it fails',
        ],
        why: 'An intermittent defect usually depends on specific data, a role, timing or configuration. The report has to supply those details, plus what result was expected and what appeared, so someone else can reproduce it. Raising the priority of a report nobody can act on does not help, and the tester is the one who saw the failure.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Risk, data and completion
  ...scenarioFamily(
    'eng-tp-risk-and-data',
    4,
    'When you cannot test everything, test what matters most, say clearly what was not tested, and let the business own the remaining risk.',
    [
      {
        key: 'production-data',
        difficulty: 3,
        question:
          'Testers ask for a copy of the production benefits database, including Social Security numbers, so their tests are realistic. What is the right approach?',
        correct:
          'Use synthetic data or properly masked data that keeps realistic patterns; real personal data does not belong in test environments',
        wrong: [
          'Copy it, because test environments are internal to the agency',
          'Copy only the first 100 records, so less personal data is exposed',
          'Copy it, and delete it when testing ends',
        ],
        why: 'Test environments usually have weaker access controls, more users and more copies than production, and privacy laws and agency policies restrict using personal data for purposes such as testing. Masking or generating data gives realistic tests without the exposure. Fewer records or a later deletion still expose real people’s data.',
      },
      {
        key: 'charter',
        difficulty: 3,
        question: 'Which is a well-written exploratory testing charter?',
        correct:
          'Explore the renewal payment step with declined, expired and duplicate card payments, to discover how payment failures are handled. 60 minutes; note any confusing messages.',
        wrong: [
          'Test everything in the new release.',
          'Click around the application until something breaks.',
          'Run TC-01 to TC-20 exactly as written and record the results.',
        ],
        why: 'A charter gives exploratory testing a target, resources or techniques, and a purpose, within a time box, while leaving the tester free to follow what they find. "Everything" and "click around" give no focus or way to report coverage. Running scripted cases is scripted testing, not exploration.',
      },
      {
        key: 'risk-based',
        question:
          'The release date has moved up: only 2 of the 5 planned test days remain, and there are 400 regression test cases. What is the best approach?',
        correct:
          'Rank tests by risk: run those covering the changed areas and the most critical, most used functions first, such as payments and eligibility decisions, and report which tests were not run',
        wrong: [
          'Run the test cases in ID order until time runs out',
          'Run the quickest test cases first, to get the highest number executed',
          'Skip testing and rely on users to report problems after release',
        ],
        why: 'Risk combines the likelihood of failure (changed or complex code) with its impact (money, legal decisions, many users). Testing in risk order means that whenever time runs out, the most important checks are done. Reporting what was not run lets the business decide whether to accept the remaining risk. ID order and speed have nothing to do with risk.',
      },
      {
        key: 'shared-data',
        question:
          'Tests fail at random because testers share the same test applicant records and change their status during their own tests. What fixes this?',
        correct:
          'Give each tester or test its own data, created by setup scripts or reserved per tester, and reset the data to a known state before each test cycle',
        wrong: [
          'Ask testers to rerun failed tests until they pass',
          'Have testers announce in chat which records they are using',
          'Mark the affected test cases as optional',
        ],
        why: 'Tests that share and modify the same records depend on who ran what before them, so results reflect timing rather than the system. Isolated, reproducible test data makes each result trustworthy. Rerunning until green hides real defects, chat coordination does not scale, and making tests optional removes the coverage instead of fixing it.',
      },
      {
        key: 'sign-off',
        difficulty: 5,
        question:
          'UAT ends with two open low-severity defects, each with a documented workaround. What should accompany the business owner’s sign-off?',
        correct:
          'A test summary report: what was and was not tested, results against the exit criteria, open defects with their workarounds and the accepted risks, and the owner’s recorded approval',
        wrong: [
          'Nothing; a verbal approval in the final meeting is enough',
          'The full list of every executed test step, without a summary',
          'A statement that the system is defect-free',
        ],
        why: 'Sign-off is an informed decision, and the summary report is what informs it: coverage, results, known problems and the risks being accepted, with the approval recorded so it can be referred to later. A raw step list is too detailed to decide on, a verbal approval leaves no record, and claiming the system is defect-free is false here.',
      },
      {
        key: 'regression-scope',
        difficulty: 5,
        question:
          'A shared address validation library used by the permit, licensing and case management systems was changed to handle new ZIP+4 formats. The change was made by the permit team. What regression scope is appropriate?',
        correct:
          'All three systems, focused on where addresses are entered, validated, printed or sent to other systems, as identified through impact analysis',
        wrong: [
          'Only the permit system, because its team made the change',
          'Only the library’s own unit tests, because the change is inside the library',
          'Full regression of every function in all three systems, regardless of address use',
        ],
        why: 'Regression scope follows the change’s reach, not the team that made it. A shared component affects every consumer, but only the functions that use it. Unit tests of the library cannot show how each system handles the new results, and testing unrelated functions spends limited time where the change cannot have an effect.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Select all that apply
  ...selectFamily(
    'eng-tp-plan-select',
    2,
    'A test plan is the agreement on how testing will be done, not the record of the product itself.',
    [
      {
        key: 'plan-contents',
        question: 'Which of these belong in a test plan for a release?',
        right: [
          'Features in scope and out of scope',
          'Test environments and test data',
          'Roles, responsibilities and schedule',
          'Entry and exit criteria',
          'Testing risks and how they will be handled',
        ],
        wrong: [
          'The source code of the features to be tested',
          'Individual testers’ performance ratings',
        ],
        why: 'A test plan describes the scope, approach, environments, data, people, schedule, criteria and risks for testing, so everyone agrees in advance. Source code is the thing under test, not part of the plan, and performance ratings are personnel records.',
      },
      {
        key: 'defect-report',
        difficulty: 2,
        question:
          'A defect report says only: "Renewal broken, please fix ASAP." Which details should a useful defect report add?',
        right: [
          'Numbered steps to reproduce, with the data used',
          'Expected result and actual result',
          'Build or version and environment',
          'Severity, with evidence such as a screenshot or error message',
        ],
        wrong: [
          'The name of the developer who probably caused it',
          'The tester’s opinion of the code quality',
        ],
        why: 'A defect report must let someone else reproduce the problem and judge its impact: exact steps and data, what should happen versus what did, where it happened, and how bad it is, with evidence. Guessing who caused it or commenting on code quality adds nothing to reproduce or fix, and creates blame instead of information.',
      },
    ],
  ),
];
