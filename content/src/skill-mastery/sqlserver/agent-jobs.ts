import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import { tsqlBlankFamily, tsqlChoiceFamily, tsqlMultiFamily } from './builders';

/*
 * SQL Server Agent: jobs, steps, schedules, SSIS catalog packages run from job
 * steps with environments, proxies, operators and alerts, job history in msdb,
 * maintenance jobs and scripting jobs for deployment. There is no SQL Server
 * Agent in PracStack, so these are scenario questions with hand-reviewed keys.
 * SSIS package design and catalog deployment are in integration-reporting.ts
 * (`mssql-ssis`); this skill covers the operational side.
 */

export const agentJobFamilies: readonly QuestionSource[] = [
  ...tsqlChoiceFamily(
    'mssql-agent-service',
    'Jobs are only run by the SQL Server Agent service, a separate Windows service next to the Database Engine.',
    [
      {
        key: 'express-edition',
        difficulty: 1,
        question:
          'A vendor asks you to schedule a nightly backup "with a SQL Server Agent job" on a small office server. `SELECT SERVERPROPERTY(\'Edition\')` returns the value below. What is the situation?',
        data: 'Express Edition (64-bit)',
        correct:
          'SQL Server Express does not include SQL Server Agent, so schedule the backup another way (for example Windows Task Scheduler running `sqlcmd`) or move to an edition that has Agent',
        wrong: [
          'Agent is included but disabled; enable it with `sp_configure` and the job will run',
          'Create the job with `msdb.dbo.sp_add_job` and it will run, because the Database Engine runs jobs itself',
          'Agent works in Express, but only for jobs owned by `sa`',
        ],
        why: 'SQL Server Agent is not part of the Express edition, so no job will ever run there, however it is created. A common workaround is a Windows scheduled task that runs `sqlcmd` with a backup script; Standard, Enterprise and Developer editions include Agent. The Database Engine itself never runs Agent jobs, and job ownership does not matter when there is no Agent.',
      },
      {
        key: 'service-stopped',
        difficulty: 1,
        question:
          'After the server was patched and rebooted on Saturday, no job has run. In SSMS every job is enabled, every schedule is enabled, and the next run times are in the past. SQL Server Configuration Manager shows the information below. What is the fix?',
        data: `Name                          State     Start Mode
SQL Server (MSSQLSERVER)      Running   Automatic
SQL Server Agent (MSSQLSERVER) Stopped   Manual`,
        correct:
          'Start the SQL Server Agent service and set its start mode to Automatic, so it comes back after every reboot',
        wrong: [
          'Re-create the schedules, because schedules are cleared when the server restarts',
          'Disable and re-enable every job, because jobs are suspended after a restart',
          'Restore `msdb` from the last backup, because the job definitions were lost in the reboot',
        ],
        why: 'Jobs, schedules and history live in `msdb` and survive restarts; the jobs simply had nothing to run them because the Agent service did not start. With start mode Manual it stays stopped after every reboot, so set it to Automatic (and keep the Database Engine on Automatic too). Schedules, jobs and `msdb` are all intact.',
      },
    ],
  ),
  ...tsqlMultiFamily(
    'mssql-agent-schedule-types',
    'Agent schedules are based on time and on the Agent service itself, not on data or file events.',
    [
      {
        key: 'kinds',
        difficulty: 2,
        question: 'Which of these are schedule types you can attach to a SQL Server Agent job?',
        right: [
          'Recurring (daily, weekly or monthly, optionally repeating every few minutes or hours)',
          'One time, at a given date and time',
          'Start automatically when SQL Server Agent starts',
          'Start whenever the CPUs become idle',
        ],
        wrong: [
          'Start when a row is inserted into a chosen table',
          'Start when a new file appears in a watched folder',
        ],
        why: 'Agent offers four schedule types: recurring, one time, when the Agent service starts, and when the CPUs become idle (as defined in the Agent properties). It has no data or file triggers: to react to a new row you would use a table trigger or a polling job, and for files a polling job, a Foreach Loop in SSIS, or another tool that watches the folder. A job can also be started on demand by `sp_start_job` or by an alert.',
      },
    ],
  ),
  ...tsqlChoiceFamily(
    'mssql-agent-steps',
    'Each step has a type (subsystem), and an action for success and one for failure: go to the next step, go to a given step, or quit reporting success or failure.',
    [
      {
        key: 'ssis-step-type',
        difficulty: 2,
        question:
          'A package `LoadOrders.dtsx` is deployed to the SSIS catalog (SSISDB) on the production server, and it must run every night at 01:00 with the `Prod` environment. Which job step should run it?',
        correct:
          'A step of type "SQL Server Integration Services Package" with package source "SSIS Catalog", selecting the package and, on the Configuration tab, the `Prod` environment',
        wrong: [
          'An "Operating system (CmdExec)" step that opens the project in Visual Studio and starts debugging',
          'A PowerShell step that copies `LoadOrders.dtsx` from a developer share into `C:\\Temp` and opens it',
          "A Transact-SQL step that runs `EXEC msdb.dbo.sp_start_job N'LoadOrders.dtsx'`",
        ],
        why: 'The Integration Services Package step type runs a package from the catalog directly and lets you pick the environment reference, so the production values are applied, and the execution is logged in SSISDB. Visual Studio is a design tool, not a scheduler; copying a `.dtsx` file around bypasses the catalog and its environments; and `sp_start_job` starts Agent jobs, not packages.',
      },
      {
        key: 'retry-count',
        difficulty: 3,
        question:
          'The job below runs. Step 2 fails every time it is attempted (the source server is down). How many times does step 2 run, and what is the job outcome?',
        data: `Step  Name             On success              On failure              Retry attempts  Retry interval
1     Truncate stage   Go to the next step     Quit reporting failure  0               0
2     Load orders      Go to the next step     Go to step 4            2               5 minutes
3     Build summary    Quit reporting success  Quit reporting failure  0               0
4     Log the failure  Quit reporting failure  Quit reporting failure  0               0`,
        correct:
          'Step 2 runs three times (one attempt plus two retries, five minutes apart); then step 4 runs and the job reports failure',
        wrong: [
          'Step 2 runs twice; then the job stops immediately and reports failure without running step 4',
          'Step 2 runs once, because retries apply only to T-SQL deadlock errors',
          'Step 2 runs three times; then step 3 runs, because "Go to the next step" also applies after retries',
        ],
        why: 'Retry attempts are retries after the first attempt, so 2 means up to three runs, separated by the retry interval (job history shows the retries with status "Retry"). Retries apply to any step failure. Only when the last attempt fails does the on-failure action run: here "Go to step 4", which logs the failure and then quits reporting failure. Step 3 runs only after a success.',
      },
      {
        key: 'last-step-success',
        difficulty: 4,
        question:
          'Last night step 2 of this job failed, yet the job\'s history shows the job as Succeeded and the operator, notified "When the job fails", received nothing. Why?',
        data: `Step  Name             On success              On failure
1     Extract          Go to the next step     Go to step 3
2     Load             Quit reporting success  Go to step 3
3     Write error log  Quit reporting success  Quit reporting failure`,
        correct:
          'Step 3 ran after the failure and succeeded, and its on-success action is "Quit the job reporting success", so the job outcome is success; it should quit reporting failure',
        wrong: [
          'Failure notifications are sent only when the first step of a job fails',
          'A step that is reached through "Go to step" never changes the outcome of the job',
          'The job history records the outcome of the first step only',
        ],
        why: 'The job\'s outcome is whatever the step that ends the job reports. A logging or cleanup step that is reached after a failure normally succeeds, so if it ends the job with "Quit the job reporting success", the failure disappears: the history shows success and no failure notification is sent. Set that step\'s on-success action to "Quit the job reporting failure" (and its on-failure action too).',
      },
    ],
  ),
  ...tsqlChoiceFamily(
    'mssql-agent-schedules',
    'A schedule is a separate object that a job uses, it fires in the server’s local time, and Agent never runs two instances of the same job at once.',
    [
      {
        key: 'two-schedules',
        difficulty: 2,
        question:
          'An export job must run at 06:00 Monday to Friday and at 09:00 on Saturday. What is the simplest correct setup?',
        correct:
          'One job with two schedules: weekly on Monday to Friday at 06:00, and weekly on Saturday at 09:00',
        wrong: [
          'Two copies of the job, each with one schedule, kept in sync by hand',
          'One schedule that runs every three hours, with a first step that exits at the wrong times',
          'One schedule at 06:00 every day, with a `WAITFOR DELAY` of three hours in the first step on Saturdays',
        ],
        why: 'A job can have several schedules, and it runs whenever any of them fires, so two weekly schedules give exactly the required times. Copies of the job drift apart when one is changed, and running more often or waiting in a step wastes runs, blocks the job for hours, and makes the history harder to read.',
      },
      {
        key: 'overlap',
        difficulty: 3,
        question:
          'A job is scheduled every 15 minutes. Usually it takes 2 minutes, but at month end one run starts at 10:00 and takes 40 minutes. What happens to the runs scheduled at 10:15, 10:30 and 10:45?',
        correct:
          'The 10:15 and 10:30 runs are skipped because the job is still running; the next run starts at 10:45',
        wrong: [
          'Two more copies start at 10:15 and 10:30 and run in parallel with the first one',
          'The 10:15 and 10:30 runs are queued and start one after another as soon as the long run ends',
          'Agent cancels the long run at 10:15 so the schedule can start a fresh run',
        ],
        why: 'SQL Server Agent never runs two instances of the same job at the same time. A schedule that fires while the job is still running is skipped, not queued, and the running job is not interrupted. Here the long run ends at 10:40, so the next run is the 10:45 occurrence. If overlapping work must run, it needs separate jobs; if skipped runs matter, make the job catch up on its own (for example by processing everything since its last successful run).',
      },
      {
        key: 'time-zone',
        difficulty: 4,
        question:
          "The production server's Windows time zone is UTC. The Chicago office wants a report job to run at 06:00 Chicago time all year, and someone creates a daily schedule at 12:00. What happens?",
        correct:
          'The job runs at 12:00 UTC every day, which is 06:00 in Chicago only during standard time; during daylight saving time it runs at 07:00 Chicago time',
        wrong: [
          "The job runs at 12:00 in the time zone of the job owner's Windows account",
          'The job runs at 12:00 in the time zone of the computer where SSMS created the schedule',
          'Agent stores schedules in UTC and adjusts them to Chicago time automatically, so the job always runs at 06:00 Chicago time',
        ],
        why: "Agent schedules fire in the server's local time, here UTC, which has no daylight saving time. Chicago is UTC-6 in winter and UTC-5 in summer, so a fixed 12:00 UTC is 06:00 in winter and 07:00 in summer. Neither the owner's nor the client's time zone plays a role. Either adjust the schedule twice a year, or run the job at both candidate times with a first step that checks the local Chicago time (for example with `AT TIME ZONE 'Central Standard Time'`) and exits when it is not 06:00.",
      },
    ],
  ),
  ...tsqlChoiceFamily(
    'mssql-agent-ssis-step',
    'The job step decides how a catalog package runs: which environment reference, which runtime (32- or 64-bit), and under which account.',
    [
      {
        key: 'bitness',
        difficulty: 4,
        question:
          'A package reads an Excel workbook through the Microsoft ACE OLE DB provider. Only the 32-bit ACE provider is installed on the server, The Agent job step that runs it from the catalog fails with the error below. What fixes it without changing the package?',
        code: plain(`Load Budget:Error: SSIS Error Code DTS_E_OLEDB_NOPROVIDER_ERROR.
The requested OLE DB provider Microsoft.ACE.OLEDB.16.0 is not registered.
Error code: 0x00000000.`),
        correct:
          'Select the "32-bit runtime" option in the job step\'s execution options (or install the 64-bit provider instead)',
        wrong: [
          'Change the job owner to `sa`, so the step can load every installed provider',
          'Run the step under a proxy account that is a local administrator',
          'Raise the logging level of the execution to Verbose',
        ],
        why: 'On a 64-bit server the catalog runs packages in the 64-bit runtime by default, and a 64-bit process cannot load a 32-bit OLE DB provider, so the provider looks "not registered". The 32-bit runtime option (the `@use32bitruntime` setting of the execution) runs the package in 32-bit mode, where the installed provider is visible. Ownership, administrator rights and logging do not change which providers a 64-bit process can load.',
      },
      {
        key: 'sensitive-value',
        difficulty: 4,
        question:
          'An administrator created the environment variable `SftpPassword` as sensitive in the production catalog. A colleague runs the query below, sees NULL in the `value` column, and concludes that the password was never saved. What is true?',
        code: `SELECT name, type, sensitive, value
FROM SSISDB.catalog.environment_variables
WHERE name = N'SftpPassword';`,
        correct:
          'This is expected: sensitive values are stored encrypted, the view shows `value` as NULL for them, and the package still receives the real password at execution time',
        wrong: [
          'The value was lost and must be entered again, because the `value` column is NULL',
          'The value is stored in plain text, but only members of `sysadmin` see it in this view',
          'Sensitive variables cannot be mapped to parameters, so the variable is unusable',
        ],
        why: 'For a sensitive environment variable, SSISDB keeps the value encrypted with the catalog key, and the `value` column of `catalog.environment_variables` is NULL so nobody can read it back, not even administrators. At execution the catalog decrypts it and passes it to the sensitive parameter it is mapped to. That is exactly why secrets belong in sensitive variables rather than in packages or plain-text tables.',
      },
    ],
  ),
  ...tsqlMultiFamily(
    'mssql-agent-promotion',
    'The same deployed project runs on every server; only the catalog environment, and the job step that selects it, differ per server.',
    [
      {
        key: 'test-to-prod',
        difficulty: 3,
        question:
          'The `SalesETL` project passed testing on the test server, where its parameters are bound to variables of a `Test` environment. You must promote it to production without editing any package. Which steps belong in the promotion?',
        right: [
          'Deploy the same built `.ispac` to a folder in the production SSIS catalog',
          'Create a `Prod` environment on the production server with the same variable names and production values',
          'Reference the `Prod` environment from the project and bind its parameters to the variables',
          'Select the `Prod` environment reference in the production Agent job step that runs the package',
        ],
        wrong: [
          'Open each package in Visual Studio, change the connection managers to production, and rebuild',
          "Point the production job step at the test server's catalog so it uses the tested build",
        ],
        why: 'Promotion means running the tested build with different settings: deploy the same `.ispac`, give the production catalog its own environment (matching variable names make the bindings simple), bind the parameters, and choose that environment in the job step. Editing connection managers and rebuilding produces an untested build and puts environment values back into packages. Running production from the test server mixes environments and makes production depend on a test machine.',
      },
    ],
  ),
  ...tsqlChoiceFamily(
    'mssql-agent-security',
    'Ask which process touches the resource: the Database Engine, the Agent service, or a step running under a proxy. That account needs the permission.',
    [
      {
        key: 'owner-left',
        difficulty: 3,
        question:
          'A job has run for years. Since a developer left the company and their Windows account was disabled, it fails with the message below before any step runs. What is the right fix?',
        code: plain(`The job failed. Unable to determine if the owner (CORP\\jlopez) of job Nightly Orders
has server access (reason: Could not obtain information about Windows NT group/user
'CORP\\jlopez', error code 0x534. [SQLSTATE 42000] (Error 15404)).`),
        correct:
          'Change the job owner to a login that will not be removed, such as a dedicated service login (or `sa`), and avoid personal accounts as job owners',
        wrong: [
          "Re-enable the developer's Windows account so the job can keep running under it",
          'Delete the job history, because the owner is read from the most recent history row',
          'Add a retry to the first step, because the error is transient',
        ],
        why: "Agent checks the job owner before running a job, and a personal Windows login that is disabled or deleted makes that check fail. Jobs should belong to a stable login, often `sa` or a dedicated account, with any network access handled by the service account or a proxy. Re-enabling a departed employee's account is a security problem, history has nothing to do with ownership, and a retry fails the same way.",
      },
      {
        key: 'share-proxy',
        difficulty: 3,
        question:
          'A CmdExec step copies export files to `\\\\fs01\\exports` and fails with "Access is denied". SQL Server Agent runs as the virtual account `NT SERVICE\\SQLSERVERAGENT`. Security asks that the Agent service account itself gets no access to file shares. What should you set up?',
        correct:
          'A credential for a domain account that has write access to the share, a proxy based on it enabled for the CmdExec subsystem, and the step set to "Run as" that proxy',
        wrong: [
          'Make the job owner a member of `sysadmin`, so its steps can reach the share',
          'Grant the share permission to the SQL login that owns the job',
          'Change the step type to Transact-SQL and run `xp_cmdshell` as `sa`',
        ],
        why: 'CmdExec, PowerShell and SSIS steps run as the Agent service account unless a proxy is chosen. A proxy runs the step as the Windows account stored in a credential, so only that account needs rights on the share. `sysadmin` is a SQL Server role and grants nothing on a Windows file share, a SQL login is not a Windows identity at all, and `xp_cmdshell` runs as the Database Engine service account, which would then need the share access, while enabling it widens the attack surface.',
      },
      {
        key: 'backup-unc',
        difficulty: 5,
        question:
          'A Transact-SQL job step runs the backup below and fails with "Operating system error 5(Access is denied.)". Which account needs write permission on the share?',
        code: `BACKUP DATABASE Sales
TO DISK = N'\\\\nas01\\sqlbackups\\Sales_full.bak'
WITH COMPRESSION, CHECKSUM;`,
        correct:
          'The SQL Server (Database Engine) service account, because the engine process writes the backup file',
        wrong: [
          'The SQL Server Agent service account, because Agent runs the job',
          "The job owner's Windows account, because T-SQL steps run as the owner",
          'The account of a proxy, once a proxy is assigned to the Transact-SQL step',
        ],
        why: 'A T-SQL step only sends the statement to the Database Engine; the engine process opens and writes the backup file, so the Database Engine service account (or the computer account, when the engine runs as a virtual account or a built-in account such as Network Service) needs permission on the share. The Agent account and the job owner do not touch the file. Transact-SQL steps cannot use proxies at all; proxies apply to subsystems such as CmdExec, PowerShell and SSIS.',
      },
    ],
  ),
  ...tsqlChoiceFamily(
    'mssql-agent-notify',
    'Operators are people to notify; alerts react to errors; Agent sends email through a Database Mail profile chosen in its own properties.',
    [
      {
        key: 'severity-alerts',
        difficulty: 2,
        question:
          'The DBA team wants an email whenever SQL Server logs a fatal error (severity 19 to 25) or a disk I/O error (errors 823, 824 and 825), whether or not a job is running. What is the standard mechanism?',
        correct:
          'SQL Server Agent alerts on those severities and those error numbers, each set to notify the DBA operator by email',
        wrong: [
          'A `TRY...CATCH` block added to every stored procedure that calls `sp_send_dbmail`',
          'A job that reads `msdb.dbo.sysjobhistory` every minute and emails any failed step',
          'A DDL trigger on the server that fires when an error is raised',
        ],
        why: 'Agent alerts watch the errors SQL Server writes to the Windows application log and respond by notifying operators or running a job; severity 19 to 25 and errors 823 to 825 are the usual minimum set. Errors from the engine, backups or other sessions never pass through your procedures, job history only covers jobs, and DDL triggers fire on schema changes, not on errors.',
      },
      {
        key: 'mail-profile',
        difficulty: 3,
        question:
          'Database Mail works: a test email from SSMS arrives. The `DBA Team` operator has the right address, and the job is set to email that operator when it fails. Yet failed runs send nothing, and the Agent error log says it cannot send mail. What is most likely missing?',
        correct:
          'In SQL Server Agent properties, Alert System, the mail profile is not enabled (or not selected); enable it and restart the Agent service',
        wrong: [
          'The operator needs a pager on-duty schedule before email notifications are sent',
          'Email notifications only work for jobs owned by `sa`',
          'The job needs an extra step that calls `sp_send_dbmail`, because notifications only write to the event log',
        ],
        why: "Database Mail and Agent are configured separately: Agent sends notifications through the profile chosen under its Alert System properties, and it reads that setting at startup, so a restart is needed. The pager schedule only matters for pager notifications, ownership does not affect email, and a job's email notification sends real email once Agent has a profile.",
      },
    ],
  ),
  ...tsqlChoiceFamily(
    'mssql-agent-history',
    'Job history is in `msdb`: one row per step attempt plus a step 0 row for the job outcome. For catalog packages the details are in SSISDB.',
    [
      {
        key: 'read-history',
        difficulty: 2,
        question:
          "These are the history rows of last night's failed run (`msdb.dbo.sysjobhistory`, `run_status` 0 = failed, 1 = succeeded). What should you fix?",
        code: plain(`step_id  step_name         run_status  message
-------  ----------------  ----------  ----------------------------------------------------------
0        (Job outcome)     0           The job failed. The Job was invoked by Schedule 12
                                       (Nightly 01:00). The last step to run was step 2
                                       (Load customers).
2        Load customers    0           Executed as user: CORP\\svc-sqlagent. Login failed for user
                                       'etl_reader'. [SQLSTATE 28000] (Error 18456). The step failed.
1        Clear staging     1           Executed as user: CORP\\svc-sqlagent. The step succeeded.`),
        correct:
          'The `etl_reader` login cannot connect (for example a changed or expired password, or a disabled login); step 2 failed on it',
        wrong: [
          'The schedule: the job was started by schedule 12 instead of being started manually',
          'Step 1, because it is listed last and therefore ran last',
          'The Agent service account `CORP\\svc-sqlagent`, because "Executed as user" means it lacks permissions',
        ],
        why: 'The step 0 row is the job outcome and names the last step that ran; the failed step\'s own row holds the real error, here error 18456, a failed login for `etl_reader`. Rows are often listed newest first, so step 1 at the bottom ran first. "Executed as user" only says which account ran the step, and being invoked by a schedule is normal.',
      },
      {
        key: 'retention',
        difficulty: 3,
        question:
          'A five-step job runs every 5 minutes. When an engineer looks at its history after a failure at 03:00, only about the last 80 minutes of runs are visible, and the failed run is gone. Agent uses its default history settings. Why?',
        correct:
          "Agent keeps at most 1,000 history rows in total and 100 per job by default; each run writes six rows, so this job's history only holds about 16 runs",
        wrong: [
          '`msdb` is in the SIMPLE recovery model, which deletes job history at each checkpoint',
          'Agent keeps history only for failed runs, and only for one hour',
          'Each new run of a job deletes the history of its previous runs',
        ],
        why: 'The job history log is limited by row counts (by default 1,000 rows overall and 100 per job), and every run writes one row per step attempt plus the job outcome row. A frequent multi-step job therefore pushes out its own history quickly. Raise the limits in the Agent properties, or switch to time-based cleanup (for example `sp_purge_jobhistory` with an `@oldest_date` in a scheduled job). The recovery model affects the log file, not table rows.',
      },
      {
        key: 'catalog-execution',
        difficulty: 4,
        question:
          'An SSIS catalog job step failed, and its job history message is shown below. Where do you find the actual error?',
        code: plain(`Executed as user: CORP\\svc-sqlagent. Microsoft (R) SQL Server Execute Package Utility
Package execution on IS Server failed. Execution ID: 48213, Execution Status:4.
To view the details for the execution, right-click on the Integration Services Catalog,
and open the [All Executions] report. The step failed.`),
        correct:
          'In SSISDB, for execution 48213: the All Executions report, or `catalog.operation_messages` (or `catalog.event_messages`) where `operation_id = 48213` and `message_type = 120` (errors)',
        wrong: [
          'In `msdb.dbo.sysjobsteps.command`, which stores the last error of the step',
          'In the SQL Server error log, where every package error is copied',
          'Nowhere: the catalog does not keep execution messages, so the job must be rerun with an output file',
        ],
        why: 'For catalog packages, Agent only records the execution ID and status (4 = failed); the catalog logs the messages of each execution. Filter `catalog.operation_messages` (or `event_messages`) on that operation ID and on error messages (type 120), and read the earliest error. `sysjobsteps.command` is the step definition, and package errors are not written to the SQL Server error log.',
      },
    ],
  ),
  ...tsqlMultiFamily(
    'mssql-agent-running',
    'Distinguish jobs that are enabled or scheduled from jobs that are executing at this moment.',
    [
      {
        key: 'right-now',
        difficulty: 4,
        question:
          'A long-running job is suspected of blocking users. Which of these tell you which jobs are executing right now?',
        right: [
          '`EXEC msdb.dbo.sp_help_job @execution_status = 1;`',
          'Rows in `msdb.dbo.sysjobactivity` for the current Agent session with `start_execution_date` set and `stop_execution_date` NULL',
          'Job Activity Monitor in SSMS, Status column "Executing"',
        ],
        wrong: [
          '`SELECT name FROM msdb.dbo.sysjobs WHERE enabled = 1;`',
          "Today's rows in `msdb.dbo.sysjobhistory` with `step_id = 0`",
        ],
        why: '`sp_help_job` with execution status 1 lists executing jobs, and Job Activity Monitor shows the same state. `sysjobactivity` records the start and stop of each run per Agent session; a run of the latest session with a start and no stop is in progress (older sessions can leave rows that never got a stop time, which is why you filter on the current session). `enabled` only says a job may run, and a step 0 history row is written when a run finishes, so it never shows a running job.',
      },
    ],
  ),
  ...tsqlBlankFamily(
    'mssql-agent-procs',
    'Jobs are managed with system procedures in `msdb`; schedule times are integers in the form HHMMSS.',
    [
      {
        key: 'start-job',
        difficulty: 1,
        prompt:
          'Complete the statement that starts the job `Refresh Reporting` immediately, outside its schedule.',
        template: `EXEC msdb.dbo.{{blank:proc}} @job_name = N'Refresh Reporting';`,
        blanks: { proc: ['sp_start_job'] },
        why: '`sp_start_job` asks Agent to start a job now. It returns as soon as the job has started, without waiting for it to finish, so check the history (or `sp_help_job`) for the result. It fails if the job is already running.',
      },
      {
        key: 'notify-on-failure',
        difficulty: 3,
        prompt:
          'Complete the statement so the job emails the `DBA Team` operator only when it fails. (`@notify_level_email` uses 0 = never, 1 = on success, 2 = on failure, 3 = on completion.)',
        template: `EXEC msdb.dbo.sp_update_job
     @job_name = N'Refresh Reporting',
     @notify_level_email = {{blank:level}},
     @notify_email_operator_name = N'DBA Team';`,
        blanks: { level: ['2'] },
        why: 'Level 2 means "when the job fails". Level 3 (on completion) would email after every run, which teaches people to ignore the messages. The operator must already exist (`sp_add_operator`), and Agent needs a mail profile enabled for email to go out.',
      },
      {
        key: 'agent-start-schedule',
        difficulty: 4,
        prompt:
          'A job must run once each time the SQL Server Agent service starts (for example to log the restart and check that every database is online). Complete the schedule. (`@freq_type` values: 1 = once, 4 = daily, 8 = weekly, 16 = monthly, 32 = monthly relative, 64 = when Agent starts, 128 = when the CPUs are idle.)',
        template: `EXEC msdb.dbo.sp_add_schedule
     @schedule_name = N'At Agent startup',
     @freq_type = {{blank:freq}};

EXEC msdb.dbo.sp_attach_schedule
     @job_name = N'Startup checks',
     @schedule_name = N'At Agent startup';`,
        blanks: { freq: ['64'] },
        why: '`@freq_type = 64` runs the job when the Agent service starts, which also covers server reboots when Agent starts automatically. Schedules are separate objects: `sp_add_schedule` creates one and `sp_attach_schedule` links it to a job, so several jobs can share a schedule.',
      },
      {
        key: 'start-time',
        difficulty: 5,
        prompt:
          'Complete the daily schedule so it fires at 02:30 in the morning (server time). `@active_start_time` is an integer.',
        template: `EXEC msdb.dbo.sp_add_schedule
     @schedule_name = N'Daily 02:30',
     @freq_type = 4,
     @freq_interval = 1,
     @active_start_time = {{blank:time}};`,
        blanks: { time: ['23000', '023000'] },
        why: 'Agent stores times as integers in the form HHMMSS on a 24-hour clock, so 02:30:00 is 023000, which as an integer is `23000`. `230` would be 00:02:30, and `2300` would be 00:23:00. The same encoding is used by `run_time` in `sysjobhistory`, and dates use YYYYMMDD.',
      },
    ],
  ),
  ...tsqlChoiceFamily(
    'mssql-agent-maintenance',
    'Maintenance jobs need the right operation, the right frequency, and a time when they do not hurt users.',
    [
      {
        key: 'log-backups',
        difficulty: 2,
        question:
          'The `Orders` database uses the FULL recovery model. The only maintenance job takes a full backup every night at 23:00. The transaction log file keeps growing until the disk fills. What should be scheduled?',
        correct:
          'A job that backs up the transaction log frequently, for example every 15 minutes, so log space can be reused',
        wrong: [
          'A job that runs `DBCC SHRINKFILE` on the log every hour',
          'A second full backup at noon, because full backups truncate the log',
          'An index rebuild job every night, because fragmented indexes make the log grow',
        ],
        why: 'In the FULL recovery model, log space is only freed for reuse after a log backup; full backups do not truncate the log. Frequent log backups keep the log small and also give point-in-time recovery. Shrinking only to grow again fragments the file and does not solve anything, and index rebuilds generate even more log.',
      },
      {
        key: 'off-peak-index',
        difficulty: 3,
        question:
          'A weekly job rebuilds and reorganizes indexes and updates statistics on a 600 GB database. Users work 07:00 to 19:00 Monday to Saturday, the full backup runs daily at 23:00 and takes two hours, and log backups run every 15 minutes. When should the index job run?',
        correct:
          'Sunday early morning, for example 02:00, when nobody works and the nightly full backup has finished',
        wrong: [
          'Every weekday at 12:00, when many users are at lunch',
          'Sunday at 23:00, starting together with the full backup so both finish sooner',
          'Every hour during business hours, so fragmentation never builds up',
        ],
        why: 'Index maintenance is heavy on I/O, CPU and log, and offline rebuilds lock tables, so it belongs in a quiet window that also avoids other heavy jobs. Lunchtime is still business hours, running alongside the full backup makes both slower and the backup bigger, and hourly maintenance is constant load for little benefit. Log backups keep running during maintenance and will be larger, which is expected.',
      },
      {
        key: 'missing-jobserver',
        difficulty: 4,
        question:
          'A deployment pipeline creates jobs from scripts kept in source control. The job below appears in SSMS but never runs on its schedule, and starting it manually fails with error 14256. What is missing from the script?',
        code: `EXEC msdb.dbo.sp_add_job
     @job_name = N'Purge Audit Log', @owner_login_name = N'sa';
EXEC msdb.dbo.sp_add_jobstep
     @job_name = N'Purge Audit Log', @step_name = N'Purge',
     @subsystem = N'TSQL', @database_name = N'Audit',
     @command = N'EXEC dbo.PurgeOldRows @KeepDays = 90;';
EXEC msdb.dbo.sp_add_jobschedule
     @job_name = N'Purge Audit Log', @name = N'Nightly',
     @freq_type = 4, @freq_interval = 1, @active_start_time = 10000;`,
        correct:
          "`EXEC msdb.dbo.sp_add_jobserver @job_name = N'Purge Audit Log';`, which targets the job at the local server so Agent will run it",
        wrong: [
          'A `GO` between each procedure call, because Agent reads only the last batch',
          "`EXEC msdb.dbo.sp_update_job @job_name = N'Purge Audit Log', @enabled = 1;`, because new jobs are created disabled",
          'A `@retry_attempts` value on the step, because jobs without retries are not scheduled',
        ],
        why: "A job runs only on the servers it is targeted at, and `sp_add_jobserver` (usually with the default `@server_name = N'(local)'`) is the call that does it; without it, error 14256 says the job has no job server. Scripts generated by SSMS include this call, but hand-trimmed scripts often lose it. New jobs are enabled by default, and retries have nothing to do with scheduling. A good deployment script is also idempotent, for example deleting or skipping an existing job before creating it.",
      },
    ],
  ),
];
