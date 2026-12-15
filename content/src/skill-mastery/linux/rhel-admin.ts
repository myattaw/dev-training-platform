import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';
import { plain } from '../helpers';

/*
 * RHEL administration: packages (dnf, rpm, repositories, application streams),
 * kernel updates, LVM and XFS, /etc/fstab, firewalld, SELinux and SSH hardening.
 * Nothing runs: terminal output and configuration are shown as text and the
 * answer keys are reviewed by hand against RHEL 9.
 */

export const rhelAdminFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- Packages
  ...scenarioFamily(
    'linux-rhel-packages',
    2,
    'Ask whether the tool looks at installed packages only (the RPM database) or at the repositories too.',
    [
      {
        key: 'provides-missing-command',
        difficulty: 1,
        question:
          'A runbook tells you to run `semanage`, but the shell answers `semanage: command not found`. Which command tells you which package to install?',
        correct: "`dnf provides '*/semanage'`",
        wrong: [
          '`rpm -qf /usr/sbin/semanage`',
          '`rpm -qa | grep semanage`',
          '`dnf list installed semanage`',
        ],
        why: '`dnf provides` searches the repository metadata for packages that contain a file, so it finds packages that are not installed yet (here `policycoreutils-python-utils`). `rpm -qf` and `rpm -qa` only query the local RPM database of installed packages, and `dnf list installed` only lists what is already installed, so none of them can name a package you do not have.',
      },
      {
        key: 'owner-of-file',
        question:
          'Someone changed `/etc/chrony.conf` and you want to know which installed package owns the file, so you can compare it with the packaged version. Which command answers that?',
        correct: '`rpm -qf /etc/chrony.conf`',
        wrong: [
          '`rpm -ql /etc/chrony.conf`',
          '`rpm -qi /etc/chrony.conf`',
          '`rpm -qa chrony.conf`',
        ],
        why: '`-f` means "the package owning this file", so `rpm -qf /etc/chrony.conf` prints `chrony-...`. `-ql` lists the files of a package and `-qi` shows information about a package; both expect a package name and report that a package called `/etc/chrony.conf` is not installed. `rpm -qa chrony.conf` matches package names against the pattern and prints nothing. After finding the owner, `rpm -V chrony` shows which of its files were modified.',
      },
      {
        key: 'not-registered',
        question:
          'On a freshly installed RHEL 9 virtual machine, `dnf install tmux` fails with the output below. What is the right fix?',
        code: plain(`Updating Subscription Management repositories.
Unable to read consumer identity

This system is not registered with an entitlement server. You can use subscription-manager to register.

Error: There are no enabled repositories in "/etc/yum.repos.d", "/etc/yum/repos.d", "/etc/distro.repos.d".`),
        correct:
          'Register the system with `subscription-manager register` (with your organization and activation key or account), then check the enabled repositories with `dnf repolist`',
        wrong: [
          'Run `dnf clean all` to rebuild the cache, then retry the install',
          'Download the `tmux` RPM from a third-party mirror and install it with `rpm -i --nodeps`',
          'Set `gpgcheck=0` in `/etc/dnf/dnf.conf`',
        ],
        why: 'RHEL content comes from Red Hat repositories (BaseOS and AppStream) that are only available to a registered system. Registering enables them, and `dnf repolist` should then list them. Cleaning the cache does not create repositories, disabling GPG checks only weakens security, and random RPMs installed with `--nodeps` bypass dependency checks and updates.',
      },
      {
        key: 'module-stream',
        difficulty: 3,
        question:
          'A team needs Node.js 20 on RHEL 9, only from Red Hat repositories. `dnf module list nodejs` shows the streams below. What installs Node.js 20?',
        code: plain(`Red Hat Enterprise Linux 9 for x86_64 - AppStream (RPMs)
Name    Stream  Profiles                                 Summary
nodejs  18      common [d], development, minimal, s2i    Javascript runtime
nodejs  20      common [d], development, minimal, s2i    Javascript runtime
nodejs  22      common [d], development, minimal, s2i    Javascript runtime

Hint: [d]efault, [e]nabled, [x]disabled, [i]nstalled`),
        correct:
          '`dnf module install nodejs:20` (or `dnf module enable nodejs:20` followed by `dnf install nodejs`)',
        wrong: [
          '`dnf install nodejs-20`',
          '`dnf install nodejs --releasever=20`',
          '`dnf update nodejs` with no other options',
        ],
        why: "In RHEL 9 AppStream, alternative versions of some components are application streams packaged as modules. Enabling the `nodejs:20` stream makes `dnf` install that stream's packages; `dnf module install nodejs:20` enables it and installs the default profile in one step. There is no package named `nodejs-20`, `--releasever` selects the RHEL release, not a component version, and a plain `dnf update` stays on whatever version is installed or enabled.",
      },
      {
        key: 'undo-vs-rollback',
        difficulty: 5,
        question:
          'Transaction 42 upgraded the PHP packages and broke an application; afterwards transaction 43 installed `vim-enhanced`, which must stay. Which command reverts only the PHP upgrade?',
        code: plain(`# dnf history list
ID | Command line              | Date and time    | Action(s) | Altered
---------------------------------------------------------------------
43 | install vim-enhanced      | 2026-12-02 10:14 | Install   |    2
42 | update php*               | 2026-12-01 22:05 | Upgrade   |   11
41 | install -y httpd php      | 2026-11-20 09:30 | Install   |   18`),
        correct: '`dnf history undo 42`',
        wrong: ['`dnf history rollback 42`', '`dnf history redo 42`', '`dnf remove php`'],
        why: '`dnf history undo 42` performs the opposite of transaction 42 alone: it downgrades the eleven upgraded packages (the older versions must still be available in a repository). `rollback 42` returns the system to the state right after 42 by undoing every later transaction, so it would remove `vim-enhanced` and keep the broken PHP. `redo` repeats the upgrade, and `dnf remove php` removes PHP instead of restoring the working version.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Kernel and reboots
  ...scenarioFamily(
    'linux-rhel-kernel-updates',
    2,
    'Installing a package changes files on disk; already running programs, including the kernel, keep using what they loaded.',
    [
      {
        key: 'needs-restarting',
        question:
          'After a monthly `dnf update` that included a new kernel and `glibc`, which command tells you whether the server needs a reboot?',
        correct: '`dnf needs-restarting -r`',
        wrong: ['`dnf check-update`', '`systemctl daemon-reload`', '`uptime`'],
        why: '`dnf needs-restarting -r` compares what is running with what was updated since boot and reports "Reboot is required" when core packages such as the kernel or `glibc` changed (its exit code is 1 in that case, which scripts can test). `dnf check-update` lists updates not yet installed, `systemctl daemon-reload` reloads unit files, and `uptime` only says how long the system has been up.',
      },
      {
        key: 'old-kernel-running',
        difficulty: 3,
        question:
          'A security advisory is fixed in kernel `5.14.0-503.11.1.el9_5`. On a server you patched last night you see the output below. Is the server protected?',
        code: plain(`$ rpm -q kernel
kernel-5.14.0-427.13.1.el9_4.x86_64
kernel-5.14.0-503.11.1.el9_5.x86_64
$ uname -r
5.14.0-427.13.1.el9_4.x86_64`),
        correct:
          'No: the fixed kernel is installed, but the system is still running the old one until it reboots into the new kernel',
        wrong: [
          'Yes: `dnf` replaced the kernel in memory when it installed the new package',
          'Yes: `rpm -q kernel` lists the fixed version, so it is in use',
          'No: the old kernel package must first be removed with `rpm -e` before the new one can work',
        ],
        why: '`uname -r` shows the running kernel; `rpm -q kernel` shows the kernels installed on disk (RHEL keeps several so you can boot an older one if the new one fails). A new kernel only takes effect after a reboot (or, for selected fixes, a live patch with `kpatch`). The old package does not need to be removed: the boot loader defaults to the newest kernel.',
      },
    ],
  ),

  // ---------------------------------------------------------------- LVM and XFS
  ...scenarioFamily(
    'linux-rhel-lvm',
    3,
    'Separate the layers: physical volume, volume group, logical volume, then the file system on top. Each layer has its own size.',
    [
      {
        key: 'extend-with-fs',
        question:
          '`/var/lib/app` is 95% full. Using the output below, which single command gives it 10 GiB more space while it stays mounted?',
        code: plain(`$ df -hT /var/lib/app
Filesystem                  Type  Size  Used Avail Use% Mounted on
/dev/mapper/vg_data-lv_app  xfs    40G   38G  2.0G  95% /var/lib/app
$ vgs vg_data
  VG      #PV #LV #SN Attr   VSize    VFree
  vg_data   2   3   0 wz--n- <200.00g 24.00g`),
        correct: '`lvextend -r -L +10G /dev/vg_data/lv_app`',
        wrong: [
          '`lvextend -L +10G /dev/vg_data/lv_app`',
          '`resize2fs /dev/vg_data/lv_app 50G`',
          '`mkfs.xfs -f /dev/vg_data/lv_app` after extending the volume',
        ],
        why: 'The volume group has 24 GiB free, so the logical volume can grow. `-r` (`--resizefs`) grows the file system in the same step, which for XFS means running `xfs_growfs` while mounted. Without `-r` the logical volume is bigger but `df` still shows 40G until you grow the file system yourself. `resize2fs` is for ext2/3/4, not XFS, and `mkfs.xfs` creates a new, empty file system, destroying the data.',
      },
      {
        key: 'xfs-cannot-shrink',
        difficulty: 4,
        question:
          'A 200 GiB XFS logical volume `vg_data/lv_archive` uses only 60 GiB, and you are asked to shrink it to 100 GiB to free space for another volume. What is the correct approach?',
        correct:
          'XFS cannot be shrunk: back up the data, create a new 100 GiB logical volume with a new XFS file system, restore the data, and remove the old volume (or add a new disk to the volume group instead)',
        wrong: [
          'Run `lvreduce -r -L 100G /dev/vg_data/lv_archive`, which shrinks the file system first and then the volume',
          'Run `xfs_growfs` with a smaller size, then `lvreduce -L 100G`',
          'Run `lvreduce -L 100G` and then `xfs_repair` to fix the file system to the new size',
        ],
        why: 'XFS, the default file system on RHEL, can grow online but has no shrink operation. `lvreduce -r` refuses because the file system cannot be reduced, and `xfs_growfs` only grows. Reducing the logical volume under a file system that still believes it is 200 GiB cuts off data, and `xfs_repair` cannot bring it back. The real options are backup, recreate and restore, or adding capacity to the volume group.',
      },
      {
        key: 'add-disk',
        difficulty: 4,
        question:
          'A new 100 GiB disk `/dev/sdd` was attached. The volume group `vg_data` has no free space left and `lv_app` (XFS) must grow by 80 GiB. Which sequence is correct?',
        correct:
          '`pvcreate /dev/sdd`, then `vgextend vg_data /dev/sdd`, then `lvextend -r -L +80G /dev/vg_data/lv_app`',
        wrong: [
          '`lvextend -r -L +80G /dev/vg_data/lv_app /dev/sdd` with nothing before it',
          '`mkfs.xfs /dev/sdd`, then `vgextend vg_data /dev/sdd`, then `xfs_growfs /var/lib/app`',
          '`vgcreate vg_data /dev/sdd`, then `lvextend -r -L +80G /dev/vg_data/lv_app`',
        ],
        why: 'Space flows up the layers: the disk becomes a physical volume (`pvcreate`), the physical volume joins the volume group (`vgextend`), and then the logical volume and its file system grow (`lvextend -r`). A disk that is not in the group cannot be used by its volumes; a file system created directly on the disk is not LVM storage at all; and `vgcreate` would try to create a second group with the same name instead of extending the existing one.',
      },
    ],
  ),

  // ---------------------------------------------------------------- fstab
  ...scenarioFamily(
    'linux-rhel-fstab',
    2,
    'Think about what happens at the next boot, when nobody is at the console to fix a mount.',
    [
      {
        key: 'mount-by-uuid',
        question:
          'Why does RHEL prefer `UUID=...` (or LVM `/dev/mapper/...` names) over `/dev/sdb1` in `/etc/fstab`?',
        correct:
          'Kernel names such as `/dev/sdb` depend on detection order and can change when disks are added or removed; a UUID identifies the same file system on every boot',
        wrong: [
          'A UUID mount is faster because the kernel skips the file system check',
          'Only UUIDs can be used for XFS file systems',
          'UUIDs encrypt the file system, while device names mount it unencrypted',
        ],
        why: "Disks are named in the order they are detected, so adding a disk or a different controller order can turn yesterday's `/dev/sdb` into `/dev/sdc`, mounting the wrong file system or none. `blkid` or `lsblk -f` shows the UUID stored in the file system itself. A UUID has nothing to do with speed, file system type or encryption.",
      },
      {
        key: 'verify-before-reboot',
        difficulty: 3,
        question:
          'You added a line for a new file system to `/etc/fstab` on a remote server. What should you do before the next reboot?',
        correct:
          'Run `systemctl daemon-reload`, then `mount -a` (and `findmnt --verify`) to mount everything listed and see any error now, while you still have a working session',
        wrong: [
          'Reboot right away, because `/etc/fstab` is only read during boot',
          'Run `df -h`, which validates every line in `/etc/fstab`',
          'Run `cat /etc/fstab` to confirm the line was saved',
        ],
        why: 'A typo in `/etc/fstab` can stop the next boot in emergency mode, which on a remote server means console access. `mount -a` tries every entry not yet mounted and reports errors immediately; `findmnt --verify` checks the file for problems; `systemctl daemon-reload` regenerates the mount units systemd builds from the file. `df` only shows file systems that are already mounted, and reading the file back proves nothing about whether it works.',
      },
      {
        key: 'nofail',
        difficulty: 4,
        question:
          'After a SAN disk used for backups was decommissioned, the server rebooted into emergency mode. The journal and the `fstab` line are below. What is the right fix?',
        code: plain(`systemd[1]: dev-disk-by\\x2duuid-6b1f...device: Job dev-disk-by\\x2duuid-6b1f...device/start timed out.
systemd[1]: Timed out waiting for device /dev/disk/by-uuid/6b1f0c2e-7a4d-4c55-9a52-0f3d1e8b2a71.
systemd[1]: Dependency failed for /backup.
systemd[1]: Dependency failed for Local File Systems.

# /etc/fstab
UUID=6b1f0c2e-7a4d-4c55-9a52-0f3d1e8b2a71  /backup  xfs  defaults  0 0`),
        correct:
          'Remove or comment out the line for the missing disk; for file systems the server can boot without, add `nofail` so a missing device no longer blocks the boot',
        wrong: [
          'Change the last field from `0` to `2` so the file system is checked at boot',
          'Change the type from `xfs` to `auto`, so the kernel detects the file system',
          'Replace `UUID=` with `/dev/sdb1`, because device names never time out',
        ],
        why: 'Every `fstab` entry is required for `local-fs.target` by default, so a device that never appears makes the boot wait, then fail into emergency mode. Removing the stale entry fixes this boot; `nofail` makes a non-essential mount (backups, removable or network storage) optional. The fsck field and the type do not help when the device does not exist, and a device name fails in the same way.',
      },
    ],
  ),

  // ---------------------------------------------------------------- firewalld
  ...scenarioFamily(
    'linux-rhel-firewalld',
    2,
    'firewalld has a runtime configuration (active now) and a permanent configuration (loaded at start and on reload); rules belong to zones.',
    [
      {
        key: 'open-web',
        difficulty: 1,
        question:
          'A new web server must accept HTTP and HTTPS. Which commands open them the firewalld way and keep them after a reboot?',
        correct:
          '`firewall-cmd --permanent --add-service=http --add-service=https`, then `firewall-cmd --reload`',
        wrong: [
          '`systemctl stop firewalld`, then `systemctl disable firewalld`',
          '`setenforce 0`',
          '`iptables -A INPUT -p tcp --dport 443 -j ACCEPT`',
        ],
        why: 'firewalld ships service definitions for common protocols (`http` is 80/tcp, `https` is 443/tcp). `--permanent` writes the change to the saved configuration and `--reload` applies it now. Stopping the firewall exposes every listening port, `setenforce 0` changes SELinux, not the firewall, and a hand-written `iptables` rule bypasses firewalld and is lost when it reloads.',
      },
      {
        key: 'lost-after-reboot',
        question:
          'An admin ran `firewall-cmd --add-port=8443/tcp`, and the application was reachable. After a reboot it is blocked again. Why?',
        correct:
          'Without `--permanent` the change only affected the runtime configuration, which is rebuilt from the permanent configuration at boot',
        wrong: [
          'firewalld resets all ports every night unless the port is listed in `/etc/services`',
          'Ports above 1024 are blocked automatically at boot by SELinux',
          'The command opened the port for IPv6 only',
        ],
        why: '`firewall-cmd` without `--permanent` changes only what is active now. At boot or `--reload`, firewalld loads the permanent configuration, where the port was never added. Either repeat the command with `--permanent` and reload, or save the current runtime state with `firewall-cmd --runtime-to-permanent`.',
      },
      {
        key: 'permanent-not-active',
        difficulty: 3,
        question:
          'An admin ran `firewall-cmd --permanent --add-port=9100/tcp`, which printed `success`, yet the metrics port is still blocked and `firewall-cmd --list-ports` prints nothing. What is missing?',
        correct:
          '`firewall-cmd --reload`: permanent changes are saved but are not applied to the running firewall until a reload or restart',
        wrong: [
          '`systemctl restart node_exporter`, because the service must re-register its port with firewalld',
          '`firewall-cmd --permanent --add-port=9100/udp`, because firewalld needs both protocols',
          'Nothing: `--list-ports` only shows ports opened in the last minute',
        ],
        why: '`--permanent` edits the saved configuration only, and `--list-ports` without `--permanent` shows the runtime configuration, which has not changed. `firewall-cmd --reload` loads the permanent configuration into the runtime one (`firewall-cmd --permanent --list-ports` would already show the port). Services do not register with firewalld, and a TCP port does not need its UDP twin.',
      },
      {
        key: 'wrong-zone',
        difficulty: 4,
        question:
          'Monitoring traffic arrives on `ens224`. The admin opened the port as shown, reloaded, and it is still blocked on that interface. What is wrong?',
        code: plain(`# firewall-cmd --get-default-zone
public
# firewall-cmd --get-active-zones
internal
  interfaces: ens224
public
  interfaces: ens192
# firewall-cmd --permanent --add-port=9100/tcp
success
# firewall-cmd --reload
success`),
        correct:
          'Without `--zone`, the port was added to the default zone `public`; it must be added to `internal`, the zone of `ens224`, with `--zone=internal`',
        wrong: [
          'The reload discarded the permanent change; the command must be repeated without `--permanent`',
          'An interface can only be in the default zone, so `ens224` ignores all rules',
          'firewalld only filters `ens192`, so the block on `ens224` must come from SELinux',
        ],
        why: "firewalld applies a zone's rules to traffic arriving on that zone's interfaces (or from its sources). Commands without `--zone` act on the default zone, here `public`, which only owns `ens192`. `firewall-cmd --permanent --zone=internal --add-port=9100/tcp` and a reload fix it; check with `firewall-cmd --zone=internal --list-all`.",
      },
    ],
  ),

  // ---------------------------------------------------------------- SELinux
  ...scenarioFamily(
    'linux-rhel-selinux',
    3,
    'SELinux decisions depend on labels (contexts) and booleans. Find which label or rule the denial is about, and fix that permanently.',
    [
      {
        key: 'setenforce-temporary',
        difficulty: 1,
        question:
          'During troubleshooting someone ran `setenforce 0`, and `getenforce` now prints `Permissive`. What does this mean?',
        correct:
          'SELinux still checks and logs denials but no longer blocks anything, and the change lasts only until the next reboot',
        wrong: [
          'SELinux is disabled permanently and its policy has been unloaded',
          'SELinux blocks everything until `setenforce 1` is run',
          'SELinux is enforcing, but no longer writes denials to the audit log',
        ],
        why: 'Permissive mode logs what would have been denied without enforcing it, which is useful to collect all denials during diagnosis. `setenforce` changes only the running mode; the boot mode is `SELINUX=` in `/etc/selinux/config`. Leaving a production server permissive removes a security layer, so switch back with `setenforce 1` once the cause is found.',
      },
      {
        key: 'moved-files',
        question:
          'A page was written in `/root`, then moved with `mv` to `/var/www/html`. Apache returns 403 Forbidden for it, although it serves the other pages. What is the fix?',
        code: plain(`$ ls -lZ /var/www/html
-rw-r--r--. 1 root root unconfined_u:object_r:admin_home_t:s0          pricing.html
-rw-r--r--. 1 root root system_u:object_r:httpd_sys_content_t:s0      index.html`),
        correct: '`restorecon -Rv /var/www/html`',
        wrong: [
          '`chmod 777 /var/www/html/pricing.html`',
          '`chown apache:apache /var/www/html/pricing.html`',
          'Set `SELINUX=permissive` in `/etc/selinux/config` and reboot',
        ],
        why: "`mv` keeps a file's SELinux label, so the page kept `admin_home_t`, which `httpd_t` may not read; copying would have given it the directory's label. The Unix permissions are already readable by everyone, so `chmod` and `chown` change nothing that matters. `restorecon` resets labels to the policy's defaults for the path, `httpd_sys_content_t`, and SELinux stays enforcing.",
      },
      {
        key: 'boolean',
        question:
          'A PHP application under Apache cannot reach its PostgreSQL server on another host. `ausearch -m AVC -ts recent` shows the denial below. What is the right fix?',
        code: plain(
          `type=AVC msg=audit(1765790401.338:4412): avc:  denied  { name_connect } for  pid=3188 comm="php-fpm" dest=5432 scontext=system_u:system_r:httpd_t:s0 tcontext=system_u:object_r:postgresql_port_t:s0 tclass=tcp_socket permissive=0`,
        ),
        correct: '`setsebool -P httpd_can_network_connect_db on`',
        wrong: [
          '`setsebool httpd_can_network_connect_db on`',
          '`semanage port -a -t http_port_t -p tcp 5432`',
          '`firewall-cmd --permanent --add-service=postgresql` on the web server',
        ],
        why: "Outgoing connections from web server processes to database ports are controlled by the `httpd_can_network_connect_db` boolean, off by default. `-P` makes the change persistent; without it the boolean reverts at the next reboot. Port 5432 is already correctly labeled `postgresql_port_t`, and relabeling it as an HTTP port is wrong. The web server's firewall filters incoming traffic, not this outgoing connection.",
      },
      {
        key: 'custom-directory',
        difficulty: 4,
        question:
          'Apache must serve files from a new directory `/srv/portal`. `restorecon -Rv /srv/portal` ran without output, and the files are still labeled `var_t`, so Apache is denied. What is the persistent fix?',
        correct:
          "`semanage fcontext -a -t httpd_sys_content_t '/srv/portal(/.*)?'`, then `restorecon -Rv /srv/portal`",
        wrong: [
          '`chcon -R -t httpd_sys_content_t /srv/portal` and nothing else',
          'Run `restorecon -Rv /srv/portal` again with `-F` to force the label',
          '`setsebool -P httpd_read_user_content on`',
        ],
        why: "`restorecon` applies the policy's default label for a path, and the default for a new directory under `/srv` is `var_t`, so it had nothing to change. `semanage fcontext -a` adds a local rule saying what the path should be labeled, and `restorecon` then applies it. `chcon` changes the labels now, but the next relabel or `restorecon` reverts them. The `httpd_read_user_content` boolean is about user home directories.",
      },
      {
        key: 'nonstandard-port',
        difficulty: 4,
        question:
          'Apache is configured with `Listen 8095` and fails to start. `semanage port -l | grep 8095` prints nothing, and the audit log shows the denial below. Which command fixes it without weakening SELinux?',
        code: plain(
          `type=AVC msg=audit(1765801122.914:518): avc:  denied  { name_bind } for  pid=2741 comm="httpd" src=8095 scontext=system_u:system_r:httpd_t:s0 tcontext=system_u:object_r:unreserved_port_t:s0 tclass=tcp_socket permissive=0`,
        ),
        correct: '`semanage port -a -t http_port_t -p tcp 8095`',
        wrong: [
          '`firewall-cmd --permanent --add-port=8095/tcp && firewall-cmd --reload`',
          '`setsebool -P httpd_can_network_connect on`',
          '`restorecon -v /usr/sbin/httpd`',
        ],
        why: "`name_bind` means the process tried to listen on a port whose label (`unreserved_port_t`) its domain may not bind to. Labeling 8095 as `http_port_t` allows `httpd_t` to bind it. The firewall is still needed for remote clients, but it does not stop a process from binding, and `httpd_can_network_connect` governs outgoing connections. The binary's label is not part of the denial.",
      },
      {
        key: 'read-avc',
        difficulty: 5,
        question:
          'Apache fails to start after a configuration change. Which reading of the denial below is correct, and what is the right fix?',
        code: plain(
          `type=AVC msg=audit(1765812004.120:731): avc:  denied  { read } for  pid=5520 comm="httpd" name="tls-tuning.conf" dev="dm-0" ino=268512 scontext=system_u:system_r:httpd_t:s0 tcontext=unconfined_u:object_r:admin_home_t:s0 tclass=file permissive=0`,
        ),
        correct:
          'SELinux (enforcing) denied the `httpd_t` process read access to `tls-tuning.conf` because the file is labeled `admin_home_t`, typical of a file created in `/root` and moved; restoring its default label with `restorecon` fixes it',
        wrong: [
          "The file's Unix permissions deny the `apache` user read access, so `chmod o+r tls-tuning.conf` fixes it",
          'SELinux is in permissive mode, so the denial is only a warning and the failure has another cause',
          'Generate a module with `audit2allow -M` that lets `httpd_t` read `admin_home_t` files, and load it with `semodule -i`',
        ],
        why: 'An AVC record is an SELinux decision, not a Unix permission check. `scontext` is the process (`httpd_t`), `tcontext` the file label (`admin_home_t`), `tclass` the object type, and `permissive=0` means it was enforced. The label is the problem, so restore it. An `audit2allow` module would let the web server read anything in admin home directories: use it only when the policy truly lacks a rule, never to paper over a wrong label.',
      },
    ],
  ),
  ...selectFamily(
    'linux-rhel-selinux-durable',
    4,
    'A label set by `chcon`, a mode set by `setenforce` and a boolean set without `-P` each lose to something: a reboot or a relabel.',
    [
      {
        key: 'survives-relabel',
        question:
          'Which of these changes survive both a reboot and a full file system relabel (`touch /.autorelabel` and reboot)?',
        right: [
          "`semanage fcontext -a -t httpd_sys_content_t '/srv/portal(/.*)?'` followed by `restorecon -Rv /srv/portal`",
          '`setsebool -P httpd_can_network_connect_db on`',
          '`semanage port -a -t postgresql_port_t -p tcp 5544`',
        ],
        wrong: [
          '`chcon -R -t httpd_sys_content_t /srv/portal`',
          '`setenforce 0`',
          '`setsebool httpd_can_sendmail on`',
        ],
        why: 'Rules added with `semanage` (file contexts and port labels) and booleans set with `-P` are stored in the policy, so they survive reboots, and a relabel applies the custom file context rule. `chcon` writes a label that the next relabel replaces with the policy default, `setenforce` changes only the running mode, and `setsebool` without `-P` lasts until the next reboot.',
      },
    ],
  ),

  // ---------------------------------------------------------------- SSH
  ...selectFamily(
    'linux-rhel-ssh-hardening',
    3,
    'Hardening reduces who and what can log in, without locking out the administrators who need access.',
    [
      {
        key: 'sshd-settings',
        question:
          'You are hardening SSH on a RHEL 9 server. Administrators already log in with SSH keys and use `sudo`. Which settings are sound hardening steps?',
        right: [
          '`PermitRootLogin no`, so nobody logs in directly as root',
          '`PasswordAuthentication no`, now that key logins are verified to work',
          '`AllowGroups sshadmins`, so only members of an approved group can log in',
        ],
        wrong: [
          '`PermitEmptyPasswords yes`, so service accounts without passwords can log in',
          '`chmod 777 ~/.ssh` for each administrator, so `sshd` can always read the keys',
          'Copy one shared private key to every administrator, so access can be revoked in one place',
        ],
        why: "Disabling root logins forces named accounts plus `sudo` (an audit trail), disabling passwords removes password guessing once keys work, and `AllowGroups` limits who may log in at all. Empty passwords open the server to anyone, `sshd` rejects keys when `~/.ssh` is writable by others, and a shared key makes it impossible to tell users apart or revoke one person's access.",
      },
    ],
  ),
  ...scenarioFamily(
    'linux-rhel-ssh-config',
    5,
    'On RHEL 9, `sshd_config` includes `/etc/ssh/sshd_config.d/*.conf` near its top, and for most keywords sshd uses the first value it reads.',
    [
      {
        key: 'drop-in-wins',
        question:
          'On a RHEL 9 cloud image, the admin appended `PasswordAuthentication no` to the end of `/etc/ssh/sshd_config` and restarted `sshd`, yet password logins still work. Why, and what is the fix?',
        code: plain(`# grep -n -e Include -e PasswordAuthentication /etc/ssh/sshd_config
16:Include /etc/ssh/sshd_config.d/*.conf
142:PasswordAuthentication no
# cat /etc/ssh/sshd_config.d/50-cloud-init.conf
PasswordAuthentication yes
# sshd -T | grep -i passwordauthentication
passwordauthentication yes`),
        correct:
          'The drop-in is read first through the `Include` on line 16, and sshd keeps the first value; set the option in the drop-in (or in a file that sorts earlier, such as `01-hardening.conf`), then check with `sshd -t` and `sshd -T` before reloading',
        wrong: [
          'sshd uses the last value it reads, so the restart did not happen; restart again',
          '`PasswordAuthentication` is ignored in `sshd_config` on RHEL 9 and can only be set with `authselect`',
          'The `.conf` files in `sshd_config.d` are only read when the main file has no matching keyword',
        ],
        why: "For most keywords `sshd` uses the first value it obtains. The `Include` near the top of RHEL 9's `sshd_config` reads `sshd_config.d/*.conf` in lexical order before the rest of the file, so `50-cloud-init.conf` wins over line 142. `sshd -T` prints the effective configuration, which is how you confirm a change; `sshd -t` checks the syntax before you reload and risk locking yourself out.",
      },
    ],
  ),

  // ---------------------------------------------------------------- Time and host name
  ...scenarioFamily(
    'linux-rhel-time-host',
    2,
    'Prefer the RHEL tools that change the configuration (`hostnamectl`, `chronyd`) over commands that only change the running value.',
    [
      {
        key: 'hostname',
        difficulty: 1,
        question:
          'A new server must be named `db07.corp.example.com`, and the name must survive reboots. Which command does that?',
        correct: '`hostnamectl set-hostname db07.corp.example.com`',
        wrong: [
          '`hostname db07.corp.example.com`',
          'Add `db07.corp.example.com` to `/etc/hosts`',
          '`echo db07.corp.example.com > /proc/sys/kernel/hostname`',
        ],
        why: "`hostnamectl set-hostname` sets the running host name and writes it to `/etc/hostname`, so it persists. `hostname` and writing to `/proc` change only the running value, which is lost at reboot. `/etc/hosts` maps names to addresses for resolution; it does not set the machine's name.",
      },
      {
        key: 'clock-skew',
        question:
          'Kerberos logins and TLS checks fail on a server whose clock is four minutes off. `timedatectl` shows the output below. What is the right fix on RHEL 9?',
        code: plain(`               Local time: Mon 2026-12-14 09:21:47 UTC
           Universal time: Mon 2026-12-14 09:21:47 UTC
                 RTC time: Mon 2026-12-14 09:17:35
                Time zone: UTC (UTC, +0000)
System clock synchronized: no
              NTP service: inactive`),
        correct:
          'Enable and start `chronyd` (`systemctl enable --now chronyd`), make sure `/etc/chrony.conf` points at reachable time sources, and check with `chronyc sources` and `chronyc tracking`',
        wrong: [
          'Install the `ntp` package and enable `ntpd`, the RHEL 9 time service',
          'Set the time by hand with `date -s` every morning',
          'Change the time zone with `timedatectl set-timezone`, since the clock is in UTC',
        ],
        why: 'RHEL uses chrony for time synchronization; `ntpd` is no longer shipped in RHEL 8 and 9. "NTP service: inactive" means `chronyd` is not running, so the clock drifts. Setting the time by hand drifts again, and the time zone only changes how the time is displayed, not whether it is correct.',
      },
    ],
  ),
];
