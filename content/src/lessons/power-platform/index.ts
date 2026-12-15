import type { LessonSource } from '@pracstack/content-model';
import { m365Lessons } from './m365';
import { doc, fragment, json, text, ts } from '../helpers';

export const powerPlatformLessons: readonly LessonSource[] = [
  {
    skillId: 'pp-power-apps',
    version: 1,
    versions: 'Power Apps canvas and model-driven apps with Power Fx, as of 2026',
    summary:
      'Building Power Apps that stay correct and fast: choosing canvas or model-driven, holding state in variables and collections, saving with forms and `Patch`, keeping queries delegable, handling errors with `IfError`, and reusing UI with components.',
    objectives: [
      'Choose between a canvas app and a model-driven app for a scenario.',
      'Use global variables, context variables and collections with the right scope and lifetime.',
      'Save data with `SubmitForm` and `Patch`, and react to success and failure correctly.',
      'Recognize delegation warnings and rewrite filters so the data source does the work.',
      'Handle errors with `IfError`, `FirstError` and `App.OnError`.',
      'Improve performance with `Concurrent`, cached reference data and components.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Power Apps builds two kinds of apps. A canvas app is designed screen by screen: you place controls where you want them and write Power Fx formulas for their properties, and it can connect to hundreds of data sources (SharePoint, SQL Server, Dataverse, Excel, custom APIs). A model-driven app is generated from Dataverse tables: you choose tables, forms, views, charts, dashboards and business process flows, and the responsive UI comes with them. Pick canvas for task-focused, highly designed or mobile apps over mixed data; pick model-driven for data-heavy back-office work in Dataverse.',
      },
      {
        kind: 'paragraph',
        text: 'Power Fx is a formula language, like Excel. Most properties are formulas that recalculate automatically when what they depend on changes: a label’s `Text` set to `Price * Quantity` stays up to date by itself. Behavior properties such as `OnSelect`, `OnVisible` and `OnSuccess` run when something happens, and only there can you change state with functions like `Set`, `Collect`, `Patch` and `Navigate`, separating steps with `;`.',
      },
      {
        kind: 'code',
        caption: 'Three ways to hold state in a canvas app.',
        code: text(`// Global variable: visible on every screen
Set(varCurrentUser, User())

// Context variable: visible only on the screen where it is set
UpdateContext({ showFilters: !showFilters })

// Collection: an in-memory table for the whole app
ClearCollect(colCart, Table({ Sku: "PEN-01", Qty: 2 }))
Collect(colCart, { Sku: "INK-07", Qty: 1 })   // appends a row`),
      },
      {
        kind: 'paragraph',
        text: 'Delegation is the concept that matters most for correctness. When a formula such as `Filter` or `Sort` can be translated into a query the data source understands, the source does the work and returns only the matching rows: the formula is delegable. When it cannot, Power Apps downloads only the first rows (500 by default, configurable up to 2,000 with the data row limit) and evaluates the formula on those. There is no error, just incomplete results, and Studio shows a delegation warning on the formula.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Treat every delegation warning on a table that can grow beyond the data row limit as a bug. Tests with small data pass; production silently returns partial results.',
      },
    ],
    concepts: [
      {
        term: 'Variable scope',
        text: '`Set` creates a global variable that every screen can read. `UpdateContext` creates a context variable on the current screen only; to hand a value to another screen, use `Set` or pass a record as the third argument of `Navigate`, which sets context variables on the target screen. A variable that was never set is blank, and blank counts as zero in arithmetic.',
      },
      {
        term: 'Collections',
        text: '`Collect` appends rows, `ClearCollect` replaces the contents, `Clear` empties it, and `Remove` deletes matching rows. Collections live for the app session and survive navigation. Copying a data source into a collection is not delegated, so it brings at most the data row limit of rows.',
      },
      {
        term: 'Forms',
        text: 'An Edit form shows the record in its `Item` property and collects changes in `Updates`. `SubmitForm(frm)` saves them; `OnSuccess` runs after a successful save and `OnFailure` after a failed one. After success, `frm.LastSubmit` holds the record as the data source saved it, including server-generated values such as the ID.',
      },
      {
        term: '`Patch`',
        text: '`Patch(Source, BaseRecord, Changes)` updates only the columns named in `Changes`. With `Defaults(Source)` as the base record it creates a new row. It returns the saved record, or an error that `IfError` can catch.',
      },
      {
        term: 'Delegable filters',
        text: 'For Dataverse, comparisons (`=`, `<>`, `<`, `>`, `<=`, `>=`) combined with `And`, `Or` and `Not`, plus `StartsWith` on text columns, delegate. Functions that transform a column value per row, such as `Len`, `Upper`, `Left` or `Mid`, do not. Values that do not depend on the row (a variable, a text input) are computed once and sent as constants, so they are fine.',
      },
      {
        term: 'Components',
        text: 'A canvas component is reusable UI with its own controls. It cannot see the host app’s screens; data flows in through input custom properties and out through output properties. Components in a component library are shared by many apps: when the library changes, makers are offered the update the next time they edit an app, and the app must be republished to use it.',
      },
    ],
    examples: [
      {
        title: 'Opening a detail screen with the selected item',
        goal: 'From a gallery of products, open a detail screen that knows which product was selected.',
        code: text(`// galProducts.OnSelect (on BrowseScreen)
Navigate(DetailScreen, ScreenTransition.Cover, { selectedProduct: ThisItem })

// DetailScreen > lblName.Text
selectedProduct.Name

// DetailScreen > lblStock.Text
Text(selectedProduct.InStock) & " in stock"`),
        steps: [
          'The third argument of `Navigate` is a record of context variables to set on the target screen, so `selectedProduct` exists on `DetailScreen`.',
          'An `UpdateContext` on `BrowseScreen` would not work: that variable would exist only on `BrowseScreen`.',
          'A global `Set(varSelected, ThisItem)` also works, but globals are visible everywhere, so prefer passing context when only one screen needs the value.',
        ],
      },
      {
        title: 'Saving a form and showing the result',
        goal: 'Save a new support request, then show its server-generated ticket number, and stay on the form with a message if saving fails.',
        code: text(`// btnSave.OnSelect
SubmitForm(frmRequest)

// frmRequest.OnSuccess
Notify("Request saved", NotificationType.Success);
Navigate(ConfirmScreen, ScreenTransition.None, { savedRequest: frmRequest.LastSubmit })

// frmRequest.OnFailure
Notify("Not saved: " & frmRequest.Error, NotificationType.Error)

// ConfirmScreen > lblTicket.Text
"Your ticket number is " & savedRequest.'Ticket Number'`),
        steps: [
          'The button only submits. Navigation lives in `OnSuccess`, so it happens only when the save worked; putting `Navigate` after `SubmitForm` in the button would leave the screen even when validation or the server rejected the record.',
          '`LastSubmit` is the saved record, so an autonumber column such as the ticket number is filled in. `Updates` holds only what the user typed, and `Item` was the empty record of a new form.',
          '`frmRequest.Error` describes the failure, so `OnFailure` can show the reason while the user’s input stays on the form.',
        ],
      },
      {
        title: 'A delegable search with safe writes',
        goal: 'Search a large Dataverse table by name prefix and price, and close a ticket with a one-column update that reports errors.',
        code: text(`// galProducts.Items: delegable, the server returns every match
Filter(
    Products,
    StartsWith(Name, txtSearch.Text) And Price >= Value(txtMinPrice.Text)
)

// Not delegable: Len runs per row, so only the first rows are searched
// Filter(Products, Len(Name) > 20)

// btnClose.OnSelect: change one column, keep the others
IfError(
    Patch(Tickets, LookUp(Tickets, 'Ticket Number' = selectedTicket.'Ticket Number'), { Status: "Closed" }),
    Notify("Could not close: " & FirstError.Message, NotificationType.Error),
    Notify("Ticket closed", NotificationType.Success)
)`),
        steps: [
          '`StartsWith` on a text column and a comparison with a value computed once in the app both delegate, so the gallery sees all matching rows however large the table is.',
          'A condition built on `Len(Name)` must be evaluated per row in the app; rewrite it with a column the source can filter, for example a calculated or formula column in Dataverse.',
          '`Patch` with an existing record changes only `Status`; the other columns keep their values.',
          'If the `Patch` returns an error, `IfError` evaluates the fallback, where `FirstError.Message` holds the reason. Otherwise it continues with the next argument and shows the success message.',
        ],
      },
      {
        title: 'Faster startup without race conditions',
        goal: 'Load reference data in parallel when the app starts, then compute a value that depends on it.',
        code: text(`// App.OnStart
Concurrent(
    ClearCollect(colCategories, Categories),
    ClearCollect(colRegions, Regions),
    Set(varSettings, LookUp(AppSettings, Key = "default"))
);
Set(varCategoryCount, CountRows(colCategories))

// galOrders > lblRegion.Text: a local lookup instead of a call per row
LookUp(colRegions, RegionId = ThisItem.RegionId).Name`),
        steps: [
          '`Concurrent` runs independent formulas at the same time, so three loads take as long as the slowest one.',
          'Formulas inside `Concurrent` run in no guaranteed order, so nothing inside may depend on another’s result. The count is computed after the `Concurrent` call finishes.',
          'Small, stable reference tables cached once make gallery lookups local, instead of a request per visible row.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `Collect` where `ClearCollect` was meant',
        text: '`Collect` in a screen’s `OnVisible` appends the same rows on every visit, so the collection grows with duplicates. Use `ClearCollect` to refresh, and `Collect` only to add new rows.',
      },
      {
        title: 'Navigating right after `SubmitForm`',
        text: '`SubmitForm` does not wait for the outcome before the next formula in the same property runs. Navigate in `OnSuccess`, report problems in `OnFailure`.',
        wrong: text(`SubmitForm(frmRequest); Navigate(BrowseScreen)`),
        right: text(`// btnSave.OnSelect
SubmitForm(frmRequest)
// frmRequest.OnSuccess
Navigate(BrowseScreen)`),
      },
      {
        title: 'Collecting a whole table to avoid delegation',
        text: '`ClearCollect(colAll, BigTable)` is itself limited by the data row limit, so the collection is an incomplete copy and filtering it gives incomplete results without any warning, plus a slower start. Keep queries delegable, or use a view or server-side column.',
      },
      {
        title: 'Reading `FirstError` outside an error handler',
        text: '`FirstError` and `AllErrors` exist only inside the fallback of `IfError` and in `App.OnError`. Checking whether a `Patch` returned blank does not detect failures either: a failed `Patch` returns an error value.',
      },
      {
        title: 'A component that reaches into the host app',
        text: 'Referring to a screen’s controls from inside a component breaks encapsulation and reuse. Give the component input properties (such as `Title`) that each instance sets, and output properties for values the app needs back.',
      },
    ],
    api: [
      {
        name: 'Set / UpdateContext',
        signature: 'Set(name, value)    UpdateContext({ name: value })',
        summary: 'Global variable for the whole app; context variable for one screen.',
      },
      {
        name: 'Navigate',
        signature: 'Navigate(Screen, Transition?, { contextVar: value })',
        summary: 'Shows a screen and optionally sets context variables on it.',
      },
      {
        name: 'Collect / ClearCollect',
        signature: 'Collect(coll, rows)    ClearCollect(coll, rows)',
        summary: 'Append rows to a collection; or replace its contents.',
      },
      {
        name: 'SubmitForm',
        signature: 'SubmitForm(form)  then form.OnSuccess / form.OnFailure / form.LastSubmit',
        summary: 'Saves a form’s changes; react to the result in the form’s own properties.',
      },
      {
        name: 'Patch',
        signature: 'Patch(Source, BaseRecord | Defaults(Source), Changes)',
        summary: 'Creates or updates a row, changing only the columns given.',
      },
      {
        name: 'IfError',
        signature: 'IfError(value1, fallback1, value2, fallback2, ..., successResult?)',
        summary: 'Evaluates values in order and runs the fallback of the first one that errors.',
      },
      {
        name: 'Concurrent',
        signature: 'Concurrent(formula1, formula2, ...)',
        summary: 'Runs independent behavior formulas at the same time.',
      },
    ],
    patterns: [
      {
        title: 'Named formulas for app-wide values',
        text: 'Instead of setting many variables in `App.OnStart`, define values in `App.Formulas`. Named formulas are calculated when first used and kept up to date, which keeps startup fast and avoids uninitialized variables.',
        code: text(`// App.Formulas
TaxRate = 0.08;
CurrentEmail = User().Email;
MyOpenTickets = Filter(Tickets, 'Owner Email' = CurrentEmail And Status <> "Closed");`),
      },
      {
        title: 'Central error reporting',
        text: 'Use `IfError` where a user can act on the problem, and `App.OnError` as a safety net that logs or shows unexpected errors everywhere else, so failures never pass silently.',
      },
    ],
    docs: [
      doc(
        'Understand canvas-app variables',
        'https://learn.microsoft.com/en-us/power-apps/maker/canvas-apps/working-with-variables',
      ),
      doc(
        'Understand delegation in a canvas app',
        'https://learn.microsoft.com/en-us/power-apps/maker/canvas-apps/delegation-overview',
      ),
      doc(
        'Power Fx: Error, IfError, IsError and IsBlankOrError functions',
        'https://learn.microsoft.com/en-us/power-platform/power-fx/reference/function-iferror',
      ),
      doc(
        'Power Fx: Patch function',
        'https://learn.microsoft.com/en-us/power-platform/power-fx/reference/function-patch',
      ),
    ],
  },
  {
    skillId: 'pp-power-automate',
    version: 1,
    versions: 'Power Automate cloud flows as of 2026',
    summary:
      'Building cloud flows that run when they should and fail visibly: trigger types and trigger conditions, expressions, approvals, loops and concurrency, Try/Catch/Finally with run-after, retries, idempotency and child flows.',
    objectives: [
      'Choose between automated, instant and scheduled cloud flows.',
      'Write expressions with `triggerBody`, `outputs`, the `?[]` operator, `coalesce` and date formatting.',
      'Use trigger conditions to prevent unnecessary and self-triggered runs.',
      'Build approvals with the right type, outcome checks and timeouts.',
      'Handle errors with scopes, run-after settings, `result()` and Terminate, and set sensible retry policies.',
      'Keep flows correct under concurrency and duplicate events, and reuse logic with child flows.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A cloud flow is a trigger followed by actions. What starts it determines its kind: an automated flow reacts to an event in a connected system (a row is added, an email arrives, a webhook is called); an instant flow is started by a person (a button, a canvas app, a Teams message); a scheduled flow starts from the Recurrence trigger. Desktop flows are a separate product that automates user interfaces on a computer.',
      },
      {
        kind: 'paragraph',
        text: "Under the designer, every flow is a workflow definition, and dynamic values are expressions in the Workflow Definition Language. The trigger’s data is available through `triggerBody()` and `triggerOutputs()`, an action’s through `outputs('Action_name')` and `body('Action_name')`, the current loop item through `item()`, and variables through `variables('name')`. Use `?['property']` to read properties: it returns null for a missing property instead of failing the action.",
      },
      {
        kind: 'code',
        caption: 'Expressions and what they return.',
        code: text(`formatDateTime('2026-07-09T16:05:00Z', 'dd/MM/yyyy hh:mm tt')   ->  09/07/2026 04:05 PM
formatDateTime('2026-07-09T16:05:00Z', 'yyyy-MM-ddTHH:mm')       ->  2026-07-09T16:05
first(split('maria.lopez@example.com', '@'))                    ->  maria.lopez
int(last(split('PO-2026-0071', '-')))                           ->  71
coalesce(triggerBody()?['region'], 'Unassigned')                 ->  the region, or 'Unassigned'
addDays(utcNow(), 14, 'yyyy-MM-dd')                              ->  the date two weeks from now
length(body('List_rows')?['value'])                              ->  number of rows returned`),
      },
      {
        kind: 'paragraph',
        text: 'Every action ends with a status: Succeeded, Failed, Skipped or TimedOut. By default an action runs only if the one before it succeeded. "Configure run after" changes that, and it is the basis of error handling: a Catch scope runs after a Try scope has failed or timed out, and a Finally scope runs whatever happened.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'In format strings, `MM` is the month and `mm` the minute; `HH` is the 24-hour clock and `hh` the 12-hour clock. Mixing them up produces plausible but wrong dates.',
      },
    ],
    concepts: [
      {
        term: 'Trigger conditions',
        text: 'Expressions in the trigger’s settings, evaluated before a run is created. If any condition is false, no run starts, so filtered-out events cost nothing and do not clutter run history. Several conditions must all be true; write a single `@or(...)` for OR logic.',
      },
      {
        term: 'Approvals',
        text: '"Start and wait for an approval" pauses the run until the approval completes. For Approve/Reject approvals the `outcome` is the text `Approve` or `Reject`. With "Everyone must approve", one rejection makes the outcome `Reject`; with "First to respond", the first answer decides. A timeout on the action (an ISO 8601 duration such as `P5D`) ends it as TimedOut so an escalation path can run after "has timed out".',
      },
      {
        term: 'Loops and concurrency',
        text: 'Apply to each runs sequentially by default. Turning on concurrency control runs iterations in parallel (up to 50), but variables belong to the whole run, not to an iteration, so parallel iterations that set or append to the same variable corrupt each other’s values.',
      },
      {
        term: 'Data operations instead of loops',
        text: 'Filter array, Select, Join and Compose work on whole arrays in one action. Filtering in the source query (an OData filter in Dataverse "List rows", for example) avoids fetching unneeded rows at all. Both are faster and use far fewer actions than a loop with a Condition per item.',
      },
      {
        term: 'Retry policies',
        text: 'Connector and HTTP actions retry transient failures by default with an exponential interval: timeouts (408), throttling (429), server errors (5xx) and connection problems. A `400 Bad Request` is not retried, because sending the same wrong request again cannot succeed.',
      },
      {
        term: 'Child flows',
        text: 'A solution-aware flow with a manual trigger that ends with "Respond to a PowerApp or flow" can be called from other flows in the same solution with "Run a Child Flow", which passes inputs and receives its outputs. It is the way to share logic between flows.',
      },
    ],
    examples: [
      {
        title: 'A flow that updates its own trigger item',
        goal: 'Process requests in a SharePoint list once, even though the flow writes back to the same item.',
        code: text(`Trigger: SharePoint - When an item is created or modified (list: Purchase Requests)
  Settings > Trigger conditions:
    @equals(triggerOutputs()?['body/Stage/Value'], 'Submitted')
    @not(equals(triggerOutputs()?['body/Exported'], true))

Action: HTTP - POST the request to the ERP API
Action: SharePoint - Update item (same item): Exported = Yes, ERP Reference = body('HTTP')?['reference']`),
        steps: [
          'Without conditions, the flow’s own "Update item" is a modification that triggers it again, endlessly.',
          'Both conditions must be true for a run to start: the item is submitted, and it has not been exported. After the update sets `Exported`, the next modification is ignored before any run is created.',
          'A Condition action at the start of the flow would also stop the loop, but only after a run had started for every change.',
        ],
      },
      {
        title: 'Try, Catch and Finally',
        goal: 'Call a payment API, alert the team on failure or timeout, always write a log row, and still report the run as failed.',
        code: text(`Scope: Try
    HTTP - POST to the payment API                      (timeout PT1M, default retry policy)
    Dataverse - Update a row: Payment Status = Paid

Scope: Catch     Configure run after Try: has failed, has timed out
    Filter array   From: result('Try')
                   Condition: @equals(item()?['status'], 'Failed')
    Post message in a chat or channel: "Payment failed: " + first(body('Filter_array'))?['name']

Scope: Finally   Configure run after Catch: is successful, has failed, is skipped, has timed out
    Dataverse - Add a new row (Run log)
    Condition: actions('Catch')?['status'] is equal to 'Succeeded'
        Yes: Terminate   Status: Failed, Message: "Payment step failed"`),
        steps: [
          'A scope takes the status of the actions inside it, so Try fails or times out when its HTTP call does. Timed out is a separate status: Catch must tick it as well as "has failed".',
          "`result('Try')` returns one entry per action in the scope with its name, status, inputs and outputs; filtering for `Failed` finds the action that broke and its error details.",
          'When Try succeeds, Catch is skipped, so Finally must also run after "is skipped" or it would be skipped too.',
          'A failure that was handled by actions that succeeded otherwise ends in a run marked Succeeded. After the log row is written, Terminate with status Failed (only when Catch actually ran) keeps run history and failure alerts honest.',
        ],
      },
      {
        title: 'An approval that escalates',
        goal: 'Ask a manager to approve an expense, escalate to their manager after three days without an answer, and branch on the real outcome values.',
        code: text(`Start and wait for an approval
    Approval type: Approve/Reject - First to respond
    Assigned to:   the requester's manager
    Settings > Timeout: P3D

Condition       (runs after the approval: is successful)
    outputs('Start_and_wait_for_an_approval')?['body/outcome']  is equal to  'Approve'
    Yes: Update item - Status = Approved
    No:  Update item - Status = Rejected

Start and wait for an approval (escalation)   (runs after the first approval: has timed out)
    Assigned to: the manager's manager`),
        steps: [
          'The outcome of an Approve/Reject approval is `Approve` or `Reject`. Comparing with `Approved` would send every request down the No branch.',
          'The timeout makes the first approval end as TimedOut after three days. A Delay action would not help, because it would only start after someone responded.',
          'The escalation runs only on the timed-out path, configured with run-after, while the Condition runs only when the first approval completed normally.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Shared variables in a parallel loop',
        text: 'With concurrency control on, iterations interleave, so one iteration’s Set variable can overwrite text another iteration is still building. Run the loop sequentially, or build per-item values with actions inside the iteration (Select and Compose with `join(...)`) instead of a flow-level variable.',
      },
      {
        title: 'Reading properties without `?`',
        text: "`triggerBody()['region']` fails the action when the property is missing, and wrapping it in `empty(...)` or `if(...)` does not help because the access fails first. Use `triggerBody()?['region']` and `coalesce(...)` for defaults.",
      },
      {
        title: 'More retries for a permanent error',
        text: 'Retrying a `400` or `404` only delays the failure. Fix the request, and handle permanent failures with run-after. For `429` throttling, keep the exponential retry policy and reduce parallelism so fewer calls are made at once.',
      },
      {
        title: 'Creating records for every delivered event',
        text: 'Webhooks and many triggers deliver at least once, and "check if it exists, then create" races when two runs start together. Store the event’s business key in an alternate key column and upsert by it, so the data source enforces uniqueness.',
      },
      {
        title: 'Secrets visible in run history',
        text: 'Anyone who can see a run can read action inputs and outputs, including API keys fetched from Key Vault. Turn on Secure inputs and Secure outputs on the actions that handle secrets; variables are visible too, so storing the secret in one hides nothing.',
      },
    ],
    api: [
      {
        name: 'triggerBody / triggerOutputs',
        signature: "triggerBody()?['field']    triggerOutputs()?['body/field']",
        summary: 'The data of the event that started the run.',
      },
      {
        name: 'outputs / body',
        signature: "outputs('Action_name')    body('Action_name')?['value']",
        summary: 'Results of an earlier action; spaces in names become underscores.',
      },
      {
        name: 'coalesce',
        signature: 'coalesce(value1, value2, ...)',
        summary: 'The first argument that is not null.',
      },
      {
        name: 'formatDateTime',
        signature: "formatDateTime(timestamp, 'yyyy-MM-dd HH:mm')",
        summary: 'Formats a timestamp with .NET format specifiers.',
      },
      {
        name: 'result',
        signature: "result('Scope_name')",
        summary: 'An array describing every action inside a scope, including status and errors.',
      },
      {
        name: 'Terminate',
        signature: 'Status: Succeeded | Failed | Cancelled',
        summary: 'Ends the run immediately with the given status, code and message.',
      },
    ],
    patterns: [
      {
        title: 'Filter at the source',
        text: 'Ask for less data instead of looping over more. Use the connector’s filter query (OData in Dataverse and SharePoint), then Filter array or Select for anything left, and keep Apply to each for actions that truly must run per item.',
        code: text(`Dataverse - List rows (table: Orders)
    Filter rows:  statecode eq 0 and totalamount gt 1000
    Select columns: name,totalamount,_customerid_value
    Row count: 500`),
      },
      {
        title: 'One child flow per shared operation',
        text: 'Operations several flows need, such as creating a customer in an ERP system, live in one child flow inside the solution, with typed inputs and a response. Parents call it with "Run a Child Flow", and a fix is made once.',
      },
    ],
    docs: [
      doc(
        'Overview of cloud flows',
        'https://learn.microsoft.com/en-us/power-automate/overview-cloud',
      ),
      doc(
        'Reference guide to workflow expression functions',
        'https://learn.microsoft.com/en-us/azure/logic-apps/workflow-definition-language-functions-reference',
      ),
      doc(
        'Employ robust error handling in Power Automate',
        'https://learn.microsoft.com/en-us/power-automate/guidance/coding-guidelines/error-handling',
      ),
      doc(
        'Create child flows',
        'https://learn.microsoft.com/en-us/power-automate/create-child-flows',
      ),
    ],
  },
  {
    skillId: 'pp-dataverse',
    version: 1,
    versions: 'Microsoft Dataverse as of 2026',
    summary:
      'How to model business data in Dataverse with the right column types and relationships, decide where business logic runs, and secure rows and columns with security roles, teams, hierarchy and column security.',
    objectives: [
      'Choose column types (lookup, choice, choices, formula) and model one-to-many and many-to-many relationships correctly.',
      'Pick cascade behavior for a relationship from what should happen to child rows.',
      'Place business logic in the client, in the save transaction, or after the save, and know which channels each one covers.',
      'Work out a user’s access from security roles, access levels, business units and team membership.',
      'Protect sensitive columns with column security, and grant reporting-line access with hierarchy security.',
      'Separate environment roles from data access, and turn auditing on at every level it needs.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Dataverse stores data in tables made of rows and typed columns, inside an environment. Every model-driven app, Dynamics 365 app, flow and integration that uses the environment reads and writes the same tables through the same server, which is why rules enforced in Dataverse apply everywhere while rules in one form apply only there.',
      },
      {
        kind: 'paragraph',
        text: 'Pick a column type by asking what the value is:',
      },
      {
        kind: 'list',
        items: [
          'A reference to another row: a lookup column. It creates a many-to-one relationship, shows a link on forms, and always displays the current name of the related row.',
          'One value from a fixed list: a choice column. It stores an integer value; the label is metadata that can be renamed or translated. A global choice is shared by columns on several tables; a local choice belongs to one column.',
          'Several values from a fixed list: a choices (multi-select) column.',
          'A value derived from other columns of the same row: a formula column (Power Fx), computed when read. Rollup columns aggregate related rows on a schedule.',
          'Free data: text, number, currency, date and time, yes/no, file or image columns.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Security is layered. Security roles grant privileges (Create, Read, Write, Delete, Append, Append To, Assign, Share) per table, each with an access level. Business units define the organization’s structure for those access levels. Teams, sharing and hierarchy security add access to rows. Column security restricts individual columns. Environment roles such as Environment Maker are about building resources, not about reading data.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Hiding a column on a form or in a view is presentation, not security. The value is still returned by other views, exports, Excel, flows and the Web API.',
      },
    ],
    concepts: [
      {
        term: 'Relationships',
        text: 'In a one-to-many relationship, the table on the many side holds the lookup (each contact stores its account). A native many-to-many relationship links rows through a hidden intersect table that cannot have columns of your own. When the link itself has data, such as a role or a percentage, create a linking table with two lookups instead.',
      },
      {
        term: 'Cascade behavior',
        text: 'Each relationship defines what happens to child rows when the parent is deleted, assigned, shared or reparented. Parental cascades everything, so deleting the parent deletes the children. Referential with Remove Link keeps the children and clears their lookup. Referential with Restrict Delete refuses to delete a parent that still has children. Custom behavior sets each action separately.',
      },
      {
        term: 'Where logic runs',
        text: 'Form scripts and business rules scoped to forms run in the browser, only when someone uses that form. Business rules with Entity scope, plug-ins and real-time processes run on the server for every channel; synchronous plug-ins run inside the save transaction and can refuse it. Dataverse-triggered cloud flows run asynchronously after the save has committed.',
      },
      {
        term: 'Access levels',
        text: 'User (also called Basic) covers rows the user owns, rows shared with the user, and rows owned by or shared with the user’s teams. Business Unit covers rows owned in the user’s own business unit. Parent: Child Business Units adds every business unit below it. Organization covers all rows. Each privilege has its own level, and roles are cumulative: the widest level from any role wins, privilege by privilege.',
      },
      {
        term: 'Teams',
        text: 'Owner teams can own rows and can hold security roles that their members inherit. Access teams hold no roles; an access team template on a table grants a set of rights on one specific row to the members of that row’s team, which suits changing, per-record collaboration. Microsoft Entra group teams keep membership in sync with a security group.',
      },
      {
        term: 'Hierarchy and column security',
        text: 'Hierarchy security gives managers access to rows owned by people below them in the manager or position hierarchy, independently of business units. Column security makes a column readable or updatable only for users or teams in a field security profile that grants it; everyone else gets no value through any channel.',
      },
    ],
    examples: [
      {
        title: 'Modeling a small domain',
        goal: 'Model equipment maintenance for a facilities team: sites, assets, work orders and the technicians who work on them.',
        code: text(`Table             Column                  Type
Site              Name                    Text (primary column)
                  Region                  Choice (global: Region)
Asset             Serial number           Text, alternate key
                  Site                    Lookup -> Site           (Site 1:N Asset)
                  Certifications needed   Choices (local)
Work order        Asset                   Lookup -> Asset          (Asset 1:N Work order)
                  Priority                Choice (local: Low, Normal, Urgent)
                  Due in days             Formula: DateDiff(Today(), 'Due date')
Work assignment   Work order              Lookup -> Work order     (Parental)
                  Technician              Lookup -> User
                  Hours planned           Decimal`),
        steps: [
          'Site and Asset are linked by a lookup on the many side: one site has many assets.',
          'Region is a global choice because the same list is used by other tables; adding a region later updates all of them.',
          'Technicians and work orders are many-to-many, but each pairing carries planned hours, so the link is its own table, Work assignment, with two lookups.',
          'Work assignment has a Parental relationship to Work order: an assignment means nothing without its work order, so deleting or reassigning the work order carries the assignments with it. Work order to Asset would use Restrict Delete, so assets with history cannot be deleted by accident.',
        ],
      },
      {
        title: 'Working out who sees what',
        goal: 'Predict a user’s access from her roles and the business unit tree.',
        code: text(`Business units
  Northwind (root)
    Field Operations
      Field East
      Field West
    Finance

Maya: business unit Field Operations, member of owner team "Fleet"

Role "Dispatcher"           Read                 Write          Delete
  Work order                Parent: Child BUs    Business Unit  None
Role "Fleet member" (via the Fleet team)
  Work order                User                 User           User`),
        steps: [
          'Read at Parent: Child covers work orders owned in Field Operations, Field East and Field West, but not Finance.',
          'Write at Business Unit covers only work orders owned in Field Operations itself, not those in Field East or Field West.',
          'Delete comes only from the team’s role at User level: she can delete work orders owned by herself or by the Fleet team (or shared with them). Roles add up per privilege.',
          'Being in a business unit above Field East gives no rights by itself; only the access level of each privilege counts.',
        ],
      },
      {
        title: 'Securing a sensitive column',
        goal: 'Let payroll edit a contractor’s hourly rate, let project leads read it, and hide it from everyone else everywhere.',
        code: text(`1. Enable column security on Contractor > Hourly rate.
2. Field security profile "Payroll":       Hourly rate  Read: Yes  Update: Yes  Create: Yes
3. Field security profile "Project leads": Hourly rate  Read: Yes  Update: No   Create: No
4. Add the Payroll team to "Payroll" and the Project leads team to "Project leads".
5. Everyone else is in no profile: forms, views, exports and the Web API return no value.`),
        steps: [
          'Column security is enforced by the server, so it covers every channel, unlike removing the column from forms.',
          'Users still need ordinary Read on the Contractor table through a security role; a profile only unlocks the column, never the row.',
          'Assigning profiles to teams instead of individuals means new payroll staff get access by joining the team.',
          'System administrators always have full access to secured columns.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Comparing choice labels in code',
        text: 'Labels are display text: they can be renamed or translated at any time, and every existing row immediately shows the new label. Flows, plug-ins and integrations should compare the stored integer values, which never change.',
      },
      {
        title: 'Putting data on a native many-to-many relationship',
        text: 'The intersect table of a native N:N relationship is managed by the system and cannot take your columns. As soon as a link needs attributes, model it as its own table with two lookups.',
      },
      {
        title: 'Enforcing a rule only in the form',
        text: 'A business rule scoped to All Forms, or form JavaScript, never runs for imports, flows or API calls. Use Entity scope for rules on the row’s own columns, and a synchronous plug-in when the rule needs other rows or must refuse the save.',
      },
      {
        title: 'Expecting Environment Maker to show data',
        text: 'Environment Maker lets a person create apps, flows and connections in an environment. Reading rows still needs a security role with privileges on the tables, so a maker can build an app over a table and see no rows in it.',
      },
      {
        title: 'Turning on auditing only for a table',
        text: 'Auditing has three switches: the environment, the table and the column. If the environment setting is off, nothing is recorded however the tables are configured.',
      },
    ],
    api: [
      {
        name: 'Access levels',
        signature: 'None < User < Business Unit < Parent: Child Business Units < Organization',
        summary: 'How far each privilege of a security role reaches.',
      },
      {
        name: 'Cascade behaviors',
        signature: 'Parental | Referential (Remove Link) | Referential (Restrict Delete) | Custom',
        summary: 'What happens to child rows when the parent changes or is deleted.',
      },
      {
        name: 'Business rule scope',
        signature: 'Entity | All Forms | a specific form',
        summary: 'Entity scope also runs the rule on the server.',
      },
      {
        name: 'Field security profile',
        signature: 'Read / Update / Create per secured column',
        summary: 'Grants users or teams access to secured columns.',
      },
    ],
    patterns: [
      {
        title: 'Business units for structure, teams for collaboration',
        text: 'Mature implementations keep the business unit tree shallow and close to how data ownership really works (regions, divisions), give users modest roles, and add access with owner teams, access teams and hierarchy security. Deep business unit trees used to model every project quickly become unmanageable.',
      },
      {
        title: 'Server-side rules first',
        text: 'Teams put every rule that protects data integrity on the server (Entity-scoped business rules, formula columns, plug-ins), and use form scripts and form-scoped rules only for user experience, such as showing a column when it becomes relevant.',
      },
    ],
    docs: [
      doc(
        'Types of columns in Dataverse',
        'https://learn.microsoft.com/en-us/power-apps/maker/data-platform/types-of-fields',
      ),
      doc(
        'Table relationships overview',
        'https://learn.microsoft.com/en-us/power-apps/maker/data-platform/create-edit-entity-relationships',
      ),
      doc(
        'Security roles and privileges',
        'https://learn.microsoft.com/en-us/power-platform/admin/security-roles-privileges',
      ),
      doc(
        'Column-level security',
        'https://learn.microsoft.com/en-us/power-platform/admin/field-level-security',
      ),
    ],
  },
  {
    skillId: 'pp-dynamics-365',
    version: 1,
    versions:
      'Dynamics 365 Sales and Customer Service on Dataverse, Dataverse Web API v9.2, as of 2026',
    summary:
      'How Dynamics 365 customer engagement apps are customized and extended: model-driven forms and business process flows, the standard Sales and Customer Service processes, plug-ins in the event pipeline versus Power Automate, and the Dataverse Web API for integrations.',
    objectives: [
      'Choose the right form type and use business process flows to guide users.',
      'Describe the lead-to-opportunity process in Sales and SLAs on cases in Customer Service.',
      'Pick the lightest extension that meets the timing requirement: form logic, a synchronous plug-in, or an asynchronous flow.',
      'Register plug-ins in the right stage and mode, change `Target` instead of updating the same row, and avoid infinite loops.',
      'Query and write data with the Web API, including lookups and upserts by alternate key, and choose an integration pattern.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Dynamics 365 Sales and Customer Service are model-driven apps on Dataverse. They bring standard tables (account, contact, lead, opportunity, case, queue) and processes, and you extend them with the same tools as any Dataverse app. Model-driven forms come in four types: main forms for full editing, quick create forms that open as a side panel to add a related row without leaving the current one, quick view forms that show a related row’s columns read-only inside another form, and card forms, compact layouts used in views and lists.',
      },
      {
        kind: 'paragraph',
        text: 'Business process flows show stages and steps across the top of a form (for example Qualify, Develop, Propose, Close on an opportunity) so every user follows the same process. In Sales, qualifying a lead closes it as qualified and, by default, creates or links an account, a contact and an opportunity, keeping the lead for reporting. In Customer Service, cases are routed through queues, and service-level agreements (SLAs) track KPIs such as first response and resolve-by time with warning and failure actions.',
      },
      {
        kind: 'paragraph',
        text: 'Choosing how to add behavior is mostly about timing:',
      },
      {
        kind: 'list',
        items: [
          'In the form, while the user edits: business rules (show, hide, require, set values) and form scripts.',
          'Inside the save, for every channel: synchronous plug-ins. They can change the data being saved or refuse the operation, and they run in the database transaction.',
          'After the save: asynchronous plug-ins and Power Automate flows. Saves are not slowed down, a few seconds of delay is normal, and failures do not affect the user.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Synchronous code makes every save wait. Never call slow or unreliable external services from a synchronous plug-in; queue the work instead.',
      },
    ],
    concepts: [
      {
        term: 'Event pipeline stages',
        text: 'Pre-validation (stage 10) runs before the main transaction and before security checks and cascades. Pre-operation (stage 20) runs inside the transaction before the row is written: changes to the `Target` entity are saved with the operation. Post-operation (stage 40) runs after the write, still inside the transaction when synchronous, with the new row’s id available. Asynchronous steps are post-operation only and run later as system jobs.',
      },
      {
        term: 'Transactions and errors',
        text: 'Throwing `InvalidPluginExecutionException` from a synchronous step cancels the operation and shows its message to the caller; everything written in the transaction, including rows the plug-in created, is rolled back. An asynchronous step that fails only marks its system job as failed; the original save stands.',
      },
      {
        term: 'Deletes and cascades',
        text: 'For a delete, cascading actions on related rows happen before the pre-operation stage. Logic that needs to inspect child rows before a delete must run in pre-validation, while those rows still exist.',
      },
      {
        term: 'Loops and depth',
        text: 'A step on Update that calls `Update` on the same row triggers itself again. Prefer setting values on `Target` in pre-operation, use filtering attributes so the step runs only when relevant columns change, and, when a self-update is unavoidable, check `context.Depth`, which grows with each nested call (knowing it also skips legitimate nested updates).',
      },
      {
        term: 'The Web API',
        text: 'Dataverse exposes an OData v4 endpoint at `[org]/api/data/v9.2/`, addressed by entity set names (`accounts`, `contacts`). Queries use `$select`, `$filter` with `eq`, `ne`, `gt`, `ge`, `lt`, `le` and functions like `contains`, `$orderby`, `$top` and `$expand`. Lookups are set with `navigationproperty@odata.bind` and a row reference; reading returns them as `_name_value`.',
      },
      {
        term: 'Integration options',
        text: 'Virtual tables show external data as a Dataverse table without copying it. Service endpoints (Azure Service Bus, Event Hubs) and webhooks receive the execution context from an asynchronous step, so downstream systems get changes reliably without slowing saves. Dataflows and Azure Data Factory copy data in bulk on a schedule.',
      },
    ],
    examples: [
      {
        title: 'Setting a value before the save',
        goal: 'Set a work order’s priority from its estimated hours when it is created, without a second update.',
        code: fragment(
          'csharp',
          `public class SetWorkOrderPriority : IPlugin
{
    // Registered: Create of contoso_workorder, pre-operation (20), synchronous.
    public void Execute(IServiceProvider serviceProvider)
    {
        var context = (IPluginExecutionContext)serviceProvider.GetService(typeof(IPluginExecutionContext));
        if (context.InputParameters["Target"] is not Entity target) return;

        var hours = target.GetAttributeValue<decimal?>("contoso_estimatedhours") ?? 0m;
        if (hours <= 0)
            throw new InvalidPluginExecutionException("Estimated hours must be greater than zero.");

        // Choice values, never labels: 1 = Low, 2 = Normal, 3 = Urgent.
        target["contoso_priority"] = new OptionSetValue(hours > 40 ? 3 : hours > 8 ? 2 : 1);
    }
}`,
        ),
        steps: [
          'In pre-operation the `Target` is the data about to be inserted, so the new column value is written by the original create, in one transaction.',
          'Calling `service.Update` here, or doing this in post-operation, would add a second write and fire any Update logic on the table.',
          'Throwing `InvalidPluginExecutionException` refuses the save with a message, whether the row came from a form, an import or the Web API.',
          'The same step registered on Update should list `contoso_estimatedhours` as a filtering attribute, so it runs only when that column changes.',
        ],
      },
      {
        title: 'Querying and writing with the Web API',
        goal: 'Read recent open cases, create a case linked to an account, and upsert equipment by its serial number.',
        code: text(`GET [org]/api/data/v9.2/incidents?$select=title,prioritycode,createdon&$filter=statecode eq 0 and prioritycode eq 1&$orderby=createdon desc&$top=10

POST [org]/api/data/v9.2/incidents
Content-Type: application/json

{
  "title": "Cooling unit alarm",
  "customerid_account@odata.bind": "/accounts(5c1f6a2e-3b7d-4e0a-9f21-7d3e8b6c4a10)"
}

PATCH [org]/api/data/v9.2/contoso_equipments(contoso_serialnumber='SN-4471')
Content-Type: application/json

{ "contoso_name": "Chiller 4", "contoso_status": 2 }`),
        steps: [
          'The GET filters active, high-priority cases (`statecode eq 0`, `prioritycode eq 1`), sorts newest first and takes ten. Without `$orderby`, `$top` returns ten matching rows in no meaningful order.',
          'The case’s customer lookup can point to an account or a contact, so it has one navigation property per target; `customerid_account@odata.bind` with `/accounts(id)` sets it to an account.',
          'The PATCH addresses a row by an alternate key. With no `If-Match` or `If-None-Match` header it is an upsert: update if the serial number exists, create otherwise. `If-Match: *` would make it update-only, `If-None-Match: *` create-only.',
          'Integrations sending data from another system should always upsert on that system’s id, so retries cannot create duplicates.',
        ],
      },
      {
        title: 'Choosing the extension point',
        goal: 'Match three requirements on cases to the lightest tool that meets each one.',
        code: text(`Requirement                                              Tool
Show "Return reason" only when Resolution type is Return  Business rule (form)
Refuse to resolve a case that has open tasks, any channel Synchronous plug-in, pre-operation
Post to the account team's Teams channel on escalation    Automated cloud flow (asynchronous)`),
        steps: [
          'Showing and hiding columns is form behavior, which a business rule does without code; server logic cannot change what a form displays.',
          'Refusing an operation for every channel needs server-side, synchronous logic that can count related rows and throw before commit. A flow would react after the case was already resolved.',
          'A notification that may arrive a few seconds late fits a flow with the Teams connector, and keeps an external call out of the save.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Updating the triggering row from a post-operation step',
        text: 'A post-operation step on Update that calls `Update` on the same row fires itself again until Dataverse stops the loop at its depth limit. Set the value on `Target` in pre-operation instead, and add filtering attributes.',
      },
      {
        title: 'Validating deletes in pre-operation',
        text: 'By pre-operation, Parental cascades may already have deleted the child rows you wanted to check. Register delete validation that looks at related rows in pre-validation.',
      },
      {
        title: 'Expecting an asynchronous step to roll back the save',
        text: 'Asynchronous plug-ins and flows run after the commit. If they fail, the user’s change stays. Anything that must succeed or fail together with the save belongs in a synchronous step.',
      },
      {
        title: 'Setting a lookup with its value property',
        text: 'Reading returns `_primarycontactid_value`, so it is tempting to write it back. That property is read-only. Write lookups through the navigation property with `@odata.bind` and an entity set reference such as `/contacts(id)`.',
      },
      {
        title: 'Copying related data onto a form',
        text: 'Copying an account’s phone number onto contacts with a flow creates data that drifts. A quick view form shows the related row’s current values read-only, with no duplication.',
      },
    ],
    api: [
      {
        name: 'IPluginExecutionContext',
        signature:
          'InputParameters["Target"], Stage, Mode, Depth, PreEntityImages, PostEntityImages',
        summary: 'Everything a plug-in knows about the operation it runs in.',
      },
      {
        name: 'InvalidPluginExecutionException',
        summary: 'Cancels a synchronous operation and shows the message to the caller.',
      },
      {
        name: 'OData query options',
        signature: '$select, $filter, $orderby, $top, $expand',
        summary: 'Shape Web API reads.',
      },
      {
        name: '@odata.bind',
        signature: '"lookup@odata.bind": "/entityset(id)"',
        summary: 'Sets a lookup when creating or updating a row.',
      },
      {
        name: 'Upsert',
        signature: "PATCH [org]/api/data/v9.2/entityset(altkey='value')",
        summary: 'Creates or updates a row addressed by its key.',
      },
    ],
    patterns: [
      {
        title: 'Images instead of extra reads',
        text: 'Plug-ins that need the previous value of a column register a pre-image with just those columns, rather than retrieving the row again. Post-images give the saved state to post-operation and asynchronous steps.',
      },
      {
        title: 'Events out, not calls out',
        text: 'For downstream systems such as an ERP or warehouse, teams register an asynchronous step that posts the execution context to an Azure Service Bus queue. The saves stay fast, and the queue holds changes while the other system is down for maintenance.',
      },
    ],
    docs: [
      doc(
        'Event framework (Dataverse)',
        'https://learn.microsoft.com/en-us/power-apps/developer/data-platform/event-framework',
      ),
      doc(
        'Write a plug-in',
        'https://learn.microsoft.com/en-us/power-apps/developer/data-platform/write-plug-in',
      ),
      doc(
        'Query data using the Web API',
        'https://learn.microsoft.com/en-us/power-apps/developer/data-platform/webapi/query-data-web-api',
      ),
      doc(
        'Create a business process flow',
        'https://learn.microsoft.com/en-us/power-automate/create-business-process-flow',
      ),
    ],
  },
  {
    skillId: 'pp-alm-governance',
    version: 1,
    versions:
      'Power Platform solutions, Power Platform Pipelines and the Power Platform CLI (pac) as of 2026',
    summary:
      'How Power Platform teams move apps, flows and tables from development to production as solutions, keep environment-specific settings out of them, automate deployments, and govern the platform with environments, DLP policies and the Center of Excellence.',
    objectives: [
      'Plan an environment strategy with developer, sandbox and production environments, and avoid the default environment for business-critical work.',
      'Create solutions with your own publisher, and explain managed versus unmanaged solutions and solution layering.',
      'Keep URLs and connections out of solutions with environment variables, connection references and deployment settings.',
      'Automate export, source control and deployment with pipelines and a service principal.',
      'Predict what DLP policies allow, and use Managed Environments and the CoE Starter Kit for governance.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Application lifecycle management (ALM) in Power Platform is built on solutions: containers for apps, flows, tables, choices, environment variables and other components that move together between environments. Each solution belongs to a publisher, and the publisher’s prefix becomes part of the schema name of every component created in it (a table called Inspection becomes `fab_inspection` for prefix `fab`). Schema names cannot be changed later, so create your own publisher before building anything.',
      },
      {
        kind: 'list',
        items: [
          'Developer environments: personal workspaces for one maker.',
          'Sandbox environments: shared development, test and UAT; they can be copied from production and reset.',
          'Production environments: live business use, receiving managed solutions only.',
          'The default environment: every licensed user can build there; keep it for personal productivity, not business-critical apps.',
          'Trial environments: short-lived evaluation, which expire.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'You build in an unmanaged solution in development. For test and production, you export it as managed. Managed components cannot be edited directly in the target, the solution upgrades as a unit, and uninstalling it removes what it introduced, including tables and their data. Deleting an unmanaged solution removes only the container; its components stay behind.',
      },
      {
        kind: 'paragraph',
        text: 'In each environment, a component’s final definition comes from solution layers: managed layers stacked in install order, with the unmanaged (active) layer on top. Properties come from the top layer, while forms, the site map and ribbons are merged. A direct edit in production creates an active layer that overrides every later managed upgrade until it is removed.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Fixing something directly in production feels quick, but the resulting unmanaged layer silently hides future deployments of that component. Fix in development and deploy.',
      },
    ],
    concepts: [
      {
        term: 'Environment variables',
        text: 'Solution components holding configuration (text, number, JSON, data source, secret via Azure Key Vault). Each has a default value and an optional current value per environment. Remove the current value from the solution before export, so a development value never travels to production; the target gets its value at import or from a deployment settings file.',
      },
      {
        term: 'Connection references',
        text: 'Flows and apps in a solution point to a connection reference rather than a connection. Connections and their credentials are never exported; each environment maps the reference to its own connection at import, and flows keep working without being edited.',
      },
      {
        term: 'Pipelines',
        text: 'Power Platform Pipelines deploy solutions from development to target environments inside the product, with approvals and deployment settings. Pro-dev teams use Azure DevOps (Power Platform Build Tools) or GitHub Actions for Power Platform, built on the `pac` CLI: export, unpack into source control, pack, check, import.',
      },
      {
        term: 'Service principals',
        text: 'Automated deployments sign in as a Microsoft Entra app registration added to each environment as an application user with only the roles it needs, not as a person. Its secret or certificate lives in the pipeline’s secret store, or better, it uses workload identity federation.',
      },
      {
        term: 'DLP policies',
        text: 'A data loss prevention policy sorts connectors into Business, Non-business and Blocked. One app or flow may use connectors from Business or from Non-business, never both, and never Blocked ones. Unclassified and newly released connectors go to the policy’s default group (Non-business unless changed). When several policies apply to an environment, a resource must satisfy all of them.',
      },
      {
        term: 'Governance tooling',
        text: 'Managed Environments switch on a set of admin capabilities per environment, such as sharing limits, usage insights, solution checker enforcement and maker welcome content. The Center of Excellence (CoE) Starter Kit inventories environments, apps, flows and makers across the tenant and supports clean-up and maker engagement processes.',
      },
    ],
    examples: [
      {
        title: 'From development to source control and test',
        goal: 'Export a solution, keep it reviewable in Git, and deploy one managed artifact to test with environment-specific settings.',
        code: text(`# Sign in as the pipeline's service principal
pac auth create --environment https://fab-dev.crm.dynamics.com --applicationId $APP_ID --clientSecret $APP_SECRET --tenant $TENANT_ID

# Export both flavors and unpack into source control
pac solution export --name FabInspections --path out/FabInspections.zip
pac solution export --name FabInspections --path out/FabInspections_managed.zip --managed
pac solution unpack --zipfile out/FabInspections.zip --folder src/FabInspections --packagetype Both

# Build: pack the managed artifact and run solution checker
pac solution pack --zipfile dist/FabInspections_managed.zip --folder src/FabInspections --packagetype Managed
pac solution check --path dist/FabInspections_managed.zip

# Release to test with that environment's values
pac auth create --environment https://fab-test.crm.dynamics.com --applicationId $APP_ID --clientSecret $APP_SECRET --tenant $TENANT_ID
pac solution import --path dist/FabInspections_managed.zip --settings-file deploy/test.settings.json`),
        steps: [
          'Unpacking turns the zip into one file per component, so pull requests show exactly which form, flow or column changed.',
          'The build packs the managed solution from source and checks it. The same zip is later imported into production after approval, so production receives what was tested.',
          'The pipeline authenticates as a service principal that is an application user in each environment, never as a person.',
        ],
      },
      {
        title: 'A deployment settings file',
        goal: 'Give the test environment its own API URL and connection without editing the solution.',
        code: json(`{
  "EnvironmentVariables": [
    { "SchemaName": "fab_InspectionApiUrl", "Value": "https://inspections-test.fabrikam.example/api" }
  ],
  "ConnectionReferences": [
    {
      "LogicalName": "fab_sharedoffice365_inspections",
      "ConnectionId": "4f2b9c7e1a3d4e5f8a6b0c9d2e1f3a4b",
      "ConnectorId": "/providers/Microsoft.PowerApps/apis/shared_office365"
    }
  ]
}`),
        steps: [
          '`pac solution create-settings` generates this file from a solution, listing every environment variable and connection reference to fill in.',
          'One file per target environment lives next to the pipeline; the connection ids refer to connections created once in each environment, usually owned by a service account.',
          'Because values come from the file, the solution itself carries no environment-specific data and the import never prompts.',
        ],
      },
      {
        title: 'Reading a DLP policy',
        goal: 'Decide whether two flows can run in an environment covered by two policies.',
        code: text(`Policy "Tenant baseline" (all environments)
  Business:      Dataverse, SharePoint, Office 365 Outlook, Approvals
  Non-business:  everything else (default group)
Policy "Operations" (Operations environment)
  Business:      Dataverse, SharePoint
  Non-business:  Office 365 Outlook
  Blocked:       HTTP

Flow 1: SharePoint trigger -> Approvals -> Dataverse
Flow 2: Dataverse trigger -> Office 365 Outlook (send email)`),
        steps: [
          'Flow 1 satisfies the baseline (all Business). In the Operations policy, Approvals is unclassified, so it falls into the default group (Non-business) and mixes with Business connectors: the flow is blocked there.',
          'Flow 2 is fine under the baseline but mixes Business (Dataverse) with Non-business (Outlook) under Operations: also blocked.',
          'Both policies apply, so a flow must satisfy each of them. Admins fix this by classifying the connectors in the stricter policy, not by moving the flows.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Building with the default publisher',
        text: 'Components get a `new_` or generated `cr…_` prefix that identifies nobody and cannot be changed later. Create a publisher with a meaningful prefix and a solution that uses it before the first table.',
      },
      {
        title: 'Importing unmanaged solutions into production',
        text: 'Unmanaged imports make production editable, cannot be uninstalled cleanly, and add active-layer customizations that override later managed upgrades. Import managed solutions only.',
      },
      {
        title: 'Exporting a development value with the solution',
        text: 'If an environment variable’s current value is still in the solution, production can end up calling a development endpoint. Remove current values before export and supply them per environment.',
      },
      {
        title: 'Re-exporting from development for production',
        text: 'Exporting again at release time may include changes made after testing. Build one artifact and promote it through test to production.',
      },
      {
        title: 'Assuming the most permissive DLP policy wins',
        text: 'Policies do not override each other. Every applicable policy must be satisfied, so the effective rule is the strictest combination.',
      },
    ],
    api: [
      {
        name: 'pac solution export / import',
        signature:
          'pac solution export --name N --path P [--managed]   pac solution import --path P --settings-file S',
        summary: 'Moves solutions in and out of environments.',
      },
      {
        name: 'pac solution unpack / pack',
        signature: '--zipfile Z --folder F --packagetype Unmanaged | Managed | Both',
        summary: 'Converts between a solution zip and source files.',
      },
      {
        name: 'pac solution create-settings',
        signature: 'pac solution create-settings --solution-zip Z --settings-file S',
        summary: 'Generates a deployment settings template.',
      },
      {
        name: 'pac solution check',
        summary: 'Runs solution checker static analysis on a solution zip.',
      },
    ],
    patterns: [
      {
        title: 'One solution per deployable unit',
        text: 'Teams split large implementations into a few solutions with clear dependencies (a core data model solution, app solutions on top) rather than one huge solution or one per component. Each has its own version and pipeline.',
      },
      {
        title: 'Environment groups and default policies',
        text: 'Admins group environments (for example all production environments), turn them into Managed Environments, apply a strict DLP policy with Blocked as the default group, and route new makers to personal developer environments instead of the default environment.',
      },
    ],
    docs: [
      doc(
        'Solution concepts',
        'https://learn.microsoft.com/en-us/power-platform/alm/solution-concepts-alm',
      ),
      doc(
        'Solution layers',
        'https://learn.microsoft.com/en-us/power-platform/alm/solution-layers-alm',
      ),
      doc(
        'Environment variables overview',
        'https://learn.microsoft.com/en-us/power-apps/maker/data-platform/environmentvariables',
      ),
      doc(
        'Data loss prevention policies',
        'https://learn.microsoft.com/en-us/power-platform/admin/wp-data-loss-prevention',
      ),
    ],
  },
  {
    skillId: 'pp-power-bi',
    version: 1,
    versions: 'Power BI Desktop and the Power BI service (DAX) as of 2026',
    summary:
      'How to build a Power BI semantic model that gives the right numbers: a star schema with well-behaved relationships, measures written in DAX that respect filter context, a proper date table for time intelligence, the right storage mode, and row-level security that really restricts.',
    objectives: [
      'Shape data into fact and dimension tables and relate them one-to-many with single-direction filtering.',
      'Decide between a calculated column and a measure, and write ratios and totals that are correct at every level.',
      'Use CALCULATE to replace, keep or remove filters, and explain context transition.',
      'Build and mark a date table, and use time intelligence functions including fiscal years and inactive relationships.',
      'Choose Import or DirectQuery, set up refresh through a gateway, and configure row-level security.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A Power BI report sits on a semantic model: tables loaded with Power Query, relationships between them, and DAX measures. The shape that works best is a star schema. Fact tables record events with numbers to aggregate (bookings, order lines, payments) and keys to dimensions. Dimension tables describe the who, what, when and where (guest, hotel, date) and are what users filter and group by.',
      },
      {
        kind: 'paragraph',
        text: 'Every visual cell is computed in a filter context: the filters from slicers, the page, the row and column headers of that cell, and row-level security. Filters on a dimension flow along the one-to-many relationship to the fact table. With the default single direction, they do not flow back from the fact table to other dimensions.',
      },
      {
        kind: 'paragraph',
        text: 'DAX has two kinds of calculations. A calculated column is computed for every row at refresh and stored, so it can be used on slicers and axes. A measure is computed at query time for the current filter context and returns one value per cell, including the total row, which is evaluated in its own context rather than by adding the visible rows.',
      },
      {
        kind: 'code',
        caption: 'Why a total is not the sum of the rows, simulated.',
        code: ts(
          `interface Booking { hotel: string; nights: number; rate: number }

const bookings: Booking[] = [
  { hotel: 'Harbor', nights: 3, rate: 120 },
  { hotel: 'Summit', nights: 1, rate: 200 },
  { hotel: 'Grove', nights: 4, rate: 90 },
];

const sum = (rows: Booking[], f: (b: Booking) => number) => rows.reduce((n, b) => n + f(b), 0);

// "SUM(Nights) * SUM(Rate)" versus "SUMX(Bookings, Nights * Rate)" in each filter context
const sumTimesSum = (rows: Booking[]) => sum(rows, (b) => b.nights) * sum(rows, (b) => b.rate);
const sumx = (rows: Booking[]) => sum(rows, (b) => b.nights * b.rate);

for (const b of bookings) console.log(b.hotel, sumTimesSum([b]), sumx([b]));
console.log('Total', sumTimesSum(bookings), sumx(bookings));`,
          `Harbor 360 360
Summit 200 200
Grove 360 360
Total 3280 920`,
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'If a measure is right on every row but wrong in the total, it is aggregating first and calculating second. Iterate the rows with an X function (SUMX, AVERAGEX) or divide aggregated parts.',
      },
    ],
    concepts: [
      {
        term: 'Relationships and direction',
        text: 'Use one-to-many relationships from dimensions to facts with single-direction cross-filtering. Bidirectional filtering lets a fact table filter dimensions, which is sometimes useful but creates ambiguous paths and slower queries when applied widely; enable it selectively, or use `CROSSFILTER` inside one measure.',
      },
      {
        term: 'Inactive relationships',
        text: 'Only one relationship between two tables can be active. Role-playing dates (booking date, check-in date, checkout date) relate to the same date table with one active and the rest inactive; `USERELATIONSHIP` activates another one inside a `CALCULATE`.',
      },
      {
        term: 'CALCULATE',
        text: '`CALCULATE(expression, filters...)` evaluates an expression in a modified filter context. A boolean filter such as `Hotel[City] = "Lisbon"` replaces any existing filter on that column. `KEEPFILTERS` intersects with the existing filter instead. `REMOVEFILTERS` (or `ALL`) removes filters, which is how a share-of-total denominator is built.',
      },
      {
        term: 'Context transition',
        text: 'A row context (in a calculated column or an iterator such as `FILTER` or `SUMX`) does not filter anything by itself. `CALCULATE` turns the current row into a filter context, and every measure reference is implicitly wrapped in `CALCULATE`. That is why `[Room Revenue]` inside an iterator over guests gives each guest’s revenue, while a bare `SUM` gives the same total for every row.',
      },
      {
        term: 'Date tables',
        text: 'Time intelligence functions (`TOTALYTD`, `SAMEPERIODLASTYEAR`, `DATEADD`) need a date table with one row per day, no gaps, complete years, a unique date column, marked as the date table and related to the facts. A table of only the dates that have sales breaks them silently.',
      },
      {
        term: 'Storage modes and refresh',
        text: 'Import copies compressed data into the model: fastest, refreshed on a schedule. DirectQuery sends queries to the source for every visual: current data, speed depends on the source. Composite models mix them. The Power BI service reaches on-premises sources through an on-premises data gateway, for refresh and DirectQuery alike.',
      },
      {
        term: 'Row-level security',
        text: 'Roles hold DAX filter rules on tables, such as matching a column to `USERPRINCIPALNAME()`. The filter flows along relationships like any other. RLS applies to people who only view content (workspace Viewers, app audiences, shared reports); workspace Admins, Members and Contributors are not restricted.',
      },
    ],
    examples: [
      {
        title: 'Core measures for a bookings model',
        goal: 'Write revenue measures that are correct at every level and comparable over time.',
        code: text(`Room Revenue = SUMX ( Bookings, Bookings[Nights] * Bookings[NightlyRate] )

Average Daily Rate = DIVIDE ( [Room Revenue], SUM ( Bookings[Nights] ) )

Share of All Hotels =
DIVIDE ( [Room Revenue], CALCULATE ( [Room Revenue], REMOVEFILTERS ( Hotel ) ) )

Revenue Last Year = CALCULATE ( [Room Revenue], SAMEPERIODLASTYEAR ( 'Date'[Date] ) )

Revenue FYTD = TOTALYTD ( [Room Revenue], 'Date'[Date], "3-31" )

Revenue by Checkout =
CALCULATE ( [Room Revenue], USERELATIONSHIP ( Bookings[CheckoutDate], 'Date'[Date] ) )`),
        steps: [
          '`SUMX` multiplies per booking and then adds, so the total row is right as well as each hotel’s row.',
          'The average daily rate divides two aggregates; averaging a per-row rate column would weight a one-night stay like a two-week one. `DIVIDE` returns blank instead of an error when nights are zero.',
          'The share-of-total denominator removes hotel filters but keeps date and other filters, so the share is for the selected period.',
          'The fiscal year ends on March 31, given as the last argument of `TOTALYTD` (the last day of the year, not the first day of the next).',
          'The booking date relationship is active; `USERELATIONSHIP` switches to the inactive checkout relationship for one measure.',
        ],
      },
      {
        title: 'A date table and a calculated column',
        goal: 'Create a complete date table and a slicer-friendly hotel size band.',
        code: text(`Date =
ADDCOLUMNS (
    CALENDAR ( DATE ( 2024, 1, 1 ), DATE ( 2026, 12, 31 ) ),
    "Year", YEAR ( [Date] ),
    "Month", FORMAT ( [Date], "yyyy-mm" ),
    "Fiscal Year", IF ( MONTH ( [Date] ) > 3, YEAR ( [Date] ) + 1, YEAR ( [Date] ) )
)

Hotel[Size Band] =
SWITCH ( TRUE (), Hotel[Rooms] >= 300, "Large", Hotel[Rooms] >= 100, "Medium", "Small" )`),
        steps: [
          '`CALENDAR` produces every day between two dates, so there are no gaps. Mark the table as a date table on its `Date` column, then relate it to `Bookings[BookingDate]` (active) and `Bookings[CheckoutDate]` (inactive).',
          'The size band is a calculated column because users slice by it: a measure cannot be put on a slicer or axis.',
          'Many teams build both in Power Query or the source instead; the modeling rules are the same.',
        ],
      },
      {
        title: 'Context transition in practice',
        goal: 'Count guests who stayed at least twice in the selected period.',
        code: text(`Repeat Guests =
COUNTROWS (
    FILTER ( Guest, CALCULATE ( COUNTROWS ( Bookings ) ) >= 2 )
)`),
        steps: [
          '`FILTER` iterates guests with a row context. On its own, `COUNTROWS(Bookings)` would ignore the current guest and count all bookings in the period.',
          '`CALCULATE` turns the current guest into a filter, which flows to Bookings through the relationship, so each guest’s own bookings are counted.',
          'The outer filters (a year slicer, a hotel) still apply inside, so the measure answers for whatever the visual shows.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Storing ratios in a calculated column',
        text: 'A per-row percentage aggregated by a visual is summed or averaged, which gives impossible values in totals. Compute ratios as measures from aggregated parts.',
      },
      {
        title: 'Expecting a boolean filter to intersect',
        text: '`CALCULATE([Room Revenue], Hotel[City] = "Lisbon")` shows Lisbon revenue on every city row, because the filter replaces the row’s city. Wrap it in `KEEPFILTERS` when you want an intersection (blank for other cities).',
      },
      {
        title: 'Turning on bidirectional filtering everywhere',
        text: 'It seems to fix slicers that do not narrow each other, but in models with several facts it creates ambiguous paths, surprising numbers and slow queries. Use measure-based visual filters or targeted `CROSSFILTER` instead.',
      },
      {
        title: 'Building the date table from the fact table',
        text: '`DISTINCT` over a sales date column misses days without sales, so shifted periods lose data silently. Generate a continuous calendar and mark it as the date table.',
      },
      {
        title: 'Testing RLS as a workspace Member',
        text: 'Members, Contributors and Admins see everything regardless of roles. Test with "View as" in Desktop or the service, and give filtered users Viewer access or an app. Remember that filters do not flow from the fact table back to other dimensions, so a dimension list may still show all values.',
      },
    ],
    api: [
      {
        name: 'SUMX',
        signature: 'SUMX(table, expression)',
        summary: 'Evaluates per row, then sums.',
      },
      {
        name: 'CALCULATE',
        signature: 'CALCULATE(expression, filter1, filter2, ...)',
        summary: 'Evaluates an expression in a modified filter context.',
      },
      {
        name: 'KEEPFILTERS / REMOVEFILTERS',
        signature: 'KEEPFILTERS(filter)   REMOVEFILTERS(table or column)',
        summary: 'Intersect with, or remove, existing filters inside CALCULATE.',
      },
      {
        name: 'USERELATIONSHIP',
        signature: 'USERELATIONSHIP(column1, column2)',
        summary: 'Uses an inactive relationship inside CALCULATE.',
      },
      {
        name: 'TOTALYTD',
        signature: 'TOTALYTD(expression, dates, [filter], [year_end_date])',
        summary: 'Year-to-date total, with an optional fiscal year end such as "6-30".',
      },
      {
        name: 'USERPRINCIPALNAME',
        signature: 'USERPRINCIPALNAME()',
        summary: 'The signed-in user’s UPN, used in dynamic RLS rules.',
      },
    ],
    patterns: [
      {
        title: 'Shared semantic models',
        text: 'Organizations publish one certified semantic model per subject area and build many thin reports on it, so measures such as revenue are defined once. Changes to the model go through a development workspace and deployment pipelines (or Git integration) before production.',
      },
      {
        title: 'Dynamic RLS from a security table',
        text: 'Instead of one role per region, a single role filters a small security table (user principal name to region) with `USERPRINCIPALNAME()`, and that table filters the region dimension. Adding a manager is then a data change, not a model change.',
      },
    ],
    docs: [
      doc(
        'Understand star schema and the importance for Power BI',
        'https://learn.microsoft.com/en-us/power-bi/guidance/star-schema',
      ),
      doc(
        'CALCULATE function (DAX)',
        'https://learn.microsoft.com/en-us/dax/calculate-function-dax',
      ),
      doc(
        'Create date tables in Power BI Desktop',
        'https://learn.microsoft.com/en-us/power-bi/guidance/model-date-tables',
      ),
      doc(
        'Row-level security (RLS) with Power BI',
        'https://learn.microsoft.com/en-us/fabric/security/service-admin-row-level-security',
      ),
    ],
  },
  ...m365Lessons,
];
