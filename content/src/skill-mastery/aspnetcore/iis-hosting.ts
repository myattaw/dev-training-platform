import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';
import { plain } from '../helpers';

/*
 * Hosting ASP.NET Core (and other web applications) on IIS. IIS cannot run in the
 * C# runner, so these are hand-reviewed scenarios around `web.config` files, IIS
 * Manager settings, error pages, IIS log lines, event log entries and PowerShell
 * commands, all shown as plain text. Every option is unambiguously right or wrong.
 */

export const iisHostingFamilies: readonly QuestionSource[] = [
  ...scenarioFamily(
    'aspnet-iis-structure',
    1,
    'A site has bindings and a root application; an application has its own app pool and code; a virtual directory only maps a URL path to a folder.',
    [
      {
        key: 'app-vs-vdir',
        question:
          'Under `Default Web Site`, the path `/claims` must run a separate ASP.NET Core app in its own application pool, and `/claims/forms` must only serve PDF files from `E:\\Shared\\ClaimForms`. How should the two paths be created?',
        correct: '`/claims` as an application, and `/claims/forms` as a virtual directory',
        wrong: [
          '`/claims` as a virtual directory, and `/claims/forms` as an application',
          'Both as new sites, because each path needs its own binding',
          'Both as virtual directories, and the app pool chosen on the virtual directory',
        ],
        why: 'An application is a path with its own code and application pool, which is what an ASP.NET Core app needs. A virtual directory maps a URL path to a physical folder and runs in the application that contains it, which is enough for static files. Sites are the top level with bindings; a path under a site is never a site, and virtual directories cannot have an application pool of their own.',
      },
      {
        key: 'install-prereqs',
        question:
          'A new Windows Server 2025 machine must host a published ASP.NET Core 10 app behind IIS. What has to be installed on the server?',
        correct:
          'The Web Server (IIS) role, then the ASP.NET Core 10 Hosting Bundle, followed by an IIS restart',
        wrong: [
          'Visual Studio, so the app can be started from the solution on the server',
          'Only the .NET 10 SDK, with `dotnet run` started from a scheduled task',
          'Only the "ASP.NET 4.8" role service of IIS, which also runs ASP.NET Core apps',
        ],
        why: 'IIS itself is the Web Server role, and the Hosting Bundle adds the .NET and ASP.NET Core runtimes plus the ASP.NET Core Module (ANCM) that lets IIS run the app. Install IIS first: if the bundle is installed before IIS, the module is not registered and the bundle must be repaired. Servers run published output, not Visual Studio or the SDK, and the ASP.NET 4.8 feature is for .NET Framework apps.',
      },
    ],
  ),
  ...scenarioFamily(
    'aspnet-iis-bindings',
    2,
    'A binding is protocol, IP address, port and host name. Several sites can share an IP and port when their host names differ.',
    [
      {
        key: 'host-names',
        question:
          'Two sites, `Intranet` and `Timesheets`, have the same binding: `http`, all unassigned IP addresses, port 80, no host name. `Timesheets` will not start: IIS reports that another site may be using the same port. Both must stay on port 80. What is the fix?',
        correct:
          'Give each binding a host name, such as `intranet.corp.example` and `timesheets.corp.example`, with matching DNS records',
        wrong: [
          'Move `Timesheets` to another application pool, because a pool can serve only one site on a port',
          'Bind `Timesheets` to `localhost` only, so the two sites no longer conflict',
          'Stop `Intranet` every time `Timesheets` is needed',
        ],
        why: 'IIS chooses the site from the binding: protocol, IP, port and the `Host` header. Two identical bindings conflict, so the second site cannot start. With host names, both sites share port 80 and IIS routes each request by the host the browser asked for. Application pools do not affect bindings, and a `localhost` binding would make the site unreachable from other machines.',
      },
      {
        key: 'binding-information',
        question:
          'With the `IISAdministration` PowerShell module, which `-BindingInformation` value binds a site to all IP addresses on port 443 for the host name `portal.corp.example`?',
        correct: '`*:443:portal.corp.example`',
        wrong: [
          '`portal.corp.example:443:*`',
          '`https://portal.corp.example:443`',
          '`443:*:portal.corp.example`',
        ],
        why: 'Binding information has the form `IP:port:hostname`, where `*` means all unassigned addresses and an empty host name means any host. The protocol (`https`) is a separate setting, so it is not part of the string. The other values put the parts in the wrong order or use URL syntax.',
      },
      {
        key: 'sni',
        difficulty: 3,
        question:
          'Two HTTPS sites, `shop.example.com` and `partners.example.com`, each with its own certificate, must both answer on port 443 of the one public IP address of a web server. How do you configure the bindings?',
        correct:
          'Add an `https` binding on port 443 to each site with its host name, check "Require Server Name Indication", and select that site\'s certificate',
        wrong: [
          'Bind both sites to port 443 without host names; IIS picks the certificate from the URL path',
          'It cannot be done: each IP address and port can only ever have one certificate, so a second server is needed',
          'Import both certificates into the Current User store of the administrator; IIS then chooses automatically',
        ],
        why: 'With Server Name Indication (SNI), the browser sends the host name during the TLS handshake, so IIS can choose the matching certificate for each host on the same IP and port. Without SNI there is one certificate per IP:port, which is where the old "second IP address" advice came from. The URL path is encrypted and only known after the handshake, and IIS uses certificates from the Local Computer store (Personal or Web Hosting).',
      },
      {
        key: 'renewed-certificate',
        difficulty: 3,
        question:
          'The certificate of `portal.corp.example` expired. An administrator imported the renewed certificate into Local Computer, Personal, and ran `iisreset`. Browsers still get the expired certificate. Why?',
        correct:
          'The HTTPS binding still points at the old certificate (bindings reference a certificate by its thumbprint); edit the binding and select the new certificate',
        wrong: [
          '`iisreset` does not reload certificates; the whole server must be rebooted',
          'The new certificate must be imported into the Current User store of the app pool identity instead',
          'Browsers cache certificates for 30 days, so users must clear their cache',
        ],
        why: 'A certificate binding records the thumbprint of one specific certificate, and a renewed certificate has a new thumbprint. Importing it changes nothing until the binding is updated, in IIS Manager or with PowerShell (renewal tools such as ACME clients often do this for you). A reboot does not change bindings either, IIS uses the Local Computer store, and browsers check the certificate the server sends on every connection.',
      },
    ],
  ),
  ...scenarioFamily(
    'aspnet-iis-app-pools',
    2,
    'An application pool is a worker process (`w3wp.exe`) with an identity, a .NET CLR setting, recycling rules and failure protection.',
    [
      {
        key: 'clr-version',
        question:
          'One server hosts an ASP.NET Core 10 API and a classic ASP.NET Web Forms app on .NET Framework 4.8, each in its own pool. Which ".NET CLR version" setting does each pool need?',
        correct:
          'ASP.NET Core API: No Managed Code; Web Forms app: .NET CLR v4.0 (Integrated pipeline)',
        wrong: [
          'ASP.NET Core API: .NET CLR v4.0; Web Forms app: No Managed Code',
          'ASP.NET Core API: No Managed Code; Web Forms app: .NET CLR v2.0',
          'Both apps in one pool set to No Managed Code, because .NET Framework 4.8 is built into Windows',
        ],
        why: 'ASP.NET Core does not use the .NET Framework CLR in the worker process (ANCM loads .NET itself), so its pool should be No Managed Code. Classic ASP.NET needs the Framework CLR, and every .NET Framework 4.x version, including 4.8, runs on the v4.0 CLR. The v2.0 setting is for .NET 2.0 to 3.5, and a Web Forms app in a No Managed Code pool cannot run at all.',
      },
      {
        key: 'folder-permission',
        difficulty: 3,
        question:
          'The `Portal` app runs in the pool `PortalPool` with identity ApplicationPoolIdentity. Saving an upload to `D:\\Sites\\Portal\\uploads` fails with "Access to the path is denied". What is the least-privilege fix?',
        correct: 'Grant Modify on the `uploads` folder to the account `IIS AppPool\\PortalPool`',
        wrong: [
          'Grant Full Control on `D:\\Sites\\Portal` to Everyone',
          'Change the pool identity to LocalSystem',
          'Add `PortalPool` to the local Administrators group',
        ],
        why: 'With ApplicationPoolIdentity, each pool runs as its own virtual account named `IIS AppPool\\<pool name>`, so permissions can be granted to exactly that pool. Write access only on the upload folder is all the app needs. Everyone with Full Control, LocalSystem and administrator membership all give far more than needed to any code that runs in the site, which an attacker would also inherit.',
      },
      {
        key: 'rapid-fail',
        difficulty: 3,
        question:
          'A site suddenly returns "HTTP Error 503. The service is unavailable." for every request. The System event log contains the entry below. What happened, and what do you do?',
        code: plain(`Source:  WAS
Event ID: 5002
Application pool 'OrdersPool' is being automatically disabled due to a series of
failures in the process(es) serving that application pool.`),
        correct:
          'Rapid-fail protection stopped the pool after its worker process crashed repeatedly; find and fix the crash (Application event log, app logs), then start the pool',
        wrong: [
          'The request queue is full; raise the queue length of the pool to a higher value',
          'The site was stopped by its scheduled recycling; it starts again at the next recycle time',
          'The HTTPS certificate expired, so HTTP.sys rejects every request with 503',
        ],
        why: "By default, if the worker process fails 5 times within 5 minutes, rapid-fail protection stops the pool, and HTTP.sys then answers 503 for its sites. Starting the pool again only helps if the cause of the crashes is fixed, so read the Application event log and the app's own logs first. Recycling starts a new process rather than stopping the pool, and a certificate problem fails the TLS handshake instead of returning 503.",
      },
      {
        key: 'idle-timeout',
        difficulty: 4,
        question:
          'Users of a low-traffic internal app complain that the first request of the morning, and the first after a long lunch, takes about 15 seconds; later requests are fast. The pool uses default settings. Which change addresses this?',
        correct:
          "Set the pool's Start Mode to AlwaysRunning and its Idle Time-out to 0, and enable preload on the site so the app starts without waiting for a request",
        wrong: [
          'Change the regular recycling interval from 1,740 minutes to 60 minutes',
          'Raise Maximum Worker Processes to 4, creating a web garden',
          'Enable output caching for the whole site',
        ],
        why: 'By default a pool shuts its worker process down after 20 minutes without requests, and it starts only when the next request arrives, so that request pays for process and app startup. AlwaysRunning, no idle timeout and preload (Application Initialization) keep the app started. Recycling more often adds more cold starts, a web garden multiplies them, and output caching does not help the first request.',
      },
      {
        key: 'lost-keys',
        difficulty: 5,
        question:
          'After every app pool recycle, all users of an ASP.NET Core app are signed out and form posts fail antiforgery validation. The app does not configure Data Protection, and its log contains the lines below. The pool settings are shown too. What is the best fix?',
        code: plain(`warn: Microsoft.AspNetCore.DataProtection.KeyManagement.XmlKeyManager
      Using an in-memory repository. Keys will not be persisted to storage.
warn: Microsoft.AspNetCore.DataProtection.Repositories.EphemeralXmlRepository
      Neither user profile nor HKLM registry available. Using an ephemeral key repository.

Application pool PortalPool
  Identity:           ApplicationPoolIdentity
  Load User Profile:  False`),
        correct:
          'Persist the keys: set Load User Profile to True for the pool, or configure Data Protection to store keys in a folder the pool can write (protected, for example with DPAPI)',
        wrong: [
          'Turn off recycling completely, so the process and its keys live forever',
          'Increase the authentication cookie lifetime to 30 days',
          'Switch the pool to No Managed Code, so .NET keeps the keys across recycles',
        ],
        why: 'Authentication cookies and antiforgery tokens are protected with Data Protection keys. Without a user profile (or a prepared registry location), the keys exist only in memory, so every new worker process creates new keys and can no longer read anything protected by the old ones. Loading the profile, or persisting keys explicitly, keeps them across recycles. Disabling recycling only postpones the problem to the next restart or deployment, a longer cookie lifetime does not help a cookie that cannot be decrypted, and the CLR setting is unrelated.',
      },
    ],
  ),
  ...scenarioFamily(
    'aspnet-iis-hosting-model',
    3,
    'In-process: the app runs inside `w3wp.exe`. Out-of-process: ANCM starts the app as a separate Kestrel process and forwards requests to it.',
    [
      {
        key: 'out-of-process',
        question:
          'An app is deployed with the `web.config` below. Which processes serve a request?',
        code: plain(`<aspNetCore processPath="dotnet"
            arguments=".\\Payroll.dll"
            hostingModel="outofprocess"
            stdoutLogEnabled="false"
            stdoutLogFile=".\\logs\\stdout" />`),
        correct:
          'IIS receives it in `w3wp.exe`, where ANCM forwards it to a separate `dotnet` process running `Payroll.dll` on Kestrel',
        wrong: [
          'The app runs inside `w3wp.exe`, with no separate process',
          'Kestrel receives requests directly from the internet, and IIS is not involved',
          'The app runs as a Windows service started by the Service Control Manager',
        ],
        why: 'Out-of-process hosting keeps IIS as a reverse proxy: ANCM in the worker process starts the app with `processPath` and `arguments`, then forwards requests to its Kestrel server on a local port. In-process (the default since ASP.NET Core 3.0) loads the app into `w3wp.exe` itself and uses the IIS HTTP Server instead of Kestrel, which avoids the extra hop. In both models IIS still faces the clients.',
      },
      {
        key: 'one-app-per-pool',
        difficulty: 4,
        question:
          'Two in-process ASP.NET Core apps, `/api` and `/admin`, are configured in the same application pool. Only one of them works; the other returns HTTP Error 500.35. Why?',
        correct:
          'An in-process app is loaded into the worker process, and one worker process can host only one in-process app; give each app its own pool',
        wrong: [
          'Two apps cannot share one site; each must be moved to a separate site',
          'The second app needs the .NET CLR v4.0 setting to start next to the first one',
          'Error 500.35 means the Hosting Bundle is missing, so it must be installed again',
        ],
        why: '500.35 is "ANCM Multiple In-Process Applications in same Process": in-process hosting puts the app inside `w3wp.exe`, so each in-process app needs its own application pool. Several applications in one site are fine, the CLR setting does not change this, and a missing Hosting Bundle shows up as 500.19 instead.',
      },
    ],
  ),
  ...scenarioFamily(
    'aspnet-iis-errors',
    3,
    'Read the status and substatus: 500.19 is IIS configuration, 500.3x is the app failing to start in-process, 502.5 is an out-of-process start failure, 503 is an unavailable pool.',
    [
      {
        key: 'config-error-bundle',
        difficulty: 2,
        question:
          'A freshly published ASP.NET Core app on a new server shows the error below. Its `web.config` contains the usual `<aspNetCore ... />` element. What is the most likely cause?',
        code: plain(`HTTP Error 500.19 - Internal Server Error
The requested page cannot be accessed because the related configuration data
for the page is invalid.
Error Code   0x8007000d
Config File  \\\\?\\D:\\Sites\\Inventory\\web.config`),
        correct:
          'The ASP.NET Core Hosting Bundle is not installed, so IIS does not know the `aspNetCore` element; install it and restart IIS',
        wrong: [
          'The app threw an exception in `Program.cs` during startup',
          'The pool identity cannot read the database, so the configuration is invalid',
          'The site binding uses a host name that has no DNS record',
        ],
        why: '500.19 means IIS could not read the configuration, before any app code runs. Code `0x8007000d` means the file contains something IIS does not understand, typically the `aspNetCore` section when ANCM (part of the Hosting Bundle) is missing. A startup exception is a 500.30, database problems happen inside the running app, and a DNS problem stops the request from reaching the server at all.',
      },
      {
        key: 'config-error-rewrite',
        difficulty: 4,
        question:
          'An app that works on the old server shows 500.19 with error code 0x8007000d on the new server. The Hosting Bundle is installed and other ASP.NET Core apps run on the new server. This is the part of its `web.config` that the other apps do not have. What is missing on the new server?',
        code: plain(`<system.webServer>
  <rewrite>
    <rules>
      <rule name="Lowercase URLs" stopProcessing="true">
        <match url=".*[A-Z].*" ignoreCase="false" />
        <action type="Redirect" url="{ToLower:{URL}}" />
      </rule>
    </rules>
  </rewrite>
</system.webServer>`),
        correct: 'The IIS URL Rewrite module, which defines the `rewrite` section',
        wrong: [
          'The .NET SDK, which IIS needs to compile the rules',
          'The ASP.NET 4.8 role service, because rewrite rules run on .NET Framework',
          'A certificate, because redirect rules only work over HTTPS',
        ],
        why: 'Like `aspNetCore`, the `rewrite` section belongs to an add-on module: URL Rewrite is a separate download, and without it IIS cannot parse the file and reports 500.19 with 0x8007000d. That is why installing a web app on a new server starts with its prerequisite list. The SDK and the ASP.NET 4.8 feature are unrelated, and rewrite rules work for HTTP and HTTPS.',
      },
      {
        key: 'failed-to-start',
        question:
          'After a deployment, every page shows "HTTP Error 500.30 - ASP.NET Core app failed to start". Nothing else changed on the server. What is the most useful next step?',
        correct:
          'Find the startup exception: check the Application event log, or temporarily set `stdoutLogEnabled="true"` in `web.config` and read the log, then turn it off again',
        wrong: [
          'Reinstall IIS, because 500.30 means an IIS component is damaged',
          'Change the pool to .NET CLR v4.0, because the app needs the managed runtime',
          'Remove the `web.config` file, so IIS serves the app directly',
        ],
        why: '500.30 means ANCM loaded the app in-process but the app threw before it could serve requests: typical causes are a missing setting or connection string, a failing database migration at startup, or a file the pool identity cannot read. The exception is in the Application event log, and the stdout log captures console output (create the folder and remember to turn it off). Running `dotnet App.dll` in the site folder also shows it. IIS is working, the CLR setting is irrelevant, and without `web.config` IIS would not run the app at all.',
      },
      {
        key: 'process-failure',
        difficulty: 4,
        question:
          'An out-of-process app returns "HTTP Error 502.5 - ANCM Out-Of-Process Startup Failure". The Application event log shows the message below. What is the fix?',
        code: plain(`Application '/LM/W3SVC/3/ROOT' with physical root 'D:\\Sites\\Billing\\' failed to start
process with commandline '"dotnet" .\\Billing.dll', ErrorCode = '0x80004005 : 80008096.
You must install or update .NET to run this application.
Framework: 'Microsoft.AspNetCore.App', version '10.0.0' (x64)
The following frameworks were found:
  8.0.11 at [C:\\Program Files\\dotnet\\shared\\Microsoft.AspNetCore.App]`),
        correct:
          'Install the .NET 10 Hosting Bundle on the server (it can run next to .NET 8), then restart IIS',
        wrong: [
          'Switch `hostingModel` to `inprocess`, because in-process apps do not need the ASP.NET Core runtime',
          'Change `processPath` to `dotnet8`, so the installed runtime runs the app',
          'Give the pool identity Full Control on `C:\\Program Files\\dotnet`',
        ],
        why: 'The app targets ASP.NET Core 10, but only the 8.0 shared framework is installed, so the process cannot start and ANCM reports 502.5. Installing the matching Hosting Bundle adds the runtime side by side; restart IIS so the module picks it up. In-process hosting needs the same runtime (it would fail with a 500.3x error instead), there is no `dotnet8` host, and permissions do not create a missing framework.',
      },
      {
        key: 'directory-listing',
        question:
          'A new site for an ASP.NET Core app returns "HTTP Error 403.14 - Forbidden: The Web server is configured to not list the contents of this directory." The site\'s physical path is `D:\\Build\\Ledger\\src\\Ledger.Web`, the project folder copied from the build agent. What is wrong?',
        correct:
          'The site points at the source folder, which has no `web.config` and no published app; publish the app and point the site at the publish output',
        wrong: [
          'Directory browsing must be enabled so IIS can find the app',
          'The pool identity lacks Full Control on the folder; grant it and the app starts',
          'Port 443 is closed, so IIS falls back to listing directories',
        ],
        why: 'Without a `web.config` that registers ANCM, IIS treats the folder as static content; a request for `/` finds no default document, and directory listing is off, so it returns 403.14. The fix is to point the site at the output of `dotnet publish`, which includes the generated `web.config`. Turning on directory browsing would only expose the source files.',
      },
      {
        key: 'windows-auth',
        question:
          'An intranet site must sign users in with their Windows accounts. In IIS Manager, Anonymous Authentication was disabled, but the Authentication page has no "Windows Authentication" entry, and every request returns "HTTP Error 401.2 - Unauthorized". What is the fix?',
        correct:
          'Install the Windows Authentication role service of IIS, then enable Windows Authentication for the site',
        wrong: [
          'Enable Anonymous Authentication again; IIS then identifies users from their IP address',
          "Grant the users' accounts Read permission on the site folder",
          'Add a `Basic` binding to the site, next to the `http` binding',
        ],
        why: 'Windows Authentication is an optional IIS role service; until it is installed, it is not even listed. With anonymous disabled and no other method enabled, IIS has no way to authenticate anyone and returns 401.2. Anonymous access never identifies users, file permissions are only checked after authentication, and bindings have no authentication types.',
      },
    ],
  ),
  ...scenarioFamily(
    'aspnet-iis-logs',
    3,
    'IIS W3C logs: `sc-status` and `sc-substatus` together give codes such as 404.13, `time-taken` is in milliseconds, and times are UTC.',
    [
      {
        key: 'read-log',
        question: 'Which statement about these IIS log lines is correct?',
        code: plain(`#Fields: date time s-ip cs-method cs-uri-stem s-port cs-username c-ip sc-status sc-substatus sc-win32-status time-taken
2026-12-14 14:02:11 10.0.4.15 GET /api/stock 443 CORP\\amara 10.0.8.31 200 0 0 46
2026-12-14 14:02:13 10.0.4.15 POST /api/orders 443 CORP\\amara 10.0.8.31 200 0 0 8412
2026-12-14 14:02:20 10.0.4.15 POST /api/import 443 - 10.0.8.44 401 2 5 3`),
        correct:
          'The `/api/orders` request was slow, taking about 8.4 seconds, and the `/api/import` request was rejected as 401.2 without an authenticated user',
        wrong: [
          'All three requests succeeded, because `sc-win32-status` is 0 or 5',
          'The `/api/stock` request was the slowest, because `time-taken` is in seconds',
          'The `/api/import` request failed on the server, because 401 is a server error',
        ],
        why: '`time-taken` is in milliseconds, so 8412 is about 8.4 seconds and 46 is fast. The status is `sc-status` plus `sc-substatus`, so the last line is 401.2 (no usable authentication), and the `-` in `cs-username` shows that no user was authenticated. 401 is a client error (4xx), and `sc-win32-status` is a Windows error code, not a success flag.',
      },
      {
        key: 'utc-times',
        difficulty: 4,
        question:
          'A user in New York (UTC-5 in December) reports an error at 09:15 local time on December 14. The IIS logs use the default W3C settings. Where in the log do you look?',
        correct: 'Around `2026-12-14 14:15`, because W3C log times are in UTC',
        wrong: [
          "Around `2026-12-14 09:15`, because IIS logs in the server's local time",
          'Around `2026-12-14 04:15`, because IIS subtracts the offset from local time',
          "Around `2026-12-14 09:15` in the log of the user's own computer",
        ],
        why: 'The W3C log format records date and time in UTC, whatever the server time zone (local time is only used for the rollover of log files, if configured). 09:15 at UTC-5 is 14:15 UTC. Event Viewer, by contrast, shows local time, which is a classic source of confusion when correlating the two.',
      },
    ],
  ),
  ...scenarioFamily(
    'aspnet-iis-deploy',
    2,
    'IIS and the running app keep files open; configuration such as environment variables and limits lives in `web.config` or the server, not in development-only files.',
    [
      {
        key: 'locked-files',
        question:
          'Copying a new build over a running in-process app fails: "The process cannot access the file \'Inventory.dll\' because it is being used by another process." What is the standard way to deploy?',
        correct:
          'Put an `app_offline.htm` file in the site root (or stop the app pool), copy the new files, then remove it (or start the pool)',
        wrong: [
          'Run `iisreset` after copying, so IIS releases the locks retroactively',
          'Copy the files to `C:\\Windows\\Temp` and point the site there for a while',
          'End the `w3wp.exe` process in Task Manager every few seconds while copying',
        ],
        why: 'The running app has its assemblies loaded, so they are locked. When ANCM sees `app_offline.htm` in the site root, it shuts the app down and serves that page, so the files are released; deleting it brings the app back. Stopping the pool has the same effect, and Web Deploy can do this automatically. A reset after copying is too late, and killing processes during a copy is unreliable.',
      },
      {
        key: 'environment-name',
        difficulty: 3,
        question:
          'Three sites on one test server run the same app. Only the `Ledger-Staging` site must run with the `Staging` environment, so it loads `appsettings.Staging.json`. Where do you set it?',
        correct:
          'In that site\'s `web.config`: `<environmentVariable name="ASPNETCORE_ENVIRONMENT" value="Staging" />` inside `<environmentVariables>` of the `aspNetCore` element',
        wrong: [
          'In `Properties/launchSettings.json`, published with the app',
          'As a system-wide Windows environment variable on the server',
          'By renaming `appsettings.Staging.json` to `appsettings.Production.json` in all three sites',
        ],
        why: 'ANCM passes the environment variables listed in `web.config` to that app only. `launchSettings.json` is read by Visual Studio and `dotnet run` during development and is ignored when hosted by IIS. A machine-wide variable would switch all three sites, and renaming files changes every site using them. (An app pool environment variable also works when each site has its own pool.)',
      },
      {
        key: 'upload-limit',
        difficulty: 4,
        question:
          'A 45 MB file upload fails with "HTTP Error 404.13 - Not Found. The request filtering module is configured to deny a request that exceeds the request content length." Smaller files work. The `web.config` of the site has the section below, with no limit set. Which change does IIS need?',
        code: plain(`<system.webServer>
  <security>
    <requestFiltering>
      <requestLimits />
    </requestFiltering>
  </security>
</system.webServer>`),
        correct:
          'Set `maxAllowedContentLength` to a value in bytes above the largest allowed upload, such as `104857600` (100 MB); the default is about 28.6 MB',
        wrong: [
          'Set `maxAllowedContentLength` to `100`, because the value is in megabytes',
          'Remove the file from the server and return 404 for large uploads, as IIS suggests',
          'Raise the app pool queue length, because the request does not fit in the queue',
        ],
        why: 'Request filtering rejects request bodies larger than `maxAllowedContentLength`, which is in bytes and defaults to 30,000,000 (about 28.6 MB). The 404.13 substatus says exactly that, despite the "Not Found" text. `100` would block almost every upload. Remember that ASP.NET Core has its own limit too (`MaxRequestBodySize`, also about 28.6 MB by default in IIS), so large uploads need both raised.',
      },
      {
        key: 'redirect-loop',
        difficulty: 4,
        question:
          'The site has an `http` binding on port 80 and an `https` binding on port 443. After this URL Rewrite rule was added, browsers report "too many redirects" on every page. What is wrong?',
        code: plain(`<rewrite>
  <rules>
    <rule name="Force HTTPS" stopProcessing="true">
      <match url="(.*)" />
      <action type="Redirect" url="https://{HTTP_HOST}/{R:1}" redirectType="Permanent" />
    </rule>
  </rules>
</rewrite>`),
        correct:
          'The rule also matches HTTPS requests and redirects them to themselves; add a condition such as `{HTTPS}` matching `^OFF$` so only HTTP requests are redirected',
        wrong: [
          '`redirectType="Permanent"` causes the loop; `Found` (302) would fix it',
          '`{R:1}` repeats the host name, so the URL grows with every redirect',
          'The `https` binding must be removed, because URL Rewrite creates it automatically',
        ],
        why: 'Without a condition, the pattern `(.*)` matches every request, including the HTTPS ones it redirected, so each response sends the browser to the same URL again. A condition on `{HTTPS}` being off limits the rule to plain HTTP. The redirect type only affects caching, `{R:1}` is the path matched by the pattern, and URL Rewrite never creates bindings.',
      },
    ],
  ),
  ...selectFamily(
    'aspnet-iis-vendor-install',
    3,
    'Treat a vendor web app like your own: prerequisites first, its own pool and identity, and only the rights it needs.',
    [
      {
        key: 'checklist',
        question:
          'You must install a third-party .NET web application on a production IIS server. It reads and writes a SQL Server database and a file share. Which practices are sound?',
        right: [
          'Install the prerequisites from the vendor documentation (IIS role services, the required .NET or Hosting Bundle version, URL Rewrite) before the application',
          'Give the application its own application pool',
          'Run the pool as a dedicated low-privilege identity, and grant it only the database permissions and folder or share rights the app needs',
          'Keep the connection string in the application configuration on the server, with secrets protected, rather than in the installation package or a shared document',
        ],
        wrong: [
          'Run the pool as LocalSystem so the installer and the app never hit permission errors',
          'Give Everyone Full Control on the installation folder to avoid support calls',
        ],
        why: 'Missing prerequisites cause most failed installs (500.19 for missing modules, startup failures for missing runtimes). A separate pool isolates crashes, recycles and identity. Least privilege limits the damage if the vendor code is compromised, and configuration on the server keeps secrets out of packages and documents. LocalSystem and Everyone with Full Control make any vulnerability in the app a full compromise of the server.',
      },
    ],
  ),
  ...scenarioFamily(
    'aspnet-iis-network-identity',
    5,
    'Ask how a virtual account appears to other machines on the network.',
    [
      {
        key: 'machine-account',
        question:
          'The vendor app on web server `WEB01` (domain `CORP`) runs in a pool with identity ApplicationPoolIdentity and connects to SQL Server on another server with `Integrated Security=true`. SQL Server rejects it with "Login failed for user \'CORP\\WEB01$\'". Why that name, and what is the better fix?',
        correct:
          'A pool virtual account authenticates on the network as the computer account `CORP\\WEB01$`; run the pool as a dedicated domain service account and create a SQL login with minimal rights for it',
        wrong: [
          'IIS forwards the Windows account of each signed-in user, and `WEB01$` is the user who opened the page',
          'The connection string must contain `User Id=WEB01$`, which a deployment script added',
          'SQL Server truncates pool names longer than 8 characters to the server name',
        ],
        why: '`IIS AppPool\\<name>` exists only on the local machine, so on the network the pool is seen as the computer account (`DOMAIN\\MACHINE$`). Granting that account access works, but then every pool on `WEB01` shares the permission; a dedicated domain account (or group managed service account) for the pool gives this app alone exactly the rights it needs. User credentials are not passed on without delegation, and nothing in IIS or SQL Server truncates names.',
      },
    ],
  ),
  ...scenarioFamily(
    'aspnet-iis-powershell',
    2,
    'App pools are managed by IIS, not by the Windows service manager.',
    [
      {
        key: 'start-pool',
        question:
          'The pool `BillingPool` is stopped. With the `WebAdministration` PowerShell module loaded, which command starts it?',
        correct: "`Start-WebAppPool -Name 'BillingPool'`",
        wrong: [
          "`Start-Service -Name 'BillingPool'`",
          "`iisreset /start 'BillingPool'`",
          "`Restart-Computer -Name 'BillingPool'`",
        ],
        why: '`Start-WebAppPool` (and `Stop-WebAppPool`, `Restart-WebAppPool`) manage pools in the `WebAdministration` module; `appcmd start apppool /apppool.name:BillingPool` does the same from the command line. Application pools are not Windows services, `iisreset` restarts all of IIS and takes no pool name, and `Restart-Computer` reboots a machine.',
      },
    ],
  ),
];
