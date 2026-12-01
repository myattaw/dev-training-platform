import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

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
];
