import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import { ppChoiceFamily, ppSelectFamily } from './builders';

/*
 * Power Platform with Microsoft 365: Forms responses in flows, SharePoint lists
 * and libraries as data sources (columns, delegation, thresholds, permissions),
 * Teams, Outlook and Excel Online connectors, choosing a data store, and running
 * production flows on the right connections. Scenario reasoning only: nothing runs
 * against a Microsoft tenant. General flow and Power Fx mechanics are in
 * apps-automate.ts; DLP and ALM are in alm-bi.ts.
 */

export const m365Families: readonly QuestionSource[] = [
  ...ppChoiceFamily(
    'pp-m365-forms',
    2,
    'The Forms trigger only says that a response arrived; the answers, and any uploaded files, have to be fetched.',
    [
      {
        key: 'response-details',
        difficulty: 1,
        question:
          'A flow starts with the Microsoft Forms trigger "When a new response is submitted". The maker wants to put the respondent’s answers in an email, but the dynamic content of the trigger only offers a response ID. What is missing?',
        correct:
          'A "Get response details" action with the same form and the trigger’s response ID; its outputs contain one field per question',
        wrong: [
          'Nothing: the answers appear once the form has received at least ten responses',
          'A switch from the Forms trigger to a Recurrence trigger that reads the form every minute',
          'An Excel Online action, because Forms answers can only be read from the response workbook',
        ],
        why: 'The trigger carries only the identifier of the new response. "Get response details", given the form ID and that response ID, returns the answers, named after the questions, for use in later actions. Polling on a schedule is slower and wasteful, and the linked Excel workbook is not the source of the data for flows.',
      },
      {
        key: 'group-form',
        question:
          'A facilities request form was created by an employee in their personal Forms, and the team’s flow is built on it. The employee is leaving the company. How should the team set up the form so it does not depend on one person?',
        correct:
          'Create it as a group form owned by the team’s Microsoft 365 group, so every group member can manage it and the responses',
        wrong: [
          'Send the team the link for responding, so they can all open the form',
          'Export the responses to Excel once a week, so they are kept after the account is deleted',
          'Ask the employee to forward the form’s confirmation emails to the team mailbox',
        ],
        why: 'A personal form belongs to one account and goes away with it, together with its responses and the files stored in that person’s OneDrive. A group form belongs to a Microsoft 365 group, so ownership survives staff changes and uploaded files go to the group’s SharePoint site. A responder link gives no ownership, and exports and forwarded emails do not keep the form or the flow working.',
      },
      {
        key: 'file-upload-answer',
        difficulty: 4,
        question:
          'A personal form has a file upload question "Receipt". In the flow, "Get response details" returns that answer as the text below. The flow must attach the uploaded file to an email. What is the right approach?',
        code: plain(`[{"name":"Receipt_Ana Ruiz.pdf","link":"https://contoso-my.sharepoint.com/personal/...",
  "id":"01OXQ7J3L4Y2VQ...","type":null,"size":48213,"referenceId":"01OXQ7J3...","driveId":"b!x9...",
  "status":1,"uploadSessionUrl":null}]`),
        correct:
          'Parse the text as JSON (for example `json(...)` or Parse JSON), and for each file get its content from the form owner’s OneDrive using the file’s `id` or path, then attach that content',
        wrong: [
          'Attach the answer text directly: it contains the file bytes, encoded as Base64',
          'This is not possible: files uploaded through Forms cannot be read by a flow',
          'Use `first(...)` on the answer text without parsing, because it is already an array',
        ],
        why: 'Forms stores uploaded files in OneDrive for Business (a personal form, under Apps, Microsoft Forms) or in the group’s SharePoint library (a group form), and the answer only describes them as a JSON array in a string. Convert the string to an array, then read each file with a OneDrive or SharePoint "Get file content" action. Array functions such as `first` cannot be applied to the string before it is parsed.',
      },
    ],
  ),
  ...ppChoiceFamily(
    'pp-m365-sp-columns',
    2,
    'SharePoint complex columns (Choice, Lookup, Person) hold records, not plain text.',
    [
      {
        key: 'lookup-column',
        question:
          'HR maintains a `Departments` list with a department name, a manager and a cost center. A new `Requests` list must say which department each request belongs to, and stay correct when HR renames a department. Which column type should `Requests` use?',
        correct: 'A Lookup column to the `Departments` list',
        wrong: [
          'A single line of text that users type the department name into',
          'A Choice column with the department names copied in',
          'A Person column pointing at the department manager',
        ],
        why: 'A Lookup column stores a reference to an item in another list, so the department name is managed in one place by HR, and the related manager and cost center can be shown too. Free text gets misspelled, a Choice copy goes stale when HR changes names, and a Person column records a person, not a department.',
      },
      {
        key: 'patch-choice',
        difficulty: 3,
        question:
          'In a canvas app, this `Patch` to a SharePoint list fails with a type error on `Priority`, a Choice column. Which version is correct?',
        code: plain(`Patch(Requests, Defaults(Requests),
    { Title: txtTitle.Text, Priority: "High" })`),
        correct:
          '`Patch(Requests, Defaults(Requests), { Title: txtTitle.Text, Priority: { Value: "High" } })`',
        wrong: [
          '`Patch(Requests, Defaults(Requests), { Title: txtTitle.Text, Priority: Text("High") })`',
          '`Patch(Requests, Defaults(Requests), { Title: txtTitle.Text, "Priority.Value": "High" })`',
          '`Patch(Requests, Defaults(Requests), { Title: txtTitle.Text, Priority: ["High"] })`',
        ],
        why: 'A SharePoint Choice value is a record with a `Value` field, so `Patch` needs `{ Value: "High" }`. Wrapping the string in `Text` still gives a string, a dotted name in quotes is not a column, and a single-column table is the shape of a multi-select choice, not a single choice.',
      },
      {
        key: 'patch-person',
        difficulty: 4,
        question:
          'A canvas app must set the Person column `Requester` of a SharePoint list to the signed-in user. Which value works?',
        correct:
          '`{ Claims: "i:0#.f|membership|" & Lower(User().Email), DisplayName: User().FullName, Email: User().Email, Department: "", JobTitle: "", Picture: "" }`',
        wrong: ['`User().Email`', '`User()`', '`{ Value: User().Email }`'],
        why: 'A Person column is a record identified by its claims string, `i:0#.f|membership|` followed by the user’s sign-in address, along with display fields. A plain email string has the wrong type, the `User()` record has different fields (`Email`, `FullName`, `Image`) and no claims, and `{ Value: ... }` is the shape of a Choice value.',
      },
    ],
  ),
  ...ppSelectFamily(
    'pp-m365-sp-delegation',
    4,
    'With SharePoint, comparisons and `StartsWith` on simple columns delegate; `Search`, `in` and functions that transform column values do not.',
    [
      {
        key: 'which-delegate',
        question:
          'A canvas app shows a gallery over a SharePoint list `Tickets` with 9,000 items. Which of these `Items` formulas are delegated to SharePoint, so they find matches among all 9,000 items?',
        options: [
          ['`Filter(Tickets, Amount > 1000)`', true],
          ['`Search(Tickets, txtFind.Text, "Title")`', false],
          ['`Filter(Tickets, StartsWith(Title, txtFind.Text))`', true],
          ['`Filter(Tickets, "urgent" in Title)`', false],
          ['`Filter(Tickets, Title = txtFind.Text)`', true],
          ['`Filter(Tickets, Len(Title) > 40)`', false],
        ],
        why: 'SharePoint can evaluate comparisons on number and text columns and `StartsWith` on text, so those formulas see the whole list. `Search`, the `in` operator and `Len` of a column are not delegable to SharePoint: Power Apps gets only the first items up to the data row limit (500 by default, at most 2,000) and filters those, without an error. For "contains" searches over large lists, use a delegable `StartsWith`, an indexed keyword column, or a server-side query.',
      },
    ],
  ),
  ...ppChoiceFamily(
    'pp-m365-sp-flows',
    3,
    'SharePoint actions page through results and are bound by the 5,000-item list view threshold; triggers fire on every matching change.',
    [
      {
        key: 'created-only',
        difficulty: 2,
        question:
          'A welcome email must be sent once when a new employee is added to the `Onboarding` list. HR edits the items many times afterwards. Which trigger fits?',
        correct: 'SharePoint "When an item is created"',
        wrong: [
          'SharePoint "When an item is created or modified"',
          'SharePoint "When a file is created in a folder"',
          'Recurrence every 5 minutes with "Get items" for the whole list',
        ],
        why: '"When an item is created" fires only for new items, which is exactly once per employee. "Created or modified" would also fire on each of HR’s edits and send repeated emails unless extra conditions were added. The file trigger is for document libraries, and polling the whole list is wasteful and still needs logic to skip items already handled.',
      },
      {
        key: 'get-items-100',
        question:
          'A list has 1,300 items, and a scheduled flow uses "Get items" without a filter to total all amounts. The total is far too low, and "Get items" returned exactly 100 items. What is the fix?',
        correct:
          'Turn on Pagination in the action’s settings with a threshold of at least 1,300 (or set Top Count), so all items are returned',
        wrong: [
          'Add a "Delay" of one minute before "Get items" so SharePoint has time to load the rest',
          'Nothing: flows can never read more than 100 items from SharePoint',
          'Change the trigger to "When an item is created or modified"',
        ],
        why: '"Get items" returns 100 items by default. Pagination makes the action follow the next pages up to the threshold you set (the maximum depends on your license), and Top Count asks for more items in a page. Waiting changes nothing, flows can read far more than 100 items, and an item trigger does not total a whole list. Filtering on the server with a Filter Query is even better when you need only some items.',
      },
      {
        key: 'threshold',
        difficulty: 5,
        question:
          'A SharePoint list has grown to 14,000 items. This "Get items" action, which worked last year, now fails with the error below. What is the fix?',
        code: plain(`Get items
  List name:     Requests
  Filter Query:  Status eq 'Open'

Error: The attempted operation is prohibited because it exceeds the list view
threshold.`),
        correct:
          'Add an index on the `Status` column in the list settings, so SharePoint can filter on it without scanning more than 5,000 items',
        wrong: [
          'Ask the tenant administrator to raise the list view threshold to 20,000',
          'Turn on Pagination with a threshold of 20,000',
          "Change the Filter Query to `Status ne 'Closed'`",
        ],
        why: 'SharePoint Online refuses queries that must scan more than 5,000 items, and that threshold cannot be changed. An indexed column lets the query use the index instead of scanning; filter on indexed columns first in large lists. Pagination does not make an unindexed filter allowed, and rewriting the condition on the same unindexed column fails the same way.',
      },
      {
        key: 'service-account-loop',
        difficulty: 5,
        question:
          'A production flow runs on the connection of the service account `svc-flows@contoso.com`. Its trigger is "When an item is created or modified", and it updates the same item with a calculated status, which triggers the flow again. People must still be able to change any column. Which trigger condition stops the loop and lets every human edit through?',
        correct: `\`@not(equals(triggerOutputs()?['body/Editor/Email'], 'svc-flows@contoso.com'))\``,
        wrong: [
          `\`@equals(triggerOutputs()?['body/Editor/Email'], 'svc-flows@contoso.com')\``,
          `\`@not(equals(triggerOutputs()?['body/Author/Email'], 'svc-flows@contoso.com'))\``,
          `\`@greater(triggerOutputs()?['body/ID'], 0)\``,
        ],
        why: '`Editor` is the person who last modified the item. When the flow’s own update is the latest change, the editor is the service account, so the condition is false and no run starts; any edit by a person makes it true. The `equals` version does the opposite (it runs only for the flow’s own edits), `Author` is the creator and does not change on edits, and `ID > 0` is always true. Running production flows on a service account is what makes this check reliable.',
      },
    ],
  ),
  ...ppChoiceFamily(
    'pp-m365-sp-permissions',
    3,
    'Hiding something in an app or a view is not security; SharePoint permissions are.',
    [
      {
        key: 'library-inheritance',
        difficulty: 2,
        question:
          'On a department site, every employee is in the Visitors group. A new `Contracts` library must be visible only to the Legal group. What should you do?',
        correct:
          'Stop inheriting permissions on the library, remove the Visitors and Members groups from it, and grant the Legal group access',
        wrong: [
          'Remove the library from the site navigation so nobody finds it',
          'Create a view of the library that shows no items to people outside Legal',
          'Show the library only inside a Power App that Legal uses',
        ],
        why: 'A library inherits the site’s permissions until you break inheritance; after that, it has its own list of who can access it, so removing Visitors and adding Legal actually blocks everyone else. Navigation, views and apps only change what people are shown; anyone with permissions can still open the library by URL, search, or another app.',
      },
      {
        key: 'own-items',
        question:
          'Employees file requests through a canvas app whose gallery shows `Filter(Requests, Author.Email = User().Email)`. An audit finds that any employee can open the list in SharePoint and read everyone’s requests. Which change makes each employee able to read only the items they created?',
        correct:
          'In the list’s advanced settings, set item-level permissions to "Read items that were created by the user" (and edit access to own items)',
        wrong: [
          'Add the same filter to the default view of the list',
          'Turn off the list’s "Display in navigation" setting',
          'Share the canvas app only with the employees, without sharing it with Everyone',
        ],
        why: 'The app filter only controls what the gallery shows; the users have read permission on the whole list, which they can use from SharePoint or any other tool. Item-level permissions in the list’s advanced settings make SharePoint itself return only each user’s own items (people with Full Control or Design, who can override list behaviors, still see all). Views and navigation are not security, and app sharing does not change list permissions.',
      },
      {
        key: 'app-data-access',
        question:
          'A canvas app on the `Assets` SharePoint list is shared with the Field Team. They can open the app, but the gallery stays empty and shows a permission error. The makers see data normally. What is missing?',
        correct:
          'The Field Team needs permissions on the `Assets` list itself (for example as site members); sharing the app does not grant access to its SharePoint data',
        wrong: [
          'The Field Team must be made co-owners of the app to read data',
          'The app must be republished, because sharing takes effect only after the next version',
          'Each team member needs a premium Power Apps license to read SharePoint',
        ],
        why: 'The SharePoint connector acts as the signed-in user, so each user needs their own permissions on the list; sharing a canvas app only shares the app. Co-ownership is for editing the app and would not give data access, sharing works immediately, and SharePoint is a standard connector that Microsoft 365 licenses cover.',
      },
    ],
  ),
  ...ppChoiceFamily(
    'pp-m365-teams-outlook',
    3,
    'Each Teams and Outlook action acts as the account of its connection, unless it explicitly posts as a bot or uses a mailbox the account has rights to.',
    [
      {
        key: 'post-as',
        difficulty: 2,
        question:
          'A production flow posts "New incident" messages in a Teams channel. Users complain the messages look like they come from Priya, the maker. The action is "Post message in a chat or channel" with Post as: User. What is the cleanest fix?',
        correct:
          'Set Post as to Flow bot (or run the flow on a service account’s connection), so the message does not appear to come from a person',
        wrong: [
          'Ask Priya to add "(automated)" to her Teams display name',
          'Replace the action with "Send an email (V2)" to the channel’s email address from Priya’s mailbox',
          'Change the channel to a private channel',
        ],
        why: 'With Post as User, Teams shows the message as written by the account of the connection, here the maker. Posting as the Flow bot, or using a dedicated service account connection, makes the author an automation. Renaming a person or emailing from her mailbox still impersonates her, and channel privacy does not change the author.',
      },
      {
        key: 'card-wait',
        question:
          'When a laptop request arrives, a flow must ask the requester’s manager in Teams to pick a laptop model from a drop-down and enter a cost center, then continue with those two values. Which action fits?',
        correct:
          'Microsoft Teams "Post adaptive card and wait for a response", with a card containing the two inputs',
        wrong: [
          'Microsoft Teams "Post card in a chat or channel", followed by a "Delay" of one hour',
          'Microsoft Teams "Post message in a chat or channel" asking the manager to reply with the model and cost center',
          'Microsoft Teams "Get messages" in a loop that checks the chat every minute',
        ],
        why: '"Post adaptive card and wait for a response" pauses the flow until the person submits the card, and its outputs contain the values of the card’s inputs. "Post card in a chat or channel" posts without waiting, and a free-text reply must then be found and parsed. Polling for messages is fragile and wastes runs.',
      },
      {
        key: 'shared-mailbox-trigger',
        difficulty: 2,
        question:
          'A flow must process every email that arrives in the shared mailbox `ap@contoso.com`. The maker used "When a new email arrives (V3)" with their own Outlook connection, and nothing happens when mail arrives in the shared mailbox. What should the trigger be?',
        correct:
          'Office 365 Outlook "When a new email arrives in a shared mailbox (V2)", with `ap@contoso.com` as the mailbox, on a connection whose account has access to that mailbox',
        wrong: [
          'The same trigger with a filter on To = `ap@contoso.com`',
          'A Recurrence trigger that reads the maker’s Inbox every minute',
          'Outlook.com "When a new email arrives", because shared mailboxes are consumer accounts',
        ],
        why: '"When a new email arrives (V3)" watches the mailbox of the connection’s account, so mail delivered to a shared mailbox never reaches it. The shared-mailbox trigger names the mailbox explicitly and works when the connection’s account has permissions on it. Filtering the maker’s own inbox does not help, and shared mailboxes are Exchange Online, not Outlook.com.',
      },
      {
        key: 'send-as-denied',
        difficulty: 4,
        question:
          'A flow uses "Send an email from a shared mailbox (V2)" with Original Mailbox Address `invoices@contoso.com`. It fails with `ErrorSendAsDenied`. The connection belongs to `svc-flows@contoso.com`. What must change?',
        correct:
          'An Exchange administrator must grant `svc-flows@contoso.com` the Send As permission on the `invoices@contoso.com` mailbox',
        wrong: [
          'The flow needs a premium license to send from shared mailboxes',
          'Add `invoices@contoso.com` to the To field so the mailbox accepts the message',
          'Recreate the connection with the shared mailbox’s own password',
        ],
        why: 'Sending as a shared mailbox is an Exchange permission: the account of the connection needs Send As (or Send on Behalf, which shows "on behalf of") on that mailbox. The Office 365 Outlook connector is standard, recipients do not grant permissions, and shared mailboxes have no password of their own to sign in with.',
      },
    ],
  ),
  ...ppChoiceFamily(
    'pp-m365-excel',
    3,
    'The Excel Online connector works on tables in a file in OneDrive or SharePoint; it is not a database.',
    [
      {
        key: 'needs-table',
        difficulty: 1,
        question:
          'A flow uses Excel Online (Business) "List rows present in a table" on `Budget.xlsx`, but the Table drop-down is empty even though Sheet1 has data in A1:F200. What is the fix?',
        correct: 'Format the data range as an Excel table (Insert, Table) and give it a name',
        wrong: [
          'Rename Sheet1 to Table1',
          'Save the workbook as CSV',
          'Type `A1:F200` as the table name',
        ],
        why: 'The Excel Online (Business) actions read and write named tables, not arbitrary ranges or sheets. Once the range is a table, it appears in the drop-down. Renaming a sheet does not create a table, the connector does not work on CSV files, and a range address is not a table name.',
      },
      {
        key: 'row-limit',
        question:
          '"List rows present in a table" returns 256 rows, but the table has 900. What explains it, and what is the fix?',
        correct:
          'The action returns 256 rows by default; turn on Pagination in its settings with a threshold of at least 900',
        wrong: [
          'Excel Online tables are limited to 256 rows; split the table into four tables',
          'The file is still open in the Excel desktop app, which hides the remaining rows',
          'The flow needs a premium license to read more than 256 rows',
        ],
        why: 'Like many list actions, "List rows present in a table" returns one page, 256 rows by default. Pagination follows the next pages up to the threshold. Excel tables can hold far more rows, and opening the file elsewhere can lock it for edits but does not truncate reads.',
      },
      {
        key: 'not-a-database',
        difficulty: 4,
        question:
          'Thirty field workers submit inspections through a canvas app that writes to an Excel table in SharePoint, plus a flow that updates the same table. The file has 40,000 rows; saves are slow and sometimes fail because the file is locked. What is the best change?',
        correct:
          'Move the data to a SharePoint list (or Dataverse, if the relational or security needs justify premium licensing)',
        wrong: [
          'Split the workbook into one file per worker and merge them every night with a macro',
          'Ask the workers to close Excel before submitting and retry failed saves',
          'Save the workbook as `.xlsm` so it supports more concurrent users',
        ],
        why: 'Excel files are documents: the connector has to lock and rewrite the file, works slowly on large tables, and has no row-level concurrency, security or indexing. A SharePoint list handles many concurrent item updates and works with standard licenses; Dataverse adds relational modeling, row-level security and transactions. Splitting files and asking users to retry treat the symptoms.',
      },
    ],
  ),
  ...ppChoiceFamily(
    'pp-m365-data-store',
    2,
    'Weigh data volume, relationships, security and licensing: Excel for personal analysis, SharePoint for simple team lists, Dataverse for business data.',
    [
      {
        key: 'simple-list',
        question:
          'A team of 12 tracks about 600 equipment loans a year in a simple canvas app: item, borrower, dates, returned yes or no. Everyone has a Microsoft 365 license and there is no budget for premium licenses. Where should the data live?',
        correct: 'A SharePoint list on the team’s site',
        wrong: [
          'Dataverse, because canvas apps cannot use SharePoint',
          'An Excel file in the team lead’s OneDrive',
          'An Azure SQL database, because every app needs a relational database',
        ],
        why: 'A SharePoint list suits a small, flat, multi-user list: it uses standard connectors covered by Microsoft 365 licenses and has versioning and permissions. Dataverse would need premium licenses for a canvas app outside Teams, a personal Excel file is fragile and single-owner, and SQL is also a premium connector and far more than this needs.',
      },
      {
        key: 'business-data',
        difficulty: 4,
        question:
          'A claims system will hold 500,000 claims, linked to customers, policies, payments and adjusters, with row-level security by region, auditing of field changes, and several apps and flows writing at once. Which data platform fits?',
        correct: 'Dataverse, with premium licensing for the users',
        wrong: [
          'A SharePoint list per entity, linked with lookup columns',
          'One Excel workbook per region in SharePoint',
          'A SharePoint document library with metadata columns',
        ],
        why: 'Dataverse is built for relational business data: tables with relationships, role and row-level security (business units, teams, sharing), field auditing, and transactional writes from many apps. SharePoint lists hit the 5,000-item view threshold, allow only 12 lookup columns in a view, and have no real relational integrity or role-based row security; Excel and libraries are not databases at all.',
      },
    ],
  ),
  ...ppChoiceFamily(
    'pp-m365-connections',
    3,
    'Production automation should not depend on one person’s account, and premium connectors need premium licenses.',
    [
      {
        key: 'maker-leaves',
        difficulty: 2,
        question:
          'Five production flows were built by one analyst, using her own SharePoint, Outlook and Teams connections. She is leaving next week. What should be done so the flows keep running?',
        correct:
          'Move the flows to connections of a dedicated service account (ideally in a solution with connection references) and add co-owners who can maintain them',
        wrong: [
          'Nothing: flows keep running on her connections after her account is disabled',
          'Export each flow as a package and ask IT to keep her password for the connections',
          'Share the flows with her manager as run-only users',
        ],
        why: 'A connection signs in as a specific account, so when that account is disabled the flows fail. A service account (with only the rights the flows need) gives connections that outlive staff changes, connection references make switching easy, and co-owners can edit and fix the flows. Keeping someone’s password violates basic security policy, and run-only users cannot maintain flows.',
      },
      {
        key: 'sp-rest',
        difficulty: 5,
        question:
          'A flow must break permission inheritance on a new SharePoint item and grant the requester access, which needs a SharePoint REST call. The users have only Microsoft 365 licenses (no premium). Which action should it use?',
        correct:
          'SharePoint "Send an HTTP request to SharePoint", which calls the REST API with the connection’s identity',
        wrong: [
          'The built-in "HTTP" action with a username and password in the headers',
          'The "HTTP with Microsoft Entra ID" connector',
          'An Office Script in Excel Online that calls the SharePoint REST API',
        ],
        why: '"Send an HTTP request to SharePoint" belongs to the standard SharePoint connector and authenticates as the connection, so it can call endpoints such as `breakroleinheritance` without extra licensing. The generic HTTP action and HTTP with Microsoft Entra ID are premium, and putting credentials in headers is unsafe besides. Office Scripts run against a workbook and cannot call external APIs from Power Automate.',
      },
    ],
  ),
];
