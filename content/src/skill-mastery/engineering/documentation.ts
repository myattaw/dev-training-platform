import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Program documentation: comments that explain why, API documentation
 * comments, program headers versus version control, README files and
 * configuration, runbooks, change logs and release notes, user and support
 * documentation, incident write-ups, and writing for the audience.
 * Artifacts are shown as text and reviewed by hand.
 */

export const documentationFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- Comments and names
  ...scenarioFamily(
    'eng-doc-comments',
    1,
    'The code already says what it does; a comment earns its place by saying why, or by warning about something the code cannot show.',
    [
      {
        key: 'why-not-what',
        question:
          'This line splits long mailing addresses before they are written to the payment file. Which comment adds the most value?',
        code: plain(`lines = SplitAddress(address, 120);`),
        correct:
          '`// The Treasury rejects payment files with lines over 120 characters, so long addresses are split here.`',
        wrong: [
          '`// Split the address`',
          '`// Call SplitAddress with the address and 120`',
          '`// Address splitting logic`',
        ],
        why: 'The other three comments repeat what the code already says. The useful comment records the reason, an external rule that a future developer cannot see in the code and might otherwise "simplify" away. Comments that only restate the code add reading time and go stale without telling anyone anything.',
      },
      {
        key: 'self-documenting',
        question: 'Which version of this condition can be understood without a comment?',
        correct:
          '`if (applicant.AgeInYears >= SeniorDiscountMinimumAge && applicant.IsStateResident)`',
        wrong: [
          '`if (a.x >= 65 && a.f) // senior resident`',
          '`if (CheckFlag1(a) && CheckFlag2(a))`',
          '`if (applicant.Data[3] >= 65 && applicant.Data[7] == 1)`',
        ],
        why: 'Descriptive names for variables, properties and constants carry the meaning wherever the code is used, and they cannot drift out of date the way a comment can. Cryptic names force every reader to look elsewhere, and a trailing comment explains only this one line while the names stay meaningless everywhere else.',
      },
      {
        key: 'stale-comment',
        difficulty: 2,
        question: 'A developer notices this in the case archiving job. What should they do?',
        code: plain(`// Cases closed more than 30 days ago are archived.
var cutoff = DateTime.Today.AddDays(-90);`),
        correct:
          'Find out the actual retention rule, make the code and comment agree, and consider a named constant such as `ArchiveAfterDays` so the number is not repeated in prose',
        wrong: [
          'Change the comment to 90 without checking, because the code is what runs',
          'Leave both as they are, because comments are not executed and cannot cause harm',
          'Change the code to 30, because the comment documents the intent',
        ],
        why: 'When a comment and the code disagree, one of them is wrong, and only the business rule can say which. Blindly trusting either side can preserve a bug or introduce one. A stale comment does cause harm: the next developer will believe it. A well-named constant states the value once and needs no comment to repeat it.',
      },
      {
        key: 'commented-out',
        difficulty: 2,
        question:
          'A module contains 200 lines of a commented-out old fee calculation, kept "in case we need it again". The team uses Git. What is the best practice?',
        correct:
          'Delete it; version control keeps the old code, and the commit message can say what was removed and why',
        wrong: [
          'Keep it, with a comment giving the date it was disabled',
          'Move it into a file named `old_fees.txt` in the same folder',
          'Keep it so auditors can see the history of the calculation',
        ],
        why: 'Commented-out code clutters the file, is never compiled or tested, and leaves readers unsure whether it still matters. Git history already preserves it exactly, with who removed it and when, which is also the trustworthy record for auditors. A text file of old code is the same clutter in a different place.',
      },
      {
        key: 'workaround',
        difficulty: 3,
        question:
          'A developer adds a single retry, after a 5-second wait, around calls to the county records API. Reviewers find it odd. Which comment is best?',
        correct:
          '`// The county API returns HTTP 503 for about 3 seconds after its 02:00 restart (ticket INC-4821). One retry after 5 s avoids failed overnight batches. Remove when the county fixes the restart.`',
        wrong: [
          '`// Retry once after 5 seconds`',
          '`// Do not touch this!!!`',
          '`// Added by J. Smith on 3/4/2026`',
        ],
        why: 'Workarounds are where comments matter most. The good comment says why the code exists, points to the evidence, and says when it can be removed, so nobody deletes it too early or keeps it forever. A warning without a reason invites either fear or removal, and author and date are already in version control.',
      },
      {
        key: 'program-header',
        difficulty: 3,
        question:
          'A team has moved this program to Git, and every commit is linked to a work item. The coding standard requires a purpose header but not a change log. What should they do with the header?',
        code: plain(`/****************************************************************
 * Program:  PAYCALC01
 * Purpose:  Calculates gross pay for hourly employees, including
 *           overtime and shift differentials.
 * Change history:
 *   03/12/2009  RJ   Added overtime
 *   11/02/2014  KM   Fixed shift differential rounding
 *   ... 47 more lines ...
 ****************************************************************/`),
        correct:
          'Keep the program name and purpose, stop adding change-history lines, and rely on commit messages linked to work items for the history',
        wrong: [
          'Keep adding a line for every change, because Git history is less reliable than comments',
          'Delete the whole header, including the purpose, because Git replaces it',
          'Replace the header with the name of the developer who currently owns the program',
        ],
        why: 'The purpose of a program is still useful at the top of the file and is required by the standard. A hand-maintained change log duplicates version control, is incomplete whenever someone forgets a line, and grows without limit. Commits record every change exactly, with the author, date, diff and the linked reason.',
      },
      {
        key: 'boundary-disagree',
        difficulty: 4,
        question: 'Which statement about this code is true?',
        code: plain(`// A late fee applies when payment arrives more than 30 days after the due date.
if ((paidOn.DayNumber - dueDate.DayNumber) >= 30)
    fee += lateFee;`),
        correct:
          'The comment and code disagree for a payment exactly 30 days late; check the policy, fix whichever is wrong, and add a test for day 30',
        wrong: [
          'They agree, because `>= 30` means more than 30 days',
          'The comment must be right, because comments are reviewed with the code',
          'Delete the comment, because the code is the only documentation that matters',
        ],
        why: '"More than 30 days" means 31 or more, but `>= 30` also charges the fee on day 30. Comments and code often drift apart at exactly these boundaries. The policy decides which is correct; then both should agree, and a test at the boundary keeps them that way. Deleting the comment would hide the discrepancy instead of resolving it.',
      },
    ],
  ),

  // ---------------------------------------------------------------- API documentation comments
  ...scenarioFamily(
    'eng-doc-api-comments',
    2,
    'Documentation comments describe the contract callers rely on: what goes in, what comes out, and what can go wrong.',
    [
      {
        key: 'csharp-syntax',
        question:
          'In C#, which comment style produces documentation that the compiler can export and that editors show when someone calls the method?',
        correct:
          '`///` comments containing XML elements such as `<summary>`, `<param>` and `<returns>`',
        wrong: [
          '`//` comments with plain text directly above the method',
          '`#region` and `#endregion` lines around the method',
          '`<!-- -->` comments above the method, as in HTML',
        ],
        why: 'C# XML documentation comments start with `///` and use tags such as `<summary>`, `<param>`, `<returns>` and `<exception>`. The compiler can write them to an XML file, and editors show them in tooltips. Ordinary `//` comments are ignored by tools, regions only fold code, and HTML comments are not C# syntax.',
      },
      {
        key: 'python-docstring',
        question:
          'In Python, where must a function’s documentation go so that `help()` and the `__doc__` attribute can show it?',
        correct: 'In a string literal as the first statement of the function body',
        wrong: [
          'In `#` comments directly above the `def` line',
          'In a string literal anywhere in the function body',
          'In a separate text file with the same name as the module',
        ],
        why: 'A docstring is a string literal that is the first statement of a module, class or function; Python stores it in `__doc__`, and `help()` and documentation tools read it from there. Comments are discarded by the parser, and a string placed later in the body is just an unused expression.',
      },
      {
        key: 'contract',
        difficulty: 3,
        question:
          'This public method is used by three applications. What would most improve its documentation?',
        code: plain(`/// <summary>Gets the fee.</summary>
/// <param name="license">The license.</param>
/// <returns>The fee.</returns>
public decimal CalculateRenewalFee(License license, DateOnly renewalDate)`),
        correct:
          'Describe the contract: which fee is returned (including any late penalty), what `renewalDate` means, and which exception is thrown for a revoked license, using `<param>` and `<exception>`',
        wrong: [
          'Add a `<remarks>` section that describes each line of the implementation',
          'Remove the comment, because the method name says everything',
          'Add the author’s name and the creation date to the summary',
        ],
        why: 'The existing comment repeats the names and omits everything a caller needs: what the result includes, what the second parameter means (it is not even documented) and how failures are signaled. Implementation details belong in the code and change without affecting callers; authorship belongs in version control.',
      },
      {
        key: 'what-needs-docs',
        difficulty: 3,
        question: 'Which of these most needs documentation comments?',
        correct:
          'A public method in a shared library that three agency applications call to validate mailing addresses',
        wrong: [
          'A private helper inside one class that formats a log line',
          'A local variable inside a unit test',
          'A database migration file generated by a tool',
        ],
        why: 'Documentation comments matter most at boundaries: public APIs used by other teams, who rely on the contract without reading the code. A private helper can be understood from its surrounding code and well-chosen names, and generated files are not edited or read by hand.',
      },
    ],
  ),

  // ---------------------------------------------------------------- README and configuration
  ...scenarioFamily(
    'eng-doc-readme-config',
    3,
    'A newcomer or an operator should be able to act on the document without asking the original author.',
    [
      {
        key: 'secret-in-readme',
        question:
          'The README of a permit service includes the connection string for the test database, with its password, "so setup is quick". What should be done?',
        correct:
          'Remove the password, have it changed, and document the setting name and where developers get credentials, such as the team’s secret store',
        wrong: [
          'Keep it, because it is only the test database',
          'Move it to a page on the team wiki',
          'Encode it in Base64 so it is not readable at a glance',
        ],
        why: 'A password in a repository is exposed to everyone with access, now and in history, and test databases often hold copies of real data or share credentials. Once committed it must be considered compromised and changed. The README should explain how to get access, not contain the secret. Base64 is an encoding, not protection.',
      },
      {
        key: 'config-table',
        difficulty: 4,
        question:
          'A nightly batch job reads six environment variables. Twice, operators changed a value without knowing its effect, and payments were delayed. What documentation helps most?',
        correct:
          'A configuration table in the repository listing each setting, what it controls, allowed values, default, whether it is required, and an example, updated together with the code',
        wrong: [
          'A comment at the top of the main file saying "see code for settings"',
          'The list of variable names in the README, without descriptions',
          'A screenshot of the production server’s environment variables',
        ],
        why: 'Operators need to know what each setting does and what values are safe before they change it. Keeping that table next to the code means a change to a setting and its documentation can be reviewed together. Names alone or "read the code" do not help an operator, and a screenshot of production values exposes them and is out of date as soon as anything changes.',
      },
      {
        key: 'dependencies',
        difficulty: 5,
        question:
          'A scheduled interface job depends on a file share, a county SFTP server, a service account whose password expires every 90 days, and a client certificate. It has failed twice because a credential expired. Which documentation would prevent the next failure?',
        correct:
          'A dependencies section listing each external system and credential with its owner, how to check it, and its expiry and renewal procedure, backed by a reminder or monitor before each expiry',
        wrong: [
          'A note in the README saying "credentials expire sometimes"',
          'The current password and certificate file attached to the runbook',
          'A list of the job’s source files and what each class does',
        ],
        why: 'The failures come from dependencies nobody tracked. Documenting each one with an owner, a check and a renewal procedure turns a surprise into routine maintenance, and a reminder makes sure the document is acted on in time. A vague note does not say what to do, attaching secrets to documents leaks them, and a code tour does not cover external dependencies.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Runbooks
  ...scenarioFamily(
    'eng-doc-runbooks',
    3,
    'Someone unfamiliar with the system must be able to follow a runbook at 2 a.m. and know whether each step worked.',
    [
      {
        key: 'escalation',
        difficulty: 2,
        question:
          'An overnight payment job fails at 2 a.m. The operator has tried every troubleshooting step in the runbook, and the job still fails. What should the runbook give them next?',
        correct:
          'An escalation path: who is on call, how to reach them, and when to escalate, for example if the file has not been sent by 5 a.m.',
        wrong: [
          'An instruction to keep retrying the job until it succeeds',
          'The name of the developer who originally wrote the job',
          'A link to the job’s source code so the operator can fix it',
        ],
        why: 'A runbook must say what to do when its own steps do not work: who to contact, how, and by what deadline, tied to business impact (here, the payment file deadline). Unlimited retries can make things worse, the original author may have left, and operators are not expected to change production code at 2 a.m.',
      },
      {
        key: 'vague-steps',
        question: 'What is the main weakness of this runbook excerpt?',
        code: plain(`Runbook: Monthly benefits payment file
Step 4. Run the export.
Step 5. If it fails, fix it and rerun.
Step 6. Send the file to the Treasury.`),
        correct:
          'The steps cannot be followed as written: they need exact commands or menu paths, the expected result of each step, what to check before sending, and what to do when a step fails',
        wrong: [
          'It has too many steps for a monthly task',
          'It should be a paragraph of prose instead of numbered steps',
          'It should be kept only on the regular operator’s desktop',
        ],
        why: 'A runbook is used under pressure, often by someone who does not do the task regularly. "Run the export" does not say how, nothing says what success looks like, and "fix it" assumes knowledge the reader lacks. Numbered steps are right; they just need to be specific and verifiable, and the runbook must be where the whole team can find it.',
      },
      {
        key: 'rollback',
        difficulty: 5,
        question:
          'The deployment runbook for a licensing system upgrade includes a database step that drops an old column after migrating its data. What must the runbook add for this step?',
        correct:
          'A backup taken and verified before the step, a note that it is the point after which rolling back means restoring data, and who decides on rollback and by what criteria',
        wrong: [
          'Nothing; rollback steps are only needed for application code',
          'A reminder to rerun the step if it fails',
          'A note to drop the column a second time if users report errors',
        ],
        why: 'Most deployment steps can be undone by redeploying the previous version, but dropping a column destroys data, so after it the only way back is a restore. The runbook must make that point of no return explicit, ensure a tested backup exists first, and say who makes the go or no-go decision and on what evidence, so nobody improvises during an incident.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Change logs and release notes
  ...scenarioFamily(
    'eng-doc-release-notes',
    3,
    'Ask who will read the note and what they need to do differently afterward.',
    [
      {
        key: 'caseworker-entry',
        difficulty: 2,
        question: 'Which release note entry is written for the agency’s caseworkers?',
        correct:
          'You can now attach scanned documents to a case from the Case Notes screen. PDF and JPG files up to 20 MB are accepted.',
        wrong: [
          'Merged PR #482: refactored AttachmentService to use the blob storage SDK v12.',
          'Fixed NullReferenceException in CaseNoteController.Post when attachment is null.',
          'Updated dependencies and improved performance.',
        ],
        why: 'Users need to know what they can now do, where, and any limits that affect them, in their own vocabulary. Pull request numbers, class names and exception types are useful in a developer changelog but mean nothing to caseworkers, and "updated dependencies" says nothing anyone can act on.',
      },
      {
        key: 'breaking-change',
        question:
          'Version 3.0 of a shared address validation library changes `Validate` to return a result object instead of throwing an exception. Which changelog entry is most useful to the teams that call it?',
        correct:
          '3.0.0 (2026-05-04) BREAKING: `Validate` returns `ValidationResult` instead of throwing `InvalidAddressException`. Check `result.IsValid`; see the migration example in UPGRADING.md.',
        wrong: [
          '3.0.0: Various improvements and bug fixes.',
          '3.0.0: Refactored validation (see commits for details).',
          '3.0.0: Updated `Validate`.',
        ],
        why: 'A changelog for developers should give the version and date, flag breaking changes clearly, and tell callers exactly what to change. The vague entries force every consuming team to read commits or discover the change when their error handling silently stops working. The major version number signals a break; the entry must explain it.',
      },
      {
        key: 'commit-generated',
        difficulty: 4,
        question:
          'A team proposes publishing release notes for the public permit portal by listing the commit messages since the last release. What is the problem?',
        correct:
          'Commit messages describe code changes for developers; residents need curated notes about what changed for them and what they should do',
        wrong: [
          'Nothing; commit messages are the most accurate release notes for any audience',
          'Commit messages cannot be listed between two releases',
          'Release notes should never be published to the public',
        ],
        why: 'Commits are the right raw material, and many teams draft notes from them, but the published notes have to be selected and rewritten for the reader: internal refactorings are noise, and a user-visible change may span many commits. The audience decides the content and the vocabulary.',
      },
      {
        key: 'multi-audience',
        difficulty: 5,
        question:
          'One release affects applicants (a new upload page), caseworkers (a new work queue screen), the help desk (new error codes) and a partner agency (a changed interface file format, effective on a set date). What is the best release communication?',
        correct:
          'Separate notes for each audience from one change list: plain-language notice for applicants, task-based notes for caseworkers, troubleshooting notes for the help desk, and an interface change notice to the partner agency well before the date',
        wrong: [
          'One technical changelog sent to every audience, so everyone has the same information',
          'Notify the partner agency after go-live, when they see whether their files load',
          'Update the user guide only, and let each group find the parts that apply to them',
        ],
        why: 'Each audience needs different information at a different time: what to do, how to do it, how to help others, or how to change their own system. The partner agency needs notice in advance, because they must change and test their side before the date. A single document for everyone serves nobody well and hides the urgent items.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Writing for the audience
  ...scenarioFamily(
    'eng-doc-writing',
    2,
    'Put the point first, use words the reader uses, and say who does what.',
    [
      {
        key: 'plain-language',
        difficulty: 1,
        question:
          'Which sentence, written to a benefits applicant, follows plain-language guidance?',
        correct: 'Upload your last two pay stubs by June 30, or we will close your application.',
        wrong: [
          'Pursuant to program requirements, income documentation must be submitted by the applicant prior to the deadline.',
          'Income verification artifacts are required for eligibility determination processing.',
          'It is requested that pay stubs be furnished in a timely manner.',
        ],
        why: 'Plain language addresses the reader as "you", uses everyday words, and states the action, the deadline and the consequence. The other sentences use legal or bureaucratic vocabulary and passive constructions, and none of them gives the date, so the applicant cannot act on them.',
      },
      {
        key: 'active-voice',
        question:
          'Which sentence in a procedure uses the active voice and says who is responsible?',
        correct: 'The supervisor approves the request within two business days.',
        wrong: [
          'The request is approved within two business days.',
          'Approval of the request is to be made within two business days.',
          'The request will have been approved within two business days.',
        ],
        why: 'In the active voice, the subject performs the action, so the reader learns who must act. The three passive versions state that approval happens but leave out who does it, which is exactly the information a procedure exists to give.',
      },
      {
        key: 'front-load',
        question:
          'You are writing an update on an outage to the deputy director. Which opening is best?',
        correct:
          'Online renewals have been down since 8:10 a.m.; about 400 applicants are affected, and we expect service back by 11:00 a.m.',
        wrong: [
          'At 7:58 a.m. the load balancer health probe began failing on two of the three web nodes, after which the team started investigating.',
          'As you may know, the renewal system is made up of several components that depend on each other.',
          'We are writing to provide an update regarding the recent issues some users may have experienced.',
        ],
        why: 'Managers need the impact and what happens next first, in business terms: what is down, who is affected, and when it will be fixed. Technical detail can follow for those who need it. The background paragraph and the vague preamble make the reader search for the point, or miss it.',
      },
      {
        key: 'concrete-step',
        difficulty: 3,
        question:
          'A user guide step for county supervisors says: "Configure the report appropriately and run it." Which rewrite is best?',
        correct:
          'Select Reports > Caseload, choose your county in the Office list, then select Run. The report opens in a new tab.',
        wrong: [
          'Configure the report parameters as needed, referring to the system documentation, and run it.',
          'Run the report after correctly configuring all relevant parameters.',
          'Contact IT to configure and run the report for you.',
        ],
        why: 'A good step names the exact controls in order, uses the labels the user sees on screen, and says what should happen so they know it worked. "Appropriately", "as needed" and "relevant parameters" leave every decision to a reader who opened the guide because they did not know what to choose.',
      },
      {
        key: 'troubleshooting-entry',
        difficulty: 3,
        question:
          'Which entry for the help desk troubleshooting guide on document uploads is most useful?',
        correct:
          'Symptom: "Upload failed (413)". Cause: file over 20 MB. Fix: ask the user to scan at 200 dpi or split the file. If files under 20 MB fail, note the case number and time and escalate to Application Support.',
        wrong: [
          'Uploads may fail for a number of reasons. Ask the user to try again later.',
          'The reverse proxy limits request bodies to 20 MB in its configuration file.',
          'If uploads fail, restart the web server.',
        ],
        why: 'A troubleshooting entry maps what the support person sees (the symptom) to a likely cause, an action they are allowed to take, and when and how to escalate with the right details. The proxy setting is accurate but useless to help desk staff, and restarting servers is neither their job nor the fix.',
      },
      {
        key: 'jargon',
        difficulty: 4,
        question:
          'A developer writes to the program director: "We need to refactor the ETL because the SSIS packages are tightly coupled to the legacy schema, so the DTOs break." Which rewrite suits this reader best?',
        correct:
          'The nightly process that copies case data into the reporting system breaks whenever the old database changes. Fixing it will take about three weeks and will stop the monthly report delays.',
        wrong: [
          'We need to refactor the Extract, Transform, Load process because the SQL Server Integration Services packages are tightly coupled to the legacy schema.',
          'The system is broken and needs work. Details are too technical to explain.',
          'Please review the attached SSIS package diagrams and approve the refactoring.',
        ],
        why: 'A director decides on cost, benefit and timing, so the message should describe the problem by its business effect and state what fixing it costs and gains. Spelling out acronyms leaves the message just as technical. Withholding the explanation, or handing over diagrams, gives the director nothing to base a decision on.',
      },
    ],
  ),

  // ---------------------------------------------------------------- User documentation, incidents and keeping docs current
  ...scenarioFamily(
    'eng-doc-practices',
    3,
    'Documentation is useful only if the right reader can find it, trust it, and act on it.',
    [
      {
        key: 'user-guide',
        difficulty: 2,
        question:
          'Caseworkers will start using a new case transfer feature next week. Which documentation do they need?',
        correct:
          'A task-based guide or quick reference card: how to transfer a case step by step, with screenshots, and what to do when a transfer is refused',
        wrong: [
          'The design specification for the transfer module',
          'The API reference for the transfer endpoint',
          'The database schema with column descriptions',
        ],
        why: 'End users need documentation organized by the tasks they perform, in their vocabulary, including the problems they will meet. Design specifications, API references and schemas are written for developers and support staff, and describe how the system is built rather than how to get work done with it.',
      },
      {
        key: 'docs-with-code',
        question:
          'Documentation for a licensing system lives on a shared drive and is always out of date. Which practice keeps it current?',
        correct:
          'Keep technical documentation in the repository with the code, and make updating it part of each change, checked in the pull request review',
        wrong: [
          'Hold a documentation week once a year to bring everything up to date',
          'Write all documentation at the end of the project, when the design is final',
          'Ask one technical writer to update every document from memory each quarter',
        ],
        why: 'Documentation drifts when updating it is a separate activity at a separate time. When docs live next to the code, the same pull request can change both, reviewers can see when one is missing, and history shows which version of the docs matches which version of the code. Periodic catch-ups always lag behind, and systems are never truly "final".',
      },
      {
        key: 'incident-writeup',
        difficulty: 4,
        question: 'What should a good incident write-up contain instead of this?',
        code: plain(`Incident: Payment file not delivered, May 3
Summary: Bob forgot to run the job. Bob has been reminded.`),
        correct:
          'A timeline, the impact, the root cause and contributing factors (such as a manual step with no alert), and actions with owners and dates that prevent a repeat, without blaming individuals',
        wrong: [
          'The names of everyone involved and what each did wrong, so they learn from it',
          'Only the one-line summary, so the write-up is quick to read',
          'Only the commands used to send the file late, so the fix can be repeated',
        ],
        why: 'Blaming a person stops the analysis at the first human action and invites people to hide problems next time. The useful question is why the system allowed one forgotten step to cause a missed payment, which leads to fixes such as automation or monitoring. Impact, timeline and owned actions make the write-up useful to managers and to the next on-call person.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Select all that apply
  ...selectFamily(
    'eng-doc-readme-select',
    2,
    'Picture a new developer on their first morning: what do they need to get the code running and changed safely?',
    [
      {
        key: 'readme-contents',
        question:
          'The README of an inspection scheduling service contains only the project name. Which of these should be added?',
        right: [
          'What the service does and who uses it',
          'Prerequisites and the steps to set it up, run it and run its tests',
          'The configuration settings it needs and where to get their values',
          'The team that owns it and how to contact them',
        ],
        wrong: [
          'The production database password, so setup is faster',
          'A list of every change made since the project started',
        ],
        why: 'A README answers what this is, how to get it running, how to test it, how to configure it and who to ask. Secrets never belong in a repository, and the full history of changes is in version control and the changelog, where it does not bury the essentials.',
      },
    ],
  ),
];
