import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS = 'Red Hat Enterprise Linux 9 and 10, bash 5';

export const linuxFundamentalsLessons: readonly LessonSource[] = [
  // ---------------------------------------------------------------- Shell and files
  {
    skillId: 'linux-shell-files',
    version: 1,
    versions: VERSIONS,
    summary:
      'Moving around the Linux file system and combining small commands with quoting, redirection and pipes: the everyday toolkit for reading logs, finding files and diagnosing a full disk on a server.',
    objectives: [
      'Navigate with absolute and relative paths and know what the main top-level directories hold.',
      'Predict how bash expands globs, variables and the tilde, and quote arguments safely.',
      'Route standard output and standard error with redirection, pipes and `tee`.',
      'Search file contents with `grep` and file trees with `find`, and summarize text with `sort`, `uniq`, `cut` and `wc`.',
      'Explain hard and symbolic links, and investigate disk space with `df`, `du` and `lsof`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Linux has a single directory tree that starts at `/`. Every disk, partition or network share is mounted somewhere inside it, so a path such as `/var/lib/pgsql` may live on a different device than `/home`. A path beginning with `/` is absolute. Any other path is relative to the current working directory, which `pwd` prints: `.` is the current directory, `..` its parent, and `~` your home directory (for root, `/root`).',
      },
      {
        kind: 'list',
        items: [
          '`/etc`: configuration for the host and its services, edited by administrators.',
          '`/var`: data that changes while the system runs: `/var/log` for logs, `/var/lib` for databases and state, `/var/spool` and `/var/cache`.',
          '`/home`: personal directories; `/root` is the administrator’s.',
          '`/usr`: installed programs and libraries (`/usr/bin`, `/usr/lib`); `/bin` and `/sbin` are links into it on RHEL.',
          '`/opt`: self-contained third-party software; `/srv`: data a server publishes.',
          '`/tmp`: scratch space, writable by all and cleaned periodically; `/proc` and `/sys`: views into the running kernel.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Before a command runs, bash rewrites the line: it expands variables (`$HOME`), command substitutions (`$(hostname)`), the tilde and globs, then splits the result into words. Globs are file-name patterns, not regular expressions: `*` matches any run of characters, `?` exactly one, and `[abc]` one character from a set. If nothing matches, bash passes the pattern on unchanged.',
      },
      {
        kind: 'paragraph',
        text: 'Quoting controls that rewriting. Inside single quotes nothing is expanded. Inside double quotes variables and `$(...)` still expand, but the result stays one word, and globs and the tilde are left alone. Quote every variable that holds a path: names with spaces are common on shared drives.',
      },
      {
        kind: 'code',
        caption: 'The same variable, three ways.',
        code: text(`$ target="/srv/media/Spring Sale"
$ echo '$target'
$target
$ ls "$target"          # one argument: the directory with a space
banner.png  poster.pdf
$ ls $target            # split into /srv/media/Spring and Sale
ls: cannot access '/srv/media/Spring': No such file or directory
ls: cannot access 'Sale': No such file or directory`),
      },
      {
        kind: 'paragraph',
        text: 'Every process starts with three open streams: standard input (descriptor 0), standard output (1) and standard error (2). Redirection points them elsewhere: `>` writes a file from scratch, `>>` appends, `2>` redirects errors, `< file` feeds input, and `2>&1` makes descriptor 2 refer to wherever descriptor 1 currently goes. A pipe `|` connects the standard output of one command to the standard input of the next, and `tee` copies its input both to a file and onward.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Use `less` to read long files and logs: `/` searches forward, `n` jumps to the next match, `G` goes to the end and `q` quits. `less +F` follows a growing file like `tail -f`; Ctrl+C stops following without leaving.',
      },
    ],
    concepts: [
      {
        term: 'Copying, moving and removing',
        text: '`cp` copies files; directories need `-r`, and `-a` also preserves owners, modes and times. `mv` moves or renames and replaces an existing target. `rm` deletes immediately with no recycle bin, `rm -r` deletes a tree, and `mkdir -p` creates missing parent directories. On RHEL, root’s shell aliases `cp`, `mv` and `rm` to their `-i` forms, which ask before overwriting or deleting.',
      },
      {
        term: 'grep',
        text: '`grep PATTERN FILE` prints matching lines. Useful options: `-i` ignore case, `-v` invert, `-c` count lines, `-n` show line numbers, `-r` search a directory tree, `-l` list only file names, `-E` extended regular expressions with `|`, `+` and `()`. In a regular expression `.` is any character and `.*` any run of characters, quite unlike a glob.',
      },
      {
        term: 'find',
        text: '`find START TESTS ACTIONS` walks a tree. Tests include `-name` (a quoted glob), `-type f` or `-type d`, `-size +100M`, `-mtime +7` (modified more than 7 days ago) and `-user`. Actions include `-print` (the default), `-delete` and `-exec CMD {} +`. Always try a destructive `find` with `-print` first.',
      },
      {
        term: 'Text tools',
        text: '`head` and `tail` show the start or end of a file (`-n 20`), `tail -f` follows it. `cut -d: -f1` extracts a field, `sort` orders lines (`-n` numeric, `-r` reverse, `-k2` by a field), `uniq -c` collapses repeated neighboring lines with a count, and `wc -l` counts lines.',
      },
      {
        term: 'Hard and symbolic links',
        text: 'A file’s data and metadata live in an inode; a directory entry is just a name pointing at one. `ln a b` adds a second name for the same inode (a hard link, same file system only, files only). `ln -s target name` creates a symbolic link, a tiny file holding a path, which may point at a directory or another file system and dangles if the target disappears.',
      },
      {
        term: 'df, du and open files',
        text: '`df -h` reports used and free space per mounted file system, and `df -i` the same for inodes. `du -sh DIR` adds up the files under a directory, and `du -xh / --max-depth=1 | sort -h` finds the biggest top-level directories on one file system. When `df` says more is used than `du` can find, a process usually still holds a deleted file open; `lsof +L1` lists those.',
      },
      {
        term: 'Archives',
        text: '`tar` bundles files into one archive and keeps paths and permissions: `tar -czf out.tar.gz dir/` creates a gzip-compressed archive, `-tzf` lists it and `-xzf` extracts it (add `-C /target` to choose where). `gzip` and `gunzip` compress a single file in place.',
      },
    ],
    examples: [
      {
        title: 'Finding what fills a disk',
        goal: 'Monitoring warns that `/var` is 92% full on a RHEL server. Find out why without deleting anything yet.',
        code: text(`$ df -h /var
Filesystem             Size  Used Avail Use% Mounted on
/dev/mapper/rhel-var    40G   37G  3.2G  92% /var
$ sudo du -xh /var --max-depth=2 2>/dev/null | sort -h | tail -4
1.1G    /var/cache/dnf
4.6G    /var/lib/pgsql
29G     /var/log/orders
36G     /var
$ sudo find /var/log/orders -type f -size +1G -printf '%s %p\\n' | sort -n | tail -3
3221225472 /var/log/orders/orders-2026-02.log
5368709120 /var/log/orders/orders-2026-03.log
8589934592 /var/log/orders/debug.log`),
        steps: [
          '`df` confirms which file system is full and how much space is left.',
          '`du -x` stays on that file system, `2>/dev/null` hides permission noise, and `sort -h` understands sizes such as `4.6G`, so the largest directory comes last.',
          '`find -size +1G` with `-printf` lists the big files with their byte sizes; sorting them shows a debug log as the main culprit.',
          'Before removing anything, check whether a process writes the file (`sudo lsof /var/log/orders/debug.log`). If so, empty it with `truncate -s 0` or fix log rotation, because deleting an open file does not free its space.',
        ],
      },
      {
        title: 'Counting errors per hour in a log',
        goal: 'Get the number of ERROR lines per hour from an application log whose lines start with a timestamp such as `2026-03-12T14:05:33`.',
        code: text(`$ grep ' ERROR ' /var/log/orders/app.log | cut -c1-13 | sort | uniq -c
     12 2026-03-12T13
    187 2026-03-12T14
      9 2026-03-12T15`),
        steps: [
          '`grep` keeps only error lines; the spaces around the word avoid matching names such as `ERRORS_ALLOWED`.',
          '`cut -c1-13` keeps the first 13 characters, the date and the hour.',
          '`sort` groups identical hours together, which `uniq -c` needs, and `uniq -c` prints each hour with its count.',
          'The spike at 14:00 tells you where to start reading with `less`.',
        ],
      },
      {
        title: 'Saving command output while watching it',
        goal: 'Run a long upgrade check, see its output live, and keep a complete copy including errors.',
        code: text(`$ sudo dnf check-update 2>&1 | tee ~/check-update-$(date +%F).txt
$ grep -c '' ~/check-update-*.txt`),
        steps: [
          '`2>&1` comes before the pipe, so errors join standard output and reach `tee` as well.',
          '`tee` writes everything to the dated file and passes it on to the terminal.',
          '`$(date +%F)` inserts today’s date, such as `2026-03-12`, into the file name.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting a pipe to carry error messages',
        text: 'Only standard output enters a pipe. Messages a program writes to standard error skip `grep`, `less` or `tee` and appear on the terminal, so a filter seems to miss them. Add `2>&1` before the `|`, and remember that order matters for redirections to files: put `> file` first, then `2>&1`.',
        wrong: text('$ ./migrate.sh 2>&1 > migrate.log'),
        right: text('$ ./migrate.sh > migrate.log 2>&1'),
      },
      {
        title: 'Leaving variables and patterns unquoted',
        text: 'Unquoted variables are split at spaces and expanded as globs, and an unquoted `find -name *.conf` is expanded by the shell before `find` sees it. Both work in a quick test and fail later on real file names. Quote variables with double quotes and patterns with single or double quotes.',
        wrong: text('$ find /etc -name *.repo'),
        right: text("$ find /etc -name '*.repo'"),
      },
      {
        title: 'Writing to a root-owned file through sudo and a redirection',
        text: 'In `sudo cmd > /etc/file`, the redirection is opened by your own shell, not by `sudo`, so it fails with `Permission denied`. Let a privileged process open the file instead.',
        wrong: text('$ sudo printf "net.ipv4.ip_forward = 1\\n" > /etc/sysctl.d/90-forward.conf'),
        right: text(
          '$ printf "net.ipv4.ip_forward = 1\\n" | sudo tee /etc/sysctl.d/90-forward.conf',
        ),
      },
      {
        title: 'Deleting a log file that a service still writes',
        text: 'Removing an open file only removes its name; the space returns when the last process closes it, so `df` does not move. Truncate a file that is in use, and configure `logrotate` so it does not happen again.',
        right: text('$ sudo truncate -s 0 /var/log/orders/debug.log'),
      },
    ],
    docs: [
      doc(
        'bash(1) manual page: expansion, quoting and redirection',
        'https://man7.org/linux/man-pages/man1/bash.1.html',
      ),
      doc('find(1) manual page', 'https://man7.org/linux/man-pages/man1/find.1.html'),
      doc('grep(1) manual page', 'https://man7.org/linux/man-pages/man1/grep.1.html'),
      doc(
        'hier(7): the file system hierarchy',
        'https://man7.org/linux/man-pages/man7/hier.7.html',
      ),
      doc(
        'Red Hat Enterprise Linux 9 documentation',
        'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9',
      ),
    ],
  },

  // ---------------------------------------------------------------- Users, groups and permissions
  {
    skillId: 'linux-users-permissions',
    version: 1,
    versions: VERSIONS,
    summary:
      'How Linux decides who may read, change or run a file: users and groups, permission bits on files and directories, special bits, `sudo` and service accounts, and how to trace a `Permission denied` to its cause.',
    objectives: [
      'Read `id`, `/etc/passwd`, `/etc/group` and `ls -l` output, and manage group membership with `usermod -aG`.',
      'Set permissions with `chmod` in octal and symbolic form, and ownership with `chown`.',
      'Explain what read, write and execute mean on a directory, and how `umask` shapes new files.',
      'Use setgid directories and the sticky bit for shared folders, and recognize setuid programs.',
      'Grant limited administrative rights with `sudo`, and run services under dedicated accounts.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every process runs as a user ID and a set of group IDs, and every file has one owner, one group and a mode. When a process opens a file, the kernel picks exactly one class: owner if the process’s user owns the file, otherwise group if any of its groups matches, otherwise others. Only that class’s bits are checked. Root (UID 0) bypasses these checks, which is why daily work should not happen as root.',
      },
      {
        kind: 'code',
        caption: 'Who am I, and what does a file allow?',
        code: text(`$ id
uid=1007(priya) gid=1007(priya) groups=1007(priya),1040(qa)
$ grep '^qa:' /etc/group
qa:x:1040:priya,tom
$ ls -l test-plan.ods
-rw-rw-r--. 1 tom qa 48211 Apr  2 11:30 test-plan.ods`),
      },
      {
        kind: 'paragraph',
        text: 'Read the mode left to right: the type (`-` file, `d` directory, `l` symbolic link), then `rwx` for the owner, the group and others. The number after the mode is the link count, then owner, group, size, modification time and name. A trailing `.` means the file carries an SELinux label, and `+` means extra ACL entries exist (`getfacl` shows them). Above, priya is not tom but is in `qa`, so the group bits `rw-` apply: she may edit the file.',
      },
      {
        kind: 'paragraph',
        text: 'Accounts are stored in `/etc/passwd` (name, UID, primary GID, comment, home, shell), password hashes in `/etc/shadow`, and groups in `/etc/group`. Create accounts with `useradd`, change them with `usermod`, and add someone to a group with `usermod -aG group user`. The `-a` matters: `-G` alone replaces the whole list. A running session keeps the groups it had at login, so membership changes show up after the next login.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: '`chmod -R 777` is never the fix for a permission problem. It lets every account on the system, including a compromised web process, change or replace the files. Find the one missing bit instead.',
      },
    ],
    concepts: [
      {
        term: 'Octal and symbolic modes',
        text: 'Each class is a digit: read 4, write 2, execute 1, so `rwx` is 7, `r-x` 5 and `r--` 4. `chmod 750 dir` means owner everything, group read and enter, others nothing. Symbolic mode edits bits relative to what is there: `u`, `g`, `o`, `a` with `+`, `-` or `=`, as in `chmod o-r file` or `chmod ug+x tool`.',
      },
      {
        term: 'Directory permissions',
        text: 'On a directory, `r` lets you list the names, `x` lets you enter it and use the names inside, and `w` together with `x` lets you create, rename and delete entries, regardless of who owns the files. To open `/a/b/c.txt` you need `x` on `/`, `/a` and `/a/b`, plus the right bit on the file itself. `namei -l PATH` prints every step.',
      },
      {
        term: 'umask',
        text: 'New files start from mode 666 and new directories from 777; the process’s umask removes bits from that. The common default 022 gives 644 and 755, 002 keeps group write (664 and 775), and 077 makes everything private. Set it in a service unit with `UMask=`.',
      },
      {
        term: 'Special bits',
        text: 'setuid (4000) makes a program run with its owner’s identity, as `passwd` and `sudo` do. setgid (2000) on a directory makes new entries inherit the directory’s group, the key to team folders. The sticky bit (1000) on a directory lets only an entry’s owner delete it, as on `/tmp`. In `ls -l` they appear as `s` or `t` in place of an `x`; a capital `S` or `T` means the bit is set without the underlying execute bit.',
      },
      {
        term: 'Ownership',
        text: '`chown user:group path` changes owner and group, `chgrp` only the group, and `-R` applies to a whole tree. Only root can give a file to another user; an owner can change the group to one they belong to.',
      },
      {
        term: 'sudo',
        text: '`sudo` runs one command as another user, root by default, after checking `/etc/sudoers` and files in `/etc/sudoers.d`. On RHEL the `wheel` group may run anything. Rules have the shape `who host=(as-whom) commands`, a `%` marks a group, and every use is logged. Always edit with `visudo`, which refuses to save a broken file.',
      },
    ],
    examples: [
      {
        title: 'Setting up a team folder',
        goal: 'Give the `qa` group a shared directory where everyone can edit everyone’s files and outsiders see nothing.',
        code: text(`$ sudo mkdir -p /srv/qa-shared
$ sudo chown root:qa /srv/qa-shared
$ sudo chmod 2770 /srv/qa-shared
$ ls -ld /srv/qa-shared
drwxrws---. 2 root qa 6 Apr  2 12:00 /srv/qa-shared
$ touch /srv/qa-shared/regression.txt && ls -l /srv/qa-shared
-rw-rw-r--. 1 priya qa 0 Apr  2 12:01 regression.txt`),
        steps: [
          'The directory belongs to group `qa`, and mode 770 gives the group full access while others get none.',
          'The leading 2 sets setgid, visible as `s` in the group triplet. New files get group `qa` instead of the creator’s personal group.',
          'priya’s umask is 002, so the new file is group-writable. With a umask of 022 her colleagues could read it but not edit it.',
          'Add the sticky bit as well (`chmod 3770`) if members should not be able to delete each other’s files.',
        ],
      },
      {
        title: 'Tracing a Permission denied',
        goal: 'The account `etl` cannot read `/data/inbound/feed.csv`. Find the blocking component instead of guessing.',
        code: text(`$ sudo -u etl head -1 /data/inbound/feed.csv
head: cannot open '/data/inbound/feed.csv' for reading: Permission denied
$ namei -l /data/inbound/feed.csv
f: /data/inbound/feed.csv
dr-xr-xr-x root root   /
drwxr-xr-x root root   data
drwxr-x--- sftp partner inbound
-rw-r--r-- sftp partner feed.csv
$ id etl
uid=982(etl) gid=982(etl) groups=982(etl)`),
        steps: [
          'Reproduce the error as the affected account with `sudo -u`, since running as root would hide it.',
          '`namei -l` shows that `inbound` allows group `partner` to enter but gives others nothing.',
          '`etl` is not in `partner`, so the directory blocks it, even though the file is world-readable.',
          'Adding `etl` to `partner` with `usermod -aG partner etl`, then restarting the job so it picks up the new group, fixes it without widening access for everyone.',
        ],
      },
      {
        title: 'A narrow sudo rule',
        goal: 'Let the `support` group restart the `orders` service and check whether it is running, nothing more.',
        code: text(`$ sudo visudo -f /etc/sudoers.d/support
%support ALL=(root) /usr/bin/systemctl restart orders, /usr/bin/systemctl is-active orders
$ sudo -l -U tom
User tom may run the following commands on app02:
    (root) /usr/bin/systemctl restart orders, /usr/bin/systemctl is-active orders`),
        steps: [
          'A drop-in file under `/etc/sudoers.d` keeps local rules separate from the vendor file; `visudo -f` checks its syntax.',
          'Full paths and exact arguments limit the rule. A bare `/usr/bin/systemctl` would allow stopping or editing any service, and wildcards in arguments can match far more than intended.',
          '`sudo -l -U tom` shows what a given member may now run.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using usermod -G when you meant to add a group',
        text: '`-G` sets the complete list of supplementary groups, so every group not named is removed, often including `wheel`. Always combine it with `-a`, and check with `id user` afterwards.',
        wrong: text('$ sudo usermod -G qa tom'),
        right: text('$ sudo usermod -aG qa tom'),
      },
      {
        title: 'Fixing the file when the directory is the problem',
        text: 'People add read or even execute bits to a file when the real block is a parent directory without `x` for them. Check the whole path with `namei -l` before touching modes.',
      },
      {
        title: 'Expecting group bits to apply to the owner',
        text: 'If you own a file, only the owner triplet counts, even when the group triplet is more generous. Give the owner the access directly with `chmod u+w`.',
      },
      {
        title: 'Running services as root or as a person',
        text: 'A service that runs as root turns every bug into a full compromise, and one that runs as an employee’s account breaks when they leave. Create a system account with `useradd --system --shell /sbin/nologin`, give it only its own directories, and set `User=` in the unit. Use `sudo -u account command` to test as it.',
      },
    ],
    docs: [
      doc('chmod(1) manual page', 'https://man7.org/linux/man-pages/man1/chmod.1.html'),
      doc(
        'inode(7): file types and mode bits',
        'https://man7.org/linux/man-pages/man7/inode.7.html',
      ),
      doc('sudoers(5) manual page', 'https://man7.org/linux/man-pages/man5/sudoers.5.html'),
      doc('usermod(8) manual page', 'https://man7.org/linux/man-pages/man8/usermod.8.html'),
      doc(
        'Red Hat Enterprise Linux 9 documentation',
        'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9',
      ),
    ],
  },

  // ---------------------------------------------------------------- Processes, services and logs
  {
    skillId: 'linux-processes-services',
    version: 1,
    versions: VERSIONS,
    summary:
      'What a Linux server is running and why: processes and signals, CPU, memory and load, systemd services and their logs, scheduled jobs, and the environment programs inherit.',
    objectives: [
      'Inspect processes with `ps`, `top` and `pgrep`, and stop them with the right signal.',
      'Interpret exit codes, load average and the `free` output, including page cache.',
      'Write a systemd service unit and manage it with `systemctl`, then read its logs with `journalctl`.',
      'Schedule work with cron or a systemd timer, avoiding the usual environment pitfalls.',
      'Explain how environment variables and resource limits reach a process.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A process is a running program with its own memory, a process ID (PID), a parent (PPID), a user, open files and an environment. Threads are paths of execution inside one process: they share its memory and files but are scheduled on CPUs independently. On RHEL, PID 1 is systemd, which starts services at boot and adopts processes whose parent has exited.',
      },
      {
        kind: 'code',
        caption: 'Looking at processes.',
        code: text(`$ ps aux --sort=-%mem | head -4
USER       PID %CPU %MEM    VSZ   RSS TTY  STAT START   TIME COMMAND
postgres  1822  2.1 18.4 4312000 3021440 ?  Ss   Apr01  41:12 /usr/pgsql-16/bin/postgres -D /var/lib/pgsql/16/data
orders    2650  6.3  9.7 6120448 1590212 ?  Ssl  Apr01 122:40 java -jar /opt/orders/orders.jar
root      1104  0.1  0.3  285000   48120 ?  Ssl  Apr01   3:02 /usr/sbin/NetworkManager --no-daemon
$ pgrep -a -u orders
2650 java -jar /opt/orders/orders.jar`),
      },
      {
        kind: 'paragraph',
        text: '`ps aux` (BSD style) and `ps -ef` (System V style) both list every process; `-ef` shows PPIDs. RSS is the physical memory in use, VSZ the address space reserved, and STAT the state: `R` running, `S` sleeping, `D` waiting on I/O, `T` stopped, `Z` a zombie. `top` refreshes the same data live; press `P` to sort by CPU, `M` by memory, `1` to show each CPU, and `H` for threads.',
      },
      {
        kind: 'paragraph',
        text: 'Most services are managed by systemd as units. A service unit describes how to start a program, as which user, and what to do when it exits. `systemctl` controls units and `journalctl` reads the journal, where systemd collects the standard output and standard error of every service along with kernel and system messages.',
      },
      {
        kind: 'code',
        caption: 'A small service unit in /etc/systemd/system/orders.service.',
        code: text(`[Unit]
Description=Orders service
After=network-online.target postgresql-16.service
Wants=network-online.target

[Service]
Type=simple
User=orders
EnvironmentFile=/etc/orders/orders.env
ExecStart=/usr/bin/java -Xmx2g -jar /opt/orders/orders.jar
Restart=on-failure
RestartSec=5
LimitNOFILE=16384

[Install]
WantedBy=multi-user.target`),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Put local changes to a vendor unit in a drop-in with `systemctl edit name`, which creates `/etc/systemd/system/name.service.d/override.conf` and reloads systemd for you. `systemctl cat name` shows the unit together with its drop-ins.',
      },
    ],
    concepts: [
      {
        term: 'Signals',
        text: 'Signals are short notifications sent with `kill PID`, `kill -SIGNAL PID`, `pkill pattern` or `systemctl kill`. SIGTERM (15, the default) asks for a clean exit, SIGINT (2) is Ctrl+C, SIGHUP (1) is sent when a terminal closes and many daemons treat it as "reload configuration", and SIGKILL (9) ends a process without letting it clean up. Escalate to SIGKILL only after SIGTERM has had time to work.',
      },
      {
        term: 'Exit status',
        text: 'Every command ends with a number in `$?`: 0 means success. Common values are 1 for a general failure, 2 for misuse, 126 for "found but not executable", 127 for "command not found" and 128+N for death by signal N (130 after Ctrl+C, 137 after SIGKILL). `&&` and `||` and `if` all test this number.',
      },
      {
        term: 'Memory and load',
        text: 'In `free -h`, look at `available`, not `free`: memory used for page cache is returned to programs on demand. Real pressure shows as low available memory, growing swap use and, at worst, the kernel’s out-of-memory killer in `journalctl -k`. The load average from `uptime` counts runnable and I/O-waiting tasks over 1, 5 and 15 minutes; compare it with the CPU count from `nproc`.',
      },
      {
        term: 'Jobs and sessions',
        text: 'A trailing `&` starts a command in the background of the current shell; `jobs`, `fg` and `bg` manage it, and Ctrl+Z suspends the foreground job. Background jobs still belong to the terminal session and receive SIGHUP when it ends. For long tasks use `nohup`, `tmux`, or a proper systemd unit.',
      },
      {
        term: 'cron and timers',
        text: 'cron reads per-user tables edited with `crontab -e` (and system files in `/etc/cron.d`). A line is minute, hour, day of month, month, day of week, then the command. Jobs run with a minimal environment and their output is mailed or lost unless redirected. systemd timers pair a `.timer` unit with a `.service` unit, log to the journal, and can catch up on missed runs.',
      },
      {
        term: 'Environment and limits',
        text: 'Each process has environment variables, copied from its parent at start. `export` marks a shell variable for children, and `env` or `printenv` list them. `PATH` decides where commands are found. Resource limits such as open files (`ulimit -n`) are also inherited; for services they come from the unit (`LimitNOFILE=`), not from login configuration.',
      },
    ],
    examples: [
      {
        title: 'A service that will not start',
        goal: 'After a deployment, `orders` fails to start. Find the reason and fix it.',
        code: text(`$ sudo systemctl start orders
$ systemctl status orders --no-pager | head -4
● orders.service - Orders service
     Loaded: loaded (/etc/systemd/system/orders.service; enabled; preset: disabled)
     Active: activating (auto-restart) (Result: exit-code) since Thu 2026-04-02 09:41:10 UTC; 3s ago
    Process: 5120 ExecStart=/usr/bin/java -Xmx2g -jar /opt/orders/orders.jar (code=exited, status=1/FAILURE)
$ journalctl -u orders -b --since "10 min ago" --no-pager | tail -3
Apr 02 09:41:10 app02 java[5120]: Error: Unable to access jarfile /opt/orders/orders.jar
Apr 02 09:41:10 app02 systemd[1]: orders.service: Main process exited, code=exited, status=1/FAILURE
$ ls -l /opt/orders/
-rw-r-----. 1 root root 48213004 Apr  2 09:35 orders-2.7.0.jar`),
        steps: [
          'With `Type=simple`, `systemctl start` returns as soon as the process is launched, so it prints nothing even though the program dies a moment later. `activating (auto-restart)` shows that `Restart=on-failure` keeps retrying, and `status=1/FAILURE` is the program’s own exit code.',
          '`journalctl -u orders -b` gives the full story for this boot, including what the program printed before it exited.',
          'The application itself reports the missing JAR, so systemd started it correctly; the deployment left a versioned file name instead.',
          'The listing reveals a second problem: the JAR is `root:root 640`, so user `orders` could not read it anyway.',
          'Fix both (a symbolic link `orders.jar` pointing at the release, and group `orders` with read access), then `systemctl restart orders` and watch it with `journalctl -u orders -f`.',
        ],
      },
      {
        title: 'Replacing a cron job with a timer',
        goal: 'Run a cleanup script every day at 03:15, logged in the journal, even if the server was off at that time.',
        code: text(`# /etc/systemd/system/purge-exports.service
[Unit]
Description=Purge old exports

[Service]
Type=oneshot
User=orders
ExecStart=/opt/orders/bin/purge-exports --older-than 14d

# /etc/systemd/system/purge-exports.timer
[Unit]
Description=Daily purge of old exports

[Timer]
OnCalendar=*-*-* 03:15:00
Persistent=true

[Install]
WantedBy=timers.target

$ sudo systemctl daemon-reload
$ sudo systemctl enable --now purge-exports.timer
$ systemctl list-timers purge-exports.timer`),
        steps: [
          'The service is `Type=oneshot`: it runs to completion each time and has no `[Install]` section, because the timer starts it.',
          '`OnCalendar=` uses systemd’s calendar syntax; `systemd-analyze calendar "*-*-* 03:15:00"` shows the next times it matches.',
          '`Persistent=true` runs a missed occurrence at the next boot.',
          '`list-timers` shows when it last ran and when it runs next; the script’s output lands in `journalctl -u purge-exports`.',
        ],
      },
      {
        title: 'Stopping a runaway process politely',
        goal: 'A report export is using all CPU and must be stopped without harming other Java processes.',
        code: text(`$ pgrep -af export-report
7781 java -cp /opt/reports/lib/* com.example.ExportReport --month 2026-03
$ kill 7781
$ sleep 10; ps -p 7781 -o pid,stat,cmd
    PID STAT CMD
   7781 R    java -cp /opt/reports/lib/* com.example.ExportReport --month 2026-03
$ kill -KILL 7781`),
        steps: [
          '`pgrep -af` matches the full command line and prints it, so you can confirm the PID before acting.',
          'Plain `kill` sends SIGTERM and gives the program a chance to stop cleanly.',
          'Only when it is still running after a reasonable wait is SIGKILL used.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Forgetting that start is not enable',
        text: '`systemctl start` runs a service until the next reboot, while `enable` only arranges future boots. After a reboot, a service that was started but never enabled is simply not running. Use `systemctl enable --now` and confirm with `systemctl is-enabled`.',
      },
      {
        title: 'Editing a unit file and restarting straight away',
        text: 'systemd works from the unit definitions it loaded earlier. Run `systemctl daemon-reload` after changing a file in `/etc/systemd/system`, or use `systemctl edit`, which reloads for you.',
      },
      {
        title: 'Testing a cron job only from your own shell',
        text: 'A script that works interactively can fail under cron because `PATH`, the working directory, the home directory and variables from your profile are different. Use absolute paths, `cd` explicitly, redirect output to a log, and test with a minimal environment.',
        right: text(`# crontab -e
PATH=/usr/local/bin:/usr/bin:/bin
MAILTO=""
15 3 * * * cd /opt/orders && ./bin/nightly.sh >> /var/log/orders/nightly.log 2>&1`),
      },
      {
        title: 'Reading free memory as available memory',
        text: 'A small number in the `free` column is normal on a busy server. Decide on memory problems from `available`, swap activity (`vmstat 1`) and out-of-memory messages, not from `free`.',
      },
      {
        title: 'Trusting the exit status of a pipeline',
        text: 'A pipeline reports only its last command’s status, so a failing first stage goes unnoticed. Start scripts with `set -euo pipefail` and handle the exceptions deliberately.',
      },
    ],
    docs: [
      doc('systemctl(1) manual page', 'https://man7.org/linux/man-pages/man1/systemctl.1.html'),
      doc(
        'systemd.service(5) manual page',
        'https://man7.org/linux/man-pages/man5/systemd.service.5.html',
      ),
      doc('journalctl(1) manual page', 'https://man7.org/linux/man-pages/man1/journalctl.1.html'),
      doc('crontab(5) manual page', 'https://man7.org/linux/man-pages/man5/crontab.5.html'),
      doc('signal(7) manual page', 'https://man7.org/linux/man-pages/man7/signal.7.html'),
      doc(
        'Red Hat Enterprise Linux 9 documentation',
        'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9',
      ),
    ],
  },
];
