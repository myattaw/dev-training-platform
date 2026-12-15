import type { TrackSource } from '@pracstack/content-model';
import { odbcFamilies } from './odbc';
import { processesServicesFamilies } from './processes-services';
import { rhelAdminFamilies } from './rhel-admin';
import { rhelDatabaseFamilies } from './rhel-database';
import { shellFilesFamilies } from './shell-files';
import { usersPermissionsFamilies } from './users-permissions';

/**
 * Linux and Red Hat Enterprise Linux. PracStack has no shell sandbox, so every
 * question is a scenario around a realistic artifact (terminal output, `ls -l`
 * listings, unit files, `odbc.ini`, SELinux denials) shown as text; answer keys
 * are reviewed by hand and every option is unambiguously right or wrong. Commands
 * and paths follow RHEL 9 (and RHEL 10 where they agree).
 */
export const linuxTrack: TrackSource = {
  id: 'linux',
  name: 'Linux and RHEL',
  category: 'enterprise',
  description:
    'Scenario-based practice for Linux with a Red Hat Enterprise Linux focus: the shell and the file system, users and permissions, processes, services and logs, RHEL administration (packages, storage, firewalld and SELinux), running database servers on RHEL, and connecting applications to databases through ODBC. You read terminal output and configuration files and decide what they mean; nothing runs on a real server.',
  topics: [
    {
      id: 'linux-command-line',
      name: 'Command line and files',
      description: 'Work in the shell, find your way around the file system, and control access.',
      skills: [
        {
          id: 'linux-shell-files',
          name: 'Shell and files',
          description:
            'Paths and the file system hierarchy, listing, copying and moving files, globs and quoting, pipes and redirection, `grep`, `find`, `sort`, `head`/`tail`, links and disk usage.',
          questions: shellFilesFamilies,
        },
        {
          id: 'linux-users-permissions',
          prerequisites: ['linux-shell-files'],
          name: 'Users, groups and permissions',
          description:
            'Users and groups, reading `ls -l`, `chmod` in symbolic and octal form, `chown`, directory permissions, `umask`, setgid directories and the sticky bit, `sudo` and service accounts.',
          questions: usersPermissionsFamilies,
        },
      ],
    },
    {
      id: 'linux-system-administration',
      name: 'Processes and system administration',
      description:
        'Understand what the operating system is running, and administer a Red Hat Enterprise Linux server.',
      skills: [
        {
          id: 'linux-processes-services',
          prerequisites: ['linux-shell-files'],
          name: 'Processes, services and logs',
          description:
            'Processes, signals and exit codes, `ps` and `top`, memory and load, systemd units and `systemctl`, `journalctl`, scheduling with cron and systemd timers, and environment variables.',
          questions: processesServicesFamilies,
        },
        {
          id: 'linux-rhel-admin',
          prerequisites: ['linux-users-permissions', 'linux-processes-services'],
          name: 'RHEL administration',
          description:
            'Packages with `dnf` and `rpm`, repositories and subscriptions, updates, file systems, LVM and mounts, `firewalld`, SELinux modes, contexts and booleans, and SSH hardening.',
          questions: rhelAdminFamilies,
        },
      ],
    },
    {
      id: 'linux-databases',
      name: 'Databases on Linux',
      description: 'Run database servers on RHEL and connect applications to them through ODBC.',
      skills: [
        {
          id: 'linux-rhel-database-admin',
          prerequisites: ['linux-rhel-admin'],
          name: 'Database administration on RHEL',
          description:
            'Installing and initializing database servers (PostgreSQL, MySQL/MariaDB, SQL Server on Linux), data directories and storage, service accounts, ports, firewalld and SELinux, backups and restores, logs, resource limits and patching.',
          questions: rhelDatabaseFamilies,
        },
        {
          id: 'linux-odbc',
          prerequisites: ['linux-shell-files'],
          name: 'ODBC connectivity',
          description:
            'The ODBC architecture (application, driver manager, driver), unixODBC, `odbcinst.ini` and `odbc.ini`, DSN versus DSN-less connections, connection strings, testing with `isql`, SQLSTATE errors, parameterized queries and connection pooling.',
          questions: odbcFamilies,
        },
      ],
    },
  ],
};
