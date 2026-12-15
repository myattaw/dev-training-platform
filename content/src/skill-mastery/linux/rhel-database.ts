import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';
import { plain } from '../helpers';

/*
 * Database administration on RHEL: installing and initializing PostgreSQL,
 * MariaDB and SQL Server on Linux, data directories on dedicated storage,
 * ports, firewalld and SELinux, service accounts, backups, incidents, resource
 * limits and patching. Shown as text and reviewed by hand against RHEL 9.
 */

export const rhelDatabaseFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- Install and initialize
  ...scenarioFamily(
    'linux-rhdb-install',
    2,
    'On RHEL, installing a database package gives you binaries and a service unit; the cluster, the configuration and the boot behavior are separate steps.',
    [
      {
        key: 'pg-initdb',
        difficulty: 1,
        question:
          'After `dnf install postgresql-server`, `systemctl start postgresql` fails. The journal shows the lines below. What is the next step?',
        code: plain(`postgresql-check-db-dir[2210]: Directory "/var/lib/pgsql/data" is missing or empty.
postgresql-check-db-dir[2210]: Use "/usr/bin/postgresql-setup --initdb"
postgresql-check-db-dir[2210]: to initialize the database cluster.
systemd[1]: postgresql.service: Control process exited, code=exited, status=1/FAILURE`),
        correct:
          'Run `postgresql-setup --initdb` as root, then `systemctl enable --now postgresql`',
        wrong: [
          'Create the directory with `mkdir /var/lib/pgsql/data` and start the service again',
          'Reinstall the package with `dnf reinstall postgresql-server`',
          'Run `initdb -D /var/lib/pgsql/data` as root',
        ],
        why: 'The RHEL package installs the server but does not create a database cluster. `postgresql-setup --initdb` creates it in the data directory configured for the service, owned by the `postgres` user. An empty directory is still empty, reinstalling changes nothing, and `initdb` refuses to run as root.',
      },
      {
        key: 'enable-at-boot',
        difficulty: 1,
        question:
          'MariaDB was installed and started with `systemctl start mariadb`. After the next reboot the application cannot connect, and `systemctl is-enabled mariadb` prints `disabled`. What fixes it?',
        correct: '`systemctl enable --now mariadb`',
        wrong: [
          '`systemctl restart mariadb`',
          '`systemctl daemon-reload`',
          "Add `systemctl start mariadb` to the database user's `~/.bashrc`",
        ],
        why: '`start` runs a service now; `enable` makes it start at boot. `enable --now` does both. A restart only fixes the current boot, `daemon-reload` only rereads unit files, and `~/.bashrc` runs when someone opens an interactive shell, not at boot.',
      },
      {
        key: 'pg-stream',
        question:
          'A RHEL 9 server must run PostgreSQL 16 from Red Hat repositories, but `dnf install postgresql-server` would install version 13. `dnf module list postgresql` shows streams `15` and `16`. What should you run?',
        correct: '`dnf module enable postgresql:16`, then `dnf install postgresql-server`',
        wrong: [
          '`dnf install postgresql16-server`',
          '`dnf install postgresql-server --releasever=16`',
          'Install version 13 first, then `dnf update postgresql-server` to reach 16',
        ],
        why: 'On RHEL 9 the default PostgreSQL is a regular package, and newer major versions are AppStream module streams. Enabling the `postgresql:16` stream makes `dnf` install that version (`dnf module install postgresql:16/server` does both). `postgresql16-server` is the naming of the community PGDG repository, not of RHEL, `--releasever` selects the RHEL release, and updates never move to another major version.',
      },
      {
        key: 'mssql-setup',
        question:
          'You installed `mssql-server` on RHEL 9 from the Microsoft repository. What must happen before SQL Server is usable from application servers?',
        correct:
          'Run `/opt/mssql/bin/mssql-conf setup` (edition, license terms, `sa` password), check `systemctl status mssql-server`, and open 1433/tcp in firewalld',
        wrong: [
          'Nothing: the package starts SQL Server with a default `sa` password printed in the install log',
          'Run `postgresql-setup --initdb`, which initializes any database engine installed with `dnf`',
          'Run `sqlcmd` as root to create the `master` database',
        ],
        why: '`mssql-conf setup` is the configuration step after installing the package: it records the edition, accepts the license, sets the `sa` password and starts the service. Remote clients then need the port open (`firewall-cmd --permanent --add-port=1433/tcp` and a reload). There is no default password, `postgresql-setup` belongs to PostgreSQL, and the system databases are created by setup.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Storage and data directories
  ...scenarioFamily(
    'linux-rhdb-storage',
    3,
    'A data directory needs three things to match the service: owner, permissions and SELinux label.',
    [
      {
        key: 'datadir-permissions',
        question:
          'PostgreSQL was pointed at a data directory on a new volume and refuses to start with the message below. What is the fix?',
        code: plain(`$ ls -ld /pgdata/data
drwxrwxr-x. 19 root root 4096 Dec 14 08:02 /pgdata/data

FATAL:  data directory "/pgdata/data" has invalid permissions
DETAIL:  Permissions should be u=rwx (0700) or u=rwx,g=rx (0750).`),
        correct: '`chown -R postgres:postgres /pgdata/data` and `chmod 700 /pgdata/data`',
        wrong: [
          '`chmod -R 777 /pgdata/data`, so every account can write to it',
          'Change the service to run as `root`, which owns the directory',
          '`chmod 775 /pgdata/data`, keeping the root owner',
        ],
        why: 'PostgreSQL insists that its data directory belongs to the account the server runs as and is not accessible to others. Owner `postgres` with mode 0700 (or 0750) is what it expects. Wider permissions are exactly what it rejects, and PostgreSQL will not run as root at all.',
      },
      {
        key: 'datadir-selinux',
        difficulty: 5,
        question:
          'PostgreSQL data was moved to `/pgdata/data` (a new XFS logical volume) and `PGDATA` was set with `systemctl edit postgresql`. Owner and mode are correct and `restorecon -Rv /pgdata` was already run, but the service still fails with the denial below. What is the right fix?',
        code: plain(
          `type=AVC msg=audit(1765790011.217:902): avc:  denied  { read } for  pid=4410 comm="postgres" name="PG_VERSION" dev="dm-3" ino=131 scontext=system_u:system_r:postgresql_t:s0 tcontext=system_u:object_r:default_t:s0 tclass=file permissive=0`,
        ),
        correct:
          "`semanage fcontext -a -t postgresql_db_t '/pgdata(/.*)?'`, then `restorecon -Rv /pgdata`",
        wrong: [
          'Run `restorecon -Rv /pgdata` once more, this time after stopping the service',
          '`chcon -R -t postgresql_db_t /pgdata` and nothing else',
          'Set `SELINUX=permissive` in `/etc/selinux/config` for database servers',
        ],
        why: "`restorecon` applies the policy's default label, and the policy has no rule for `/pgdata`, so it labels it `default_t`, which `postgresql_t` may not read. `semanage fcontext -a` adds the rule that the path holds database files, and `restorecon` then applies `postgresql_db_t`. `chcon` works until the next relabel, and making SELinux permissive removes protection instead of describing the new location.",
      },
    ],
  ),
  ...selectFamily(
    'linux-rhdb-dedicated-volume',
    3,
    'Think about what fills up, what grows, and what fails independently.',
    [
      {
        key: 'why-separate',
        question:
          'Why do DBAs usually put the database data directory on its own LVM logical volume rather than in the root file system?',
        right: [
          "Logs, packages or temporary files filling `/` cannot take the database's space, and a full database volume does not fill `/`",
          'The data volume can be grown on its own with `lvextend -r` as the database grows',
          'The volume can be placed on faster or separate disks, and monitored and snapshotted on its own',
        ],
        wrong: [
          'SELinux only allows database files on a separate file system',
          'A separate volume makes backups unnecessary, because LVM keeps a copy of every block',
          'PostgreSQL and MariaDB refuse to start when their data directory is on the root file system',
        ],
        why: 'Separating the data volume isolates space problems in both directions, lets the volume grow independently and allows placement on suitable storage. SELinux cares about labels, not file systems, LVM is not a backup (a disk failure or a `DROP TABLE` affects the only copy), and the database servers start fine from `/var/lib`, their default.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Network access
  ...scenarioFamily(
    'linux-rhdb-network',
    3,
    'Follow a connection in order: is the server listening on that address, does the firewall let it through, does the database accept that client?',
    [
      {
        key: 'listen-addresses',
        difficulty: 2,
        question:
          'An application server cannot reach a new PostgreSQL server. Based on the output below, what needs to change?',
        code: plain(`app01$ psql -h 10.0.4.20 -U billing billing
psql: error: connection to server at "10.0.4.20", port 5432 failed: Connection refused
        Is the server running on that host and accepting TCP/IP connections?

db01# ss -tlnp | grep 5432
LISTEN 0  200  127.0.0.1:5432  0.0.0.0:*  users:(("postmaster",pid=1204,fd=7))`),
        correct:
          "Set `listen_addresses` in `postgresql.conf` to the server's address (or `'*'`) and restart PostgreSQL",
        wrong: [
          'Add a `host` line for 10.0.4.0/24 to `pg_hba.conf` and reload',
          "Reset the `billing` user's password",
          'Run `restorecon -Rv /var/lib/pgsql`',
        ],
        why: 'PostgreSQL listens only on localhost by default, and `ss` confirms it is bound to 127.0.0.1, so a connection to 10.0.4.20 is refused before PostgreSQL sees it. Changing `listen_addresses` needs a restart. `pg_hba.conf` and passwords are checked only after a TCP connection is accepted (their errors are `FATAL` messages from the server), and file labels do not affect which address the server binds.',
      },
      {
        key: 'pg-hba',
        question:
          'After `listen_addresses` was fixed, the client now gets the error below. What is the right change?',
        code: plain(
          `psql: error: connection to server at "10.0.4.20", port 5432 failed: FATAL:  no pg_hba.conf entry for host "10.0.5.31", user "billing", database "billing", no encryption`,
        ),
        correct:
          'Add `host  billing  billing  10.0.5.0/24  scram-sha-256` to `pg_hba.conf` and reload with `systemctl reload postgresql`',
        wrong: [
          'Add `host  all  all  0.0.0.0/0  trust` so that no client is ever rejected again',
          "Set `listen_addresses = '10.0.5.31'` in `postgresql.conf`",
          'Open port 5432 with firewalld, since the firewall rejected the connection',
        ],
        why: "The message comes from PostgreSQL itself, so the network and the firewall are fine; the server found no `pg_hba.conf` rule matching this host, user and database. A narrow rule with password authentication (`scram-sha-256`) fixes it, and a reload is enough. `trust` from anywhere lets anyone log in as anyone without a password, and `listen_addresses` lists the server's own addresses, not clients.",
      },
      {
        key: 'subnet-only',
        question:
          'PostgreSQL on 5432 must be reachable only from the application subnet 10.0.8.0/24; other hosts in the `public` zone must not reach it. Which firewalld change fits?',
        correct:
          '`firewall-cmd --permanent --zone=public --add-rich-rule=\'rule family="ipv4" source address="10.0.8.0/24" service name="postgresql" accept\'`, then `firewall-cmd --reload`',
        wrong: [
          '`firewall-cmd --permanent --zone=public --add-service=postgresql`, then `firewall-cmd --reload`',
          '`firewall-cmd --add-rich-rule=\'rule family="ipv4" source address="10.0.8.0/24" service name="postgresql" accept\'` with no reload',
          '`firewall-cmd --permanent --zone=public --add-port=5432/udp`, then `firewall-cmd --reload`',
        ],
        why: 'A rich rule with a source address accepts the service only from that subnet. Adding the service to the zone opens it to every host whose traffic lands in that zone. The rule without `--permanent` is runtime-only and disappears at the next restart or reload, and PostgreSQL uses TCP, not UDP. Keep a matching `pg_hba.conf` rule as a second layer.',
      },
      {
        key: 'custom-port',
        difficulty: 4,
        question:
          'Security asked to move PostgreSQL to port 5544. After setting `port = 5544`, the service fails to start. `semanage port -l | grep 5544` prints nothing, and the audit log shows the denial below. What must be done so that remote clients can connect?',
        code: plain(
          `type=AVC msg=audit(1765794388.640:1170): avc:  denied  { name_bind } for  pid=6021 comm="postgres" src=5544 scontext=system_u:system_r:postgresql_t:s0 tcontext=system_u:object_r:unreserved_port_t:s0 tclass=tcp_socket permissive=0`,
        ),
        correct:
          'Label the port with `semanage port -a -t postgresql_port_t -p tcp 5544`, open it with `firewall-cmd --permanent --add-port=5544/tcp` and a reload, then start the service',
        wrong: [
          'Only open 5544/tcp in firewalld; SELinux allows any port that the firewall allows',
          'Only run `setsebool -P postgresql_can_rsync on`, which allows non-default ports',
          'Only add the new port to `pg_hba.conf`, which controls the ports the server binds',
        ],
        why: 'Two independent layers are involved. SELinux decides whether `postgresql_t` may bind the port (here labeled `unreserved_port_t`), so the port needs the `postgresql_port_t` label. firewalld decides whether remote packets reach it, so the port must be opened. `pg_hba.conf` controls client authentication, not ports, and the boolean shown has nothing to do with binding.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Accounts and privileges
  ...scenarioFamily(
    'linux-rhdb-accounts',
    2,
    'Ask what an attacker would get if this process or this login were compromised.',
    [
      {
        key: 'not-as-root',
        question:
          'MariaDB fails to write to a newly mounted directory, and a colleague suggests running the service as root "so permissions never get in the way". What is the right response?',
        correct:
          "No: keep running it as the dedicated `mysql` account and give that account ownership of the directory (with the right SELinux label), so a compromised server process gets only that account's rights",
        wrong: [
          'Yes: database servers need root to use more than 1 GB of memory',
          'Yes, as long as the root password is long',
          'No: run it as your own login account instead, which already owns the directory',
        ],
        why: 'Database servers run as unprivileged service accounts (`postgres`, `mysql`, `mssql`) that own the data and nothing else. If the server is exploited, the attacker gets that account, not the whole machine. Memory use does not require root, a password does not limit what a root process can do, and a personal account mixes human and service access.',
      },
      {
        key: 'least-privilege',
        difficulty: 3,
        question:
          'A reporting tool needs to read the `sales` schema of a PostgreSQL database. Which login should it get?',
        correct:
          'A dedicated role with `LOGIN` and a password, granted `CONNECT` on the database, `USAGE` on the schema and `SELECT` on its tables, and nothing more',
        wrong: [
          'The `postgres` superuser, because reports may need any table later',
          "The application's own read-write role, shared so there is one password to rotate",
          'A role with `SELECT` granted on every table in every database on the server',
        ],
        why: 'Least privilege means each client gets its own role with only what it needs: it can be audited, rotated and revoked without affecting anything else. A superuser can read, change and drop everything, a shared read-write login lets a reporting bug modify data, and extra databases enlarge what a leaked password exposes.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Backups
  ...scenarioFamily(
    'linux-rhdb-backups',
    3,
    'Decide whether you need a logical copy (objects and rows) or a physical copy (the data files plus write-ahead log), and how you will restore it.',
    [
      {
        key: 'pitr',
        difficulty: 4,
        question:
          'An 800 GB PostgreSQL cluster must be recoverable to any point in the last seven days, for example to just before an accidental `DELETE`. Which backup strategy provides that?',
        correct:
          'Physical base backups with `pg_basebackup` plus continuous WAL archiving to separate storage, kept for at least seven days',
        wrong: [
          'A nightly `pg_dump` of each database',
          'A nightly `pg_dumpall` piped to `gzip` on the same volume',
          '`cp -a /var/lib/pgsql/data` to another directory while the server is running',
        ],
        why: 'Point-in-time recovery restores a base backup and replays archived WAL up to a chosen moment, so it needs both. `pg_dump` and `pg_dumpall` are logical snapshots: you can only restore the state at the time of the dump, losing up to a day. Copying the data files of a running server without the backup protocol gives an inconsistent copy that may not start.',
      },
      {
        key: 'mysqldump-consistent',
        question:
          'A nightly `mysqldump` of a busy InnoDB database blocks the application for minutes while tables are locked. How do you get a consistent dump without blocking writes?',
        correct:
          'Add `--single-transaction`, which dumps all InnoDB tables from one consistent snapshot without locking them',
        wrong: [
          'Add `--skip-lock-tables` on its own, accepting that tables are dumped at different moments',
          'Copy `/var/lib/mysql` with `rsync` while the server runs',
          'Dump each table in a separate parallel `mysqldump` process',
        ],
        why: '`--single-transaction` starts a transaction with a consistent snapshot, so every InnoDB table is read as of the same moment while writers continue (it does not protect non-transactional MyISAM tables). Skipping locks without a snapshot gives an inconsistent dump, copying live data files is unsafe, and separate processes read the tables at different times.',
      },
      {
        key: 'restore-format',
        question: 'During a restore test, the command below fails. What should the DBA do?',
        code: plain(`$ pg_restore -d billing_test /backup/billing_2026-12-13.sql
pg_restore: error: input file appears to be a text format dump. Please use psql.`),
        correct:
          'Restore the plain SQL dump with `psql -d billing_test -f /backup/billing_2026-12-13.sql`',
        wrong: [
          'Rename the file to `.dump`, which makes `pg_restore` accept it',
          'Run `pg_restore` as root so it can read the file',
          'Consider the backup corrupt and take a new one with `pg_basebackup`',
        ],
        why: '`pg_dump` writes plain SQL by default, which is restored by running it with `psql`. `pg_restore` reads the custom, directory and tar formats (`pg_dump -Fc`, `-Fd`, `-Ft`), which also allow selective and parallel restores. The file extension, root and a new physical backup do not change the format. Finding this in a test, not during an outage, is the point of restore tests.',
      },
    ],
  ),
  ...selectFamily(
    'linux-rhdb-backup-practice',
    4,
    'A backup is only as good as the last time someone restored it, from a copy that would survive the failure you fear.',
    [
      {
        key: 'trustworthy-backups',
        question:
          'A nightly backup job has "succeeded" for a year. Which practices give real confidence that the database can be recovered?',
        right: [
          'Restoring the backups regularly to a separate server and checking the data (row counts, application smoke tests)',
          "Copying backups to storage on another host or site, not only to the database server's disks",
          'Alerting when a backup job fails, is skipped or is much smaller than usual',
        ],
        wrong: [
          'Writing the backups to a directory on the same logical volume as the data, so they restore faster',
          'Treating exit code 0 from the backup command as proof that the backup can be restored',
          'Keeping one backup file that each night overwrites',
        ],
        why: 'Only a restore proves a backup works; copies elsewhere survive the loss of the server or its storage; alerting catches silent failures. Backups on the data volume die with it and fill it up, an exit code says nothing about whether the content is complete or usable, and a single overwritten copy is lost if the backup runs during or after the damage.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Logs and incidents
  ...scenarioFamily(
    'linux-rhdb-incidents',
    4,
    'Find the cause before freeing space or restarting, and never edit database internals by hand.',
    [
      {
        key: 'mssql-errorlog',
        difficulty: 2,
        question:
          "`systemctl status mssql-server` shows that SQL Server on Linux stopped. Besides `journalctl -u mssql-server`, where is SQL Server's own error log?",
        correct: '`/var/opt/mssql/log/errorlog`',
        wrong: ['`/var/lib/pgsql/data/log/`', '`/etc/odbcinst.ini`', '`/var/log/dnf.log`'],
        why: 'SQL Server on Linux keeps its files under `/var/opt/mssql`: data in `data`, logs in `log`, with `errorlog` as the current error log (older ones are numbered). `/var/lib/pgsql/data/log` holds PostgreSQL logs, `odbcinst.ini` lists ODBC drivers, and `dnf.log` records package operations.',
      },
      {
        key: 'wal-disk-full',
        question:
          'PostgreSQL crashed with the message below, and `df -h /pgdata` shows 100% used. What is the right first action?',
        code: plain(`PANIC:  could not write to file "pg_wal/xlogtemp.31877": No space left on device
LOG:  server process (PID 31877) was terminated by signal 6: Aborted`),
        correct:
          'Add space (for example `lvextend -r` on the data volume, or remove unrelated files from it), start PostgreSQL, then find why WAL piled up, such as a failing `archive_command` or an inactive replication slot',
        wrong: [
          'Delete the oldest files in `pg_wal` to free space, then start the server',
          'Run `pg_resetwal` to discard the write-ahead log and start quickly',
          'Truncate the largest table to free space so the server can start',
        ],
        why: "The WAL files are needed for crash recovery; deleting them by hand or with `pg_resetwal` can leave the cluster inconsistent or unrecoverable. Free or add space outside the database's internals, let it recover normally, then fix the cause: WAL is kept when archiving fails or a replication slot is not consumed. Truncating a table destroys data and does not shrink `pg_wal`.",
      },
      {
        key: 'deleted-open-file',
        difficulty: 5,
        question:
          '`/var` is 100% full according to `df`, but `du` finds only 21 GB of files on it. Someone had removed a huge MariaDB log with `rm`. What explains this, and how is the space recovered?',
        code: plain(`# df -h /var
Filesystem             Size  Used Avail Use% Mounted on
/dev/mapper/rhel-var    50G   50G   20K 100% /var
# du -sh -x /var
21G     /var
# lsof +L1 /var
COMMAND   PID  USER   FD  TYPE DEVICE    SIZE/OFF NLINK   NODE NAME
mariadbd 1890 mysql    2w  REG  253,2 31138512896     0 134512 /var/log/mariadb/mariadb.log (deleted)`),
        correct:
          '`mariadbd` still has the deleted file open, so its blocks are freed only when the process closes it; make the server reopen its log (`mysqladmin flush-logs`) or restart it, and rotate logs with `logrotate` instead of `rm`',
        wrong: [
          'The file system is corrupt; unmount `/var` and run `xfs_repair`',
          '`du` does not count files owned by `mysql`; run it as that user to see the real usage',
          'XFS returns space from deleted files only after a reboot, whatever the processes do',
        ],
        why: "Deleting a file removes its name; the data stays allocated while any process holds it open. `df` reports allocated blocks, `du` walks names, hence the gap. `lsof +L1` lists open files with no remaining name. Once `mariadbd` reopens its log or restarts, the space is released. A reboot also works only because it closes the file, and root's `du` counts every file.",
      },
    ],
  ),

  // ---------------------------------------------------------------- Limits and kernel settings
  ...scenarioFamily(
    'linux-rhdb-limits',
    4,
    'systemd services get their limits from the unit, not from login sessions; kernel settings persist only when written to a configuration file.',
    [
      {
        key: 'limitnofile',
        question:
          'MariaDB logs `Could not increase number of max_open_files to more than 1024`. The admin added `mysql soft nofile 65535` and `mysql hard nofile 65535` to `/etc/security/limits.conf` and restarted the service, but `/proc/<pid>/limits` still shows `Max open files 1024`. What is the correct, update-safe fix?',
        correct:
          'Run `systemctl edit mariadb`, add `LimitNOFILE=65535` under `[Service]` in the drop-in, then restart the service',
        wrong: [
          'Edit `LimitNOFILE` in `/usr/lib/systemd/system/mariadb.service` directly',
          "Add `ulimit -n 65535` to the `mysql` user's `~/.bashrc`",
          'Raise `fs.file-max` with `sysctl`, which sets the limit per process',
        ],
        why: '`limits.conf` is applied by PAM to login sessions; services started by systemd take their limits from the unit. `systemctl edit` creates a drop-in in `/etc/systemd/system/mariadb.service.d/` that overrides the packaged unit and survives package updates, which overwrite files in `/usr/lib/systemd/system`. `~/.bashrc` is never read by the service, and `fs.file-max` is the system-wide total, not the per-process limit.',
      },
      {
        key: 'persist-sysctl',
        difficulty: 3,
        question:
          "Following the database vendor's guidance, you want `vm.swappiness = 10` on a database server, and it must survive reboots. What is the right way?",
        correct:
          'Write `vm.swappiness = 10` to a file such as `/etc/sysctl.d/90-database.conf` and load it with `sysctl --system`',
        wrong: [
          'Run `sysctl -w vm.swappiness=10` once',
          'Run `echo 10 > /proc/sys/vm/swappiness` once',
          "Set `Environment=SWAPPINESS=10` in the database service's drop-in",
        ],
        why: '`sysctl -w` and writing to `/proc/sys` change the running kernel only and are lost at reboot. Files in `/etc/sysctl.d/` are applied at every boot, and `sysctl --system` applies them now. An environment variable is just a variable for the service; the kernel never reads it. (A `tuned` profile is another persistent way to apply such settings.)',
      },
      {
        key: 'huge-pages',
        difficulty: 5,
        question:
          'With `shared_buffers = 16GB` and `huge_pages = on`, PostgreSQL fails to start with the error below. The server reserves `vm.nr_hugepages = 4096` with 2 MB huge pages. What is the explanation?',
        code: plain(`FATAL:  could not map anonymous shared memory: Cannot allocate memory
HINT:  This error usually means that PostgreSQL's request for a shared memory segment exceeded available memory, swap space, or huge pages. To reduce the request size (currently 17616625664 bytes), reduce PostgreSQL's shared memory usage, perhaps by reducing shared_buffers or max_connections.`),
        correct:
          '4096 pages of 2 MB reserve only 8 GB, less than the 17.6 GB requested; with `huge_pages = on` PostgreSQL refuses to start rather than fall back, so reserve enough pages (PostgreSQL 15 and later report the number as `shared_memory_size_in_huge_pages`) or use `huge_pages = try`',
        wrong: [
          'Huge pages cannot be used by PostgreSQL on RHEL, so `huge_pages` must be `off`',
          'The server has less than 16 GB of RAM in total; huge pages are not involved',
          '`vm.swappiness` is too high, so the kernel swapped out the shared memory',
        ],
        why: 'Huge pages are reserved up front by the kernel, and only that pool can satisfy a huge page request. The request (shared buffers plus overhead) is larger than the 8 GB pool, and `on` makes huge pages mandatory. Size `vm.nr_hugepages` from the actual requirement, or use `try`, which falls back to normal pages. The error is about the huge page pool, not total RAM or swapping.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Patching
  ...scenarioFamily(
    'linux-rhdb-patching',
    4,
    'Patch the less critical copy first and keep a way back; a major database version changes the on-disk format.',
    [
      {
        key: 'standby-first',
        question:
          "A PostgreSQL primary and a streaming-replication standby need this month's RHEL updates, including a new kernel. Which plan keeps downtime to a short switchover?",
        correct:
          'Update and reboot the standby, check that it replicates again, switch the application over to it (promote), then update and reboot the old primary and make it the new standby',
        wrong: [
          'Update and reboot both servers at the same time, so they run the same versions',
          'Update the primary first during business hours, because the standby can take over if anything breaks',
          'Skip kernel updates on database servers, so no reboot is ever needed',
        ],
        why: 'Patching the standby first tests the update on a server that clients do not use, and a switchover replaces most of the outage with a short reconnect. Rebooting both at once is a full outage, patching the primary first risks the server everyone uses, and skipping kernel updates leaves known security holes open.',
      },
      {
        key: 'major-upgrade',
        difficulty: 5,
        question:
          'On a RHEL 9 server running PostgreSQL 13, an admin enabled the `postgresql:15` stream and updated the packages. Now the service fails with the message below. What is the correct way forward?',
        code: plain(`postgresql-check-db-dir[1702]: An old version of the database format was found.
postgresql-check-db-dir[1702]: Use "/usr/bin/postgresql-setup --upgrade" to upgrade to version 15.
postgresql-check-db-dir[1702]: See /usr/share/doc/postgresql/README.rpm-dist for more information.`),
        correct:
          "Make sure a backup exists, install `postgresql-upgrade` (which brings the old version's binaries), run `postgresql-setup --upgrade`, then start the server and update statistics",
        wrong: [
          'Run `postgresql-setup --initdb` so the server starts with the new format',
          'Edit `PG_VERSION` in the data directory from 13 to 15',
          'Nothing: start the service again and PostgreSQL converts the files on first start',
        ],
        why: 'Minor updates (15.6 to 15.8) only need a restart, but a major version has a different on-disk format and needs `pg_upgrade`, which RHEL wraps in `postgresql-setup --upgrade`, or a dump and restore. `--initdb` on a fresh directory creates an empty cluster (and refuses a non-empty one), editing `PG_VERSION` corrupts the cluster, and the server never converts files on its own.',
      },
    ],
  ),
];
