import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

export const iisLessons: readonly LessonSource[] = [
  {
    skillId: 'aspnet-iis-hosting',
    version: 1,
    versions: 'IIS 10 on Windows Server 2022 and 2025, ASP.NET Core on .NET 10',
    summary:
      'Installing and running web applications on IIS: sites, bindings and certificates, application pools and their identities, the ASP.NET Core Module and Hosting Bundle, `web.config`, and turning an IIS error page or log line into a diagnosis.',
    objectives: [
      'Install IIS and the ASP.NET Core Hosting Bundle in the right order and publish an app to a site.',
      'Configure sites, applications, virtual directories and bindings, including HTTPS with SNI and certificate renewal.',
      'Set up application pools: CLR setting, identity, folder permissions, recycling, idle timeout and rapid-fail protection.',
      'Explain in-process and out-of-process hosting and edit the `aspNetCore` section of `web.config`.',
      'Diagnose 403.14, 500.19, 500.30, 502.5 and 503 errors from the error page, the event log, the stdout log and the IIS logs.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'IIS (Internet Information Services) is the web server built into Windows Server. HTTP.sys, a kernel driver, accepts connections on the bindings of each site and queues requests to an application pool, which is served by one or more worker processes named `w3wp.exe`. ASP.NET Core apps plug into this through the ASP.NET Core Module (ANCM), installed by the ASP.NET Core Hosting Bundle together with the .NET runtimes.',
      },
      {
        kind: 'list',
        items: [
          'A site has one or more bindings and a root application. Example: site `Helpdesk`, binding `https *:443 helpdesk.northwind.example`.',
          'An application is a URL path with its own code and its own application pool, for example `/kb` under that site.',
          'A virtual directory maps a URL path to a folder (even on another drive or share) and runs inside its parent application, for example `/kb/images`.',
          'An application pool is the process boundary: identity, .NET CLR setting, recycling and failure rules. One app per pool keeps crashes, memory and permissions apart.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Installation order matters. Add the Web Server (IIS) role first, with the role services the app needs (Windows Authentication, for example, is optional and not installed by default). Then run the Hosting Bundle for the .NET version the app targets, and restart IIS. A bundle installed before IIS has nothing to register with and must be repaired afterwards. Bundles for different .NET versions install side by side.',
      },
      {
        kind: 'code',
        caption:
          'Preparing a server and a site with PowerShell (WebAdministration and IISAdministration modules).',
        code: text(`Install-WindowsFeature Web-Server, Web-Windows-Auth -IncludeManagementTools
# ...run the ASP.NET Core Hosting Bundle installer, then:
net stop was /y
net start w3svc

New-WebAppPool -Name 'HelpdeskPool'
Set-ItemProperty IIS:\\AppPools\\HelpdeskPool -Name managedRuntimeVersion -Value ''
New-IISSite -Name 'Helpdesk' -PhysicalPath 'E:\\Sites\\Helpdesk' -BindingInformation '*:80:helpdesk.northwind.example'
Set-ItemProperty IIS:\\Sites\\Helpdesk -Name applicationPool -Value 'HelpdeskPool'
icacls 'E:\\Sites\\Helpdesk\\App_Data' /grant 'IIS AppPool\\HelpdeskPool:(OI)(CI)M'`),
      },
      {
        kind: 'paragraph',
        text: 'An empty `managedRuntimeVersion` is what IIS Manager calls No Managed Code, the right setting for ASP.NET Core. Classic ASP.NET on .NET Framework 4.x needs v4.0 instead. The pool identity ApplicationPoolIdentity gives each pool a virtual account named after the pool, so the last line grants write access to one folder for exactly one app.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'The identical steps work for vendor applications: read their prerequisite list first (IIS role services, .NET or Hosting Bundle versions, URL Rewrite), give them their own pool and a low-privilege identity, and keep their connection strings in configuration on the server.',
      },
    ],
    concepts: [
      {
        term: 'Bindings, host names and SNI',
        text: 'A binding is protocol, IP address, port and host name. Sites can share an IP and port when their host names differ. For HTTPS, Server Name Indication lets the client announce the host name during the TLS handshake, so each host on the same IP and port can present its own certificate. A binding stores the certificate’s thumbprint, so after a renewal the binding must be pointed at the new certificate.',
      },
      {
        term: 'In-process and out-of-process',
        text: 'In-process hosting (the default) loads the app into `w3wp.exe` and serves it with the IIS HTTP Server; each in-process app needs its own pool. Out-of-process hosting runs the app as a separate process with Kestrel, and ANCM forwards requests to it. The `hostingModel` attribute in `web.config` (or `AspNetCoreHostingModel` in the project file) chooses.',
      },
      {
        term: 'The generated web.config',
        text: '`dotnet publish` writes a `web.config` that registers the module and names the program to run. Settings for one app, such as its environment name, go into `environmentVariables` there. `launchSettings.json` is a development file and IIS never reads it.',
        code: text(`<configuration>
  <location path="." inheritInChildApplications="false">
    <system.webServer>
      <handlers>
        <add name="aspNetCore" path="*" verb="*" modules="AspNetCoreModuleV2" resourceType="Unspecified" />
      </handlers>
      <aspNetCore processPath=".\\Helpdesk.exe" stdoutLogEnabled="false"
                  stdoutLogFile=".\\logs\\stdout" hostingModel="inprocess">
        <environmentVariables>
          <environmentVariable name="ASPNETCORE_ENVIRONMENT" value="Test" />
        </environmentVariables>
      </aspNetCore>
    </system.webServer>
  </location>
</configuration>`),
      },
      {
        term: 'Pool lifecycle',
        text: 'A pool stops its worker process after 20 idle minutes by default and recycles it every 1,740 minutes. A cold start costs the next request; AlwaysRunning, no idle timeout and preload avoid it. Rapid-fail protection stops a pool whose process crashes 5 times within 5 minutes, and a stopped pool makes HTTP.sys return 503. Anything kept only in memory, including Data Protection keys when no user profile is loaded, is lost at each recycle.',
      },
      {
        term: 'Request filtering',
        text: 'IIS checks requests before the app sees them. `requestLimits` caps the body size (`maxAllowedContentLength`, in bytes, default 30,000,000), URL and query string length; a rejection shows as a 404 with a substatus such as 404.13. ASP.NET Core has its own body size limit, so big uploads need both raised.',
      },
    ],
    examples: [
      {
        title: 'Reading the error code first',
        goal: 'Map the status and substatus on an error page to where the fault is.',
        code: text(`403.14  Directory listing denied  -> no web.config/app in the folder: site points at the wrong path
500.19  Configuration invalid     -> IIS cannot parse web.config: missing module (ANCM, URL Rewrite) or bad XML
500.30  App failed to start       -> in-process app threw during startup: read the exception
500.31  Native dependencies       -> in-process: the required .NET runtime was not found
500.35  Multiple in-process apps  -> two in-process apps share one pool
502.5   Out-of-process startup    -> the app process could not start: path, runtime or crash
503     Service unavailable       -> pool stopped (rapid-fail, manual stop) or overloaded queue`),
        steps: [
          'Errors below 500.30 come from IIS before any of your code runs: look at configuration and installed modules.',
          'From 500.30 on, ANCM tried to start your app: look at the Application event log and the app’s logs.',
          'A 503 for every request usually means the pool is stopped; the System log says why.',
        ],
      },
      {
        title: 'Getting a startup exception out of a 500.30',
        goal: 'See why the `Helpdesk` app does not start after a deployment.',
        code: text(`1. Event Viewer > Windows Logs > Application: entries from "IIS AspNetCore Module V2"
2. Or temporarily in web.config:  stdoutLogEnabled="true" stdoutLogFile=".\\logs\\stdout"
   (the pool identity needs write access to the folder; read logs\\stdout_*.log)
3. Or in a console on the server, from the site folder:  .\\Helpdesk.exe
   Unhandled exception. System.InvalidOperationException:
     Connection string 'Tickets' was not found.`),
        steps: [
          'The event log usually holds the exception text already.',
          'The stdout log captures what the app writes to the console. Switch it off again afterwards: it is not rotated and can fill the disk.',
          'Running the app by hand shows the error immediately, but under your account rather than the pool identity, so permission problems may not reproduce.',
          'Here the fix is configuration, not IIS: add the connection string to the production settings.',
        ],
      },
      {
        title: 'Deploying without locked files',
        goal: 'Replace the binaries of a running in-process app.',
        code: text(`Copy-Item .\\app_offline.htm E:\\Sites\\Helpdesk\\           # ANCM stops the app, serves this page
robocopy .\\publish E:\\Sites\\Helpdesk /MIR /XD logs App_Data /XF app_offline.htm
Remove-Item E:\\Sites\\Helpdesk\\app_offline.htm             # next request starts the new build`),
        steps: [
          'While the app runs, its DLLs are loaded and cannot be overwritten.',
          'The presence of `app_offline.htm` makes ANCM shut the app down gracefully and show that page to visitors.',
          'Exclude folders that hold runtime data, such as logs and uploads, from the mirror copy.',
          'Web Deploy and most deployment tools automate the same sequence; stopping and starting the pool also works.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Granting Everyone or running as LocalSystem',
        text: 'Broad rights make permission errors disappear and turn any bug in the app into a server compromise. Grant the pool’s own account (`IIS AppPool\\<pool>`) exactly the folder rights it needs, or use a dedicated domain account when the app must reach other servers with Windows authentication (a pool virtual account appears there as the computer account).',
      },
      {
        title: 'Forgetting the condition on an HTTPS redirect rule',
        text: 'A URL Rewrite rule that redirects everything to HTTPS also matches HTTPS requests and loops. Limit it with a condition on the `{HTTPS}` server variable being off.',
      },
      {
        title: 'Looking at the wrong time in the IIS log',
        text: 'W3C log fields `date` and `time` are UTC, while Event Viewer shows local time. Convert before correlating. `time-taken` is milliseconds, and `sc-status` and `sc-substatus` together form codes like 401.2.',
      },
      {
        title: 'Expecting a server-wide variable to configure one site',
        text: 'A machine-level `ASPNETCORE_ENVIRONMENT` changes every app on the server. Put per-app settings in that app’s `web.config` or in its own pool’s environment variables.',
      },
      {
        title: 'Leaving the stdout log on',
        text: 'The stdout log is a troubleshooting switch. Left on in production, it grows without limit. Use real logging providers for normal operation.',
      },
    ],
    api: [
      {
        name: 'Install-WindowsFeature',
        signature: 'Install-WindowsFeature Web-Server -IncludeManagementTools',
        summary: 'Adds the IIS role and role services on Windows Server.',
      },
      {
        name: 'New-IISSite',
        signature: "New-IISSite -Name ... -PhysicalPath ... -BindingInformation 'IP:port:host'",
        summary: 'Creates a site (IISAdministration module).',
      },
      {
        name: 'Start-WebAppPool / Stop-WebAppPool / Restart-WebAppPool',
        signature: "Restart-WebAppPool -Name 'HelpdeskPool'",
        summary: 'Controls an application pool (WebAdministration module).',
      },
      {
        name: 'appcmd',
        signature: '%windir%\\system32\\inetsrv\\appcmd list apppools',
        summary: 'Command-line tool to list and change sites, apps, pools and configuration.',
      },
      {
        name: 'iisreset',
        summary: 'Restarts all IIS services; needed after installing the Hosting Bundle.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: Host ASP.NET Core on Windows with IIS',
        'https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/iis/',
      ),
      doc(
        'Microsoft Learn: Troubleshoot ASP.NET Core on Azure App Service and IIS',
        'https://learn.microsoft.com/en-us/aspnet/core/test/troubleshoot-azure-iis',
      ),
      doc(
        'Microsoft Learn: ASP.NET Core Module (ANCM) for IIS',
        'https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/aspnet-core-module',
      ),
      doc(
        'Microsoft Learn: Application pool identities',
        'https://learn.microsoft.com/en-us/iis/manage/configuring-security/application-pool-identities',
      ),
    ],
  },
];
