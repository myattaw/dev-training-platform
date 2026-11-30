import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, json, text } from '../helpers';

export const azureLessons: readonly LessonSource[] = [
  {
    skillId: 'az-identity-security',
    version: 1,
    versions: 'Microsoft Entra ID, Azure RBAC, Key Vault and Azure.Identity for .NET as of 2026',
    summary:
      'How Azure decides who may do what: identities in Microsoft Entra ID, role assignments at a scope, managed identities instead of stored secrets, Key Vault for the secrets that remain, and the logs you need when something goes wrong.',
    objectives: [
      'Predict effective access from role assignments and the management group, subscription, resource group and resource hierarchy.',
      'Distinguish app registrations, service principals and managed identities, and choose system-assigned or user-assigned identities.',
      'Pick the narrowest role and scope for a task, separating control-plane from data-plane permissions.',
      'Connect apps to Key Vault through managed identities, Key Vault references and `DefaultAzureCredential`.',
      'Explain what private endpoints change, and which logs record control-plane and data-plane operations.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every person, group and application that can act in Azure is a security principal in a Microsoft Entra ID tenant. Access to Azure resources is granted with Azure role-based access control (RBAC): a role assignment joins three things, a principal (who), a role definition (which actions) and a scope (where).',
      },
      {
        kind: 'paragraph',
        text: 'Scopes form a hierarchy: management group, then subscription, then resource group, then resource. An assignment applies at its scope and to everything below it, including resources created later. It never applies upward or sideways to a sibling resource group. Assignments are additive: a principal’s effective permissions are the union of every assignment that reaches the resource, and only deny assignments (set by Azure features such as deployment stacks, not by ordinary role assignment) take access away.',
      },
      {
        kind: 'code',
        caption: 'Role assignments for one person, and what they add up to.',
        code: text(`Principal   Role          Scope
lena        Reader        /subscriptions/<sub-id>
lena        Contributor   /subscriptions/<sub-id>/resourceGroups/rg-billing

Effect: Lena can read every resource in the subscription (including future ones),
and manage resources in rg-billing only. In rg-catalog she can still only read.`),
      },
      {
        kind: 'paragraph',
        text: 'Roles split into two planes. Control-plane actions manage resources through Azure Resource Manager (create a vault, change its network settings). Data-plane actions use what is inside (read a secret value, write a blob, receive a message). Built-in roles reflect this: Owner and Contributor have broad control-plane actions but no data actions, while roles such as Key Vault Secrets User, Storage Blob Data Reader and Azure Service Bus Data Receiver grant data access.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Contributor can change everything but cannot grant access; User Access Administrator can grant access but cannot change resources; Owner can do both. Keep Owner rare.',
      },
    ],
    concepts: [
      {
        term: 'App registration and service principal',
        text: 'An app registration is the global definition of an application (its client ID, redirect URIs, credentials). The service principal (shown as an enterprise application) is that application’s identity inside a particular tenant, and it is what role assignments are made to. A client secret or certificate is only the credential it signs in with.',
      },
      {
        term: 'Managed identities',
        text: 'A managed identity is a service principal whose credentials Azure creates, stores and rotates, so your code holds no secret. The platform hands tokens to the app through a local endpoint. An identity grants nothing by itself: it still needs role assignments.',
      },
      {
        term: 'System-assigned versus user-assigned',
        text: 'A system-assigned identity belongs to one resource and is deleted with it; recreating the app creates a different principal that needs its access granted again. A user-assigned identity is a standalone resource that can be attached to many apps and outlives them, so one set of role assignments serves all of them.',
      },
      {
        term: 'Key Vault permission models',
        text: 'A vault authorizes data-plane access either with Azure RBAC (recommended, `enableRbacAuthorization: true`) or with legacy access policies. With access policies, data-plane role assignments are ignored, and anyone who can modify the vault can add a policy for themselves. Under RBAC, Key Vault Secrets User reads secret values; Key Vault Reader reads only metadata.',
      },
      {
        term: '`DefaultAzureCredential`',
        text: 'A credential that tries a chain of sources in order: environment variables, workload identity, managed identity, then developer tools such as Visual Studio, the Azure CLI, Azure PowerShell and the Azure Developer CLI. A source that is not configured is skipped; a source that is configured but fails stops the chain with an error. The same code therefore uses a managed identity in Azure and your own sign-in on your laptop.',
      },
      {
        term: 'Private endpoints',
        text: 'A private endpoint gives a service (a storage account, a vault) a private IP address in your virtual network, so you can disable public network access. It changes the network path only: callers still need tokens and roles. Name resolution must return the private IP, which is what the `privatelink` private DNS zones linked to the VNet are for.',
      },
    ],
    examples: [
      {
        title: 'Give a web app access to one secret, without a secret',
        goal: 'Let an App Service app read a database password from Key Vault using its own identity.',
        code: text(`# 1. Turn on the app's system-assigned managed identity; note the principalId it prints
az webapp identity assign --name app-invoices --resource-group rg-invoices

# 2. Grant that identity the data-plane role on this vault only
az role assignment create \\
  --assignee-object-id <principalId> \\
  --assignee-principal-type ServicePrincipal \\
  --role "Key Vault Secrets User" \\
  --scope /subscriptions/<sub-id>/resourceGroups/rg-invoices/providers/Microsoft.KeyVault/vaults/kv-invoices

# 3. Point an app setting at the secret instead of storing its value
az webapp config appsettings set --name app-invoices --resource-group rg-invoices \\
  --settings "InvoicesDb=@Microsoft.KeyVault(VaultName=kv-invoices;SecretName=InvoicesDb)"`),
        steps: [
          'The identity is a service principal that only this app can obtain tokens for.',
          'The scope is the vault itself and the role reads secret values only: no control-plane rights, nothing outside this vault.',
          'The app setting holds a Key Vault reference. App Service resolves it with the app’s managed identity and the code reads `InvoicesDb` like any other setting. Without a version, the reference follows the latest version of the secret.',
          'If the identity is missing or lacks the role, or the vault is unreachable, the reference is not resolved and the app sees the literal `@Microsoft.KeyVault(...)` text. The portal shows the reference status for each setting.',
        ],
      },
      {
        title: 'One credential for laptop and cloud',
        goal: 'Read a secret from code that works locally with a developer sign-in and in Azure with a user-assigned identity.',
        code: fragment(
          'csharp',
          `// Packages: Azure.Identity, Azure.Security.KeyVault.Secrets
using Azure.Identity;
using Azure.Security.KeyVault.Secrets;

var credential = new DefaultAzureCredential(new DefaultAzureCredentialOptions
{
    // Needed when the app has more than one user-assigned identity:
    // which one should the managed identity credential use?
    ManagedIdentityClientId = builder.Configuration["IdentityClientId"],
});

var secrets = new SecretClient(new Uri("https://kv-invoices.vault.azure.net/"), credential);
KeyVaultSecret apiKey = await secrets.GetSecretAsync("PartnerApiKey");`,
        ),
        steps: [
          'On a laptop nothing in the managed identity part of the chain is available, so a developer tool credential (for example `az login`) supplies the token. The developer needs their own role on the vault.',
          'In Azure the managed identity credential succeeds first. With several user-assigned identities and no system-assigned one, the platform cannot guess, so the client ID selects one.',
          'Leftover `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and `AZURE_CLIENT_SECRET` app settings activate the environment credential, which comes first; if that secret has expired, the chain stops there with an authentication error and never reaches the managed identity.',
          'In production you can pin the source instead, for example with `ManagedIdentityCredential`, so the chain cannot pick up something unexpected.',
        ],
      },
      {
        title: 'Choosing role and scope',
        goal: 'Match three tasks to the narrowest assignment that works.',
        code: text(`Task                                              Role                          Scope
Pipeline deploys code to one web app              Website Contributor           that web app
Team lead grants teammates Reader, changes nothing User Access Administrator     rg-analytics
Function reads messages from one queue            Azure Service Bus Data Receiver   that queue`),
        steps: [
          'Narrow the scope first: one resource is better than a resource group, and a resource group is better than a subscription.',
          'Then pick the weakest role with the right kind of action: management, access administration or data.',
          'Contributor on the subscription would let a compromised pipeline change everything; Reader on a queue cannot receive messages, because receiving is a data action.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Thinking a role name carries its own scope',
        text: 'Contributor on `rg-orders` gives nothing in `rg-payments`, even in the same subscription. Read every assignment as role plus scope, and check access with the portal’s "Check access" view rather than by role name.',
      },
      {
        title: 'Expecting Contributor or Owner to read secrets',
        text: 'Under the RBAC permission model, managing a vault and reading its secrets are different planes. A `403 ForbiddenByRbac` for a Contributor is correct behavior; assign Key Vault Secrets User where secret values are needed.',
      },
      {
        title: 'Recreating an app with a system-assigned identity',
        text: 'The new app gets a new principal, so old role assignments point at an identity that no longer exists. Use a user-assigned identity when access must survive redeployments or be shared by several apps.',
      },
      {
        title: 'Committing local settings files',
        text: '`local.settings.json` and similar files often contain real keys. If one is committed, rotate the key immediately (a storage account has two keys, so move apps to the other one first), then remove and ignore the file, and replace the key with a managed identity.',
      },
      {
        title: 'Looking for secret reads in the Activity Log',
        text: 'The Activity Log records control-plane operations such as creating or deleting a vault. Reading or deleting individual secrets is a data-plane operation, recorded only in the vault’s resource logs, and only if a diagnostic setting sent them to Log Analytics or storage before the incident. Configure diagnostic settings up front.',
      },
    ],
    api: [
      {
        name: 'az role assignment create',
        signature: 'az role assignment create --assignee-object-id ID --role NAME --scope SCOPE',
        summary: 'Grants a role to a principal at a scope.',
      },
      {
        name: 'az webapp identity assign',
        signature: 'az webapp identity assign --name APP --resource-group RG [--identities ID]',
        summary: 'Enables the system-assigned identity, or attaches user-assigned identities.',
      },
      {
        name: 'Key Vault reference',
        signature: '@Microsoft.KeyVault(SecretUri=https://VAULT.vault.azure.net/secrets/NAME/)',
        summary:
          'An App Service or Functions app setting resolved from Key Vault with the app’s identity.',
      },
      {
        name: 'DefaultAzureCredential',
        signature: 'new DefaultAzureCredential(options?)',
        summary:
          'A credential chain that works with managed identities in Azure and developer tools locally.',
      },
      {
        name: 'ManagedIdentityCredential',
        signature: 'new ManagedIdentityCredential(ManagedIdentityId.FromUserAssignedClientId(id))',
        summary: 'Uses exactly one managed identity, with no fallback.',
      },
    ],
    patterns: [
      {
        title: 'No secrets between Azure services',
        text: 'For storage, Service Bus, Key Vault, SQL Database and most other services, use the app’s managed identity with a data-plane role instead of connection strings with keys. Many services let you disable key-based access entirely once nothing needs it.',
      },
      {
        title: 'Incident response order',
        text: 'When a credential leaks: contain first (rotate or revoke it, moving consumers to a second key or to a managed identity so nothing breaks), keep the logs as evidence, investigate access with resource logs and sign-in logs, then fix the root cause, for example with secret scanning on the repository.',
      },
    ],
    docs: [
      doc(
        'What is Azure role-based access control?',
        'https://learn.microsoft.com/en-us/azure/role-based-access-control/overview',
      ),
      doc(
        'Managed identities for Azure resources',
        'https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/overview',
      ),
      doc(
        'Use Key Vault references in App Service and Azure Functions',
        'https://learn.microsoft.com/en-us/azure/app-service/app-service-key-vault-references',
      ),
      doc(
        'Credential chains in the Azure Identity library for .NET',
        'https://learn.microsoft.com/en-us/dotnet/azure/sdk/authentication/credential-chains',
      ),
    ],
  },
  {
    skillId: 'az-functions',
    version: 1,
    versions: 'Azure Functions runtime 4.x, .NET 10 isolated worker model, as of 2026',
    summary:
      'Writing event-driven code with Azure Functions: one trigger per function, bindings for data, the .NET isolated worker model, configuration and identity-based connections, safe retries, hosting plans, Durable Functions and monitoring.',
    objectives: [
      'Choose a trigger and bindings for a task, and read NCRONTAB timer schedules.',
      'Set up a .NET isolated worker app: `Program.cs`, dependency injection and settings in Azure versus `local.settings.json`.',
      'Connect to services with identity-based connections and the right data role.',
      'Predict what happens to a failing message for Queue storage and Service Bus triggers, and make handlers idempotent.',
      'Choose a hosting plan with cold starts and HTTP limits in mind.',
      'Write deterministic Durable Functions orchestrators, and trace an invocation in Application Insights.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A function app is a deployment unit containing one or more functions. Each function has exactly one trigger, which decides when it runs: an HTTP request, a timer, a queue or Service Bus message, a new blob, an Event Grid event, a Cosmos DB change. Bindings are optional declarative connections to data: input bindings read something for you, output bindings write the function’s results without client code.',
      },
      {
        kind: 'paragraph',
        text: 'For .NET, functions run in the isolated worker model: your code is a normal .NET console app in its own process, talking to the Functions host. You choose the .NET version and package versions, and you configure dependency injection, middleware and logging in `Program.cs` like any other .NET app. The older in-process model, which ran inside the host and shared its assemblies, reaches end of support on November 10, 2026.',
      },
      {
        kind: 'code',
        caption: 'Program.cs for an isolated worker app.',
        code: fragment(
          'csharp',
          `using Microsoft.Azure.Functions.Worker.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

var builder = FunctionsApplication.CreateBuilder(args);
builder.ConfigureFunctionsWebApplication(); // ASP.NET Core integration for HTTP triggers

builder.Services.AddSingleton<IReservationStore, TableReservationStore>();

builder.Build().Run();`,
        ),
      },
      {
        kind: 'code',
        caption:
          'A Service Bus-triggered function. The class is created through dependency injection.',
        code: fragment(
          'csharp',
          `public class ReserveStock(IReservationStore store, ILogger<ReserveStock> logger)
{
    [Function(nameof(ReserveStock))]
    public async Task Run(
        [ServiceBusTrigger("stock-requests", Connection = "StockBus")] StockRequest request)
    {
        if (await store.ExistsAsync(request.RequestId))
        {
            logger.LogInformation("Request {RequestId} already handled", request.RequestId);
            return;
        }
        await store.ReserveAsync(request.RequestId, request.Sku, request.Quantity);
    }
}

public record StockRequest(string RequestId, string Sku, int Quantity);`,
        ),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Every message-based trigger delivers at least once. Write each function so that running it twice for the same message does no harm.',
      },
    ],
    concepts: [
      {
        term: 'NCRONTAB schedules',
        text: 'Timer triggers use six fields: second, minute, hour, day of month, month, day of week. `0 15 3 * * *` runs daily at 03:15:00; `0 */10 * * * *` every ten minutes. Five-field Unix cron habits shift every field by one. Times are UTC unless the app sets a time zone (`WEBSITE_TIME_ZONE`, not supported on every plan). When the app is scaled out, a lock in the storage account makes each occurrence run on one instance only.',
      },
      {
        term: 'Settings and connections',
        text: '`local.settings.json` is read only by local tools (Core Tools, Visual Studio) and is not deployed; in Azure, values come from the app’s application settings. A binding’s `Connection` property names a setting or a setting prefix, not the resource itself.',
      },
      {
        term: 'Identity-based connections',
        text: 'Instead of a connection string, set `<prefix>__fullyQualifiedNamespace` (Service Bus, Event Hubs) or `<prefix>__serviceUri` / `<prefix>__queueServiceUri` (Storage). The extension then authenticates with the app’s managed identity, which needs a data role such as Azure Service Bus Data Receiver or Storage Queue Data Contributor.',
      },
      {
        term: 'Poison messages',
        text: 'Queue storage triggers retry a message up to `maxDequeueCount` times (5 by default, set in host.json) and then move it to a queue named `<queue>-poison`. Service Bus counts deliveries itself and moves a message to the queue’s dead-letter subqueue after the max delivery count. Both depend on your function failing: an exception that is caught and swallowed marks the message as processed.',
      },
      {
        term: 'Hosting and cold starts',
        text: 'Consumption-style plans scale to zero, so the first request after a quiet period waits for an instance to start. Flex Consumption (with always-ready instances) and Premium keep instances warm at a cost. Independently of `functionTimeout`, an HTTP request through the front end must be answered within 230 seconds, so long work should be accepted with `202` and finished in the background.',
      },
      {
        term: 'Durable Functions replay',
        text: 'An orchestrator rebuilds its state by re-running its code from the start after each awaited task, using recorded results from its history. Its code must therefore be deterministic: use `context.CurrentUtcDateTime` instead of `DateTime.UtcNow`, `context.NewGuid()` instead of `Guid.NewGuid()`, and put I/O in activities.',
      },
    ],
    examples: [
      {
        title: 'A nightly job and an output binding',
        goal: 'Run cleanup at 03:15 UTC every day, and send a welcome email request to a queue for each new signup posted over HTTP.',
        code: fragment(
          'csharp',
          `public class Housekeeping(ICartStore carts)
{
    [Function("PurgeExpiredCarts")]
    public Task Purge([TimerTrigger("0 15 3 * * *")] TimerInfo timer) =>
        carts.DeleteExpiredAsync();
}

public class Signups
{
    [Function("Signup")]
    public async Task<SignupOutput> Run(
        [HttpTrigger(AuthorizationLevel.Function, "post")] HttpRequest request)
    {
        var signup = await request.ReadFromJsonAsync<SignupForm>();
        return new SignupOutput
        {
            WelcomeEmail = signup?.Email,              // written to the queue when not null
            Response = new AcceptedResult(),           // 202 to the caller
        };
    }
}

public class SignupOutput
{
    [QueueOutput("welcome-emails", Connection = "MailQueue")]
    public string? WelcomeEmail { get; set; }

    [HttpResult]
    public IActionResult Response { get; set; } = new OkResult();
}

public record SignupForm(string Email);`,
        ),
        steps: [
          'The timer schedule has six fields starting with seconds: second 0, minute 15, hour 3, every day.',
          'The HTTP function returns a type with two outputs: the property marked `[QueueOutput]` becomes a queue message, and the `[HttpResult]` property is the HTTP response.',
          '`Connection = "MailQueue"` refers to settings named `MailQueue` (a connection string) or `MailQueue__queueServiceUri` (identity-based), not to the queue.',
          'Each function still has exactly one trigger; to react to two sources, write two functions that share a service.',
        ],
      },
      {
        title: 'Settings locally and in Azure',
        goal: 'Run the same app locally with the storage emulator and in Azure with a managed identity.',
        code: json(`{
  "IsEncrypted": false,
  "Values": {
    "AzureWebJobsStorage": "UseDevelopmentStorage=true",
    "FUNCTIONS_WORKER_RUNTIME": "dotnet-isolated",
    "StockBus__fullyQualifiedNamespace": "sb-shop-dev.servicebus.windows.net",
    "MailQueue": "UseDevelopmentStorage=true"
  }
}`),
        steps: [
          'This is `local.settings.json`. Keep it out of source control; it is for your machine only.',
          'In Azure, create the same names as application settings: `StockBus__fullyQualifiedNamespace` pointing at the production namespace, and `MailQueue__queueServiceUri` instead of a connection string.',
          'Locally, the identity-based Service Bus connection uses your developer sign-in; in Azure it uses the app’s managed identity. Both need a data role on the namespace or queue.',
        ],
      },
      {
        title: 'A deterministic orchestrator',
        goal: 'Send a reminder 24 hours after an order unless it has been paid, with logging that does not repeat on replay.',
        code: fragment(
          'csharp',
          `[Function(nameof(PaymentReminder))]
public static async Task PaymentReminder([OrchestrationTrigger] TaskOrchestrationContext context)
{
    var logger = context.CreateReplaySafeLogger(nameof(PaymentReminder));
    var orderId = context.GetInput<string>()!;
    logger.LogInformation("Waiting for payment of {OrderId}", orderId);

    var remindAt = context.CurrentUtcDateTime.AddHours(24);
    await context.CreateTimer(remindAt, CancellationToken.None);

    var paid = await context.CallActivityAsync<bool>(nameof(IsOrderPaid), orderId);
    if (!paid)
        await context.CallActivityAsync(nameof(SendReminderEmail), orderId);
}`,
        ),
        steps: [
          'The deadline is computed from `context.CurrentUtcDateTime`, which returns the same value on every replay. `DateTime.UtcNow` would move the deadline each time.',
          'Checking payment calls a database, so it is an activity. Its result is recorded in history, and replays reuse it instead of querying again.',
          'The replay-safe logger writes the line once, not once per replay.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Writing a five-field cron expression',
        text: '`*/5 * * * *` is not "every five minutes" in Functions: with six fields the first is seconds. Count the fields and start with the seconds value, as in `0 */5 * * * *`.',
      },
      {
        title: 'Catching every exception in a message handler',
        text: 'A function that logs and returns normally is a success as far as the trigger is concerned, so the message is deleted: no retries, no poison queue or dead-letter queue, and the work is silently lost. Log for context, then rethrow.',
        wrong: fragment(
          'csharp',
          `try { await importer.ImportAsync(line); }
catch (Exception ex) { logger.LogError(ex, "Import failed"); }`,
        ),
        right: fragment(
          'csharp',
          `try { await importer.ImportAsync(line); }
catch (Exception ex)
{
    logger.LogError(ex, "Import failed");
    throw; // let the trigger retry and eventually dead-letter
}`,
        ),
      },
      {
        title: 'Assuming retries are safe because they are rare',
        text: 'A message is redelivered whenever the function fails after doing part of its work, for example after charging a card but before recording it. Use a stable business key: pass it to external APIs as an idempotency key, use upserts or insert-if-absent writes, and skip work already recorded.',
      },
      {
        title: 'Deploying and expecting local.settings.json to come along',
        text: 'Settings that exist only in `local.settings.json` are missing in Azure, which typically shows up as a null connection string at startup. Create application settings in Azure (as Key Vault references or identity-based settings for anything sensitive).',
      },
      {
        title: 'Doing I/O or reading the clock in an orchestrator',
        text: 'HTTP calls, database queries, `DateTime.UtcNow`, `Guid.NewGuid()` and random numbers produce different results on each replay, and direct calls run again every time. Move them to activities or use the context’s deterministic APIs.',
      },
    ],
    api: [
      {
        name: '[Function]',
        signature: '[Function("Name")]',
        summary: 'Marks a method as a function; the trigger attribute is on one of its parameters.',
      },
      {
        name: 'Triggers',
        signature:
          '[HttpTrigger] [TimerTrigger("0 0 * * * *")] [QueueTrigger("q")] [ServiceBusTrigger("q")] [BlobTrigger("c/{name}")]',
        summary: 'One per function; decides when it runs and what the first parameter contains.',
      },
      {
        name: 'Output bindings',
        signature: '[QueueOutput("q")] [BlobOutput("c/{id}.json")] [ServiceBusOutput("q")]',
        summary:
          'On the method (for the return value) or on properties of a multi-output return type.',
      },
      {
        name: 'host.json',
        signature: '{ "version": "2.0", "extensions": { "queues": { "maxDequeueCount": 5 } } }',
        summary: 'App-wide runtime settings: extension behavior, logging, sampling, timeouts.',
      },
      {
        name: 'TaskOrchestrationContext',
        signature:
          'CallActivityAsync, CreateTimer, CurrentUtcDateTime, NewGuid, CreateReplaySafeLogger',
        summary: 'The deterministic API an orchestrator uses instead of direct I/O and clocks.',
      },
    ],
    patterns: [
      {
        title: 'Asynchronous request-reply',
        text: 'For work that takes longer than an HTTP request should, the HTTP function enqueues a message or starts an orchestration and returns `202 Accepted` with a status URL. Durable Functions provides this out of the box: the HTTP starter returns status endpoints the client polls.',
      },
      {
        title: 'Tracing one invocation',
        text: 'Application Insights correlates the request, traces, dependencies and exceptions of one invocation with a shared `operation_Id`; query by it to see everything that happened. Remember that adaptive sampling keeps only a share of telemetry by default, so count executions from the source (queue metrics, for example) or exclude requests from sampling when exact numbers matter.',
      },
    ],
    docs: [
      doc(
        'Guide for running C# Azure Functions in the isolated worker model',
        'https://learn.microsoft.com/en-us/azure/azure-functions/dotnet-isolated-process-guide',
      ),
      doc(
        'Azure Functions triggers and bindings concepts',
        'https://learn.microsoft.com/en-us/azure/azure-functions/functions-triggers-bindings',
      ),
      doc(
        'Timer trigger for Azure Functions',
        'https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-timer',
      ),
      doc(
        'Durable orchestrator code constraints',
        'https://learn.microsoft.com/en-us/azure/azure-functions/durable/durable-functions-code-constraints',
      ),
    ],
  },
];
