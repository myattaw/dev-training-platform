import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, text } from '../helpers';

export const agentJobLessons: readonly LessonSource[] = [
  {
    skillId: 'mssql-agent-jobs',
    version: 1,
    versions: 'SQL Server 2022 (SQL Server 2016 and later behave the same way)',
    summary:
      'Running database work unattended with SQL Server Agent: jobs, steps and schedules, SSIS catalog packages with the right environment on each server, accounts and proxies, failure notifications, and reading job history when something breaks.',
    objectives: [
      'Build Agent jobs from steps, step flow actions, retries and one or more schedules.',
      'Run an SSIS catalog package from a job step with the environment, runtime and account each server needs.',
      'Choose the account that touches a resource: Database Engine, Agent service, or a proxy based on a credential.',
      'Set up operators, Database Mail and alerts so failures reach a person.',
      'Find the real cause of a failed job in msdb history and in the SSIS catalog, and keep enough history to do so.',
      'Schedule maintenance off-peak and keep job definitions as deployable scripts.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'SQL Server Agent is a Windows service, separate from the Database Engine, that runs jobs. Its definitions (jobs, steps, schedules, operators, alerts, proxies) and its history live in the `msdb` database. If the Agent service is stopped, nothing runs, however carefully the jobs are defined; and SQL Server Express does not include Agent at all. On a new server, check that the service exists, runs under a dedicated account, and has the Automatic start mode.',
      },
      {
        kind: 'paragraph',
        text: 'A job is an ordered list of steps. Each step has a type (a subsystem): Transact-SQL, SQL Server Integration Services Package, PowerShell, Operating system (CmdExec), and a few others. Each step also has an action on success and an action on failure: go to the next step, go to a numbered step, quit reporting success, or quit reporting failure. A step can retry a number of times with a delay between attempts before its failure action applies.',
      },
      {
        kind: 'code',
        caption: 'A typical nightly job, as you would describe it in a runbook.',
        code: text(`Job: Warehouse Nightly        Owner: svc_jobs_owner        Category: Data Warehouse
Step  Type                 Name               On success            On failure           Retries
1     Transact-SQL         Check source ready  Next step             Quit with failure    3 x 10 min
2     SSIS Package         Load shipments      Next step             Go to step 4         1 x 15 min
3     Transact-SQL         Rebuild summaries   Quit with success     Go to step 4         0
4     Transact-SQL         Record failure      Quit with failure     Quit with failure    0
Schedules: "Weeknights 00:45" (weekly, Mon-Fri), "Sunday 04:00" (weekly, Sun)
Notification: email operator "Data Platform On-Call" when the job fails`),
      },
      {
        kind: 'paragraph',
        text: 'Read the flow carefully. Step 4 is only reached after something failed, and it ends the job with a failure outcome, so the history and the notification both tell the truth. Retries absorb short outages (a source database restarting) without waking anyone up. Two schedules give weeknight and Sunday runs from one job definition.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Agent never runs a second copy of a job that is already running. A schedule that fires during a run is skipped, not queued, so a job that sometimes runs longer than its interval silently loses runs. Design such jobs to catch up on everything since their last success.',
      },
      {
        kind: 'paragraph',
        text: 'Schedules fire in the local time of the server. If the server clock follows a time zone with daylight saving time, a run scheduled inside the hour that is skipped or repeated at the change can behave unexpectedly, so keep critical jobs out of that window. If the server runs on UTC, a fixed schedule drifts by an hour against local business hours twice a year.',
      },
    ],
    concepts: [
      {
        term: 'Schedules',
        text: 'A schedule is its own object that one or many jobs can use. Types: recurring (daily, weekly, monthly, optionally repeating every N minutes or hours within a day), one time, when the Agent service starts, and when the CPUs become idle. A job runs when any of its schedules fires; disabling a schedule or a job stops it without deleting anything.',
      },
      {
        term: 'Job owner',
        text: 'Agent verifies the owner of a job before each run. A personal login as owner turns into a failure when that person leaves. Use a stable login that will not be removed, and decide separately which account the steps run as.',
      },
      {
        term: 'Who touches the resource',
        text: 'A Transact-SQL step sends its batch to the Database Engine, so files written by commands like `BACKUP` are written by the engine’s service account, and T-SQL steps cannot use proxies. PowerShell, CmdExec and SSIS steps run as the Agent service account unless you choose a proxy, which runs the step as the Windows account stored in a credential. Virtual service accounts appear on the network as the computer account.',
      },
      {
        term: 'Environments per stage',
        text: 'In the SSIS catalog, each server has its own environment (for example `Dev`, `Test`, `Prod`) with the same variable names and stage-specific values. The project references the environment, its parameters are bound to the variables, and the job step chooses the reference. Promoting a release means deploying the same `.ispac` and selecting that server’s environment, never editing packages. Secrets go in sensitive variables, which are stored encrypted and cannot be read back from the catalog views.',
      },
      {
        term: 'Operators, Database Mail and alerts',
        text: 'An operator is a named recipient (a person or, better, a team address). Jobs notify operators on failure, success or completion. Alerts watch errors written to the application log, by severity or by error number, and respond by notifying operators or starting a job. Agent sends email through a Database Mail profile that must be enabled in its own Alert System properties, followed by a restart of the Agent service.',
      },
      {
        term: 'History in msdb',
        text: '`sysjobs` and `sysjobsteps` hold definitions, `sysjobhistory` one row per step attempt plus a step 0 row with the job outcome, and `sysjobactivity` the start and stop of runs per Agent session. History is trimmed by row count (by default 1,000 rows in total and 100 per job), so busy jobs need larger limits or a time-based purge.',
      },
    ],
    examples: [
      {
        title: 'Scripting a job for source control',
        goal: 'Create a job that can be deployed to every server by a pipeline, safely rerun, and reviewed in a pull request.',
        code: fragment(
          'sql',
          `IF EXISTS (SELECT 1 FROM msdb.dbo.sysjobs WHERE name = N'Archive Shipments')
    EXEC msdb.dbo.sp_delete_job @job_name = N'Archive Shipments';

EXEC msdb.dbo.sp_add_job
     @job_name = N'Archive Shipments',
     @owner_login_name = N'svc_jobs_owner',
     @notify_level_email = 2,
     @notify_email_operator_name = N'Data Platform On-Call';

EXEC msdb.dbo.sp_add_jobstep
     @job_name = N'Archive Shipments', @step_name = N'Move closed shipments',
     @subsystem = N'TSQL', @database_name = N'Logistics',
     @command = N'EXEC dbo.ArchiveClosedShipments @OlderThanDays = 180;',
     @retry_attempts = 2, @retry_interval = 10;

EXEC msdb.dbo.sp_add_schedule
     @schedule_name = N'Sundays 03:15',
     @freq_type = 8, @freq_interval = 1, @freq_recurrence_factor = 1,
     @active_start_time = 31500;
EXEC msdb.dbo.sp_attach_schedule
     @job_name = N'Archive Shipments', @schedule_name = N'Sundays 03:15';

EXEC msdb.dbo.sp_add_jobserver @job_name = N'Archive Shipments';`,
        ),
        steps: [
          'Deleting and re-creating makes the script idempotent; a more careful script updates in place to keep history.',
          '`@notify_level_email = 2` emails the operator only when the job fails.',
          'A weekly schedule uses `@freq_type = 8`, and `@freq_interval = 1` is a bit mask meaning Sunday. Times are integers in HHMMSS form, so 03:15:00 is `31500`.',
          '`sp_add_jobserver` targets the job at the local server. Without it the job exists but never runs.',
        ],
      },
      {
        title: 'An SSIS step that uses the right environment',
        goal: 'Run the `LoadShipments.dtsx` package of the `Logistics` project on the production server with production values.',
        code: text(`Job step "Load shipments"
  Type:          SQL Server Integration Services Package
  Run as:        SSIS Package Proxy (credential CORP\\svc-ssis-prod)
  Package source: SSIS Catalog     Server: SQLPROD01
  Package:       \\SSISDB\\Logistics\\Logistics\\LoadShipments.dtsx
  Configuration tab
    Parameters:   SourceConnection, DropFolder  -> bound to environment variables
    Environment:  [x] .\\Prod
  Advanced:      32-bit runtime [ ]   Logging level: Basic`),
        steps: [
          'The environment checkbox picks which environment reference this execution uses; without it, parameters keep the values stored with the project.',
          'The proxy runs the package as a domain account that can read the drop folder share, while the Agent service account stays unprivileged.',
          'Check the 32-bit runtime option only for packages that need a 32-bit-only driver.',
          'The same job definition on the test server selects `.\\Test`: everything else is identical, which is the point of environments.',
        ],
      },
      {
        title: 'From a red job to the actual error',
        goal: 'Find why last night’s run failed.',
        code: fragment(
          'sql',
          `-- 1. The failed run in Agent history (newest first)
SELECT h.step_id, h.step_name, h.run_status, h.run_date, h.run_time, h.message
FROM msdb.dbo.sysjobhistory AS h
JOIN msdb.dbo.sysjobs AS j ON j.job_id = h.job_id
WHERE j.name = N'Warehouse Nightly'
ORDER BY h.instance_id DESC;

-- 2. For an SSIS step, the message only names an execution ID; read the catalog
SELECT m.message_time, m.message
FROM SSISDB.catalog.operation_messages AS m
WHERE m.operation_id = 77105 AND m.message_type = 120
ORDER BY m.message_time;`,
        ),
        steps: [
          'Step 0 is the job outcome and names the last step that ran; the failed step’s own row has the error text.',
          '`run_status` is 0 for failed, 1 for succeeded, 2 for retry, 3 for canceled. Dates and times are integers (YYYYMMDD and HHMMSS).',
          'For catalog packages, Agent records only the execution ID. The catalog’s messages (type 120 = error) hold the details; read the earliest one, because later errors just report that the failure propagated.',
          'The All Executions report in SSMS shows the same information without writing a query.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A cleanup step that ends the job with success',
        text: 'A logging or cleanup step reached after a failure usually succeeds. If its success action is "Quit the job reporting success", the job looks green and no failure email goes out. Steps on the failure path should quit reporting failure.',
      },
      {
        title: 'Granting rights to the wrong account',
        text: 'Giving a file share permission to the job owner or to a SQL login does nothing: a SQL login is not a Windows identity, and the owner is not the account that runs the step. Work out which process opens the file (engine, Agent, or proxy) and grant that account only.',
      },
      {
        title: 'Setting up Database Mail and stopping there',
        text: 'A test email from Database Mail proves that mail works, not that Agent can use it. Agent needs its own mail profile setting and a restart before job notifications and alerts send anything.',
      },
      {
        title: 'Log backups that were never scheduled',
        text: 'A database in the FULL recovery model only reuses log space after log backups. A nightly full backup alone lets the log grow until the disk fills. Schedule frequent log backups, and run index and statistics maintenance in a quiet window that does not collide with the full backup.',
      },
      {
        title: 'Editing packages to promote them',
        text: 'Opening a package to change its connection for production creates a build nobody tested and spreads environment details into code. Keep one build, and let each server’s catalog environment supply the values.',
      },
    ],
    api: [
      {
        name: 'msdb.dbo.sp_start_job',
        signature: "EXEC msdb.dbo.sp_start_job @job_name = N'...'",
        summary: 'Starts a job now; returns without waiting for it to finish.',
      },
      {
        name: 'msdb.dbo.sp_help_job',
        signature: 'EXEC msdb.dbo.sp_help_job @execution_status = 1',
        summary: 'Lists jobs and their state; status 1 means executing.',
      },
      {
        name: 'sp_add_job / sp_add_jobstep / sp_add_schedule / sp_attach_schedule / sp_add_jobserver',
        summary: 'Create a job, its steps and schedules, and target it at a server.',
      },
      {
        name: 'msdb.dbo.sp_purge_jobhistory',
        signature: 'EXEC msdb.dbo.sp_purge_jobhistory @oldest_date = ...',
        summary: 'Deletes history older than a date, for time-based retention.',
      },
      {
        name: 'SSISDB.catalog.operation_messages',
        summary: 'Messages of each catalog execution; filter by `operation_id` and `message_type`.',
      },
    ],
    patterns: [
      {
        title: 'A standard alert set on every server',
        text: 'Many teams deploy the same script to every instance: an on-call operator, alerts on severities 19 to 25 and on errors 823, 824 and 825, each notifying the operator, and a delay between responses so one recurring error does not send hundreds of emails.',
      },
      {
        title: 'One maintenance calendar',
        text: 'Full backups nightly, differential backups if the database is large, log backups every few minutes to quarter hour, integrity checks and index or statistics maintenance on the weekend. Writing the calendar down makes overlaps visible before they slow each other down.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: SQL Server Agent',
        'https://learn.microsoft.com/en-us/ssms/agent/sql-server-agent',
      ),
      doc(
        'Microsoft Learn: SQL Server Agent jobs for packages',
        'https://learn.microsoft.com/en-us/sql/integration-services/packages/sql-server-agent-jobs-for-packages',
      ),
      doc(
        'Microsoft Learn: sp_add_job (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/relational-databases/system-stored-procedures/sp-add-job-transact-sql',
      ),
      doc(
        'Microsoft Learn: dbo.sysjobhistory (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/relational-databases/system-tables/dbo-sysjobhistory-transact-sql',
      ),
    ],
  },
];
