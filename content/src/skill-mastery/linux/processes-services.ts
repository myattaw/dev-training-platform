import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';
import { plain } from '../helpers';

/*
 * Processes, services and logs on Red Hat Enterprise Linux 9: processes and
 * threads, `ps` and `top`, memory and load, signals, exit codes, jobs, systemd
 * units and `systemctl`, `journalctl`, cron (cronie) and systemd timers,
 * environment variables and resource limits. Output is shown as text and
 * reviewed by hand.
 */

export const processesServicesFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- Processes
  ...scenarioFamily(
    'linux-proc-processes',
    2,
    'Every process has a PID and a parent (PPID); threads run inside a process and share its memory.',
    [
      {
        key: 'read-ppid',
        question: 'Which process started the three `gunicorn` workers?',
        code: plain(`$ ps -f -u ledger
UID        PID  PPID  C STIME TTY          TIME CMD
ledger    4120     1  0 08:01 ?        00:00:02 /opt/ledger/venv/bin/python3 /opt/ledger/venv/bin/gunicorn app:app
ledger    4133  4120  1 08:01 ?        00:01:10 /opt/ledger/venv/bin/python3 /opt/ledger/venv/bin/gunicorn app:app
ledger    4134  4120  1 08:01 ?        00:01:07 /opt/ledger/venv/bin/python3 /opt/ledger/venv/bin/gunicorn app:app
ledger    4135  4120  1 08:01 ?        00:01:12 /opt/ledger/venv/bin/python3 /opt/ledger/venv/bin/gunicorn app:app`),
        correct: 'PID 4120, the gunicorn master, which was itself started by PID 1 (systemd)',
        wrong: [
          'PID 1 directly, because all workers have the same parent as the master',
          'PID 4133, because it is the first worker',
          'The user `ledger`, because it appears in the UID column',
        ],
        why: 'The PPID column gives each process’s parent. The workers 4133 to 4135 have PPID 4120, and 4120 has PPID 1, systemd, which started the service. A user owns processes but is not a process. Stopping the master normally stops its workers too, which is why services are controlled through the parent.',
      },
      {
        key: 'cpu-over-100',
        difficulty: 3,
        question:
          'On an 8-CPU server, `top` shows a single `java` process at `%CPU 385.0`. How is that possible?',
        correct:
          'The process has several threads running on different CPUs at once, and `top` counts 100% per CPU',
        wrong: [
          '`top` is reporting an error; a process can never exceed 100%',
          'The value includes the CPU time of all other `java` processes on the server',
          'The process is overclocking the CPU it runs on',
        ],
        why: 'By default `top` shows %CPU relative to one CPU, so a multi-threaded process using nearly four CPUs shows close to 400%. Threads are scheduled independently but share the process’s memory, PID and open files; `top -H` or `ps -L` show them individually. Each process has its own line, so other `java` processes are not included.',
      },
      {
        key: 'zombie',
        difficulty: 5,
        question:
          'Monitoring flags hundreds of these entries. `kill -9 7310` has no effect. What are they, and what actually removes them?',
        code: plain(`$ ps -eo pid,ppid,stat,cmd | grep defunct
 7310  6981 Z    [report-worker] <defunct>
 7311  6981 Z    [report-worker] <defunct>
 7314  6981 Z    [report-worker] <defunct>`),
        correct:
          'Zombies: children that have exited but whose parent (6981) has not collected their exit status; fixing or restarting the parent lets them be reaped',
        wrong: [
          'Hung processes waiting for disk I/O; they will be killed by `kill -9` once the disk responds',
          'Processes stuck in an infinite loop; `kill -SIGKILL` sent as root removes them',
          'Orphans of a crashed parent; restarting the server is the only fix',
        ],
        why: 'State `Z` means the process has already exited and holds no memory, only a process table entry with its exit status. Signals cannot kill something that is already dead. The parent must call `wait()`; if the parent is stopped, the zombies are adopted by systemd (PID 1), which reaps them at once. Uninterruptible I/O waits show state `D`, and an orphan with a live new parent would not be `<defunct>`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Signals
  ...scenarioFamily(
    'linux-proc-signals',
    1,
    'SIGTERM (15) asks a process to exit and can be handled; SIGKILL (9) cannot be caught; SIGHUP (1) originally meant the terminal hung up.',
    [
      {
        key: 'default-signal',
        question: 'Which signal does `kill 4812` send when no signal is given?',
        correct: 'SIGTERM (15), which asks the process to shut down cleanly',
        wrong: [
          'SIGKILL (9), which stops the process immediately',
          'SIGHUP (1), which reloads the process’s configuration',
          'SIGSTOP (19), which pauses the process',
        ],
        why: '`kill` sends SIGTERM by default. A program can catch it to finish requests, flush data and remove lock files before exiting. SIGKILL must be requested explicitly with `kill -9` or `kill -KILL`. SIGHUP and SIGSTOP are different signals with different defaults.',
      },
      {
        key: 'why-not-kill-9',
        difficulty: 3,
        question:
          'A colleague always stops processes with `kill -9`. Why is SIGTERM the better first choice?',
        correct:
          'SIGKILL cannot be caught, so the process gets no chance to finish writes, release locks or remove temporary files; use it only if SIGTERM does not work',
        wrong: [
          'SIGKILL is only allowed for root, while SIGTERM works for every user',
          'SIGKILL restarts the process instead of stopping it',
          'SIGKILL is slower, because the kernel first asks the process for permission',
        ],
        why: 'The kernel ends a process on SIGKILL without running any of its code, which can leave half-written files, stale PID or lock files, and uncommitted transactions. SIGTERM lets the program shut down in order. Any user may send either signal to their own processes, SIGKILL does not restart anything, and it is the fastest signal precisely because the process is not asked.',
      },
      {
        key: 'pkill-full-command',
        difficulty: 4,
        question:
          'You want to stop the job `python3 /opt/etl/report_job.py` and leave other Python processes alone. Why does the first command find nothing, and which one is right?',
        code: plain(`$ pkill report_job
$ echo $?
1
$ pgrep -a python3
5102 python3 /opt/etl/report_job.py
5230 python3 /opt/ledger/manage.py runserver`),
        correct:
          '`pkill` matches the process name (`python3`) by default; `pkill -f report_job.py` matches against the full command line',
        wrong: [
          '`pkill python3`, because it is the name of the process',
          '`pkill -9 report_job`, because SIGTERM is ignored by Python',
          '`kill report_job.py`, because `kill` accepts script names',
        ],
        why: 'The process name of a Python script is the interpreter, so the pattern must be tested against the arguments with `-f`; exit status 1 means no process matched. `pkill python3` would also stop the unrelated `manage.py` process. Python exits on SIGTERM by default, and `kill` takes PIDs (or job numbers), not names. Check with `pgrep -af report_job.py` first.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Exit codes
  ...scenarioFamily(
    'linux-proc-exit-codes',
    2,
    '`$?` holds the exit status of the last command only: 0 is success, anything else is failure, and 127 means command not found.',
    [
      {
        key: 'status-127',
        question: 'What does exit status 127 mean here?',
        code: plain(`$ deplyo.sh
bash: deplyo.sh: command not found
$ echo $?
127`),
        correct: 'The shell could not find the command in `PATH`',
        wrong: [
          'The command was found but the user may not execute it',
          'The command ran and reported 127 errors',
          'The command was killed by a signal',
        ],
        why: 'Bash reserves 127 for "command not found" (here, a typo, or a script not in `PATH`). 126 means the file was found but could not be executed, for example because the execute bit is missing. A process killed by a signal gets 128 plus the signal number, such as 137 for SIGKILL. Exit codes are not error counts.',
      },
      {
        key: 'status-overwritten',
        difficulty: 4,
        question:
          'The `else` branch never runs, even when the pattern is missing from the file. Why?',
        code: plain(`grep -q "COMPLETED" /var/log/etl/run.log
echo "Checked run.log"
if [ $? -eq 0 ]; then
  echo "ETL finished"
else
  echo "ETL did not finish" >&2
fi`),
        correct:
          '`$?` holds the status of the last command, which is `echo`, and that is always 0; test `grep` directly: `if grep -q "COMPLETED" /var/log/etl/run.log; then`',
        wrong: [
          '`grep -q` always returns 0, whether or not it finds a match',
          '`[ $? -eq 0 ]` compares strings, so it is always true',
          'The `else` branch goes to standard error, so it is never shown',
        ],
        why: 'Every command overwrites `$?`. `grep -q` does return 1 when nothing matches, but the `echo` in between succeeds and resets it to 0. Using the command itself as the `if` condition, or saving `$?` in a variable right away, avoids the problem. `-eq` is a numeric comparison, and standard error is shown on the terminal like standard output.',
      },
      {
        key: 'pipeline-status',
        difficulty: 5,
        question:
          'A backup job reports success although `pg_dump` failed and the archive is almost empty. Why, and what fixes it?',
        code: plain(`#!/bin/bash
pg_dump ledger | gzip > /var/backups/ledger.sql.gz
if [ $? -eq 0 ]; then echo "backup ok"; fi`),
        correct:
          'A pipeline’s exit status is that of its last command, `gzip`, which succeeded; add `set -o pipefail` so a failure anywhere in the pipeline makes it fail',
        wrong: [
          '`gzip` hides the error code of every command; replace it with `tar`',
          '`>` resets the exit status to 0; use `>>` instead',
          'The shebang should be `#!/bin/sh`, which reports pipeline failures',
        ],
        why: 'By default bash returns the status of the rightmost command in a pipeline, and `gzip` happily compressed the little output `pg_dump` wrote before failing. With `set -o pipefail` the pipeline returns the status of the last command that failed. `${PIPESTATUS[0]}` also shows the first command’s status. The redirection operator does not affect the status, and plain `sh` has the same default.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Jobs
  ...scenarioFamily(
    'linux-proc-jobs',
    2,
    'Ctrl+Z stops the foreground job; `bg` resumes it in the background, `fg` brings it back. Closing the terminal sends SIGHUP.',
    [
      {
        key: 'ctrl-z-bg',
        question:
          'You started a long `rsync` in the foreground and pressed Ctrl+Z. What state is it in, and how do you let it continue while you keep using the shell?',
        code: plain(`$ rsync -a /srv/media/ backup01:/srv/media/
^Z
[1]+  Stopped                 rsync -a /srv/media/ backup01:/srv/media/`),
        correct: 'It is paused (stopped); `bg %1` resumes it in the background',
        wrong: [
          'It has been terminated; run it again with `&` at the end',
          'It keeps running in the background already; nothing needs to be done',
          'It is paused; `kill %1` resumes it',
        ],
        why: 'Ctrl+Z sends SIGTSTP, which suspends the job, and the shell reports it as `Stopped`. `bg` sends SIGCONT and lets it run in the background, `fg` brings it back to the foreground, and `jobs` lists them. `kill %1` would send SIGTERM and end the transfer.',
      },
      {
        key: 'ssh-disconnect',
        difficulty: 3,
        question:
          'A two-hour data import was started over SSH with `./import.sh &`. When the VPN dropped, the import died. What keeps it running next time?',
        correct:
          'Start it with `nohup ./import.sh > import.out 2>&1 &` (or inside `tmux`, or as a systemd unit with `systemd-run`) so the hangup does not end it',
        wrong: [
          'Add a second `&`: `./import.sh &&`',
          'Run it with `sudo`, because root processes ignore disconnects',
          'Run it in the foreground, because background jobs are killed first',
        ],
        why: 'When the connection drops, the session’s shell receives SIGHUP and passes it on to its jobs, whose default action is to exit. `nohup` makes the command ignore SIGHUP and stores its output, `tmux` keeps a session alive on the server, and `systemd-run` turns it into a managed unit. `&&` means "run the next command if this one succeeds", and running as root or in the foreground does not avoid the hangup.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Memory and load
  ...scenarioFamily(
    'linux-proc-resources',
    3,
    'Linux uses spare memory as page cache and gives it back on demand; load average counts tasks running or waiting, compared with the number of CPUs.',
    [
      {
        key: 'free-vs-available',
        question:
          'A ticket says the database server is "out of memory" because `free` shows only 312 MiB free. What do you answer?',
        code: plain(`$ free -h
               total        used        free      shared  buff/cache   available
Mem:            15Gi       3.4Gi       312Mi       118Mi        11Gi        11Gi
Swap:          4.0Gi          0B       4.0Gi`),
        correct:
          'There is no memory pressure: about 11 GiB is available, because the kernel reclaims page cache as soon as applications need memory',
        wrong: [
          'The server is nearly out of memory and the database must be restarted',
          'Run `echo 3 > /proc/sys/vm/drop_caches` regularly to keep memory free',
          'Add more swap, because swap is already in heavy use',
        ],
        why: 'Unused memory would be wasted, so Linux fills it with cached file data (`buff/cache`) and drops that cache when a program allocates memory. The `available` column estimates how much can be given to new work without swapping: 11 GiB here. Swap use is 0B. Dropping caches only makes the next reads slower, and restarting the database would throw away its warm cache.',
      },
      {
        key: 'load-average',
        difficulty: 4,
        question: 'How do you read this server’s load?',
        code: plain(`$ nproc
4
$ uptime
 14:22:07 up 12 days,  3:41,  2 users,  load average: 12.50, 11.80, 9.20`),
        correct:
          'About 12 tasks were running or waiting on average over the last minute, three times the 4 CPUs, and load has been rising over 15 minutes',
        wrong: [
          'The CPUs were 12.5% busy over the last minute, so the server is mostly idle',
          'Twelve users are logged in and running commands',
          'Load is falling, because 12.50 is the 15-minute average and 9.20 the latest',
        ],
        why: 'The three numbers are 1, 5 and 15-minute averages of tasks that are runnable or in uninterruptible sleep (usually waiting for disk). Compare them with the CPU count: sustained values well above `nproc` mean work is queuing. The first number is the most recent, so 12.50 > 9.20 means rising. It is not a percentage, and `uptime` reports 2 users separately.',
      },
      {
        key: 'too-many-open-files',
        difficulty: 5,
        question:
          'The `ledger` service logs `Too many open files` under load. Someone already raised `nofile` in `/etc/security/limits.conf`, with no effect. Why, and what works?',
        code: plain(`$ grep 'open files' /proc/$(pgrep -o -f ledger)/limits
Max open files            1024                 524288               files`),
        correct:
          'systemd services do not go through PAM, so `limits.conf` does not apply to them; set `LimitNOFILE=65536` in the unit (a drop-in via `systemctl edit ledger`) and restart it',
        wrong: [
          '`limits.conf` applies only after a reboot',
          'Run `ulimit -n 65536` in your own shell, which raises the limit for the running service',
          'The hard limit of 524288 must be lowered so the soft limit can grow',
        ],
        why: '`/proc/PID/limits` shows the soft limit of 1024 that the process actually has. `/etc/security/limits.conf` is applied by `pam_limits` at login sessions, which services started by systemd never pass through, so the unit’s `LimitNOFILE=` sets it. `ulimit` in a shell changes only that shell and its children, and a reboot would not make PAM apply to services.',
      },
    ],
  ),

  // ---------------------------------------------------------------- systemd units
  ...scenarioFamily(
    'linux-proc-systemd',
    3,
    '`start` runs a unit now, `enable` starts it at boot; after editing a unit file run `systemctl daemon-reload`.',
    [
      {
        key: 'enable-now',
        difficulty: 1,
        question:
          'After installing `httpd`, which command starts it now and also makes it start at every boot?',
        correct: '`systemctl enable --now httpd`',
        wrong: ['`systemctl start httpd`', '`systemctl enable httpd`', '`systemctl status httpd`'],
        why: '`enable` creates the links that start the unit at boot, and `--now` also starts it immediately. `start` alone runs it until the next reboot, `enable` alone waits for the next boot, and `status` only shows the state.',
      },
      {
        key: 'unit-user',
        difficulty: 2,
        question: 'Which account do the service’s processes run as?',
        code: plain(`# /etc/systemd/system/ledger.service
[Unit]
Description=Ledger API
After=network-online.target
Wants=network-online.target

[Service]
User=ledger
Group=ledger
WorkingDirectory=/opt/ledger
ExecStart=/opt/ledger/venv/bin/gunicorn --bind 127.0.0.1:8000 app:app
Restart=on-failure

[Install]
WantedBy=multi-user.target`),
        correct: '`ledger`, set by `User=` in the `[Service]` section',
        wrong: [
          'root, because systemd itself runs as root',
          'The administrator who last ran `systemctl start ledger`',
          'nobody, because services always run as `nobody`',
        ],
        why: '`User=` and `Group=` set the identity of the processes systemd starts for the service. Without them a system service runs as root, which is why setting them matters. Who typed `systemctl start` does not affect the identity. `[Unit]` holds description and ordering, `[Service]` how to run it, and `[Install]` what `enable` hooks it into.',
      },
      {
        key: 'daemon-reload',
        question:
          'You changed `ExecStart=` in `/etc/systemd/system/ledger.service`, but the restart still runs the old command. What is missing?',
        code: plain(`$ sudo systemctl restart ledger
Warning: The unit file, source configuration file or drop-ins of ledger.service changed on disk. Run 'systemctl daemon-reload' to reload units.`),
        correct: '`sudo systemctl daemon-reload`, then restart the service',
        wrong: [
          '`sudo systemctl enable ledger`, which rereads the file',
          'A reboot, because unit files are read only at boot',
          '`sudo systemctl reload ledger`, which reloads the unit file',
        ],
        why: 'systemd keeps parsed unit files in memory; `daemon-reload` makes it read them again. A reboot would also do it, but is never necessary. `enable` manages boot links, and `systemctl reload` asks the running service to reload its own configuration (for example by SIGHUP), not systemd’s unit definition.',
      },
      {
        key: 'restart-policy',
        difficulty: 4,
        question:
          'The service should be restarted automatically if it crashes or exits with an error code, but not when it finishes normally with exit code 0. Which setting is that?',
        correct: '`Restart=on-failure`',
        wrong: ['`Restart=always`', '`Restart=no`', '`RemainAfterExit=yes`'],
        why: '`on-failure` restarts after a non-zero exit code, a crash signal, a timeout or a watchdog failure, but not after a clean exit. `always` restarts even after exit code 0, and `no`, the default, never restarts. Neither restarts after an explicit `systemctl stop`. `RemainAfterExit=` only decides whether the unit counts as active after its process exits. Pair `Restart=` with `RestartSec=` to avoid tight restart loops.',
      },
      {
        key: 'exec-203',
        difficulty: 5,
        question: 'What does this failure tell you?',
        code: plain(`$ systemctl status ledger
× ledger.service - Ledger API
     Loaded: loaded (/etc/systemd/system/ledger.service; enabled; preset: disabled)
     Active: failed (Result: exit-code) since Tue 2026-03-10 09:14:02 UTC; 4s ago
    Process: 9921 ExecStart=/opt/ledger/bin/start-ledger (code=exited, status=203/EXEC)
   Main PID: 9921 (code=exited, status=203/EXEC)`),
        correct:
          'systemd could not execute the `ExecStart=` program at all, for example a wrong path, a missing execute bit or a script without a valid `#!` line',
        wrong: [
          'The program ran and exited with its own error code 203',
          'The service ran out of memory and was killed by the kernel',
          'The unit file has a syntax error in the `[Install]` section',
        ],
        why: 'Statuses such as `203/EXEC` are produced by systemd itself, meaning the step that executes the program failed before any of its code ran. `journalctl -u ledger` shows the detail, such as `Failed to locate executable` or `Permission denied`. An out-of-memory kill appears as `code=killed, signal=KILL` with a kernel message in the journal, and a syntax error makes the unit fail to load, not to start.',
      },
      {
        key: 'service-environment',
        difficulty: 4,
        question:
          'The app works when ana starts it from her shell, but as a service it exits with `DATABASE_URL is not set`. ana sets the variable in her `~/.bash_profile`. What is the right fix?',
        correct:
          'Give the variable to the unit with `Environment=` or `EnvironmentFile=/etc/ledger/ledger.env`, then `daemon-reload` and restart',
        wrong: [
          'Add the variable to root’s `~/.bash_profile` as well',
          'Run `export DATABASE_URL=...` before `systemctl restart ledger`',
          'Set `User=ana` so the service reads her profile',
        ],
        why: 'systemd starts services with a small, clean environment and never runs login shells or reads profile files. Exporting a variable in your shell affects only that shell’s children, not services started by systemd, and no `User=` makes it read a profile. `EnvironmentFile=` also keeps secrets out of the unit file; give it mode 600 or 640.',
      },
    ],
  ),

  // ---------------------------------------------------------------- journalctl
  ...scenarioFamily(
    'linux-proc-journal',
    2,
    '`-u` filters by unit, `-b` by boot, `-f` follows, `--since` limits time and `-p` filters by priority.',
    [
      {
        key: 'follow-unit',
        difficulty: 1,
        question:
          'You want to watch the `ledger` service’s log messages live while testing. Which command does that?',
        correct: '`journalctl -u ledger -f`',
        wrong: ['`journalctl -f`', '`journalctl -u ledger -b -1`', '`systemctl status ledger`'],
        why: '`-u ledger` limits output to that unit and `-f` keeps printing new entries as they arrive. Plain `journalctl -f` follows everything on the system, `-b -1` shows the previous boot, and `systemctl status` shows only the last few lines once.',
      },
      {
        key: 'current-boot',
        question:
          'The server rebooted after a crash. Which command shows only the `nginx` log entries since this boot?',
        correct: '`journalctl -u nginx -b`',
        wrong: ['`journalctl -u nginx`', '`journalctl -b -1`', '`tail /var/log/boot.log`'],
        why: '`-b` without an argument means the current boot. Without it, `journalctl -u nginx` shows that unit’s history across all stored boots (if the journal is persistent), and `-b -1` shows the previous boot for all units, which is where to look for what happened before the crash. `/var/log/boot.log` holds boot messages, not nginx’s logs.',
      },
      {
        key: 'errors-last-hour',
        difficulty: 3,
        question:
          'Which command lists messages of priority error or worse from the last hour, for all units?',
        correct: '`journalctl -p err --since "1 hour ago"`',
        wrong: [
          '`journalctl | grep error | tail -60`',
          '`journalctl -p err -b -1`',
          '`journalctl -u err --since "1 hour ago"`',
        ],
        why: '`-p err` shows priority 3 and above (err, crit, alert, emerg), and `--since` accepts times such as `"1 hour ago"` or `"2026-03-10 09:00"`. Grepping for the word misses messages that are errors by priority but not by wording, and `tail -60` is 60 lines, not 60 minutes. `-b -1` is the previous boot, and `-u err` looks for a unit named `err`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- cron
  ...scenarioFamily(
    'linux-proc-cron',
    2,
    'The five fields are minute, hour, day of month, month and day of week; cron runs with a minimal environment.',
    [
      {
        key: 'read-schedule',
        question: 'When does this crontab entry run?',
        code: plain('30 2 * * 1-5 /opt/scripts/backup.sh'),
        correct: 'At 02:30 every Monday to Friday',
        wrong: [
          'Every 30 minutes between 02:00 and 05:00',
          'At 02:30 on days 1 to 5 of each month',
          'At 30 minutes past every hour, twice a week',
        ],
        why: 'The fields are minute (30), hour (2), day of month (`*`), month (`*`) and day of week (`1-5`, Monday to Friday, with 0 or 7 for Sunday). A range in the third field would mean days of the month, and "every 30 minutes" would be written `*/30`.',
      },
      {
        key: 'cron-path',
        difficulty: 4,
        question:
          'The backup script works when run by hand, but the cron job fails. What is the cause?',
        code: plain(`$ crontab -l
0 1 * * * /opt/scripts/db-backup.sh >> /var/log/db-backup.log 2>&1
$ tail -2 /var/log/db-backup.log
/opt/scripts/db-backup.sh: line 6: pg_dump: command not found
$ which pg_dump
/usr/pgsql-16/bin/pg_dump`),
        correct:
          'cron runs jobs with a minimal `PATH` (`/usr/bin:/bin`), not your login environment; use the full path `/usr/pgsql-16/bin/pg_dump` or set `PATH` in the script or crontab',
        wrong: [
          'cron jobs run as root, which is not allowed to run `pg_dump`',
          'The redirection `2>&1` hides the command from cron',
          '`pg_dump` cannot run between midnight and 06:00',
        ],
        why: 'Your interactive shell gets `PATH` from profile files that cron never reads, so programs in extra directories are not found (exit status 127). Absolute paths, or a `PATH=` line at the top of the crontab, make jobs independent of the caller’s environment. Jobs in a user’s crontab run as that user, and the redirection just captured the error message.',
      },
      {
        key: 'percent-sign',
        difficulty: 5,
        question:
          'This crontab entry produces no archive, although the same command works in a shell. Why?',
        code: plain('0 3 * * * tar -czf /backup/site-$(date +%F).tar.gz /srv/site'),
        correct:
          'In a crontab line, an unescaped `%` ends the command and turns the rest into standard input; write `date +\\%F`',
        wrong: [
          '`$(...)` is not supported in cron, so backticks must be used',
          '`tar` needs the `-v` option when not attached to a terminal',
          'Paths in a crontab must not contain the `-` character',
        ],
        why: 'cron treats `%` specially: the first one ends the command and the text after it is fed to the command as input. So `date +` gets cut off and `tar` never receives the intended arguments. Escaping it as `\\%`, or moving the command into a script, avoids this. Command substitution works, since cron runs the command with `/bin/sh`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- systemd timers
  ...scenarioFamily(
    'linux-proc-timers',
    3,
    'A timer unit activates a service unit with the same name; you enable and start the timer, not the service.',
    [
      {
        key: 'enable-timer',
        question:
          'You wrote `report.service` (the job) and `report.timer` (`OnCalendar=Mon *-*-* 06:00:00`). Which command activates the schedule, also after reboots?',
        correct: '`systemctl enable --now report.timer`',
        wrong: [
          '`systemctl enable --now report.service`',
          '`systemctl start report.service`',
          '`crontab -e`, then add a line that calls `systemctl start report.timer`',
        ],
        why: 'The timer is what waits for the calendar time; when it elapses it starts the matching `report.service`. Enabling the timer hooks it into `timers.target` at boot, and `--now` arms it immediately. Enabling or starting the service runs the job once now instead of on schedule, and combining cron with a timer duplicates the scheduler.',
      },
      {
        key: 'persistent-timer',
        difficulty: 4,
        question:
          'A nightly cleanup is scheduled for 02:00, but the machine is often shut down at night, so the job is skipped. Which timer setting runs a missed job at the next boot?',
        code: plain(`[Timer]
OnCalendar=*-*-* 02:00:00

[Install]
WantedBy=timers.target`),
        correct: '`Persistent=true` in the `[Timer]` section',
        wrong: [
          '`Restart=always` in the `[Timer]` section',
          '`OnBootSec=0` in the `[Install]` section',
          '`WantedBy=multi-user.target` instead of `timers.target`',
        ],
        why: 'With `Persistent=true` systemd records when the timer last fired and, at boot, immediately runs a job whose scheduled time passed while the machine was off. Plain cron simply skips missed runs. `Restart=` is a service setting, `OnBootSec=` belongs in `[Timer]` and would run the job after every boot regardless of the schedule, and the install target only decides when the timer is started.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Environment
  ...selectFamily(
    'linux-proc-environment',
    3,
    'A child process receives a copy of the exported variables of its parent, and nothing flows back.',
    [
      {
        key: 'export-select',
        question:
          'In an interactive bash session you run `REGION=eu-west`, then `./deploy.sh`, and the script sees `REGION` as empty. Which statements are true?',
        right: [
          'Without `export`, the variable exists only in the current shell and is not passed to child processes',
          '`export REGION=eu-west` (or `REGION=eu-west ./deploy.sh` for one command) makes the script see it',
          'A variable the script sets or exports is not visible in your shell after the script ends',
        ],
        wrong: [
          'Variables must be written in lowercase to be passed to scripts',
          '`export` writes the variable to `/etc/environment` so every user sees it',
        ],
        why: 'Shell variables become part of the environment that child processes inherit only when exported, or when assigned as a prefix of a single command. Each process gets a copy, so changes in a child never reach the parent (that is why `source` is used to load settings into the current shell). Case does not matter, and `export` changes only the current shell, not any file.',
      },
    ],
  ),
];
