import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';
import { plain } from '../helpers';

/*
 * ODBC connectivity: the architecture, unixODBC configuration (odbcinst.ini and
 * odbc.ini), DSN and DSN-less connections, the Microsoft ODBC Driver 18 for SQL
 * Server on RHEL, SQLSTATE errors, 32/64-bit mismatches on Windows, and
 * application code (pyodbc) with parameters, transactions and pooling. Shown as
 * text and reviewed by hand; no database runs.
 */

export const odbcFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- Architecture
  ...scenarioFamily(
    'linux-odbc-architecture',
    1,
    "ODBC separates the application from the database with two layers: one that finds and loads drivers, and one that speaks the database's protocol.",
    [
      {
        key: 'layers',
        question:
          'A Python script on RHEL queries SQL Server through ODBC. In which order does a call pass through the components?',
        correct:
          'Application, then the driver manager (unixODBC), then the ODBC driver (msodbcsql18), then SQL Server',
        wrong: [
          'Application, then the ODBC driver, then the driver manager, then SQL Server',
          'Application, then `odbc.ini`, then SQL Server, with no driver involved',
          'Application, then SQL Server, then the driver manager, which formats the result rows',
        ],
        why: "The application calls the ODBC API, which is implemented by the driver manager. The driver manager reads the configuration, loads the right driver library and forwards the calls. The driver translates them into the database's network protocol. `odbc.ini` is only configuration that the driver manager reads.",
      },
      {
        key: 'driver-manager-role',
        difficulty: 2,
        question: 'What is the job of the driver manager (unixODBC on Linux)?',
        correct:
          "It resolves the DSN or connection string to a driver, loads that driver's shared library and passes the application's ODBC calls to it",
        wrong: [
          'It implements the network protocol of each database, such as TDS for SQL Server',
          'It stores a local copy of query results so that repeated queries do not reach the database',
          'It converts SQL written for one database into the dialect of another',
        ],
        why: 'The driver manager is a dispatcher: it reads `odbcinst.ini` and `odbc.ini`, loads the driver named there and routes calls, adding services such as tracing and connection pooling. Protocols belong to the drivers, there is no result cache, and ODBC passes SQL through to the database without translating dialects.',
      },
    ],
  ),

  // ---------------------------------------------------------------- unixODBC configuration
  ...scenarioFamily(
    'linux-odbc-config',
    2,
    '`odbcinst.ini` registers drivers by name; `odbc.ini` defines data sources that refer to a driver by that exact name.',
    [
      {
        key: 'which-file',
        difficulty: 1,
        question:
          'The Microsoft ODBC driver is already installed and registered. You want a system-wide data source named `Payroll` that points at `sqlpay01`. Which file do you edit?',
        correct: '`/etc/odbc.ini`',
        wrong: ['`/etc/odbcinst.ini`', '`/etc/hosts`', '`/etc/my.cnf`'],
        why: 'Data sources (DSNs) are defined in `odbc.ini`; `/etc/odbc.ini` holds system DSNs that every account on the server can use. `odbcinst.ini` registers drivers (a name and the path to the driver library). `/etc/hosts` resolves host names and `/etc/my.cnf` configures MySQL and MariaDB.',
      },
      {
        key: 'dsn-typo',
        question:
          'An application connects with `DSN=Payrol;UID=app;PWD=...` and fails with the error below. `/etc/odbc.ini` contains a section `[Payroll]`. What is wrong?',
        code: plain(
          `[unixODBC][Driver Manager]Data source name not found and no default driver specified (SQLSTATE IM002)`,
        ),
        correct:
          'The connection string names `Payrol`, which does not match the `[Payroll]` section, so the driver manager finds no data source',
        wrong: [
          'SQL Server rejected the user `app`',
          'The SQL Server host is not reachable on port 1433',
          'The `Payroll` database does not exist on the server',
        ],
        why: 'SQLSTATE codes starting with `IM` come from the driver manager, before any driver is loaded or any network traffic happens. IM002 means it could not find the named data source (and no default driver applies). A rejected login would be 28000, a network failure 08001, and a missing database is reported by the server after connecting.',
      },
      {
        key: 'test-with-isql',
        question:
          'Before blaming the application, you want to check from the shell that the `Payroll` DSN connects through unixODBC. Which command does that?',
        correct: "`isql -v Payroll app_user 'S3cret!'`",
        wrong: ['`odbcinst -j`', '`ping sqlpay01`', '`odbcinst -q -d`'],
        why: '`isql` is the unixODBC test client: it connects through the driver manager with the DSN, exactly as an application would, and `-v` prints the full error and SQLSTATE when it fails. `odbcinst -j` shows which configuration files are used, `odbcinst -q -d` lists registered drivers, and `ping` tests only that the host answers ICMP.',
      },
      {
        key: 'user-dsn',
        difficulty: 3,
        question:
          'The admin `dana` tested the `Reports` DSN with `isql` successfully. The application, running as the service account `reportsvc`, fails with IM002. `odbcinst -j` (run by `dana`) prints the output below, and `Reports` is in `/home/dana/.odbc.ini`. What is the fix?',
        code: plain(`unixODBC 2.3.9
DRIVERS............: /etc/odbcinst.ini
SYSTEM DATA SOURCES: /etc/odbc.ini
FILE DATA SOURCES..: /etc/ODBCDataSources
USER DATA SOURCES..: /home/dana/.odbc.ini
SQLULEN Size.......: 8
SQLLEN Size........: 8
SQLSETPOSIROW Size.: 8`),
        correct:
          'Move the `Reports` definition to `/etc/odbc.ini` as a system DSN (or into `~/.odbc.ini` of `reportsvc`), so the service account can find it',
        wrong: [
          'Register the driver again with `odbcinst -i -d`, because the driver is missing for `reportsvc`',
          'Give `reportsvc` the same database password as `dana`',
          'Run `chmod 777 /home/dana`, so every account reads the same DSNs',
        ],
        why: "A user DSN lives in the home directory of the user who created it, so only `dana` sees it; the driver manager running for `reportsvc` looks in that account's `~/.odbc.ini` and in `/etc/odbc.ini`. Defining it as a system DSN fixes it. The driver is registered system-wide in `/etc/odbcinst.ini`, the password is not reached yet (IM002 happens before any login), and opening a home directory to everyone is a security problem that is not how DSNs are shared.",
      },
      {
        key: 'driver-name-mismatch',
        difficulty: 3,
        question:
          'After a server rebuild, `isql -v Sales` fails. Using the output and files below, what is the cause?',
        code: plain(`[01000][unixODBC][Driver Manager]Can't open lib 'ODBC Driver 17 for SQL Server' : file not found
[ISQL]ERROR: Could not SQLConnect

$ odbcinst -q -d
[PostgreSQL]
[ODBC Driver 18 for SQL Server]

$ cat /etc/odbc.ini
[Sales]
Driver   = ODBC Driver 17 for SQL Server
Server   = tcp:sqlsales02.corp.example.com,1433
Database = Sales`),
        correct:
          'The DSN refers to a driver named `ODBC Driver 17 for SQL Server`, but only `ODBC Driver 18 for SQL Server` is registered; the `Driver` line must use a registered name',
        wrong: [
          'The port must be written as `Port = 1433` on its own line, not after the server name',
          'System DSNs are not supported for SQL Server; it must be a user DSN',
          'The `Database` line must come before the `Driver` line',
        ],
        why: 'The `Driver` value in a DSN is looked up by name in `odbcinst.ini` (or can be a library path). No driver of that name is registered, so unixODBC falls back to treating the value as a library path, and no such file exists. Change the name (and check the Driver 18 encryption defaults). `tcp:host,port` is the normal SQL Server server syntax, system DSNs work for every driver, and the order of keys does not matter.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Microsoft ODBC Driver 18 on RHEL
  ...scenarioFamily(
    'linux-odbc-msodbcsql',
    3,
    'Driver 18 encrypts connections by default and validates the server certificate: its name and the authority that issued it.',
    [
      {
        key: 'install',
        difficulty: 2,
        question:
          'On RHEL 9, `dnf install msodbcsql18` answers `No match for argument: msodbcsql18`. What is missing?',
        correct:
          "The Microsoft package repository: add Microsoft's `prod.repo` for RHEL 9 under `/etc/yum.repos.d/`, then install with `ACCEPT_EULA=Y dnf install msodbcsql18`",
        wrong: [
          'The `unixODBC` repository from Red Hat, which also contains the SQL Server driver',
          'Nothing: the correct package name is `odbc-driver-18`',
          'A reboot, because the driver is installed as a kernel module',
        ],
        why: 'Microsoft publishes its ODBC driver (and `mssql-tools18`) in its own repository at packages.microsoft.com, so `dnf` cannot find it until that repository is configured. The package asks you to accept the license, which `ACCEPT_EULA=Y` does non-interactively. Red Hat repositories ship `unixODBC` itself but not this driver, and the driver is an ordinary shared library.',
      },
      {
        key: 'encrypt-default',
        question:
          'A connection that worked with Driver 17 fails after switching the same connection string to Driver 18, with the error below. What changed?',
        code: plain(`[08001] [Microsoft][ODBC Driver 18 for SQL Server]SSL Provider: [error:0A000086:SSL routines::certificate verify failed:self-signed certificate]
[08001] [Microsoft][ODBC Driver 18 for SQL Server]Client unable to establish connection`),
        correct:
          'Driver 18 uses `Encrypt=yes` by default and validates the server certificate, and this server presents a self-signed certificate that the client does not trust',
        wrong: [
          'Driver 18 no longer supports SQL Server authentication',
          "The SQL Server login's password expired during the upgrade",
          'Driver 18 needs port 1434 instead of 1433',
        ],
        why: "Since version 18 the driver encrypts by default (it previously defaulted to no encryption) and therefore checks that the server's certificate is trusted and matches the host name. The server still has the self-signed certificate SQL Server generates for itself. The SQLSTATE is 08001 (could not connect): authentication never started, and the port did not change.",
      },
      {
        key: 'production-fix',
        difficulty: 4,
        question:
          'For the certificate error above, which fix is right for a production connection carrying payroll data?',
        correct:
          'Install a certificate on SQL Server issued for its host name by a CA the client trusts (on RHEL, add the CA to `/etc/pki/ca-trust/source/anchors/` and run `update-ca-trust`), keeping `Encrypt=yes`',
        wrong: [
          'Add `TrustServerCertificate=yes`, which keeps the connection safe because it is still encrypted',
          'Set `Encrypt=no`, the setting Driver 17 used',
          'Downgrade to Driver 17 and pin it with `dnf versionlock`',
        ],
        why: 'Encryption without certificate validation does not prove who is on the other end, so a machine in the middle could present its own certificate and read everything. `TrustServerCertificate=yes` turns that validation off; it is acceptable only for a local test server. `Encrypt=no` and downgrading drop protection entirely. A trusted certificate fixes the cause.',
      },
      {
        key: 'host-name-mismatch',
        difficulty: 5,
        question:
          'SQL Server now has a certificate from the corporate CA, which RHEL trusts, but this connection string still fails certificate validation, while `Server=tcp:sqlpay01.corp.example.com,1433` works. Why?',
        code: plain(`Driver={ODBC Driver 18 for SQL Server};Server=tcp:10.20.0.15,1433;Database=Payroll;Encrypt=yes;UID=pay_app;PWD=...

$ openssl s_client -connect 10.20.0.15:1433 ...   (summary)
subject: CN = sqlpay01.corp.example.com
issuer:  CN = Corp Issuing CA 2
SAN:     DNS:sqlpay01.corp.example.com`),
        correct:
          'The certificate is valid for `sqlpay01.corp.example.com`, but the client connects to `10.20.0.15`, which is not a name in the certificate; connect by the DNS name the certificate was issued for',
        wrong: [
          'Certificates from an internal CA are never accepted by Driver 18; buy a public certificate',
          'IP addresses cannot be used with ODBC; every server must be a DSN',
          '`Encrypt=yes` must be written as `Encrypt=true` for CA-issued certificates',
        ],
        why: 'Validation checks two things: the issuer is trusted and the name the client asked for appears in the certificate. Here the issuer is trusted, but the client asked for an IP address that is not in the subject or SAN, so the check fails; using the host name (or adding the IP to the certificate) fixes it. Internal CAs work once trusted, ODBC accepts IP addresses, and `yes` and `true` are both accepted values.',
      },
    ],
  ),

  // ---------------------------------------------------------------- SQLSTATE errors
  ...scenarioFamily(
    'linux-odbc-sqlstate',
    3,
    'The SQLSTATE class tells you how far the connection got: driver manager (IM), network (08), login (28) or the statement itself (42).',
    [
      {
        key: 'login-failed',
        difficulty: 2,
        question: 'A nightly export fails with the error below. Where should you look?',
        code: plain(
          `[28000] [Microsoft][ODBC Driver 18 for SQL Server][SQL Server]Login failed for user 'report_ro'. (18456) (SQLDriverConnect)`,
        ),
        correct:
          'At the credentials: the network and driver worked and SQL Server rejected the login, so check the password, whether the login is disabled or locked, and its default database',
        wrong: [
          'At the firewall between the hosts, which blocked port 1433',
          'At `/etc/odbcinst.ini`, because the driver could not be loaded',
          'At the export query, which references a missing table',
        ],
        why: 'Class 28 is "invalid authorization specification": the server received the login and refused it (SQL Server error 18456; its error log records the precise reason). A blocked port would fail earlier with 08001, a driver that cannot be loaded fails in the driver manager (IM codes), and a missing table is a 42S02 error after login.',
      },
      {
        key: 'network-error',
        question:
          'From an application server, every connection attempt ends with the errors below. Which check comes first?',
        code: plain(`[08001] [Microsoft][ODBC Driver 18 for SQL Server]TCP Provider: Error code 0x2749
[08001] [Microsoft][ODBC Driver 18 for SQL Server]A network-related or instance-specific error has occurred while establishing a connection to SQL Server. Server is not found or not accessible. Check if instance name is correct and if SQL Server is configured to allow remote connections.
[HYT00] [Microsoft][ODBC Driver 18 for SQL Server]Login timeout expired`),
        correct:
          'Whether the host name resolves and the port is reachable from this server (for example `nc -vz sqlpay01 1433`), including firewalls on both sides and whether SQL Server listens on that port',
        wrong: [
          "Whether the login's password has expired",
          'Whether the query uses `?` parameter markers',
          'Whether the table name in the query has the right schema',
        ],
        why: '08001 means the client could not establish a connection at all, and the login timed out waiting. The problem is name resolution, routing, a firewall, the wrong port or instance, or a server that is not listening. Passwords are checked only after a connection exists (28000), and the query is never sent.',
      },
      {
        key: 'invalid-object',
        difficulty: 4,
        question:
          'A job connects with the DSN below and runs `SELECT TOP 10 * FROM dbo.Invoice`. It fails as shown, yet the table exists in the `Billing` database. What is the most likely cause?',
        code: plain(`[BillingDSN]
Driver = ODBC Driver 18 for SQL Server
Server = tcp:sqlbill01.corp.example.com,1433

[42S02] [Microsoft][ODBC Driver 18 for SQL Server][SQL Server]Invalid object name 'dbo.Invoice'. (208)`),
        correct:
          "The DSN has no `Database` keyword, so the session starts in the login's default database (often `master`), where `dbo.Invoice` does not exist; add `Database = Billing`",
        wrong: [
          'The driver could not reach the server, so it could not check the table',
          'The login was rejected, and SQL Server reports that as an invalid object',
          'ODBC does not allow schema-qualified names such as `dbo.Invoice`',
        ],
        why: "A 42S02 comes from the server while compiling the statement, so the connection and login succeeded. Without `Database` in the DSN or connection string, the session uses the login's default database. Set the database explicitly (or qualify the name as `Billing.dbo.Invoice`). Schema-qualified names are normal SQL and pass through ODBC unchanged.",
      },
    ],
  ),

  ...selectFamily(
    'linux-odbc-error-layers',
    3,
    'Errors tagged `[Driver Manager]` happen before a driver talks to the network; errors tagged `[SQL Server]` were sent back by the server.',
    [
      {
        key: 'before-login',
        question:
          'Which of these errors mean the problem is on the client machine, before any login reached SQL Server?',
        right: [
          '`[IM002][unixODBC][Driver Manager]Data source name not found and no default driver specified`',
          "`[01000][unixODBC][Driver Manager]Can't open lib '/opt/microsoft/msodbcsql18/lib64/libmsodbcsql-18.4.so.1.1' : file not found`",
          '`[IM014][Microsoft][ODBC Driver Manager] The specified DSN contains an architecture mismatch between the Driver and Application`',
        ],
        wrong: [
          "`[28000][Microsoft][ODBC Driver 18 for SQL Server][SQL Server]Login failed for user 'etl_load'.`",
          "`[42S02][Microsoft][ODBC Driver 18 for SQL Server][SQL Server]Invalid object name 'stg.Orders'.`",
          "`[23000][Microsoft][ODBC Driver 18 for SQL Server][SQL Server]Violation of PRIMARY KEY constraint 'PK_Orders'.`",
        ],
        why: 'The first three come from the driver manager: it could not find the data source, could not load the driver library, or found a driver of the wrong bitness. Nothing was sent over the network. The others carry the `[SQL Server]` tag: the server received the request and rejected the login (28000), the object name (42S02) or the inserted row (23000, an integrity constraint violation).',
      },
    ],
  ),

  // ---------------------------------------------------------------- Driver and architecture problems
  ...scenarioFamily(
    'linux-odbc-driver-load',
    4,
    'Check that what the configuration names actually exists, and that the driver matches the application: same platform and same bitness.',
    [
      {
        key: 'windows-bitness',
        difficulty: 3,
        question:
          'On 64-bit Windows, a 32-bit legacy reporting application fails with the error below. The DSN was created in the default ODBC Data Source Administrator with the 64-bit driver. What is the fix?',
        code: plain(
          `[Microsoft][ODBC Driver Manager] The specified DSN contains an architecture mismatch between the Driver and Application (IM014)`,
        ),
        correct:
          'Install the 32-bit driver and create the DSN in the 32-bit ODBC Data Source Administrator (`C:\\Windows\\SysWOW64\\odbcad32.exe`), or use a 64-bit build of the application',
        wrong: [
          'Recreate the same DSN in the 64-bit administrator with a different name',
          'Run the application as Administrator, which lets 32-bit programs load 64-bit drivers',
          'Copy the 64-bit driver DLL into the application folder',
        ],
        why: 'A process can only load libraries of its own bitness, and Windows keeps separate 32-bit and 64-bit ODBC configurations, each managed by its own administrator tool (in `SysWOW64` for 32-bit, in `System32` for 64-bit). A 32-bit application needs a 32-bit driver and a DSN created for it. Running elevated or copying DLLs does not let a 32-bit process load 64-bit code.',
      },
      {
        key: 'stale-driver-path',
        question:
          'On a new RHEL 9 server, `/etc/odbcinst.ini` was copied from an older server. `isql -v Payroll` fails as shown. What is the fix?',
        code: plain(`[01000][unixODBC][Driver Manager]Can't open lib '/opt/microsoft/msodbcsql18/lib64/libmsodbcsql-18.3.so.2.1' : file not found
[ISQL]ERROR: Could not SQLConnect

$ grep -A3 'Driver 18' /etc/odbcinst.ini
[ODBC Driver 18 for SQL Server]
Description=Microsoft ODBC Driver 18 for SQL Server
Driver=/opt/microsoft/msodbcsql18/lib64/libmsodbcsql-18.3.so.2.1
$ ls /opt/microsoft/msodbcsql18/lib64/
libmsodbcsql-18.4.so.1.1`),
        correct:
          'Point the `Driver=` line at the library that is installed (`libmsodbcsql-18.4.so.1.1`), or restore the `odbcinst.ini` entry that the `msodbcsql18` package registered',
        wrong: [
          'Install `unixODBC-devel`, which provides the missing driver library',
          'Set `Encrypt=no` in the DSN, so the driver does not need TLS libraries',
          'Rename the DSN from `Payroll` to `ODBC Driver 18 for SQL Server`',
        ],
        why: "The driver manager found the DSN and the driver entry, but the library path in `odbcinst.ini` belongs to the old server's driver version, and `ls` shows that the file does not exist here. Pointing the entry at the installed library fixes it (`rpm -ql msodbcsql18` lists the package's files). `unixODBC-devel` contains headers for building ODBC software, encryption settings are read only after the library is loaded, and the DSN name is not the problem.",
      },
    ],
  ),

  // ---------------------------------------------------------------- Connection strings
  ...scenarioFamily(
    'linux-odbc-connection-strings',
    2,
    'A DSN-less connection string names the driver itself, in braces, instead of a data source.',
    [
      {
        key: 'dsn-less',
        question:
          'A container image should not depend on an `odbc.ini`. Which of these is a valid DSN-less ODBC connection string for SQL Server?',
        correct:
          '`Driver={ODBC Driver 18 for SQL Server};Server=tcp:sqlinv01.corp.example.com,1433;Database=Inventory;Encrypt=yes;UID=inv_app;PWD=...`',
        wrong: [
          '`DSN={ODBC Driver 18 for SQL Server};Server=sqlinv01.corp.example.com;Database=Inventory`',
          '`Provider=MSOLEDBSQL;Data Source=sqlinv01.corp.example.com;Initial Catalog=Inventory`',
          '`jdbc:sqlserver://sqlinv01.corp.example.com:1433;databaseName=Inventory`',
        ],
        why: "A DSN-less string gives the driver name (as registered in `odbcinst.ini`, in braces because it contains spaces) plus every setting the DSN would have held. `DSN=` names a data source that must exist in `odbc.ini`, `Provider=` is OLE DB syntax, and a `jdbc:` URL is for Java's JDBC drivers, not ODBC.",
      },
    ],
  ),

  // ---------------------------------------------------------------- Application code
  ...scenarioFamily(
    'linux-odbc-app-code',
    3,
    'With pyodbc, values travel separately from the SQL text as `?` parameters, and changes are kept only after `commit()` unless autocommit is on.',
    [
      {
        key: 'parameterize',
        question: 'This pyodbc code builds its query from user input. What is the correct rewrite?',
        code: plain(`email = request.args["email"]
cursor.execute(f"SELECT id, name FROM customers WHERE email = '{email}'")`),
        correct: '`cursor.execute("SELECT id, name FROM customers WHERE email = ?", email)`',
        wrong: [
          '`cursor.execute("SELECT id, name FROM customers WHERE email = \'" + email.replace("\'", "") + "\'")`',
          '`cursor.execute("SELECT id, name FROM customers WHERE email = %s", email)`',
          '`cursor.execute("SELECT id, name FROM customers WHERE email = :email", email=email)`',
        ],
        why: "Concatenating input into SQL lets a value such as `x' OR '1'='1` change the query (SQL injection). ODBC parameter markers are `?`; pyodbc sends the value separately, so it is never parsed as SQL. Stripping quotes is fragile and corrupts legitimate data, and `%s` and named `:email` markers are other libraries' parameter styles that pyodbc does not support.",
      },
      {
        key: 'missing-commit',
        question:
          'This script runs without errors and prints `3 rows inserted`, but the rows are not in the table afterwards. Why?',
        code: plain(`import pyodbc

rows = [("A-100", 5), ("A-200", -2), ("B-310", 12)]
conn = pyodbc.connect("DSN=Warehouse;UID=loader;PWD=...")
cur = conn.cursor()
cur.executemany("INSERT INTO stock_moves (sku, qty) VALUES (?, ?)", rows)
print(f"{len(rows)} rows inserted")
conn.close()`),
        correct:
          'pyodbc opens connections with autocommit off, and the transaction was never committed, so closing the connection rolled it back; call `conn.commit()` after the inserts',
        wrong: [
          '`executemany` only validates the statements; a separate `execute` call is required to write the rows',
          'The `?` markers inserted NULL rows, which the table silently ignores',
          'The driver manager caches inserts and writes them on the next connection',
        ],
        why: 'Following the Python DB API, pyodbc starts with autocommit disabled: statements run inside a transaction that ends only with `commit()` or `rollback()`. Closing without committing discards the work. `executemany` really executes, parameters carry the given values, and the driver manager does not cache writes.',
      },
      {
        key: 'atomic-transfer',
        difficulty: 4,
        question:
          'This code moves stock between two warehouses. When the second `UPDATE` fails on a constraint, the first one stays applied and stock disappears. What is the correct change?',
        code: plain(`conn = pyodbc.connect(conn_str, autocommit=True)
cur = conn.cursor()
cur.execute("UPDATE stock SET qty = qty - ? WHERE wh = ? AND sku = ?", qty, src, sku)
cur.execute("UPDATE stock SET qty = qty + ? WHERE wh = ? AND sku = ?", qty, dst, sku)`),
        correct:
          'Open the connection with autocommit off, run both updates, then `conn.commit()`, and call `conn.rollback()` if either raises an exception',
        wrong: [
          'Keep autocommit on and run the two updates in the reverse order',
          'Keep autocommit on and add `time.sleep(1)` between the two updates',
          'Use two separate connections, one for each warehouse',
        ],
        why: 'With autocommit on, each statement is its own transaction and is permanent as soon as it succeeds. Grouping both updates in one transaction makes them all-or-nothing: commit after both, roll back on failure. Reordering only changes which half survives, a pause changes nothing, and two connections are two transactions.',
      },
      {
        key: 'dynamic-sort',
        difficulty: 5,
        question:
          'Users can choose the sort column of a product list (`name`, `price` or `created_at`) through a query string parameter. What is the safe way to build the query with pyodbc?',
        correct:
          "Map the user's choice to one of the allowed column names in code (rejecting anything else), insert that fixed name into the SQL, and keep `?` markers for the values",
        wrong: [
          'Use `ORDER BY ?` and pass the column name as a parameter',
          "Insert the user's text into the SQL after removing spaces and semicolons",
          "Insert the user's text into the SQL, because `ORDER BY` cannot be used for injection",
        ],
        why: 'Parameters carry values, never identifiers: `ORDER BY ?` binds a string constant, so it cannot select a column (SQL Server rejects or ignores it rather than sorting by the named column). Column and table names must come from a fixed allow-list in the code. Filtering characters misses other payloads, and `ORDER BY` positions accept subqueries and expressions, so they are injectable.',
      },
      {
        key: 'pooling',
        difficulty: 4,
        question:
          'A Flask application on RHEL uses pyodbc, and connection pooling is enabled in the unixODBC driver manager. How should request handlers use connections?',
        correct:
          'Open a connection when the request needs it and close it when done: `close()` returns the physical connection to the pool, and the next `connect()` with the same string reuses it',
        wrong: [
          'Open one global connection at startup and share it between all worker threads',
          'Never call `close()`, because closing a pooled connection logs it out of the server',
          'Open a new connection for every SQL statement and keep them all open until the process exits',
        ],
        why: 'Pooling makes `connect()` cheap by handing out an idle physical connection, and `close()` gives it back. So the right pattern is short-lived logical connections. pyodbc connections must not be shared between threads, never closing them exhausts the pool and the server, and keeping every connection open defeats the pool.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Encoding and credentials
  ...scenarioFamily(
    'linux-odbc-data-and-secrets',
    4,
    'Check what the column type can store, and who can read the files that hold connection settings.',
    [
      {
        key: 'question-marks',
        question:
          'Customer names inserted through pyodbc come back with question marks, for example `Zo? Chen` and `??`, for names with characters outside Western European alphabets. The column is defined below. What is the cause?',
        code: plain(`CREATE TABLE dbo.Customer (
    CustomerId INT PRIMARY KEY,
    FullName   VARCHAR(100) COLLATE SQL_Latin1_General_CP1_CI_AS
);`),
        correct:
          '`VARCHAR` with this collation stores code page 1252, which cannot represent those characters, so SQL Server replaces them with `?`; use `NVARCHAR` (or a UTF-8 collation on SQL Server 2019 and later)',
        wrong: [
          'pyodbc cannot send Unicode strings on Linux',
          'The question marks are parameter markers that were never bound',
          'The terminal used for the check has the wrong font; the stored data is correct',
        ],
        why: 'Converting Unicode text to a single-byte code page replaces every character the code page lacks with `?`, so the data is lost at insert time, not when displayed. `NVARCHAR` stores Unicode. pyodbc sends Python strings as Unicode, and unbound markers would raise an error, not store `?`.',
      },
      {
        key: 'world-readable-password',
        difficulty: 3,
        question: 'A security review flags the system DSN below. What is the right remediation?',
        code: plain(`$ ls -l /etc/odbc.ini
-rw-r--r--. 1 root root 412 Dec  3 11:20 /etc/odbc.ini
$ cat /etc/odbc.ini
[Ledger]
Driver     = PostgreSQL
Servername = pgledger01.corp.example.com
Port       = 5432
Database   = ledger
Username   = ledger_app
Password   = Winter2026!`),
        correct:
          'Remove the password from `odbc.ini`, have the application supply it at connect time from a protected secret (for example a root-owned, mode 0600 file or a secrets manager), and rotate the exposed password',
        wrong: [
          'Encode the password with Base64 in the same file',
          'Rename the DSN so the password is harder to find',
          'Move the file to `/tmp/odbc.ini`, which is cleared at reboot',
        ],
        why: 'Every account on the server can read `/etc/odbc.ini` (mode 644), so any local user or compromised process can log in as `ledger_app`. Keep only non-secret settings in the DSN and pass the password separately (`DSN=Ledger;PWD=...` built from a protected source), then change it because it was exposed. Base64 is not encryption, renaming hides nothing, and `/tmp` is readable too.',
      },
    ],
  ),
];
