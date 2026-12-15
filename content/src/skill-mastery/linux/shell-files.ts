import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';
import { plain } from '../helpers';

/*
 * Shell and files on Red Hat Enterprise Linux 9 with bash 5: paths and the file
 * system hierarchy, everyday file commands, quoting and globs, redirection and
 * pipes, grep, find, text pipelines, links, disk usage and archives. There is no
 * shell runner, so terminal sessions are shown as text and reviewed by hand.
 */

export const shellFilesFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- Paths and the FHS
  ...scenarioFamily(
    'linux-sh-paths',
    1,
    'A path that starts with `/` is absolute; anything else is resolved from the current directory, and `..` means the parent.',
    [
      {
        key: 'relative-parent',
        question: 'Where does this session end up?',
        code: plain(`[dana@app01 ~]$ cd /home/dana/projects/billing
[dana@app01 billing]$ cd ../reports
[dana@app01 reports]$ pwd`),
        correct: '`/home/dana/projects/reports`',
        wrong: ['`/home/dana/reports`', '`/reports`', '`/home/dana/projects/billing/reports`'],
        why: '`../reports` is a relative path: `..` goes up one level from `/home/dana/projects/billing` to `/home/dana/projects`, then `reports` is entered from there. `/home/dana/reports` would need `../../reports`; `/reports` would need an absolute path; and `billing/reports` would be `cd reports` without the `..`.',
      },
      {
        key: 'fhs-etc',
        question:
          'On a RHEL 9 server you need to change the system-wide configuration of the SSH daemon. In which top-level directory do such configuration files live?',
        correct: '`/etc` (here `/etc/ssh/sshd_config`)',
        wrong: [
          '`/usr/bin`, next to the programs',
          '`/var/log`, next to the log files',
          '`/tmp`, which every user can write to',
        ],
        why: 'The Filesystem Hierarchy Standard puts host-specific configuration in `/etc`. `/usr/bin` holds executables installed by packages, `/var/log` holds logs, and `/tmp` is scratch space that may be cleaned automatically, so nothing there is permanent configuration.',
      },
      {
        key: 'fhs-var',
        difficulty: 2,
        question:
          'Monitoring reports that the root file system of a server grew by 30 GB in a week. The programs and configuration have not changed. Which directory is the first place to look for data that grows on its own?',
        correct: '`/var`, which holds logs, spool files, caches and application state',
        wrong: [
          '`/etc`, because configuration files grow with every boot',
          '`/usr`, because installed programs grow as they run',
          '`/boot`, because the kernel writes its logs there',
        ],
        why: '`/var` is for variable data: `/var/log`, `/var/spool`, `/var/cache`, `/var/lib` (databases, containers). That is where unexpected growth usually comes from. `/etc` and `/usr` change only when someone edits files or installs packages, and `/boot` holds kernels and boot loader files; kernel messages go to the journal, not `/boot`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Everyday commands
  ...scenarioFamily(
    'linux-sh-everyday',
    1,
    'Read the error message: it usually names the option or the file that is missing.',
    [
      {
        key: 'copy-directory',
        question: 'How do you copy the whole directory as intended?',
        code: plain(`[ana@app01 ~]$ cp /etc/invoicer /tmp/invoicer-backup
cp: -r not specified; omitting directory '/etc/invoicer'`),
        correct: '`cp -r /etc/invoicer /tmp/invoicer-backup`',
        wrong: [
          '`cp /etc/invoicer/ /tmp/invoicer-backup`',
          '`mv /etc/invoicer /tmp/invoicer-backup`',
          '`cp -f /etc/invoicer /tmp/invoicer-backup`',
        ],
        why: '`cp` copies only files unless you ask for a recursive copy with `-r` (or `-a`, which also keeps ownership, permissions and timestamps). A trailing slash does not make the copy recursive, `-f` only forces overwriting, and `mv` would move the live configuration away instead of copying it.',
      },
      {
        key: 'follow-log',
        question:
          'You want to watch new lines appear in `/var/log/invoicer/server.log` while you reproduce a bug. Which command does that?',
        correct: '`tail -f /var/log/invoicer/server.log`',
        wrong: [
          '`head -n 50 /var/log/invoicer/server.log`',
          '`cat /var/log/invoicer/server.log | sort`',
          '`wc -l /var/log/invoicer/server.log`',
        ],
        why: '`tail -f` prints the last lines and then keeps the file open, printing each new line as it is written; press Ctrl+C to stop. `head` shows the first lines and exits, `cat | sort` prints a sorted copy once, and `wc -l` only counts lines.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Quoting
  ...scenarioFamily(
    'linux-sh-quoting',
    2,
    'Single quotes keep everything literal; double quotes still expand variables but keep spaces inside one argument.',
    [
      {
        key: 'single-quotes',
        question: 'What does the last command print?',
        code: plain(`$ count=12
$ echo 'Total: $count files'`),
        correct: '`Total: $count files`',
        wrong: ['`Total: 12 files`', '`Total:  files`', '`Total: count files`'],
        why: 'Inside single quotes bash performs no expansion at all, so `$count` is printed literally. With double quotes, `"Total: $count files"`, the variable would be expanded and the output would be `Total: 12 files`. An empty value would only appear for an unset variable in double quotes.',
      },
      {
        key: 'spaces-in-variable',
        difficulty: 3,
        question: 'A cleanup script fails on one file. What is the fix?',
        code: plain(`$ file="Quarterly Report.pdf"
$ rm $file
rm: cannot remove 'Quarterly': No such file or directory
rm: cannot remove 'Report.pdf': No such file or directory`),
        correct: 'Quote the variable: `rm "$file"`',
        wrong: [
          "Use single quotes: `rm '$file'`",
          'Escape the variable: `rm \\$file`',
          'Add the force flag: `rm -f $file`',
        ],
        why: 'An unquoted variable is split on whitespace after expansion, so `rm` received two arguments. Double quotes expand the variable but keep the result as one argument. Single quotes or `\\$` stop the expansion entirely, so `rm` would look for a file literally named `$file`; `-f` only hides the error. Quoting every variable expansion is a good default in scripts.',
      },
      {
        key: 'tilde-in-quotes',
        difficulty: 3,
        question: 'The directory exists, yet the command fails. Why?',
        code: plain(`[ana@app01 tmp]$ ls -d /home/ana/backups
/home/ana/backups
[ana@app01 tmp]$ ls "~/backups"
ls: cannot access '~/backups': No such file or directory`),
        correct:
          'The shell does not expand `~` inside quotes, so `ls` looked for a directory literally named `~` in `/tmp`; use `~/backups` unquoted or `"$HOME/backups"`',
        wrong: [
          '`ls` cannot list directories in a home directory when run from `/tmp`',
          'The tilde means the root user’s home directory, `/root`, when quoted',
          '`ls` needs the `-d` option for every directory argument',
        ],
        why: 'Tilde expansion happens only when `~` is unquoted at the start of a word. The error message shows the literal `~/backups`, the clue that it was not expanded. `$HOME` is a variable, so it does expand inside double quotes and also keeps paths with spaces safe. The current directory and `-d` have nothing to do with it.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Globs
  ...selectFamily(
    'linux-sh-globs',
    2,
    'In a glob, `?` matches one character and `[0-9]` matches one character from the set; matching is case-sensitive.',
    [
      {
        key: 'digit-class',
        question:
          'The directory contains `data_1.csv`, `data_7.csv`, `data_10.csv`, `data_a.csv` and `Data_2.csv`. Which files does `ls data_[0-9].csv` list?',
        right: ['`data_1.csv`', '`data_7.csv`'],
        wrong: ['`data_10.csv`', '`data_a.csv`', '`Data_2.csv`'],
        why: 'The shell expands the glob before `ls` runs. `[0-9]` matches exactly one character in that range, so `data_10.csv` (two digits) does not match. `a` is not a digit, and file names are case-sensitive on Linux, so `Data_2.csv` does not match `data_`. Globs are not regular expressions: there, `[0-9]` is also one character, but `*` and `.` mean different things.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Redirection and pipes
  ...scenarioFamily(
    'linux-sh-redirection',
    2,
    'File descriptor 1 is standard output, 2 is standard error. Redirections are applied left to right, and a pipe carries only standard output.',
    [
      {
        key: 'discard-errors',
        question: 'What does `2>/dev/null` do in this command?',
        code: plain(`$ find / -name invoicer.yml 2>/dev/null
/etc/invoicer/invoicer.yml`),
        correct:
          'Sends error messages, such as the many `Permission denied` lines, to `/dev/null` so only the results are shown',
        wrong: [
          'Hides the results and shows only the error messages',
          'Runs `find` with elevated privileges so no directory is denied',
          'Writes the results to a file named `2` in the current directory',
        ],
        why: '`2>` redirects file descriptor 2, standard error, and `/dev/null` discards whatever is written to it. The matches go to standard output and still reach the terminal. Redirection changes where output goes, never the permissions of the command; `> 2` with a space would be the form that creates a file named `2`.',
      },
      {
        key: 'append-not-overwrite',
        difficulty: 1,
        question:
          'A nightly job runs `echo "$(date) backup done" > /var/log/backup-runs.log`, but the log only ever contains one line. What is wrong?',
        correct: '`>` truncates the file each time; `>>` appends to it',
        wrong: [
          '`echo` can only write one line per file',
          '`$(date)` must be written as `$date`',
          'Log files in `/var/log` are rotated after every write',
        ],
        why: '`> file` opens the file for writing and empties it first; `>> file` opens it for appending. `echo` can be used any number of times on the same file, `$(date)` is correct command substitution (`$date` would be an unset variable), and log rotation runs on a schedule, not after each write.',
      },
      {
        key: 'pipe-misses-stderr',
        difficulty: 3,
        question:
          'The build prints compiler errors to standard error. Why does this pipeline show nothing, and what is the fix?',
        code: plain(`$ ./build.sh | grep -i error
build.sh: error: missing header config.h
$ ./build.sh | grep -ic error
0`),
        correct:
          'A pipe carries only standard output, so the errors bypass `grep` and go straight to the terminal; use `./build.sh 2>&1 | grep -i error`',
        wrong: [
          '`grep -i` ignores lines that start with a file name; use `grep -E` instead',
          'The pipe runs `grep` before the build finishes; add `sleep` before `grep`',
          'Errors are written only to `/var/log/messages`; search that file instead',
        ],
        why: 'The error line on the screen did not come through `grep`: it went to the terminal on standard error, which is why the count is 0. `2>&1` before the pipe merges standard error into standard output so `grep` sees both. Both commands of a pipeline run at the same time and `grep` reads until the build closes its output, so timing is not the issue.',
      },
      {
        key: 'redirection-order',
        difficulty: 4,
        question:
          'This command is supposed to send all output of an import to `import.log`, but error messages still appear on the terminal. Why?',
        code: plain('$ ./import.sh 2>&1 > import.log'),
        correct:
          'Redirections apply left to right: `2>&1` points standard error at the terminal (where standard output points at that moment), and only then is standard output moved to the file; write `./import.sh > import.log 2>&1`',
        wrong: [
          '`2>&1` sends standard output to standard error, so the log file stays empty',
          '`import.log` is created only after the command ends, so early errors are lost',
          'Bash ignores `2>&1` unless it is the last word of the command line',
        ],
        why: '`2>&1` means "make descriptor 2 a copy of where descriptor 1 points now". At that moment 1 is still the terminal, so standard error stays on the terminal; afterwards `> import.log` moves only standard output. Reversing the order first points 1 at the file and then copies that to 2. Bash also accepts `&> import.log` for the same result. The file is created before the command starts, and `2>&1` is not ignored: here it was simply applied too early.',
      },
      {
        key: 'sudo-redirect',
        difficulty: 4,
        question:
          'An administrator with full `sudo` rights runs the command below. Why does it fail, and what works instead?',
        code: plain(`[ana@app01 ~]$ sudo echo "10.0.4.21 db01" >> /etc/hosts
-bash: /etc/hosts: Permission denied`),
        correct:
          'The redirection is performed by ana’s own shell before `sudo` runs; use `echo "10.0.4.21 db01" | sudo tee -a /etc/hosts`',
        wrong: [
          '`echo` is a shell builtin that `sudo` refuses to run; use `/usr/bin/echo` instead',
          '`>>` is not allowed on files in `/etc`; use `>` instead',
          'ana must run `sudo -i` first because `sudo` does not apply to `/etc`',
        ],
        why: 'Only `echo` runs as root; the `>> /etc/hosts` is opened by ana’s unprivileged shell, which cannot write the file. `tee -a` appends its input to a file, and because `tee` itself runs under `sudo` it can open `/etc/hosts`. Using `/usr/bin/echo` or `>` changes nothing about who opens the file. A root shell from `sudo -i` would work, but the claim that `sudo` does not apply to `/etc` is false.',
      },
    ],
  ),

  // ---------------------------------------------------------------- grep
  ...scenarioFamily(
    'linux-sh-grep',
    2,
    '`-i` ignores case, `-v` inverts the match, `-c` counts matching lines, `-r` searches directories, `-E` enables extended regular expressions.',
    [
      {
        key: 'count-non-debug',
        question: 'How many lines of `app.log` are not DEBUG lines? Which command answers that?',
        correct: '`grep -vc DEBUG app.log`',
        wrong: [
          '`grep -c DEBUG app.log`',
          '`grep -v DEBUG app.log | head`',
          '`grep -ic DEBUG app.log`',
        ],
        why: '`-v` selects lines that do not match and `-c` prints the number of selected lines, so together they count the non-DEBUG lines. `grep -c DEBUG` counts the DEBUG lines, `-ic` counts them ignoring case, and piping to `head` shows only the first ten lines instead of a count.',
      },
      {
        key: 'recursive-search',
        question:
          'Which command finds every configuration file under `/opt/invoicer/config` that mentions `jdbc:oracle`, in any letter case?',
        correct: '`grep -ri "jdbc:oracle" /opt/invoicer/config`',
        wrong: [
          '`grep -i "jdbc:oracle" /opt/invoicer/config`',
          '`find /opt/invoicer/config -name "jdbc:oracle"`',
          '`grep -rv "jdbc:oracle" /opt/invoicer/config`',
        ],
        why: '`-r` makes `grep` read every file below the directory and `-i` ignores case. Without `-r`, `grep` reports `Is a directory` and searches nothing. `find -name` matches file names, not contents, and `-v` would print every line that does not mention the string.',
      },
      {
        key: 'alternation',
        difficulty: 3,
        question: 'Which command prints the lines of `app.log` that contain `ERROR` or `FATAL`?',
        correct: '`grep -E "ERROR|FATAL" app.log`',
        wrong: [
          '`grep "ERROR|FATAL" app.log`',
          '`grep ERROR FATAL app.log`',
          '`grep -v "ERROR|FATAL" app.log`',
        ],
        why: 'In extended regular expressions (`-E`, also available as `egrep`) the `|` means "or". Without `-E`, `grep` uses basic regular expressions, where `|` is an ordinary character, so it searches for the literal text `ERROR|FATAL` (GNU grep accepts `\\|` there). `grep ERROR FATAL app.log` treats `FATAL` as a file name, and `-v` would invert the match.',
      },
    ],
  ),

  // ---------------------------------------------------------------- find
  ...scenarioFamily(
    'linux-sh-find',
    3,
    '`find` tests are combined left to right: `-name` takes a glob (quote it), `-type f` or `d`, `-mtime +N` means more than N days ago.',
    [
      {
        key: 'older-than',
        question:
          'Which command deletes the `.log` files under `/var/log/invoicer` that were last modified more than 30 days ago?',
        correct: '`find /var/log/invoicer -type f -name "*.log" -mtime +30 -delete`',
        wrong: [
          '`find /var/log/invoicer -type f -name "*.log" -mtime -30 -delete`',
          '`find /var/log/invoicer -type f -name "*.log" -mmin +30 -delete`',
          '`find /var/log/invoicer -type f -name "*.log" -size +30 -delete`',
        ],
        why: '`-mtime` counts in whole days: `+30` means more than 30 days ago, `-30` means within the last 30 days (exactly the files to keep). `-mmin` counts minutes, so `-mmin +30` would delete anything older than half an hour, and `-size +30` tests size, not age. Run the command with `-print` instead of `-delete` first to see what it would remove.',
      },
      {
        key: 'large-files',
        question:
          'Which command lists the regular files under `/home` that are larger than 500 MB?',
        correct: '`find /home -type f -size +500M`',
        wrong: ['`find /home -type f -size -500M`', '`du -sh /home`', '`ls -lS /home`'],
        why: 'In `find`, `-size +500M` means more than 500 mebibytes and `-size -500M` means less. `du -sh /home` prints one total for the whole tree, and `ls -lS` sorts only the entries directly inside `/home` (the home directories themselves), not the files below them.',
      },
      {
        key: 'unquoted-name',
        difficulty: 4,
        question: 'Why does this `find` fail in this directory, but works in an empty one?',
        code: plain(`[ana@app01 notes]$ ls
monday.txt  tuesday.txt
[ana@app01 notes]$ find /srv/docs -name *.txt
find: paths must precede expression: 'tuesday.txt'`),
        correct:
          'The shell expanded the unquoted `*.txt` to the local file names before `find` ran; quote the pattern: `-name "*.txt"`',
        wrong: [
          '`find` does not accept wildcards in `-name`; use `-regex` instead',
          '`find` must be run from inside `/srv/docs`',
          'Two matching files in the current directory confuse `find`, so they must be renamed',
        ],
        why: 'Unquoted globs are expanded by the shell, so `find` received `-name monday.txt tuesday.txt`, and the second name looks like a misplaced path. In an empty directory bash leaves an unmatched glob as is, which is why it seemed to work there. Quoted, the pattern reaches `find`, which does its own wildcard matching against each name.',
      },
      {
        key: 'directories-only',
        difficulty: 4,
        question:
          'A web content tree needs every directory set to `755` without touching the files, which must stay `644`. Which command does that?',
        correct: '`find /srv/site -type d -exec chmod 755 {} +`',
        wrong: [
          '`chmod -R 755 /srv/site`',
          '`find /srv/site -type f -exec chmod 755 {} +`',
          '`find /srv/site -name d -exec chmod 755 {} +`',
        ],
        why: '`-type d` selects directories, and `-exec ... {} +` runs `chmod` with the found paths in place of `{}`, batching many paths per call (`\\;` would run it once per path). `chmod -R 755` would also make every file executable, `-type f` selects the files instead, and `-name d` looks for entries literally named `d`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Text pipelines
  ...scenarioFamily(
    'linux-sh-pipelines',
    4,
    '`uniq` only collapses duplicate lines that are next to each other.',
    [
      {
        key: 'uniq-needs-sort',
        question:
          'The goal is the five client IP addresses with the most requests. Why does the same address appear several times with small counts?',
        code: plain(`$ cut -d' ' -f1 access.log | uniq -c | sort -rn | head -5
     41 10.8.0.14
     37 10.8.0.22
     35 10.8.0.14
     30 10.8.0.9
     28 10.8.0.14`),
        correct:
          "`uniq -c` counts only runs of adjacent identical lines; add `sort` before it: `cut -d' ' -f1 access.log | sort | uniq -c | sort -rn | head -5`",
        wrong: [
          '`cut` splits on tabs by default, so each count belongs to a different column',
          '`sort -rn` sorts as text, so equal addresses are not grouped',
          '`head -5` runs before `uniq` finishes and cuts the counts short',
        ],
        why: "`uniq` compares each line only with the line before it, so an address that appears in several separate runs is counted per run. Sorting first puts identical addresses next to each other, then `uniq -c` produces one total each, and `sort -rn` orders the totals numerically, largest first. `-d' '` already sets the delimiter to a space, and `head` simply takes the first five lines of the final output.",
      },
    ],
  ),

  // ---------------------------------------------------------------- Links
  ...scenarioFamily(
    'linux-sh-links',
    3,
    'A hard link is another name for the same inode; a symbolic link is a small file that stores a path.',
    [
      {
        key: 'hard-link-survives',
        question: 'What happens to `copy.csv`?',
        code: plain(`$ ln results.csv copy.csv
$ ls -li results.csv copy.csv
1835012 -rw-r--r--. 2 ana ana 52114 Mar  3 09:12 copy.csv
1835012 -rw-r--r--. 2 ana ana 52114 Mar  3 09:12 results.csv
$ rm results.csv`),
        correct:
          'It still contains the data: both names pointed to the same inode, and the data is freed only when the last name is removed',
        wrong: [
          'It becomes a broken link that prints `No such file or directory`',
          'It is deleted too, because hard links are removed together',
          'It turns into an empty file of 0 bytes',
        ],
        why: '`ln` without `-s` creates a hard link: the same inode number (1835012) and a link count of 2 show two names for one file. `rm` removes one name and decrements the count to 1; the contents remain reachable as `copy.csv`. A broken, dangling link is what happens to a symbolic link when its target is removed.',
      },
      {
        key: 'directory-hard-link',
        difficulty: 4,
        question:
          'An administrator wants `/home/ana/archive` to point at `/data/archive/2025`, which is on a different file system. What happens, and what should be used?',
        code: plain(`$ ln /data/archive/2025 /home/ana/archive
ln: /data/archive/2025: hard link not allowed for directory`),
        correct:
          'Hard links to directories are not allowed (and hard links cannot cross file systems anyway); use a symbolic link: `ln -s /data/archive/2025 /home/ana/archive`',
        wrong: [
          'Run the same command with `sudo`, since only root may create hard links',
          'Use `ln -f` to force the hard link',
          'Copy the directory with `cp -l`, which creates a symbolic link',
        ],
        why: 'A hard link is a second directory entry for an inode in the same file system, and Linux forbids them for directories to keep the tree free of loops. A symbolic link stores a path, so it can point at a directory on any file system. Root faces the same rule, `-f` only replaces an existing destination, and `cp -l` creates hard links to files, not symbolic links.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Disk usage
  ...scenarioFamily(
    'linux-sh-disk',
    2,
    '`df` reports space per mounted file system; `du` adds up the sizes of the files it can see.',
    [
      {
        key: 'df-vs-du',
        question: 'Which command shows how full each mounted file system is?',
        correct: '`df -h`',
        wrong: ['`du -sh /`', '`free -h`', '`ls -lh /`'],
        why: '`df` asks each mounted file system for its size, used and available space; `-h` prints human-readable units. `du` walks a directory tree and adds up file sizes, which is slow on `/` and says nothing about other file systems. `free` reports memory, and `ls -lh /` lists the entries of the root directory.',
      },
      {
        key: 'deleted-open-file',
        difficulty: 5,
        question:
          'Yesterday someone deleted a 15 GB log file of the running `invoicer` service to free space. Today `df` and `du` disagree. What explains it, and what frees the space?',
        code: plain(`$ df -h /var
Filesystem             Size  Used Avail Use% Mounted on
/dev/mapper/rhel-var    20G   19G  1.0G  95% /var
$ sudo du -sh /var
3.9G    /var
$ sudo lsof +L1 | grep invoicer
java  2211 invoicer  5w  REG  253,3  15728640000  0  1179 /var/log/invoicer/app.log (deleted)`),
        correct:
          'The service still has the deleted file open, so its blocks are not freed until the process closes it; restarting `invoicer` releases the space',
        wrong: [
          '`du` skips files in `/var/log`, so it underreports; nothing needs to be done',
          '`df` shows cached figures; running `sync` will update them',
          'The file system is corrupted and must be repaired with `fsck`',
        ],
        why: '`rm` only removes the name. The inode and its blocks stay allocated while any process holds the file open, and `lsof +L1` lists such open files with a link count of 0. `du` cannot see a file without a name, while `df` still counts its blocks. Restarting the service closes the file (truncating it through `/proc/2211/fd/5` also works). Next time, truncate an open log or use log rotation instead of deleting it.',
      },
      {
        key: 'out-of-inodes',
        difficulty: 5,
        question:
          'Writes fail with `No space left on device`, yet `df -h` shows plenty of free space. What is the cause?',
        code: plain(`$ touch /srv/app/sessions/test
touch: cannot touch '/srv/app/sessions/test': No space left on device
$ df -h /srv
Filesystem       Size  Used Avail Use% Mounted on
/dev/sdb1         50G   21G   30G  42% /srv
$ df -i /srv
Filesystem       Inodes   IUsed IFree IUse% Mounted on
/dev/sdb1       3276800 3276800     0  100% /srv`),
        correct:
          'The file system has run out of inodes: millions of small files used them all, so no new file can be created even though blocks are free',
        wrong: [
          'The disk is full but `df -h` rounds the numbers; delete a few large files',
          'The user has exceeded a mount option limiting files per directory',
          '`touch` needs write permission on the parent directory, so this is a permissions error',
        ],
        why: 'Every file needs an inode, and file systems such as ext4 have a fixed number of them. `df -i` shows 100% inode use, typical of a directory full of tiny session or cache files. Deleting large files frees blocks, not inodes; the fix is to remove the many small files (and stop whatever creates them). A permission problem would say `Permission denied`, not `No space left on device`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Archives and scripts
  ...scenarioFamily(
    'linux-sh-archives',
    2,
    'tar: `c` creates, `x` extracts, `t` lists, `z` uses gzip, `f` names the archive file.',
    [
      {
        key: 'list-tarball',
        question: 'Which command lists the contents of `site-backup.tar.gz` without extracting it?',
        correct: '`tar -tzf site-backup.tar.gz`',
        wrong: [
          '`tar -xzf site-backup.tar.gz`',
          '`tar -czf site-backup.tar.gz`',
          '`gzip site-backup.tar.gz`',
        ],
        why: '`-t` lists the members of an archive, `-z` decompresses with gzip and `-f` names the archive. `-x` would extract the files into the current directory, and `-c` would create a new archive, overwriting this one. `gzip` on an already compressed file would compress it again.',
      },
      {
        key: 'gzip-replaces',
        difficulty: 3,
        question: 'Where did `report.csv` go?',
        code: plain(`$ ls
report.csv
$ gzip report.csv
$ ls
report.csv.gz`),
        correct:
          '`gzip` compresses in place and removes the original by default; `gunzip report.csv.gz` restores it, and `gzip -k` keeps the original next time',
        wrong: [
          'It was moved to the trash and can be restored from `~/.local/share/Trash`',
          '`gzip` failed and deleted the file; the `.gz` file is empty',
          'It is hidden, and `ls -a` would show it',
        ],
        why: 'Unlike `tar`, which writes a new archive and leaves the input alone, `gzip FILE` replaces the file with `FILE.gz`, keeping its name, permissions and timestamps inside. Command-line tools never use a desktop trash. `-k` (keep) leaves the original in place, and `gunzip` or `gzip -d` reverses the compression.',
      },
      {
        key: 'unset-variable-rm',
        difficulty: 5,
        question:
          'A cleanup script contains the line below. One day the variable is misspelled where it is set, so `STAGING_DIR` is unset when this line runs as root. What happens, and what is the safest fix?',
        code: plain('rm -rf "$STAGING_DIR"/*'),
        correct:
          'The path expands to `/*` and deletes the contents of the root file system; write `"${STAGING_DIR:?}"/*` (or start the script with `set -u`) so the script stops on an unset variable',
        wrong: [
          'Nothing happens, because `rm` refuses to run with an empty argument',
          '`rm` deletes only the current directory, because an empty path means `.`',
          'Nothing happens, because the quotes make the argument the literal text `$STAGING_DIR/*`',
        ],
        why: 'An unset variable expands to an empty string, so the argument becomes `/*`, which the shell expands to `/bin`, `/etc`, `/home` and so on. The built-in `--preserve-root` protection only refuses `/` itself, not `/*`. `${STAGING_DIR:?}` aborts with an error when the variable is unset or empty, and `set -u` makes any unset variable an error. Double quotes still expand variables; they only prevent word splitting.',
      },
    ],
  ),
];
