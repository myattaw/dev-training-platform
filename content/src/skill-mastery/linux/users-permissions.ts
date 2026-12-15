import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';
import { plain } from '../helpers';

/*
 * Users, groups and permissions on Red Hat Enterprise Linux 9: account files,
 * `id`, group membership, reading `ls -l` (the trailing `.` marks an SELinux
 * context), `chmod`, `chown`, directory permissions, `umask`, special bits,
 * `sudo` and service accounts. Terminal output is shown as text and reviewed by
 * hand.
 */

export const usersPermissionsFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- Reading ls -l
  ...scenarioFamily(
    'linux-perm-read-listing',
    1,
    'After the type character come three triplets: owner, group, others. Each is read, write, execute.',
    [
      {
        key: 'group-member-access',
        question:
          'bob is a member of the `finance` group but is not `alice`. What can bob do with this file?',
        code: plain('-rw-r-----. 1 alice finance 20480 Feb 11 14:02 budget-2026.xlsx'),
        correct: 'Read it, but not change it',
        wrong: ['Read and change it', 'Nothing at all', 'Run it as a program'],
        why: 'The owner triplet `rw-` belongs to alice, the group triplet `r--` to members of `finance`, and the others triplet `---` to everyone else. bob matches the group, so he gets read only. Execute is not set for anyone, and "nothing" is what a user outside `finance` would get.',
      },
      {
        key: 'symlink-type',
        difficulty: 2,
        question: 'What does the first character of this listing mean?',
        code: plain('lrwxrwxrwx. 1 root root 9 Jan 20 08:15 /usr/bin/python3 -> python3.9'),
        correct:
          'The entry is a symbolic link; its own `rwxrwxrwx` bits are not used, the target’s permissions apply',
        wrong: [
          'The file is locked and cannot be modified',
          'The file is a hard link that is shared by every user',
          'The file is large and has been compressed on disk',
        ],
        why: 'The first character is the file type: `-` regular file, `d` directory, `l` symbolic link (others include `c` and `b` for devices). On Linux a symbolic link always shows `rwxrwxrwx` and access is decided by the file it points to. Hard links are not marked at all: they are regular entries with a link count above 1.',
      },
    ],
  ),

  // ---------------------------------------------------------------- chmod
  ...scenarioFamily(
    'linux-perm-chmod',
    1,
    'In octal, read is 4, write is 2 and execute is 1; add them per triplet (owner, group, others).',
    [
      {
        key: 'octal-640',
        question: 'Which permissions does `chmod 640 payroll.csv` give the file?',
        correct: '`rw-r-----`: owner reads and writes, group reads, others nothing',
        wrong: [
          '`rw-rw-r--`: owner and group read and write, others read',
          '`rwxr-----`: owner reads, writes and executes, group reads',
          '`r--rw----`: owner reads, group reads and writes',
        ],
        why: '6 is 4 + 2 (read and write) for the owner, 4 is read for the group, and 0 is nothing for others. `rw-rw-r--` would be 664, `rwxr-----` would be 740, and `r--rw----` would be 460.',
      },
      {
        key: 'script-not-executable',
        difficulty: 2,
        question: 'Why does the first command fail, and what is the usual fix?',
        code: plain(`[ana@app01 ~]$ ./deploy.sh
-bash: ./deploy.sh: Permission denied
[ana@app01 ~]$ bash deploy.sh
Deploying release 4.2 ...
[ana@app01 ~]$ ls -l deploy.sh
-rw-r--r--. 1 ana ana 812 Mar  2 10:40 deploy.sh`),
        correct:
          'The file has no execute permission; `chmod u+x deploy.sh` lets ana run it directly',
        wrong: [
          'ana is not allowed to read the file; `chmod u+r deploy.sh`',
          'Scripts can only be run by root; use `sudo ./deploy.sh`',
          'The current directory is not in `PATH`; run `deploy.sh` without `./`',
        ],
        why: 'Running `./deploy.sh` asks the kernel to execute the file, which needs the `x` bit. `bash deploy.sh` only needs read permission, because bash reads the script as input; that is why it works. ana can already read the file, `sudo` is not needed for her own script, and dropping `./` would make bash search `PATH` and report `command not found`.',
      },
      {
        key: 'symbolic-change',
        difficulty: 3,
        question:
          'The file is `-rw-r--r--`. What are its permissions after `chmod g+w,o-rwx report.txt`?',
        correct: '`-rw-rw----`',
        wrong: ['`-rw-rw-r--`', '`-rw--w----`', '`----rw----`'],
        why: 'Symbolic mode changes only what it names: `g+w` adds write for the group (giving `rw-`) and `o-rwx` removes everything from others. The owner is untouched. `-rw-rw-r--` forgets the `o-rwx` part, and `g=w` (not `g+w`) would produce `-rw--w----`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Directory permissions
  ...scenarioFamily(
    'linux-perm-directories',
    3,
    'On a directory, `r` lists names, `w` creates, renames and deletes entries, and `x` lets you enter it and reach the files inside.',
    [
      {
        key: 'directory-without-x',
        question:
          'carol is a member of `staff`. Why is she denied, although the file itself is readable by everyone?',
        code: plain(`[carol@app01 ~]$ ls -ld /srv/share /srv/share/notes.txt
drwxr--r--. 2 root staff 24 Mar  4 09:00 /srv/share
-rw-r--r--. 1 root staff 96 Mar  4 09:00 /srv/share/notes.txt
[carol@app01 ~]$ cat /srv/share/notes.txt
cat: /srv/share/notes.txt: Permission denied`),
        correct:
          'The group has `r` but not `x` on `/srv/share`, so carol can list names but not pass through the directory to open a file; it needs `chmod g+x /srv/share`',
        wrong: [
          '`notes.txt` needs the execute bit before `cat` can read it',
          'carol must own `/srv/share` to read files inside it',
          '`cat` needs write permission on the directory to open files',
        ],
        why: 'Opening `/srv/share/notes.txt` requires search (`x`) permission on every directory in the path. With only `r` she could see the names in a listing but not reach the files. Reading a file needs `r` on the file, never `x`; ownership is not required; and write on the directory matters only for creating, renaming or deleting entries.',
      },
      {
        key: 'delete-protected-file',
        difficulty: 4,
        question:
          'dave, a member of `team`, deletes a read-only file owned by root. Why is this allowed?',
        code: plain(`[dave@app01 ~]$ ls -ld /srv/team /srv/team/settings.bak
drwxrwxr-x. 2 root team 48 Mar  5 16:20 /srv/team
-r--r--r--. 1 root root 310 Mar  5 16:18 /srv/team/settings.bak
[dave@app01 ~]$ rm /srv/team/settings.bak
rm: remove write-protected regular file '/srv/team/settings.bak'? y
[dave@app01 ~]$`),
        correct:
          'Deleting removes an entry from the directory, so it needs write and execute on `/srv/team`, which the group has; the file’s own permissions do not matter',
        wrong: [
          'It is not allowed: the prompt appears, but the file stays because it is read-only',
          '`rm` runs as root when a file is owned by root',
          'Read permission on a file is enough to delete it',
        ],
        why: 'A file name lives in its directory, and removing it changes the directory. With `wx` on `/srv/team` any group member may delete any entry, whatever the file’s mode; `rm` only asks for confirmation as a courtesy. To stop users deleting each other’s files in a shared, writable directory, set the sticky bit (`chmod +t`), as on `/tmp`.',
      },
      {
        key: 'parent-directory-blocks',
        difficulty: 4,
        question:
          'A report job runs as the service account `reportsvc` and must read a file from ana’s home directory. Why is it denied, and what does `namei` reveal?',
        code: plain(`$ sudo -u reportsvc cat /home/ana/exports/data.csv
cat: /home/ana/exports/data.csv: Permission denied
$ namei -l /home/ana/exports/data.csv
f: /home/ana/exports/data.csv
dr-xr-xr-x root root /
drwxr-xr-x root root home
drwx------ ana  ana  ana
drwxr-xr-x ana  ana  exports
-rw-r--r-- ana  ana  data.csv`),
        correct:
          '`/home/ana` is `700`, so `reportsvc` cannot traverse it; the file should be delivered to a shared location (or the path opened up with group access) rather than changing the file’s mode',
        wrong: [
          '`data.csv` needs the execute bit for others',
          '`reportsvc` must be the owner of `data.csv` to read it',
          '`exports` needs write permission for others',
        ],
        why: '`namei -l` shows the permissions of every component of a path. Everything is readable except `/home/ana`, which gives others no `x`, so no one but ana and root can reach anything below it. RHEL creates home directories with mode 700 on purpose; a shared directory such as `/srv/exports` with a common group is a cleaner fix than opening a home directory. The file’s own permissions already allow reading.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Users and groups
  ...scenarioFamily(
    'linux-perm-users-groups',
    2,
    'Local accounts are in `/etc/passwd`, groups in `/etc/group`; `id` shows what the current session actually has.',
    [
      {
        key: 'read-id',
        difficulty: 1,
        question: 'Which statement about ana is true?',
        code: plain('uid=1001(ana) gid=1001(ana) groups=1001(ana),10(wheel),1005(finance)'),
        correct: 'Her primary group is `ana`, and she is also a member of `wheel` and `finance`',
        wrong: [
          'Her primary group is `finance`, because it is listed last',
          'She is root, because she is in group 10',
          'She has no supplementary groups',
        ],
        why: '`gid=` shows the primary group, which new files get by default; `groups=` lists every group of the session, primary first. On RHEL, `wheel` grants full `sudo` rights but does not make the account root: root is uid 0.',
      },
      {
        key: 'passwd-fields',
        question: 'What does the last field of this `/etc/passwd` line mean?',
        code: plain('svc_backup:x:991:991:Backup service:/var/lib/backup:/sbin/nologin'),
        correct:
          'The login shell: `/sbin/nologin` refuses interactive logins, as is usual for a service account',
        wrong: [
          'The password: the account has the password `/sbin/nologin`',
          'The home directory, where the account’s files are stored',
          'The program the account is allowed to run with `sudo`',
        ],
        why: 'The fields are name, password placeholder (`x` means the hash is in `/etc/shadow`), UID, primary GID, comment, home directory and shell. Here the home directory is `/var/lib/backup` and the shell is `/sbin/nologin`, which prints a message and exits. `sudo` rights are configured in `/etc/sudoers`, not here.',
      },
      {
        key: 'usermod-without-a',
        difficulty: 3,
        question:
          'After this command ana can use `podman` as intended, but she has lost her `sudo` rights. What went wrong?',
        code: plain(`$ id ana
uid=1001(ana) gid=1001(ana) groups=1001(ana),10(wheel)
$ sudo usermod -G podman ana
$ id ana
uid=1001(ana) gid=1001(ana) groups=1001(ana),1012(podman)`),
        correct:
          '`-G` without `-a` replaces the list of supplementary groups, removing `wheel`; use `usermod -aG podman ana`',
        wrong: [
          '`podman` and `wheel` cannot be combined, so `usermod` removed one',
          '`usermod` changed her primary group to `podman`',
          'Group changes always remove `wheel` until an administrator approves them',
        ],
        why: '`usermod -G` sets the full list of supplementary groups to exactly what you give it. `-a` (append) adds to the existing list instead. Her primary group is still `ana` (`gid=1001`); a group can have any combination of memberships. The fix now is `usermod -aG wheel ana`.',
      },
      {
        key: 'relogin-needed',
        difficulty: 3,
        question:
          'An administrator added ana to `deploy` a minute ago. In her existing SSH session, writing to a `deploy` group directory still fails. Why?',
        code: plain(`[ana@app01 ~]$ grep deploy /etc/group
deploy:x:1020:ana
[ana@app01 ~]$ id
uid=1001(ana) gid=1001(ana) groups=1001(ana),10(wheel)`),
        correct:
          'Group membership is read when a session starts; ana must log out and back in (or start a new shell with `newgrp deploy`)',
        wrong: [
          'The change in `/etc/group` takes effect only after a reboot',
          '`/etc/group` lists ana, so the directory permissions must be wrong',
          'ana must run `passwd` to activate new groups',
        ],
        why: '`/etc/group` already shows the membership, but `id` shows the groups of the running session, which were fixed at login. New processes started from that session inherit the old list. A new login picks up `deploy`; no reboot or password change is needed.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Ownership and umask
  ...scenarioFamily(
    'linux-perm-ownership',
    2,
    '`chown user:group` changes both owner and group; `umask` removes bits from the default 666 for files and 777 for directories.',
    [
      {
        key: 'chown-recursive',
        question:
          'Every file and directory under `/srv/invoicer` should be owned by the user `invoicer` and the group `invoicer`. Which command does that?',
        correct: '`chown -R invoicer:invoicer /srv/invoicer`',
        wrong: [
          '`chmod -R invoicer:invoicer /srv/invoicer`',
          '`chown invoicer /srv/invoicer`',
          '`chgrp -R invoicer /srv/invoicer`',
        ],
        why: '`chown USER:GROUP` sets both owner and group, and `-R` applies it to everything below. `chmod` changes permission bits, not ownership. Without `-R` and a group, only the top directory’s owner changes, and `chgrp` changes only the group.',
      },
      {
        key: 'umask-027',
        difficulty: 3,
        question:
          'A service runs with `umask 027`. What permissions do a file created with `touch` and a directory created with `mkdir` get?',
        correct: 'File `rw-r-----` (640), directory `rwxr-x---` (750)',
        wrong: [
          'File `rwxr-x---` (750), directory `rwxr-x---` (750)',
          'File `rw-r--r--` (644), directory `rwxr-xr-x` (755)',
          'File `----w-rwx` (027), directory `----w-rwx` (027)',
        ],
        why: 'The umask lists bits to remove. Files start from 666 and directories from 777: 666 without 027 gives 640, and 777 without 027 gives 750. Files never get execute from the umask, because their starting mode has none. 644 and 755 are the results of the common default umask 022.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Special bits
  ...scenarioFamily(
    'linux-perm-special-bits',
    3,
    'setuid (4) runs a program as its owner, setgid (2) on a directory makes new files inherit its group, and the sticky bit (1) restricts deletion.',
    [
      {
        key: 'sticky-tmp',
        difficulty: 2,
        question: 'What does the `t` at the end of this listing do?',
        code: plain('drwxrwxrwt. 18 root root 4096 Mar  6 11:02 /tmp'),
        correct:
          'It is the sticky bit: everyone may create files, but only a file’s owner (or the directory owner, or root) may delete or rename it',
        wrong: [
          'It marks a temporary directory that is emptied at every login',
          'It means the directory is mounted from a network drive',
          'It makes every file created inside owned by root',
        ],
        why: 'Without the sticky bit, write and execute on a directory let anyone delete any entry in it. On a world-writable directory such as `/tmp`, that would let users delete each other’s files. The sticky bit (octal 1000, set with `chmod +t`) restricts deletion and renaming to owners. Cleaning `/tmp` is a separate systemd task.',
      },
      {
        key: 'setuid-passwd',
        question:
          'Why can an ordinary user change their own password, although `/etc/shadow` is not writable by them?',
        code: plain(`$ ls -l /usr/bin/passwd /etc/shadow
-rwsr-xr-x. 1 root root 32648 Aug 10  2025 /usr/bin/passwd
----------. 1 root root  1214 Mar  6 09:30 /etc/shadow`),
        correct:
          'The `s` in the owner triplet is the setuid bit: `passwd` runs with the privileges of its owner, root, and itself limits users to their own password',
        wrong: [
          'Every user has write access to `/etc/shadow` through `sudo`',
          'The `s` means the file is a system file that only `passwd` may change',
          'Passwords are actually stored in the user’s home directory',
        ],
        why: 'When a setuid program runs, the process takes the effective user ID of the file’s owner. `passwd` therefore runs as root and can update `/etc/shadow`, and the program checks that you change only your own password. This is why setuid-root programs must be few and carefully written: any bug runs as root.',
      },
      {
        key: 'setgid-shared-directory',
        difficulty: 4,
        question:
          'Members of `analysts` share `/srv/projects`, but files someone creates get their personal group, and colleagues cannot edit them. What setup fixes this for new files?',
        code: plain(`$ ls -ld /srv/projects
drwxrwxr-x. 3 root analysts 4096 Mar  6 10:00 /srv/projects
$ ls -l /srv/projects
-rw-r--r--. 1 maria maria 1840 Mar  6 10:12 forecast.xlsx`),
        correct:
          'Set the setgid bit with `chmod 2775 /srv/projects` so new files inherit the `analysts` group, and give members a umask of 002 so new files are group-writable',
        wrong: [
          '`chmod 777 /srv/projects`, so everyone can write in it',
          '`chmod 1775 /srv/projects`, so new files inherit the directory’s group',
          '`chmod 4775 /srv/projects`, so new files are owned by root',
        ],
        why: 'On a directory, the setgid bit (2000, shown as `s` in the group triplet: `drwxrwsr-x`) makes new entries inherit the directory’s group instead of the creator’s primary group; new subdirectories inherit the bit too. The umask decides whether that group can write. `777` gives every user on the system access and still leaves the wrong group. `1775` sets the sticky bit, and setuid (`4775`) is ignored on directories by Linux. Existing files still need a one-time `chgrp`.',
      },
      {
        key: 'setuid-script-ignored',
        difficulty: 5,
        question:
          'A colleague wants ana to run a backup script as root. After `chown root` and `chmod u+s`, the script still fails when ana runs it. Why, and what is the right approach?',
        code: plain(`$ ls -l /usr/local/bin/backup-db.sh
-rwsr-xr-x. 1 root root 640 Mar  6 12:00 /usr/local/bin/backup-db.sh
[ana@app01 ~]$ /usr/local/bin/backup-db.sh
/usr/local/bin/backup-db.sh: line 4: /var/backups/db.dump: Permission denied`),
        correct:
          'Linux ignores the setuid bit on interpreted scripts, so it runs as ana; grant exactly this script through a `sudo` rule and run it with `sudo`',
        wrong: [
          'The setuid bit needs a reboot before it takes effect',
          'The bit must be set with `chmod 4777` so others can write the script too',
          'ana must also be the owner of the script for setuid to work',
        ],
        why: 'For scripts started through a `#!` line, the kernel ignores setuid, because a setuid script is easy to exploit (environment variables, race conditions). The interpreter therefore runs with ana’s own user ID. A `sudoers` rule for this one command gives controlled, logged elevation. `4777` would let anyone rewrite a script meant to run as root, and setuid takes effect immediately and depends on the owner, not the caller.',
      },
    ],
  ),

  // ---------------------------------------------------------------- sudo
  ...scenarioFamily(
    'linux-perm-sudo',
    2,
    'On RHEL, members of `wheel` get full `sudo` by default; other rules belong in `/etc/sudoers.d`, edited with `visudo`.',
    [
      {
        key: 'wheel-group',
        question:
          'A new administrator needs full `sudo` rights on a RHEL 9 server with the default sudoers configuration. What is the standard way?',
        correct: 'Add the account to `wheel`: `usermod -aG wheel nina`',
        wrong: [
          'Add the account to a group named `sudo`',
          'Change the account’s UID to 0 in `/etc/passwd`',
          'Give the person the root password',
        ],
        why: 'RHEL’s `/etc/sudoers` contains `%wheel ALL=(ALL) ALL`, so `wheel` members may run any command as any user, with every command logged under their own name. The `sudo` group is the Debian and Ubuntu convention and has no rule on RHEL. A second UID 0 account or a shared root password removes accountability.',
      },
      {
        key: 'visudo',
        question: 'Why should sudo rules be edited with `visudo` rather than a plain text editor?',
        correct:
          '`visudo` checks the syntax before saving, so a typo cannot leave the system with a broken sudoers file and nobody able to use `sudo`',
        wrong: [
          '`/etc/sudoers` is a binary file that only `visudo` can read',
          '`visudo` grants the change to every user automatically',
          'Plain editors cannot open files in `/etc`',
        ],
        why: 'A syntax error in `/etc/sudoers` makes `sudo` refuse to run, which can lock administrators out on systems without a root password. `visudo` edits a temporary copy, validates it and offers to fix mistakes. `visudo -f /etc/sudoers.d/ops` does the same for a drop-in file. The file is plain text; what makes `visudo` special is only the check.',
      },
      {
        key: 'narrow-rule',
        difficulty: 4,
        question:
          'Members of the `ops` group should be able to restart `httpd`, and nothing else, as root. Which sudoers rule does that?',
        correct: '`%ops ALL=(root) /usr/bin/systemctl restart httpd`',
        wrong: [
          '`%ops ALL=(ALL) ALL`',
          '`ops ALL=(root) /usr/bin/systemctl restart httpd`',
          '`%ops ALL=(root) NOPASSWD: /usr/bin/systemctl`',
        ],
        why: 'A `%` prefix names a group; without it, `ops` is a user name. The command with its arguments limits the rule to exactly `systemctl restart httpd`. `(ALL) ALL` grants everything, and allowing `/usr/bin/systemctl` with any arguments would let them stop, mask or edit any service, which is effectively root. Least privilege means granting the specific command.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Service accounts
  ...scenarioFamily(
    'linux-perm-service-accounts',
    3,
    'Run each service as its own unprivileged account with no login shell, owning only what it must write.',
    [
      {
        key: 'create-system-account',
        question:
          'A new internal service, `ledgerd`, is being installed. Which account should it run as?',
        correct:
          'A dedicated system account created with `useradd --system --shell /sbin/nologin ledgerd`, owning only the directories the service writes to',
        wrong: [
          'root, so it never runs into permission errors',
          'The personal account of the developer who installed it',
          'A shared `apps` account used by every service on the server',
        ],
        why: 'A separate, unprivileged account limits the damage if the service is compromised to what that account can reach, and makes its files and processes easy to identify. `--system` picks a UID from the system range and `/sbin/nologin` prevents interactive logins. Running as root gives an attacker the whole server, and personal or shared accounts tie services to people or to each other.',
      },
      {
        key: 'run-as-nologin',
        question:
          'You need to check whether `ledgerd` can read its configuration, as that account. Which command is the right one?',
        code: plain(`$ sudo su - ledgerd
This account is currently not available.`),
        correct: '`sudo -u ledgerd cat /etc/ledgerd/ledgerd.conf`',
        wrong: [
          '`sudo usermod -s /bin/bash ledgerd`, then log in as ledgerd',
          '`sudo passwd ledgerd`, then `ssh ledgerd@localhost`',
          '`sudo cat /etc/ledgerd/ledgerd.conf`',
        ],
        why: '`su -` starts the account’s login shell, `/sbin/nologin`, which prints that message and exits. `sudo -u ledgerd` runs a single command with that account’s identity without needing a shell. Giving the account a shell or a password weakens it, and plain `sudo cat` runs as root, which can read the file whatever its permissions, so it proves nothing.',
      },
    ],
  ),

  ...selectFamily(
    'linux-perm-least-privilege',
    4,
    'Each permission should be the smallest one that lets the service do its job.',
    [
      {
        key: 'least-privilege-select',
        question:
          'The `invoicer` service reads `/etc/invoicer/config.yml` (which contains a database password) and writes to `/var/lib/invoicer`. Which settings follow the principle of least privilege?',
        right: [
          'The service runs as a dedicated `invoicer` account with `/sbin/nologin` as its shell',
          '`config.yml` is owned by `root:invoicer` with mode `640`',
          '`/var/lib/invoicer` is owned by `invoicer:invoicer` with mode `750`',
        ],
        wrong: [
          '`/var/lib/invoicer` has mode `777` so the service can always write',
          '`invoicer` is added to `wheel` so it can restart itself',
        ],
        why: 'The service can read its configuration through the group but not modify it, other users cannot read the password, and only the service account can write its data. Mode `777` lets every user on the server tamper with the data, and `wheel` membership would give the service full root access through `sudo`. Restarts are systemd’s job, for example with `Restart=on-failure`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Edge cases
  ...scenarioFamily(
    'linux-perm-edge-cases',
    5,
    'The kernel picks one triplet: owner if you own the file, otherwise group if you are in it, otherwise others.',
    [
      {
        key: 'owner-triplet-only',
        question:
          'ana owns the file and is also a member of `devs`, whose triplet allows writing. Why can she not write to it?',
        code: plain(`[ana@app01 ~]$ id
uid=1001(ana) gid=1001(ana) groups=1001(ana),1030(devs)
[ana@app01 ~]$ ls -l notes.md
-r--rw-r--. 1 ana devs 220 Mar  6 15:00 notes.md
[ana@app01 ~]$ echo "todo" >> notes.md
-bash: notes.md: Permission denied`),
        correct:
          'Because she is the owner, only the owner triplet `r--` applies; the group bits are never consulted for her',
        wrong: [
          'Group permissions apply only to users whose primary group is `devs`',
          'Appending with `>>` needs execute permission',
          'The trailing dot in the listing makes the file read-only',
        ],
        why: 'Linux does not combine triplets. It checks owner first, and if you own the file those bits decide, even when the group or others triplet is more generous. As the owner, ana can simply `chmod u+w notes.md`. Supplementary groups count just like the primary group, appending needs only write, and the dot only shows that the file has an SELinux context.',
      },
      {
        key: 'capital-x',
        question:
          'A tree has directories and plain data files, plus a few scripts that are already executable. What does `chmod -R u=rwX,g=rX,o= /srv/reports` do?',
        correct:
          'Directories and the already executable scripts get `rwxr-x---`; plain data files get `rw-r-----`',
        wrong: [
          'Every file and directory gets `rwxr-x---`',
          'Every file and directory gets `rw-r-----`, which locks everyone out of the directories',
          'Only files named with a capital X are changed',
        ],
        why: 'A capital `X` adds execute only to directories and to files that already have execute for someone. That is exactly the usual intent: directories stay traversable and scripts stay runnable, without making data files executable as `-R 750` would. `o=` with nothing after it removes all permissions for others.',
      },
    ],
  ),
];
