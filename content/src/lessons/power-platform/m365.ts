import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

export const m365Lessons: readonly LessonSource[] = [
  {
    skillId: 'pp-m365-integration',
    version: 1,
    versions: 'Microsoft 365 and Power Platform as of 2026',
    summary:
      'Building apps and flows on top of Microsoft 365: Forms responses, SharePoint lists and libraries as data, Teams and Outlook as the places people work, Excel Online tables, and the permissions, limits and licensing that decide whether a solution holds up.',
    objectives: [
      'Process Microsoft Forms responses and uploaded files in a flow, and set forms up so they survive staff changes.',
      'Use SharePoint lists as a data source: column types, delegation, paging and the 5,000-item threshold.',
      'Secure SharePoint data with permissions rather than with app filters, and share apps together with their data.',
      'Post to Teams, wait for adaptive card responses, and send or receive mail through shared mailboxes.',
      'Choose between Excel, SharePoint and Dataverse, and run production flows on service connections.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Most Power Platform solutions in a Microsoft 365 organization start with tools people already use: a form collects requests, a SharePoint list stores them, a flow routes them, Teams and Outlook deliver the messages, and a canvas app gives a friendlier screen. All of these use standard connectors, which Microsoft 365 licenses cover. The skill is knowing how each service behaves when it is used as part of an application, not just by hand.',
      },
      {
        kind: 'code',
        caption: 'A small but complete request process.',
        code: text(`Form "Equipment request" (group form, owned by the IT Service M365 group)
  -> Flow: When a new response is submitted
       Get response details (Form Id, Response Id)
       SharePoint: Create item in list "EquipmentRequests"
       Teams: Post adaptive card and wait for a response  (to the requester's manager)
       SharePoint: Update item (Status = Approved / Rejected, Decision notes)
       Outlook: Send an email from a shared mailbox (it-service@northwind.example)
Canvas app "My requests" over the EquipmentRequests list`),
      },
      {
        kind: 'paragraph',
        text: 'Forms triggers are deliberately thin: "When a new response is submitted" gives the flow only the identifier of the response, and "Get response details" fetches the answers. A file upload question does not deliver the file either: Forms stores the file (in the owner’s OneDrive for a personal form, in the group’s SharePoint library for a group form) and the answer is a JSON array in a string, describing each file by name, link and ID. Parse it, then fetch the content with a OneDrive or SharePoint action.',
      },
      {
        kind: 'paragraph',
        text: 'SharePoint lists are the default data store for team solutions. They have typed columns, version history, permissions and views, and they work well up to tens of thousands of items if you respect their limits. Their limits are the subject of most production incidents, so the concepts below focus on them.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'An app or a view that hides rows is not security. If users have read permission on a list, they can open it in SharePoint, search it, or connect to it from another tool. Restrict access with SharePoint permissions.',
      },
    ],
    concepts: [
      {
        term: 'Complex column types',
        text: 'Choice, Lookup and Person columns hold records. In Power Fx, a choice is written as `{ Value: "Urgent" }`, a lookup as a record with `Id` and `Value`, and a person as a record identified by its `Claims` string. Yes/No is a boolean. In flows, these columns appear as objects too, for example `Status/Value` or `AssignedTo/Email` in trigger outputs.',
      },
      {
        term: 'Delegation with SharePoint',
        text: 'When a formula can be translated into a SharePoint query, SharePoint filters the whole list. Comparisons on simple columns and `StartsWith` delegate; `Search`, `in`, and functions applied to a column value do not. A non-delegable formula only sees the first rows up to the data row limit (500 by default, 2,000 at most), with only a warning in Studio.',
      },
      {
        term: 'Paging and the list view threshold',
        text: 'Flow actions return one page by default ("Get items" 100 items, Excel "List rows present in a table" 256 rows); turn on Pagination to get more. Separately, SharePoint Online refuses any query that must scan more than 5,000 items, and that number cannot be raised: index the columns you filter or sort on in large lists.',
      },
      {
        term: 'Permission inheritance',
        text: 'Sites, lists, folders and items inherit permissions from their parent until inheritance is broken. Break it at the highest sensible level (a library for confidential documents) rather than on thousands of items, which is hard to manage. For "everyone sees only their own items" in a list, use the item-level permission setting in the list’s advanced settings.',
      },
      {
        term: 'Connections are identities',
        text: 'Every connector action runs as the account of its connection. A Teams post shows that account as the author unless it posts as the Flow bot; Outlook sends from that account’s mailbox unless it uses a shared mailbox it has Send As rights on. When a maker’s account is disabled, flows on their connections stop. Production flows belong on a service account’s connections, ideally through connection references in a solution, with co-owners.',
      },
      {
        term: 'Choosing a data store',
        text: 'Excel is a document: fine for analysis and small single-writer data, poor for concurrent writes, which lock the file. SharePoint suits flat team lists with standard licensing. Dataverse is for relational business data with row-level security, auditing and transactions, and needs premium licenses for canvas apps and flows that use it outside Teams.',
      },
    ],
    examples: [
      {
        title: 'Reading uploaded files from a Forms response',
        goal: 'Save every file uploaded with a response to a SharePoint library named after the request.',
        code: text(`Get response details           -> answer to "Photos" is a string
Compose  Files    json(outputs('Get_response_details')?['body/r8b2c9f1e'])
Apply to each  outputs('Files')
    OneDrive for Business: Get file content    File = items('Apply_to_each')?['id']
    SharePoint: Create file    Folder = /Requests/@{triggerOutputs()?['body/resourceData/responseId']}
                               File name = items('Apply_to_each')?['name']
                               File content = body('Get_file_content')`),
        steps: [
          'Answers are keyed by internal question IDs (like `r8b2c9f1e`); pick them from dynamic content rather than typing them.',
          '`json()` turns the string into an array so the loop can iterate over the files.',
          'For a group form, use the SharePoint "Get file content" action against the group site instead of OneDrive.',
          'If the question is optional, guard against an empty answer before calling `json()`.',
        ],
      },
      {
        title: 'A SharePoint-triggered flow that ignores its own updates',
        goal: 'Recalculate a "Days open" column whenever people edit a ticket, without re-triggering on the flow’s own update.',
        code: text(`Trigger: When an item is created or modified (list Tickets), connection: svc-automation@northwind.example
Trigger condition:
  @not(equals(toLower(triggerOutputs()?['body/Editor/Email']), 'svc-automation@northwind.example'))
Actions:
  Update item  DaysOpen = div(sub(ticks(utcNow()), ticks(triggerOutputs()?['body/Created'])), 864000000000)`),
        steps: [
          'Because the flow’s update is made by the service account, the editor of that change is the service account.',
          'The trigger condition is checked before a run is created, so the flow’s own updates never start a run.',
          'Ticks are 100-nanosecond units, so dividing by 864,000,000,000 gives whole days.',
          'This works only because the flow runs on a dedicated account; on a maker’s personal connection, the maker’s own edits would be ignored too.',
        ],
      },
      {
        title: 'A filter that keeps working as the list grows',
        goal: 'Show a technician’s open jobs from a 30,000-item list, in a gallery and in a nightly flow.',
        code: text(`List settings > Indexed columns:  Status, TechnicianEmail (single line of text)
Canvas app gallery Items:
  Filter(Jobs, Status.Value = "Open" && TechnicianEmail = User().Email)
Flow "Get items":
  Filter Query: Status eq 'Open'    Pagination: on, threshold 5000`),
        steps: [
          'The indexes let SharePoint answer both queries without scanning past the 5,000-item threshold.',
          'The Power Fx filter uses only comparisons, so it delegates instead of being limited to the first 500 rows.',
          'The flow filters on the server and pages through the result instead of reading the whole list.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Building on a personal form or a personal connection',
        text: 'A form in one person’s account, and flows on that person’s connections, stop working when they leave. Use group forms, a service account for connections, and co-owners for apps and flows.',
      },
      {
        title: 'Sharing an app but not its data',
        text: 'Sharing a canvas app gives access to the app only. With SharePoint, each user also needs permissions on the list or library the app uses, because the connector acts as the signed-in user.',
      },
      {
        title: 'Treating Excel as a shared database',
        text: 'Many people and flows writing to one workbook leads to locked files, slow actions and lost updates. Move multi-user data to a SharePoint list or Dataverse, and keep Excel for reporting.',
      },
      {
        title: 'Using "created or modified" when you mean "created"',
        text: 'A trigger that fires on every edit sends duplicate notifications and can loop with the flow’s own updates. Pick the narrowest trigger, then add trigger conditions where needed.',
      },
      {
        title: 'Reaching for premium HTTP when a standard action exists',
        text: 'SharePoint’s "Send an HTTP request to SharePoint" and the Microsoft 365 connectors cover most needs with standard licensing. The generic HTTP action and HTTP with Microsoft Entra ID (often used for Microsoft Graph) are premium, and DLP policies may block them.',
      },
    ],
    api: [
      {
        name: 'Microsoft Forms: When a new response is submitted / Get response details',
        summary: 'Trigger with the response ID, then fetch the answers.',
      },
      {
        name: 'SharePoint: Get items',
        signature: "Filter Query: Status eq 'Open'",
        summary: 'Reads list items with an OData filter; 100 per page unless pagination is on.',
      },
      {
        name: 'Microsoft Teams: Post adaptive card and wait for a response',
        summary: 'Posts a card and pauses the flow until someone submits it.',
      },
      {
        name: 'Office 365 Outlook: Send an email from a shared mailbox (V2)',
        summary: 'Sends as a shared mailbox; the connection account needs Send As.',
      },
      {
        name: 'Excel Online (Business): List rows present in a table',
        summary: 'Reads a named table in a workbook stored in OneDrive or SharePoint.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: Microsoft Forms and Power Automate',
        'https://learn.microsoft.com/en-us/power-automate/forms/overview',
      ),
      doc(
        'Microsoft Learn: Connect to SharePoint from a canvas app',
        'https://learn.microsoft.com/en-us/power-apps/maker/canvas-apps/connections/connection-sharepoint-online',
      ),
      doc(
        'Microsoft Learn: SharePoint connector reference',
        'https://learn.microsoft.com/en-us/connectors/sharepointonline/',
      ),
      doc(
        'Microsoft Learn: Microsoft Teams connector reference',
        'https://learn.microsoft.com/en-us/connectors/teams/',
      ),
      doc(
        'Microsoft Learn: Excel Online (Business) connector reference',
        'https://learn.microsoft.com/en-us/connectors/excelonlinebusiness/',
      ),
    ],
  },
];
