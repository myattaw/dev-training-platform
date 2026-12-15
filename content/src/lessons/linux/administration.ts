import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, text } from '../helpers';

/** Lessons for the RHEL administration, database administration and ODBC skills. */
export const linuxAdministrationLessons: readonly LessonSource[] = [
  // ---------------------------------------------------------------- RHEL administration
  {
    skillId: 'linux-rhel-admin',
    version: 1,
    versions: 'Red Hat Enterprise Linux 9 and 10',
    summary:
      'Administering a Red Hat Enterprise Linux server day to day: installing and updating software, growing storage, mounting file systems reliably, opening the firewall and working with SELinux instead of against it.',
    objectives: [
      'Install, query, update and roll back software with `dnf` and `rpm`, including application streams.',
      'Decide when an update needs a reboot and confirm which kernel is running.',
      'Grow LVM logical volumes and XFS file systems, and mount file systems safely through `/etc/fstab`.',
      'Open services and ports in the right firewalld zone, permanently.',
      'Diagnose SELinux denials and fix them with labels, port types and booleans, keeping SELinux enforcing.',
      'Harden SSH access and keep time and host name configuration correct.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A RHEL server is assembled from layers that each have their own tool: packages come from repositories through `dnf`, storage is carved from disks with LVM, network access is filtered by firewalld, and every process and file carries an SELinux label that the kernel checks on each access. Most production tickets ("the install fails", "the disk is full", "the app cannot bind its port") are about finding which layer said no.',
      },
      {
        kind: 'paragraph',
        text: 'Software arrives from repositories that a registered system receives through `subscription-manager`: BaseOS holds the core operating system and AppStream holds applications, languages and databases. `dnf` resolves dependencies and records every transaction, while `rpm` queries the local database of installed packages.',
      },
      {
        kind: 'code',
        caption: 'Everyday package questions on a reporting server.',
        code: text(`# Which repositories are enabled?
dnf repolist

# Which package would give me the "dig" command? (searches repositories)
dnf provides '*/bin/dig'

# Which installed package owns this file, and what else does it contain?
rpm -qf /etc/logrotate.conf
rpm -ql logrotate

# What did recent transactions change?
dnf history list
dnf history info 57`),
      },
      {
        kind: 'paragraph',
        text: 'Updates replace files on disk, but programs already running keep the old code in memory. That includes the kernel: a new kernel package is only used after a reboot. Plan reboots after kernel, `glibc` or `systemd` updates, and use `dnf needs-restarting` to see what still runs old code.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Never "solve" an SELinux problem by disabling SELinux. A denial is a precise report: it names the process domain, the object label and the permission. Fix the label, the port type or the boolean, and the protection stays in place for everything else.',
      },
      {
        kind: 'paragraph',
        text: 'Storage on RHEL is usually LVM with XFS on top. Physical volumes (disks or partitions) form a volume group, and logical volumes are allocated from its free space. XFS can grow while mounted but can never shrink, so grow volumes in modest steps instead of over-allocating.',
      },
    ],
    concepts: [
      {
        term: 'Application streams',
        text: 'AppStream can offer several major versions of a component. On RHEL 9 alternative versions are often module streams: `dnf module list` shows them and `dnf module enable name:stream` selects one before installing. RHEL 10 no longer uses modules; alternative versions ship as separately named packages.',
      },
      {
        term: 'Runtime and permanent firewall configuration',
        text: 'firewalld keeps the active rules (runtime) apart from the saved ones (permanent). A command with `--permanent` edits only the saved set; `--reload` replaces the runtime set with it. A command without `--permanent` takes effect at once and vanishes at the next reload or boot. `--runtime-to-permanent` saves what is active.',
      },
      {
        term: 'Zones',
        text: 'Each network interface (or source address range) belongs to one zone, and the zone decides what is allowed in. Commands without `--zone` change the default zone, which may not be the zone of the interface the traffic uses. `firewall-cmd --get-active-zones` shows the mapping.',
      },
      {
        term: 'SELinux modes',
        text: 'Enforcing blocks and logs, permissive only logs, disabled turns SELinux off entirely (and files created meanwhile get no labels). `getenforce` shows the mode, `setenforce` switches between enforcing and permissive until reboot, and `/etc/selinux/config` sets the mode used at boot.',
      },
      {
        term: 'File contexts',
        text: "`ls -Z` shows a file's label. The policy holds rules mapping paths to labels; `restorecon` applies them. A custom location needs a new rule (`semanage fcontext -a`) before `restorecon` can label it correctly. Moving a file keeps its old label; copying creates a new file labeled like its new directory.",
      },
      {
        term: 'Ports and booleans',
        text: 'A confined service may only bind ports of certain types, listed by `semanage port -l`; `semanage port -a` labels an extra port. Booleans switch optional behavior on or off, such as letting a web server make outgoing connections; `getsebool -a` lists them and `setsebool -P` changes one permanently.',
      },
    ],
    examples: [
      {
        title: 'Giving a volume more room',
        goal: 'Add a new 50 GiB disk to the volume group and grow the XFS file system mounted at `/srv/reports` by 40 GiB without unmounting it.',
        code: text(`# lsblk /dev/sde
NAME MAJ:MIN RM SIZE RO TYPE MOUNTPOINT
sde    8:64   0  50G  0 disk

# pvcreate /dev/sde
# vgextend vg_srv /dev/sde
# vgs vg_srv
  VG     #PV #LV #SN Attr   VSize   VFree
  vg_srv   3   2   0 wz--n- 249.99g 50.00g

# lvextend --resizefs -L +40G /dev/vg_srv/lv_reports
# df -h /srv/reports`),
        steps: [
          'Confirm the new disk is empty and unused with `lsblk` before touching it.',
          '`pvcreate` prepares the disk for LVM and `vgextend` adds it to the group, which now shows 50 GiB free.',
          '`--resizefs` (short form `-r`) grows the XFS file system right after the logical volume, while it stays mounted.',
          '`df -h` confirms the new size. Leaving 10 GiB free in the group keeps room for the next emergency.',
        ],
      },
      {
        title: 'A mount that cannot stop the boot',
        goal: 'Mount a scratch volume by UUID at `/scratch` so that the server still boots if the disk is missing.',
        code: text(`# blkid /dev/vg_srv/lv_scratch
/dev/vg_srv/lv_scratch: UUID="e41a9c27-55d0-4f6b-8a1e-2c9b7d3f0a64" TYPE="xfs"

# /etc/fstab
UUID=e41a9c27-55d0-4f6b-8a1e-2c9b7d3f0a64  /scratch  xfs  defaults,nofail  0 0

# systemctl daemon-reload
# mount -a
# findmnt /scratch`),
        steps: [
          '`blkid` reads the UUID stored inside the file system, which stays the same whatever the disk is called at boot.',
          '`nofail` tells systemd the boot does not depend on this mount, so a missing disk produces a log message instead of emergency mode.',
          "After editing, `daemon-reload` regenerates systemd's mount units and `mount -a` proves the line works while you still have a shell.",
        ],
      },
      {
        title: 'Serving a wiki from a custom directory and port',
        goal: 'Let Apache serve `/data/wiki` on port 8282 with SELinux enforcing and the port open to the office network zone.',
        code: text(`# semanage fcontext -a -t httpd_sys_content_t '/data/wiki(/.*)?'
# restorecon -Rv /data/wiki
Relabeled /data/wiki from unconfined_u:object_r:default_t:s0 to unconfined_u:object_r:httpd_sys_content_t:s0

# semanage port -l | grep -w 8282          (no output: the port has no type yet)
# semanage port -a -t http_port_t -p tcp 8282

# firewall-cmd --get-active-zones
work
  interfaces: ens256
# firewall-cmd --permanent --zone=work --add-port=8282/tcp
# firewall-cmd --reload
# systemctl restart httpd`),
        steps: [
          'The file context rule describes the directory tree once; `restorecon` applies it now and after any future relabel.',
          'Checking `semanage port -l` first avoids an error when the port already has a type (then `-m` modifies it).',
          'SELinux decides whether Apache may bind the port; firewalld decides whether clients reach it. Both are needed.',
          'The rule goes into the zone that owns the interface the clients use, saved permanently and then loaded with `--reload`.',
        ],
      },
      {
        title: 'Reading a denial',
        goal: 'Turn an audit record into a fix.',
        code: text(`# ausearch -m AVC -ts today -c rsync
type=AVC msg=audit(1765702210.004:2210): avc:  denied  { write } for  pid=8122 comm="rsync"
  name="mirror" scontext=system_u:system_r:rsync_t:s0
  tcontext=system_u:object_r:var_t:s0 tclass=dir permissive=0

# sealert -a /var/log/audit/audit.log     (setroubleshoot-server: explains and suggests fixes)
# getsebool -a | grep rsync`),
        steps: [
          'Read the record in order: the permission (`write`), the process (`rsync` in the `rsync_t` domain), the target label (`var_t`) and the class (a directory).',
          '`permissive=0` says the access was actually blocked.',
          '`sealert` ranks likely fixes, often a boolean (such as one allowing rsync to write) or a file context. Prefer those over a generated `audit2allow` module.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Treating `setenforce 0` as a fix',
        text: 'Permissive mode is a diagnostic tool. Use it briefly to collect all denials for a new application, fix them, and switch back. A server left permissive is one reboot away from a surprise or, worse, runs without SELinux for years.',
      },
      {
        title: 'Using `chcon` for permanent labels',
        text: '`chcon` changes labels on disk, but it does not change the policy. The next `restorecon` or full relabel puts the old label back. Record the intent with `semanage fcontext` and apply it with `restorecon`.',
      },
      {
        title: 'Forgetting which kernel is running',
        text: 'After patching, `rpm -q kernel` lists the new kernel even though the old one is still running. Compare with `uname -r`, and reboot (or apply a `kpatch` live patch where offered) before declaring a vulnerability fixed.',
      },
      {
        title: 'Locking yourself out over SSH',
        text: 'Before disabling password logins or root logins, check that key-based login works in a second session, validate the file with `sshd -t`, and confirm the effective values with `sshd -T`. Keep the original session open until a new login succeeds.',
        wrong: fragment(
          'text',
          `# /etc/ssh/sshd_config.d/10-local.conf, written in a hurry
PasswordAuthentication no
AllowUsers root`,
        ),
        right: fragment(
          'text',
          `# /etc/ssh/sshd_config.d/10-local.conf
PermitRootLogin no
PasswordAuthentication no
AllowGroups wheel

# sshd -t && sshd -T | grep -Ei 'permitrootlogin|passwordauthentication|allowgroups'
# systemctl reload sshd`,
        ),
      },
      {
        title: 'Setting the host name or time the temporary way',
        text: '`hostname newname` and `date -s` change only the running system. Use `hostnamectl set-hostname`, and let `chronyd` keep the clock right; check it with `chronyc tracking`.',
      },
    ],
    api: [
      {
        name: 'dnf',
        signature: 'dnf install | update | history undo N | provides PATH',
        summary: 'Installs and updates packages from repositories and records transactions.',
      },
      {
        name: 'rpm',
        signature: 'rpm -qa | -qi PKG | -ql PKG | -qf FILE | -V PKG',
        summary: 'Queries and verifies the database of installed packages.',
      },
      {
        name: 'lvextend',
        signature: 'lvextend -r -L +SIZE VG/LV',
        summary: 'Grows a logical volume and, with `-r`, the file system on it.',
      },
      {
        name: 'firewall-cmd',
        signature: 'firewall-cmd [--permanent] [--zone=Z] --add-service=S | --add-port=P/tcp',
        summary: 'Changes firewalld rules; `--reload` applies the permanent set.',
      },
      {
        name: 'semanage',
        signature: 'semanage fcontext -a -t TYPE PATH_REGEX | port -a -t TYPE -p tcp PORT',
        summary: 'Adds persistent SELinux file context rules and port labels.',
      },
      {
        name: 'setsebool',
        signature: 'setsebool -P BOOLEAN on',
        summary: 'Changes an SELinux boolean; `-P` keeps it across reboots.',
      },
    ],
    docs: [
      doc(
        'Managing software with the DNF tool (RHEL 9)',
        'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/managing_software_with_the_dnf_tool/index',
      ),
      doc(
        'Configuring and managing logical volumes (RHEL 9)',
        'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/configuring_and_managing_logical_volumes/index',
      ),
      doc(
        'Configuring firewalls and packet filters (RHEL 9)',
        'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/configuring_firewalls_and_packet_filters/index',
      ),
      doc(
        'Using SELinux (RHEL 9)',
        'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/using_selinux/index',
      ),
      doc('sshd_config(5)', 'https://man7.org/linux/man-pages/man5/sshd_config.5.html'),
    ],
  },

  // ---------------------------------------------------------------- Databases on RHEL
  {
    skillId: 'linux-rhel-database-admin',
    version: 1,
    versions:
      'Red Hat Enterprise Linux 9 and 10; PostgreSQL 13 to 17, MariaDB 10.5 and later, SQL Server 2022 on Linux',
    summary:
      'Running database servers on RHEL the way operations teams expect: installed from supported repositories, stored on their own volumes, reachable only where needed, backed up in a way that has been restored, and patched without long outages.',
    objectives: [
      'Install and initialize PostgreSQL, MariaDB or SQL Server on Linux and manage them with `systemctl`.',
      'Place a data directory on a dedicated volume with the right owner, permissions and SELinux label.',
      'Open a database to the network safely: listen address, client authentication, firewalld and SELinux port types.',
      'Choose between logical and physical backups and prove them with restore tests.',
      'Handle disk-full and resource-limit incidents, and set limits with systemd drop-ins.',
      'Patch database servers with minimal downtime and tell minor updates from major upgrades.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: "On RHEL, a database server is a systemd service running as a dedicated, unprivileged account, confined by an SELinux domain and storing its files under a labeled directory. PostgreSQL and MariaDB come from AppStream; SQL Server comes from Microsoft's repository. In every case the package gives you binaries and a unit file, and you still decide where the data lives, who can connect and how it is protected.",
      },
      {
        kind: 'code',
        caption: 'Default locations worth knowing.',
        code: text(`Engine       Package (repository)          Unit           Account   Data directory       Server log
PostgreSQL   postgresql-server (AppStream)  postgresql     postgres  /var/lib/pgsql/data  /var/lib/pgsql/data/log/
MariaDB      mariadb-server (AppStream)     mariadb        mysql     /var/lib/mysql       /var/log/mariadb/mariadb.log
SQL Server   mssql-server (Microsoft)       mssql-server   mssql     /var/opt/mssql/data  /var/opt/mssql/log/errorlog`),
      },
      {
        kind: 'paragraph',
        text: 'Each engine has an initialization step after installing: `postgresql-setup --initdb` creates the PostgreSQL cluster, MariaDB creates its system tables on first start and offers `mariadb-secure-installation` to remove test accounts, and `mssql-conf setup` sets the SQL Server edition and administrator password. Then `systemctl enable --now` starts the service and keeps it starting at boot, and `journalctl -u <unit>` shows why it did not.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'When a database refuses to start after a storage change, check the three properties in order: `ls -ldZ` on the directory shows the owner, the mode and the SELinux label at once.',
      },
      {
        kind: 'paragraph',
        text: 'Opening a database to the network crosses several independent checks. The server must listen on the right address and port, SELinux must allow the service to bind that port, firewalld must let the packets in, and the database must accept the client (in PostgreSQL, a matching `pg_hba.conf` line). The error a client sees tells you which check failed.',
      },
    ],
    concepts: [
      {
        term: 'Service account',
        text: 'The server process runs as its own account that owns the data directory and nothing else. Never run it as root: PostgreSQL refuses, and for any engine it would turn a database exploit into full control of the host.',
      },
      {
        term: 'Dedicated data volume',
        text: 'A logical volume just for database files keeps runaway logs elsewhere from filling it (and vice versa), can grow with `lvextend -r`, and can sit on faster disks. It needs an `fstab` entry by UUID, an owner, mode 0700 for PostgreSQL, and a persistent SELinux label such as `postgresql_db_t` or `mysqld_db_t`.',
      },
      {
        term: 'Unit drop-ins',
        text: '`systemctl edit <unit>` creates an override file under `/etc/systemd/system/<unit>.d/`. It is the place for settings such as `Environment=PGDATA=...` or `LimitNOFILE=`, because package updates replace the unit in `/usr/lib/systemd/system` but never touch your drop-in. `systemctl cat <unit>` shows the merged result.',
      },
      {
        term: 'Logical and physical backups',
        text: 'Logical backups (`pg_dump`, `mysqldump`) export objects and rows; they are portable across versions and good for single databases, but restore only to the moment of the dump. Physical backups (`pg_basebackup`, Mariabackup) copy the data files; combined with archived write-ahead or binary logs they allow point-in-time recovery.',
      },
      {
        term: 'Kernel settings for databases',
        text: 'Some vendors recommend a low `vm.swappiness` or reserved huge pages (`vm.nr_hugepages`) for large shared memory. Kernel parameters set with `sysctl -w` last until reboot; put them in `/etc/sysctl.d/*.conf` (or a `tuned` profile) to persist, and size huge pages from what the server actually requests.',
      },
    ],
    examples: [
      {
        title: 'PostgreSQL on its own volume',
        goal: 'Install PostgreSQL 16 from AppStream on RHEL 9 with its cluster on the logical volume mounted at `/srv/pgsql`.',
        code: text(`# dnf module enable postgresql:16
# dnf install postgresql-server

# mkdir /srv/pgsql/data
# chown postgres:postgres /srv/pgsql/data && chmod 700 /srv/pgsql/data
# semanage fcontext -a -t postgresql_db_t '/srv/pgsql(/.*)?'
# restorecon -Rv /srv/pgsql

# systemctl edit postgresql
[Service]
Environment=PGDATA=/srv/pgsql/data

# postgresql-setup --initdb
# systemctl enable --now postgresql
# ls -ldZ /srv/pgsql/data`),
        steps: [
          'Selecting the stream first makes `dnf` install version 16 instead of the default major version.',
          'Owner, mode and label are set before the cluster exists, so `initdb` writes into a directory the service can already use.',
          'The drop-in tells both the service and `postgresql-setup` where the cluster lives; editing the packaged unit would be undone by the next update.',
          'The final `ls -ldZ` confirms `postgres`, `drwx------` and `postgresql_db_t` in one line.',
        ],
      },
      {
        title: 'Opening MariaDB to one application subnet on a custom port',
        goal: 'Let hosts in 10.30.2.0/24 reach MariaDB on port 3307 and nobody else.',
        code: text(`# /etc/my.cnf.d/mariadb-server.cnf, [mysqld] section
port         = 3307
bind-address = 10.30.1.15

# semanage port -a -t mysqld_port_t -p tcp 3307
# firewall-cmd --permanent --zone=public \\
    --add-rich-rule='rule family="ipv4" source address="10.30.2.0/24" port port="3307" protocol="tcp" accept'
# firewall-cmd --reload
# systemctl restart mariadb
# ss -tlnp | grep 3307

MariaDB> CREATE USER 'shop_app'@'10.30.2.%' IDENTIFIED BY '...';
MariaDB> GRANT SELECT, INSERT, UPDATE ON shop.* TO 'shop_app'@'10.30.2.%';`),
        steps: [
          'The server binds the address the clients will use; without it, the default may not match what you expect.',
          'The SELinux port label lets the `mysqld_t` domain bind 3307; the rich rule admits only the application subnet.',
          '`ss -tlnp` proves the process is listening where intended before anyone tests from the client.',
          'The account is limited by host pattern and gets only the privileges the application uses, on one schema.',
        ],
      },
      {
        title: 'Backups that are proven',
        goal: 'Take a nightly logical backup of one PostgreSQL database to separate storage and restore it into a scratch database every week.',
        code: text(`# Nightly, as postgres (systemd timer or cron)
pg_dump -Fc -d crm -f /mnt/backup-nfs/crm/crm_$(date +%F).dump

# Weekly restore test on a non-production server
createdb crm_verify
pg_restore -d crm_verify --jobs=4 /mnt/backup-nfs/crm/crm_2026-12-12.dump
psql -d crm_verify -c "SELECT count(*) FROM contacts;"
dropdb crm_verify`),
        steps: [
          'The custom format (`-Fc`) is compressed and lets `pg_restore` restore in parallel or pick single objects.',
          'The backup lands on storage that does not share disks with the database server.',
          'The restore test runs the real recovery commands and checks the data, so a broken job is noticed in days, not during an outage.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Raising limits in `limits.conf` for a service',
        text: '`/etc/security/limits.conf` applies to login sessions through PAM. A database started by systemd ignores it. Put `LimitNOFILE=` (or `LimitMEMLOCK=` and similar) in a drop-in and restart the service; confirm with `/proc/<pid>/limits`.',
        right: fragment(
          'text',
          `# systemctl edit mssql-server
[Service]
LimitNOFILE=1048576

# systemctl restart mssql-server
# grep 'open files' /proc/$(pgrep -o sqlservr)/limits`,
        ),
      },
      {
        title: 'Deleting files to free space in a crisis',
        text: 'When a data volume fills, removing transaction log or WAL files by hand can make the database unrecoverable, and deleting a log file a process still holds open frees nothing. Grow the volume or move unrelated files, restart cleanly, then fix what consumed the space.',
      },
      {
        title: 'Keeping backups next to the data',
        text: 'A dump in a subdirectory of the data volume shares every failure with the database: the same disk, the same accidental `rm`, the same full file system. Copy backups off the host and keep several generations.',
      },
      {
        title: 'Treating a major version like a patch',
        text: 'Minor releases within one major version only need the new binaries and a restart. A new major version changes the on-disk format and needs an upgrade procedure (`pg_upgrade` through `postgresql-setup --upgrade`, `mariadb-upgrade`, or dump and restore), planned and preceded by a backup.',
      },
    ],
    patterns: [
      {
        title: 'Rolling patching with a replica',
        text: 'Patch and reboot the replica, check that it catches up, switch clients over in a short window, then patch the former primary and let it rejoin as the replica. Each server is rebooted while it is not serving traffic.',
      },
      {
        title: 'Watching the basics',
        text: "Alert on file system use of data, log and backup volumes (well before 100%), on backup job results and sizes, on replication lag, and on memory pressure. `df -h`, `free -h`, `journalctl -u <unit> -p warning` and the database's own log cover most first checks.",
      },
    ],
    docs: [
      doc(
        'Configuring and using database servers (RHEL 9)',
        'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/configuring_and_using_database_servers/index',
      ),
      doc('PostgreSQL: Backup and Restore', 'https://www.postgresql.org/docs/current/backup.html'),
      doc(
        'PostgreSQL: The pg_hba.conf File',
        'https://www.postgresql.org/docs/current/auth-pg-hba-conf.html',
      ),
      doc(
        'Quickstart: Install SQL Server and create a database on Red Hat',
        'https://learn.microsoft.com/en-us/sql/linux/quickstart-install-connect-red-hat',
      ),
      doc('systemd.exec(5)', 'https://man7.org/linux/man-pages/man5/systemd.exec.5.html'),
    ],
  },

  // ---------------------------------------------------------------- ODBC
  {
    skillId: 'linux-odbc',
    version: 1,
    versions: 'unixODBC 2.3, Microsoft ODBC Driver 18 for SQL Server, pyodbc 5',
    summary:
      'Connecting applications to databases through ODBC: how the driver manager and drivers fit together, how unixODBC is configured on Linux, how to read connection errors, and how to write safe, transactional database code on top.',
    objectives: [
      'Explain the roles of the application, the driver manager, the driver and the database.',
      'Register drivers in `odbcinst.ini`, define system and user DSNs in `odbc.ini`, and find the files in use with `odbcinst -j`.',
      'Write DSN and DSN-less connection strings and test them with `isql` or `sqlcmd`.',
      'Install the Microsoft ODBC Driver 18 for SQL Server on RHEL and connect with encryption and certificate validation.',
      'Diagnose connection failures from SQLSTATE codes, including bitness and driver path problems.',
      'Use `?` parameters, explicit transactions and connection pooling in application code, and keep credentials out of shared files.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'ODBC (Open Database Connectivity) is a standard C API for talking to databases. An application written against ODBC calls the same functions whatever the database; a driver for each database does the translation. Many tools rely on it: reporting tools, ETL jobs, Excel, Python through pyodbc, and SQL Server linked servers.',
      },
      {
        kind: 'code',
        caption: 'The layers a call passes through on Linux.',
        code: text(`Application (pyodbc, isql, a C program)
      |   SQLDriverConnect, SQLExecDirect, SQLFetch ...
Driver manager (unixODBC: libodbc.so)
      |   reads odbcinst.ini and odbc.ini, loads the driver
Driver (libmsodbcsql-18.so, psqlodbcw.so ...)
      |   the database's wire protocol (TDS, PostgreSQL protocol ...)
Database server`),
      },
      {
        kind: 'paragraph',
        text: 'On Linux the driver manager is unixODBC. `odbcinst.ini` gives each installed driver a name and the path of its shared library. `odbc.ini` defines data source names (DSNs): a name plus the driver to use and its settings. System DSNs in `/etc/odbc.ini` are visible to every account, user DSNs in `~/.odbc.ini` only to their owner. On Windows the same roles are played by the ODBC Data Source Administrator, which exists in a 64-bit and a 32-bit version with separate driver and DSN lists.',
      },
      {
        kind: 'code',
        caption: 'Finding out what this server is configured with.',
        code: text(`$ odbcinst -j                 # which files the driver manager reads
$ odbcinst -q -d              # registered drivers
[ODBC Driver 18 for SQL Server]
[PostgreSQL]
$ odbcinst -q -s              # defined data sources
[Orders]`),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Read the bracketed tags in an error from left to right: they name the layer that produced it. A message ending in `[Driver Manager]` never reached a driver; one containing `[SQL Server]` was produced by the server itself.',
      },
    ],
    concepts: [
      {
        term: 'DSN and DSN-less connections',
        text: 'With a DSN, the connection string is short (`DSN=Orders;UID=...;PWD=...`) and the settings live in `odbc.ini`. A DSN-less string names the driver directly, as in `Driver={ODBC Driver 18 for SQL Server};Server=...`, which suits containers and applications that carry their own configuration.',
      },
      {
        term: 'Encryption in Driver 18',
        text: 'The Microsoft ODBC Driver 18 defaults to `Encrypt=yes` and validates the server certificate against the system trust store and the server name in the connection string. `TrustServerCertificate=yes` skips that validation and belongs only on disposable test servers.',
      },
      {
        term: 'SQLSTATE',
        text: 'Every ODBC error has a five-character SQLSTATE whose first two characters are the class: `IM` driver manager problems (`IM002` no such data source, `IM014` bitness mismatch), `08` connection failures, `28` rejected logins, `42` syntax or missing objects (`42S02` table not found), `23` constraint violations, `HYT00` timeouts.',
      },
      {
        term: 'Bitness',
        text: 'A 32-bit program can only load 32-bit drivers and a 64-bit program 64-bit drivers. On Windows the 32-bit administrator is `C:\\Windows\\SysWOW64\\odbcad32.exe`; on RHEL almost everything is 64-bit and drivers live in `lib64` directories.',
      },
      {
        term: 'Autocommit and pooling',
        text: 'With autocommit on, every statement commits on its own; off, statements form a transaction until `commit()` or `rollback()`. pyodbc starts with autocommit off. Connection pooling in the driver manager keeps physical connections open and hands them out again when the application connects with the same settings.',
      },
    ],
    examples: [
      {
        title: 'Installing Driver 18 on RHEL 9 and defining a DSN',
        goal: 'Install the SQL Server driver and tools, then define a system DSN `Orders` and test it.',
        code: text(`# curl -sSL https://packages.microsoft.com/config/rhel/9/prod.repo \\
    -o /etc/yum.repos.d/mssql-release.repo
# ACCEPT_EULA=Y dnf install -y msodbcsql18 mssql-tools18 unixODBC-devel

# /etc/odbc.ini
[Orders]
Driver   = ODBC Driver 18 for SQL Server
Server   = tcp:sqlord01.corp.example.com,1433
Database = OrderHub
Encrypt  = yes

$ isql -v Orders ord_reader "$(cat ~/.secrets/ord_reader)"
$ /opt/mssql-tools18/bin/sqlcmd -S sqlord01.corp.example.com -d OrderHub -U ord_reader -Q "SELECT @@VERSION"`),
        steps: [
          "The driver comes from Microsoft's repository; installing it also registers `ODBC Driver 18 for SQL Server` in `/etc/odbcinst.ini`.",
          "The DSN names the driver exactly as registered, the server with `tcp:host,port`, and a database so the session does not start in the login's default.",
          'No password is stored in the DSN; it is passed at connect time from a file only its owner can read.',
          '`isql` exercises the full unixODBC path with the DSN; `sqlcmd` from `mssql-tools18` connects with the driver directly and is handy to rule the DSN in or out.',
        ],
      },
      {
        title: 'Reading a failing connection layer by layer',
        goal: 'Diagnose three errors seen while moving a job to a new server.',
        code: text(`1) [IM002][unixODBC][Driver Manager]Data source name not found and no default driver specified
   -> odbcinst -j as the job's account; is the DSN in /etc/odbc.ini or only in someone's ~/.odbc.ini?

2) [08001][Microsoft][ODBC Driver 18 for SQL Server]SSL Provider: [error:0A000086:SSL routines::certificate verify failed:unable to get local issuer certificate]
   -> the issuing CA is not trusted here: add it under /etc/pki/ca-trust/source/anchors/ and run update-ca-trust

3) [28000][Microsoft][ODBC Driver 18 for SQL Server][SQL Server]Login failed for user 'ord_reader'.
   -> the connection works; check the password and the login on the server`),
        steps: [
          'Each fix moves the failure one layer further: configuration, then transport security, then authentication.',
          'The issuer error differs from a self-signed certificate error: here the certificate is fine but this client lacks the CA.',
          "Only the last error came from SQL Server, which is also the only one the DBA can see in the server's error log.",
        ],
      },
      {
        title: 'Safe parameterized writes with pyodbc',
        goal: 'Record a payment and update an invoice as one unit, with user input passed as parameters.',
        code: fragment(
          'python',
          `import pyodbc

def record_payment(conn_str: str, invoice_no: str, amount: float) -> None:
    conn = pyodbc.connect(conn_str)          # autocommit is off by default
    try:
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO payments (invoice_no, amount) VALUES (?, ?)",
            invoice_no, amount,
        )
        cur.execute(
            "UPDATE invoices SET paid = paid + ? WHERE invoice_no = ?",
            amount, invoice_no,
        )
        conn.commit()
    except pyodbc.Error:
        conn.rollback()
        raise
    finally:
        conn.close()                         # returns it to the pool when pooling is on`,
        ),
        steps: [
          'Every value goes through a `?` marker, so input such as an apostrophe in a reference can never change the SQL.',
          'Both statements belong to one transaction: either the payment and the invoice update are both saved, or neither is.',
          'The connection is opened for the unit of work and closed right after; with pooling the next call reuses it cheaply.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Defining the DSN as the wrong user',
        text: 'Testing as yourself with a DSN in your home directory proves nothing for a service account. Define shared DSNs in `/etc/odbc.ini` and test with `sudo -u <service-account> isql -v <dsn>`.',
      },
      {
        title: 'Turning off certificate checks to make an error go away',
        text: 'Adding `TrustServerCertificate=yes` or `Encrypt=no` silences Driver 18 by removing the protection it adds. Fix the certificate (trusted issuer, correct server name) instead.',
      },
      {
        title: 'Building SQL with string formatting',
        text: 'f-strings, `+` and `%` formatting put data into the SQL text, which is how injection happens. Values belong in `?` parameters; identifiers that must vary come from a fixed allow-list in code.',
        wrong: fragment('python', `cur.execute(f"DELETE FROM sessions WHERE token = '{token}'")`),
        right: fragment('python', `cur.execute("DELETE FROM sessions WHERE token = ?", token)`),
      },
      {
        title: 'Storing secrets in readable configuration',
        text: '`/etc/odbc.ini` is normally readable by all local accounts. Keep passwords out of it and supply them at connect time from a protected source, or use integrated authentication such as Kerberos where the driver supports it.',
      },
      {
        title: 'Mixing 32-bit and 64-bit pieces',
        text: 'A DSN created in the 64-bit administrator is not usable by a 32-bit program, and vice versa. Match the application, the driver and the administrator tool.',
      },
    ],
    api: [
      {
        name: 'odbcinst',
        signature: 'odbcinst -j | -q -d | -q -s',
        summary:
          'Shows the configuration files in use, the registered drivers and the defined data sources.',
      },
      {
        name: 'isql',
        signature: 'isql -v DSN [USER [PASSWORD]]',
        summary:
          'unixODBC test client; connects through the driver manager and prints full errors with `-v`.',
      },
      {
        name: 'pyodbc.connect',
        signature: 'pyodbc.connect(conn_str, autocommit=False)',
        summary:
          'Opens an ODBC connection from Python; statements run in a transaction until `commit()`.',
      },
      {
        name: 'Cursor.execute',
        signature: 'cursor.execute(sql, *params)',
        summary: 'Runs SQL with `?` markers bound to the given parameter values.',
      },
    ],
    docs: [
      doc(
        'Microsoft ODBC overview',
        'https://learn.microsoft.com/en-us/sql/odbc/reference/odbc-overview',
      ),
      doc(
        'Install the Microsoft ODBC driver for SQL Server (Linux)',
        'https://learn.microsoft.com/en-us/sql/connect/odbc/linux-mac/installing-the-microsoft-odbc-driver-for-sql-server',
      ),
      doc(
        'Connection string keywords and DSNs (Linux and macOS)',
        'https://learn.microsoft.com/en-us/sql/connect/odbc/linux-mac/connection-string-keywords-and-data-source-names-dsns',
      ),
      doc(
        'DSN and connection string keywords and attributes',
        'https://learn.microsoft.com/en-us/sql/connect/odbc/dsn-connection-string-attribute',
      ),
    ],
  },
];
