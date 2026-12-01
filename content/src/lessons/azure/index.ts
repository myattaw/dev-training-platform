import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, json, text, ts, yaml } from '../helpers';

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
  {
    skillId: 'az-service-bus',
    version: 1,
    versions:
      'Azure Service Bus (Standard and Premium tiers) with Azure.Messaging.ServiceBus 7.x for .NET, as of 2026',
    summary:
      'How Azure Service Bus moves business messages reliably between services: queues and topics, locks and settlement, redelivery and dead-lettering, sessions for ordering, and the consumer and publisher patterns that keep data correct when messages arrive twice.',
    objectives: [
      'Choose a queue for competing consumers and a topic with filtered subscriptions for publish-subscribe.',
      'Process messages in PeekLock mode and settle each one correctly: complete, abandon or dead-letter.',
      'Explain lock expiry, delivery counts and duplicate detection, and what each one does and does not protect against.',
      'Use sessions to process related messages in order while keeping parallelism across sessions.',
      'Publish reliably with the transactional outbox, consume idempotently, and operate the dead-letter queue.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Service Bus is Azure’s enterprise message broker. A namespace contains queues and topics. A queue delivers each message to one receiver, so several receivers on one queue share the work (competing consumers). A topic copies each message into every one of its subscriptions, and each subscription behaves like a queue for its own receivers (publish-subscribe). Subscription rules (SQL filters or cheaper correlation filters on message properties) decide which messages a subscription gets.',
      },
      {
        kind: 'paragraph',
        text: 'Receivers choose a receive mode. In ReceiveAndDelete, the broker deletes the message as it hands it over: fast, but a crash loses it (at most once). In PeekLock, the default, the message is locked for the receiver and stays in the queue until the receiver settles it:',
      },
      {
        kind: 'list',
        items: [
          'Complete: the work succeeded; the message is removed.',
          'Abandon: give it back now; it can be received again immediately.',
          'Dead-letter: it can never succeed; move it to the dead-letter subqueue with a reason.',
          'Defer: set it aside to be received later by its sequence number.',
          'No settlement before the lock expires: it becomes available again, as if abandoned.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Every new delivery increments the message’s `DeliveryCount`. When it exceeds the entity’s max delivery count (10 by default), Service Bus moves the message to the dead-letter queue with reason `MaxDeliveryCountExceeded`. That is the built-in retry for transient failures, and the reason consumers must expect to see a message more than once.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Some settings can only be chosen when a queue or subscription is created, notably session support and duplicate detection. Decide them up front; changing them later means a new entity and a migration.',
      },
    ],
    concepts: [
      {
        term: 'Lock duration and renewal',
        text: 'A PeekLock lock lasts the entity’s lock duration (1 minute by default, at most 5). If processing takes longer, the lock is lost, settling fails with `MessageLockLost`, and another receiver gets the message. `ServiceBusProcessor` renews locks automatically up to `MaxAutoLockRenewalDuration`; long work needs that set high enough, and an idempotent handler anyway.',
      },
      {
        term: 'Duplicate detection',
        text: 'When enabled, the broker remembers the `MessageId` of every message sent within a time window and silently drops a second send with the same id. It protects against a sender retrying after a timeout, but only if the retry reuses the same id. It does nothing about redelivery to a receiver, which is the same message delivered again, not a new send.',
      },
      {
        term: 'Sessions',
        text: 'On a session-enabled entity, every message carries a `SessionId`, and a session receiver locks a whole session at a time. Messages within a session are processed in order by one receiver, while different sessions are processed in parallel. On an entity without sessions, `SessionId` is just a property and gives no ordering.',
      },
      {
        term: 'The dead-letter queue',
        text: 'Each queue and subscription has a subqueue at `<entity>/$deadletterqueue`. Messages arrive there when they exceed the max delivery count, when a receiver dead-letters them explicitly, or, if dead-lettering on message expiration is enabled, when their time-to-live runs out (otherwise expired messages are just deleted). Dead-lettered messages stay until someone receives them; they are never retried automatically.',
      },
      {
        term: 'Idempotent consumers',
        text: 'Because delivery is at least once, the effect of a message must be safe to apply twice. Record the business id of each processed message in the same database transaction as the effect, or make the effect naturally idempotent (an upsert to a known state rather than an increment).',
      },
      {
        term: 'Transactional outbox',
        text: 'A service cannot commit to its database and send to Service Bus in one transaction. Writing an outbox row in the same transaction as the business change, and publishing outbox rows from a background relay, guarantees that every committed change is eventually published, at least once.',
      },
    ],
    examples: [
      {
        title: 'A processor that settles explicitly',
        goal: 'Process shipment requests so that bad data is dead-lettered at once, transient failures are retried, and nothing is completed before the work is done.',
        code: fragment(
          'csharp',
          `await using var client = new ServiceBusClient(namespaceFqdn, new DefaultAzureCredential());

var processor = client.CreateProcessor("shipment-requests", new ServiceBusProcessorOptions
{
    AutoCompleteMessages = false,
    MaxConcurrentCalls = 8,
    MaxAutoLockRenewalDuration = TimeSpan.FromMinutes(10),
});

processor.ProcessMessageAsync += async args =>
{
    ShipmentRequest? request;
    try
    {
        request = args.Message.Body.ToObjectFromJson<ShipmentRequest>();
    }
    catch (JsonException ex)
    {
        await args.DeadLetterMessageAsync(args.Message, "UnreadableBody", ex.Message);
        return;
    }

    // Throws on a transient failure: the message is not completed and comes back.
    await shipments.CreateIfNewAsync(args.Message.MessageId, request!);
    await args.CompleteMessageAsync(args.Message);
};

processor.ProcessErrorAsync += args =>
{
    logger.LogError(args.Exception, "Service Bus error in {Source}", args.ErrorSource);
    return Task.CompletedTask;
};

await processor.StartProcessingAsync();`,
        ),
        steps: [
          '`AutoCompleteMessages = false` means the handler decides every outcome. With auto-complete on, the processor completes after the handler returns and abandons when it throws.',
          'A body that cannot be parsed will never succeed, so it is dead-lettered immediately with a reason and description, instead of using up ten deliveries.',
          'If `CreateIfNewAsync` throws, the processor abandons the message; it returns with a higher delivery count, and after the max delivery count it lands in the dead-letter queue.',
          '`CompleteMessageAsync` runs last. Completing first would turn PeekLock into at-most-once: a failure afterwards would lose the shipment.',
          'Automatic lock renewal covers slow downstream calls, and `CreateIfNewAsync` keys on the message id so a redelivery does not create a second shipment.',
        ],
      },
      {
        title: 'Delivery counts and dead-lettering, simulated',
        goal: 'See how retries, the max delivery count and explicit dead-lettering interact.',
        code: ts(
          `type Outcome = 'ok' | 'transient' | 'invalid';
interface Message { id: string; deliveryCount: number }

const maxDeliveryCount = 3;
const deadLetter: string[] = [];

function receiveUntilSettled(msg: Message, handle: (m: Message) => Outcome): void {
  for (;;) {
    msg.deliveryCount++;
    const outcome = handle(msg);
    if (outcome === 'ok') {
      console.log(\`\${msg.id}: completed on delivery \${msg.deliveryCount}\`);
      return;
    }
    if (outcome === 'invalid') {
      deadLetter.push(\`\${msg.id} (explicit: InvalidPayload)\`);
      return;
    }
    if (msg.deliveryCount >= maxDeliveryCount) {
      deadLetter.push(\`\${msg.id} (MaxDeliveryCountExceeded)\`);
      return;
    }
    console.log(\`\${msg.id}: abandoned on delivery \${msg.deliveryCount}\`);
  }
}

receiveUntilSettled({ id: 'a', deliveryCount: 0 }, (m) => (m.deliveryCount < 2 ? 'transient' : 'ok'));
receiveUntilSettled({ id: 'b', deliveryCount: 0 }, () => 'invalid');
receiveUntilSettled({ id: 'c', deliveryCount: 0 }, () => 'transient');
console.log('dead-letter queue:', deadLetter.join(', '));`,
          `a: abandoned on delivery 1
a: completed on delivery 2
c: abandoned on delivery 1
c: abandoned on delivery 2
dead-letter queue: b (explicit: InvalidPayload), c (MaxDeliveryCountExceeded)`,
        ),
        steps: [
          'Message `a` hits one transient failure and succeeds on its second delivery: the retry worked without any code.',
          'Message `b` is invalid, so the handler dead-letters it on the first delivery with its own reason.',
          'Message `c` fails every time and is moved by the broker after its third delivery. Too low a max delivery count sends valid messages to the dead-letter queue during short outages.',
        ],
      },
      {
        title: 'A transactional outbox',
        goal: 'Publish an event for every saved booking, even if the process stops right after the database commit.',
        code: fragment(
          'csharp',
          `// In the request: one transaction for the business change and the event.
db.Bookings.Add(booking);
db.Outbox.Add(new OutboxMessage
{
    Id = Guid.NewGuid(),
    Type = "BookingConfirmed",
    Payload = JsonSerializer.Serialize(new { booking.Id, booking.RoomId, booking.Nights }),
});
await db.SaveChangesAsync();

// In a background relay: publish pending rows, then mark them sent.
foreach (var row in await db.Outbox.Where(o => o.SentAt == null).Take(50).ToListAsync())
{
    await sender.SendMessageAsync(new ServiceBusMessage(row.Payload)
    {
        MessageId = row.Id.ToString(),
        Subject = row.Type,
    });
    row.SentAt = DateTimeOffset.UtcNow;
    await db.SaveChangesAsync();
}`,
        ),
        steps: [
          'The booking and the outbox row are saved by one `SaveChangesAsync`, so either both exist or neither does. A crash can no longer leave a booking without its event.',
          'The relay may send a row and crash before marking it sent, so it will send that row again. The `MessageId` is the outbox row id, the same on every attempt, so duplicate detection drops the repeat within its window.',
          'Anything that slips past the window is caught by idempotent consumers. The outbox gives at-least-once publishing, never exactly-once.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Adding a second receiver to get a copy',
        text: 'A new team that starts receiving from an existing queue does not get its own copy: it takes half of the other team’s messages. Publish to a topic and give each consuming service its own subscription.',
      },
      {
        title: 'A new MessageId on every send attempt',
        text: 'A timed-out send may still have arrived. If each retry creates a fresh GUID, duplicate detection cannot recognize the repeat. Derive the id from the business identity (the booking id plus event type, or the outbox row id) and reuse it on retries.',
      },
      {
        title: 'Expecting duplicate detection to stop redeliveries',
        text: 'A message whose lock expired, or whose handler threw, is delivered again with the same id and a higher delivery count. That is not a duplicate send, so the broker delivers it. Only an idempotent consumer handles it.',
      },
      {
        title: 'Setting SessionId on a queue without sessions',
        text: 'The property is accepted silently, but concurrent handlers still finish in any order. Ordering needs a session-enabled entity, chosen at creation, and a session processor (`CreateSessionProcessor`).',
      },
      {
        title: 'Waiting for the dead-letter queue to empty itself',
        text: 'Dead-lettered messages are never retried and do not expire. After fixing the cause, receive them from the dead-letter subqueue, send copies to the main entity, and complete the dead-lettered originals. Changing max delivery count or other settings does not affect messages already there.',
      },
    ],
    api: [
      {
        name: 'CreateProcessor',
        signature: 'client.CreateProcessor(queue, options)',
        summary: 'Event-driven receiving with concurrency and automatic lock renewal.',
      },
      {
        name: 'CreateSessionProcessor',
        signature: 'client.CreateSessionProcessor(queue, options)',
        summary: 'Processes one session at a time per handler, in order within each session.',
      },
      {
        name: 'Settlement',
        signature:
          'CompleteMessageAsync | AbandonMessageAsync | DeadLetterMessageAsync | DeferMessageAsync',
        summary: 'Tells the broker what happened to a PeekLock message.',
      },
      {
        name: 'ServiceBusMessage',
        signature: 'MessageId, SessionId, CorrelationId, ReplyTo, Subject, ApplicationProperties',
        summary: 'Message properties used for deduplication, ordering, correlation and filters.',
      },
      {
        name: 'Dead-letter subqueue',
        signature: 'new ServiceBusReceiverOptions { SubQueue = SubQueue.DeadLetter }',
        summary: 'Receives from `<entity>/$deadletterqueue` for inspection and resubmission.',
      },
    ],
    patterns: [
      {
        title: 'Alarm on the dead-letter queue',
        text: 'Teams monitor the dead-letter message count metric per entity and alert when it grows. A small resubmit tool (or Service Bus Explorer in the portal) moves fixed messages back after an incident, and the dead-letter reason tells on-call whether the cause was bad data or an outage.',
      },
      {
        title: 'Claim check for large payloads',
        text: 'Messages have size limits (256 KB on Standard, larger on Premium). For documents and images, store the payload in Blob Storage and send a small message with a reference, which the receiver uses to fetch it.',
      },
    ],
    docs: [
      doc(
        'Service Bus queues, topics, and subscriptions',
        'https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions',
      ),
      doc(
        'Message transfers, locks, and settlement',
        'https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-transfers-locks-settlement',
      ),
      doc(
        'Service Bus dead-letter queues',
        'https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues',
      ),
      doc(
        'Duplicate detection',
        'https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection',
      ),
    ],
  },
  {
    skillId: 'az-logic-apps-integration',
    version: 1,
    versions: 'Azure Logic Apps (Consumption and Standard) as of 2026',
    summary:
      'How Azure Logic Apps connects systems with workflows of triggers, actions and connectors, handles failures with run-after conditions, scopes and retry policies, and where it fits next to Azure Functions and Service Bus in common integration patterns.',
    objectives: [
      'Model a workflow as one trigger followed by actions, and choose between polling, push and request triggers.',
      'Choose between Logic Apps Consumption and Standard, and between stateful and stateless workflows.',
      'Build try, catch and finally logic with scopes and run-after statuses, and report failures correctly.',
      'Apply retry policies only where repeating a call is safe, and control For each concurrency.',
      'Pick Logic Apps, Functions or Service Bus for a job, and apply the claim check, request-reply and publish-subscribe patterns.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A Logic Apps workflow starts with exactly one trigger and continues with actions. Triggers and actions come from connectors: built-in operations (HTTP, Request, Recurrence, control flow, data operations) that run inside the Logic Apps runtime, and managed connectors (Office 365 Outlook, SharePoint, Salesforce, SAP, Service Bus and hundreds more) hosted by Microsoft, which handle authentication and the target API for you.',
      },
      {
        kind: 'list',
        items: [
          'Polling triggers check the source on an interval (a Recurrence trigger, or "when a file is added" on SFTP), so a run can start up to one interval after the event.',
          'Push (webhook) triggers subscribe to the source and start a run as soon as it calls back.',
          'The Request trigger gives the workflow its own HTTPS endpoint. Pair it with a Response action when the caller waits for a result in the same HTTP exchange.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Behind the designer, every workflow is a JSON definition in the Workflow Definition Language. Each action lists in `runAfter` which predecessors it follows and which of their final statuses (`Succeeded`, `Failed`, `Skipped`, `TimedOut`) let it run. That small rule is the basis of all error handling in Logic Apps.',
      },
      {
        kind: 'paragraph',
        text: 'There are two hosting options. Consumption is multitenant: one workflow per logic app resource, billed per action execution, ideal for occasional workflows. Standard is single-tenant: one logic app hosts many workflows, runs on a hosting plan, supports virtual network integration and private endpoints, and is developed locally in Visual Studio Code like a Functions project. Standard also offers stateless workflows that skip persisting each step, for lower latency without run history.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Read a failed run from the first red action, not the last. Later actions are usually Skipped because their predecessor failed, and their status says nothing about the cause.',
      },
    ],
    concepts: [
      {
        term: 'Run-after statuses',
        text: 'An action runs only when each predecessor in its `runAfter` ended in one of the listed statuses; otherwise it is Skipped. Skipped propagates: an action that runs only after a Succeeded predecessor is skipped when that predecessor was skipped.',
      },
      {
        term: 'Scopes',
        text: "A Scope groups actions and takes a single final status from them (Failed if any inner action failed and was not handled). Scopes let a catch block react to a whole group of steps, and `result('ScopeName')` returns the status, outputs and errors of every action inside it.",
      },
      {
        term: 'Terminate',
        text: 'A run whose failure was handled by a catch path finishes as Succeeded, because every action ran as designed. To keep failures visible in run history and alerts, end the error path with a Terminate action whose status is Failed.',
      },
      {
        term: 'Retry policies',
        text: 'Actions retry intermittent failures (HTTP 408, 429, 5xx and connection errors) with an exponential policy by default; you can choose fixed, exponential or none, with a count and interval. Other 4xx responses are not retried. Retries repeat the request, so a non-idempotent call can take effect twice unless the target supports an idempotency key.',
      },
      {
        term: 'For each concurrency',
        text: 'For each iterations run in parallel by default (20 at a time). That is fast for independent items, but iterations that update a shared variable race each other, and order-dependent items run out of order. Set the loop’s concurrency to 1 for sequential processing, or compute aggregates without shared state.',
      },
      {
        term: 'Choosing a service',
        text: 'Logic Apps orchestrates systems with connectors and approvals and can be maintained by people who are not developers. Azure Functions runs custom code that needs full control, heavy computation or unit tests. Service Bus durably buffers messages between systems that are not always available. Real solutions often combine all three.',
      },
    ],
    examples: [
      {
        title: 'Try, catch and finally',
        goal: 'Sync a shipment to a carrier, alert support on failure, always release a lock, and still mark failed runs as failed.',
        code: json(`{
  "actions": {
    "Sync_shipment": {
      "type": "Scope",
      "actions": {
        "Post_to_carrier": {
          "type": "Http",
          "inputs": { "method": "POST", "uri": "https://carrier.example.com/v2/shipments", "body": "@triggerBody()" },
          "runAfter": {}
        }
      },
      "runAfter": {}
    },
    "Handle_failure": {
      "type": "Scope",
      "actions": {
        "Failed_steps": {
          "type": "Query",
          "inputs": { "from": "@result('Sync_shipment')", "where": "@equals(item()?['status'], 'Failed')" },
          "runAfter": {}
        },
        "Mark_run_failed": {
          "type": "Terminate",
          "inputs": { "runStatus": "Failed", "runError": { "code": "CarrierSyncFailed" } },
          "runAfter": { "Failed_steps": ["Succeeded"] }
        }
      },
      "runAfter": {
        "Sync_shipment": ["Failed", "TimedOut"],
        "Release_lock": ["Succeeded", "Failed", "Skipped", "TimedOut"]
      }
    },
    "Release_lock": {
      "type": "Http",
      "inputs": { "method": "DELETE", "uri": "https://locks.example.com/shipments/@{triggerBody()?['id']}" },
      "runAfter": { "Sync_shipment": ["Succeeded", "Failed", "Skipped", "TimedOut"] }
    }
  }
}`),
        steps: [
          '`Release_lock` follows the try scope with every status allowed, so it runs whatever happened: it is the finally block.',
          '`Handle_failure` lists two predecessors, and both must match: the try scope failed or timed out, and the cleanup has finished. On a good run it is Skipped, which is exactly what a catch should do.',
          "The Filter array action (type `Query`) runs over `result('Sync_shipment')` and keeps the inner actions whose status is Failed. Their outputs and error details are what a real alert would post to Teams or a ticketing system.",
          'Terminate makes the run show Failed in history even though the failure was handled, so dashboards and alerts on failed runs keep working. Because Terminate ends the run at once, the catch waits for the cleanup instead of running beside it.',
        ],
      },
      {
        title: 'A safe retry for a POST',
        goal: 'Retry a call that creates a payment request without ever creating two.',
        code: json(`{
  "Create_payment_request": {
    "type": "Http",
    "inputs": {
      "method": "POST",
      "uri": "https://payments.example.com/api/requests",
      "headers": { "Idempotency-Key": "@{triggerBody()?['invoiceNumber']}" },
      "body": "@triggerBody()",
      "retryPolicy": { "type": "exponential", "count": 3, "interval": "PT10S" }
    },
    "runAfter": {}
  }
}`),
        steps: [
          'A gateway timeout (504) is retried even when the first request reached the API and created the payment request.',
          'The `Idempotency-Key` header, taken from business data, lets the API recognize the repeat and return the original result instead of creating a second one.',
          'If the target API has no idempotency support, the safer choice is `"type": "none"` plus a catch path that checks whether the request was created before trying again.',
        ],
      },
      {
        title: 'A sequential loop',
        goal: 'Post journal entries one after another because each depends on the balance left by the previous one.',
        code: json(`{
  "Post_each_entry": {
    "type": "Foreach",
    "foreach": "@body('Parse_journal')?['entries']",
    "actions": {
      "Post_entry": {
        "type": "Http",
        "inputs": { "method": "POST", "uri": "https://ledger.example.com/api/postings", "body": "@item()" },
        "runAfter": {}
      }
    },
    "runAfter": { "Parse_journal": ["Succeeded"] },
    "runtimeConfiguration": { "concurrency": { "repetitions": 1 } }
  }
}`),
        steps: [
          '`runtimeConfiguration.concurrency.repetitions` set to 1 makes iterations run one at a time, in array order. In the designer it is the loop’s concurrency control setting.',
          'Without it, up to 20 entries post at once, in no particular order, and balance checks fail at random.',
          'Keep parallelism for independent items (sending notifications, copying files), where it is a large speedup.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A finally step that only follows success',
        text: 'Placing cleanup after the catch scope with the default run-after (Succeeded only) means it is skipped on every good run, because the catch scope itself was skipped. A step that must always run needs all four statuses on its predecessor.',
      },
      {
        title: 'Handled errors that look like success',
        text: 'A catch path that sends an alert and ends normally turns the run green. Operations then see no failed runs at all. End error paths with Terminate (Failed) when the business outcome was a failure.',
      },
      {
        title: 'Retrying non-idempotent calls blindly',
        text: 'Default retries are on for HTTP actions. For calls that create things (orders, invoices, payments) either send an idempotency key the target honors, or turn retries off and handle the failure explicitly.',
      },
      {
        title: 'Shared variables inside a parallel loop',
        text: 'A running total built with Set variable inside a parallel For each gives a different answer on every run because iterations overwrite each other. Run the loop sequentially, or aggregate with an expression or a Select and a single calculation after the loop.',
      },
      {
        title: 'Pushing large files through the message broker',
        text: 'Large payloads exceed message size limits and slow every hop. Use the claim check pattern: put the file in Blob Storage and pass a reference. For request-reply over queues, set `ReplyTo` on the request and copy the request’s `MessageId` into the reply’s `CorrelationId` so the requester can match replies.',
      },
    ],
    api: [
      {
        name: 'runAfter',
        signature: '"runAfter": { "Step": ["Succeeded", "Failed", "Skipped", "TimedOut"] }',
        summary: 'Which predecessor statuses allow an action to run.',
      },
      {
        name: 'result()',
        signature: "result('ScopeName')",
        summary: 'Statuses, outputs and errors of the actions inside a scope or loop.',
      },
      {
        name: 'Terminate',
        signature: '"runStatus": "Failed" | "Cancelled" | "Succeeded"',
        summary: 'Ends the run immediately with the given status.',
      },
      {
        name: 'retryPolicy',
        signature: '{ "type": "exponential" | "fixed" | "none", "count": n, "interval": "PT10S" }',
        summary: 'Per-action retry for intermittent failures.',
      },
      {
        name: 'Request trigger and Response action',
        summary: 'Expose a workflow as an HTTPS endpoint and reply to the waiting caller.',
      },
    ],
    patterns: [
      {
        title: 'Workflow at the edges, code in the middle',
        text: 'A common design lets Logic Apps receive from SaaS systems and run approvals, put work on a Service Bus queue, and leave heavy or custom processing to Azure Functions. Each piece is used for what it is good at, and the queue absorbs outages of slower systems such as an ERP.',
      },
      {
        title: 'Standard for team-owned integrations',
        text: 'Teams that keep integrations in source control prefer Logic Apps Standard: workflows live as JSON files in a project, are tested locally, deployed by pipelines with app settings per environment, and reach private resources through VNet integration.',
      },
    ],
    docs: [
      doc(
        'Single-tenant versus multitenant Azure Logic Apps',
        'https://learn.microsoft.com/en-us/azure/logic-apps/single-tenant-overview-compare',
      ),
      doc(
        'Handle errors and exceptions in Azure Logic Apps',
        'https://learn.microsoft.com/en-us/azure/logic-apps/error-exception-handling',
      ),
      doc(
        'Workflow Definition Language schema reference',
        'https://learn.microsoft.com/en-us/azure/logic-apps/logic-apps-workflow-definition-language',
      ),
      doc(
        'Claim-Check pattern',
        'https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check',
      ),
    ],
  },
  {
    skillId: 'az-devops-pipelines',
    version: 1,
    versions: 'Azure Pipelines YAML (Azure DevOps Services) as of 2026',
    summary:
      'How Azure Pipelines builds, tests and deploys from YAML: the stage, job and step hierarchy, triggers and pull request validation, dependencies and conditions, variables and secrets, artifacts, and deployments gated by environments and service connections.',
    objectives: [
      'Read and write a multi-stage YAML pipeline, knowing what runs on one agent and what does not.',
      'Configure CI triggers, and PR validation for both GitHub and Azure Repos.',
      'Order stages and jobs with `dependsOn` and write conditions that keep the default success check.',
      'Use variables, secrets, variable groups and output variables, and know when each expression syntax is evaluated.',
      'Pass build output through pipeline artifacts and deploy through environments with approvals, deployment strategies and federated service connections.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A pipeline is a YAML file (usually `azure-pipelines.yml`) in the repository. It contains stages, each stage contains jobs, and each job contains steps. A job is the unit that runs on one agent: its steps share a workspace and run in order. Different jobs may run on different machines and share nothing unless you pass files explicitly as artifacts. Single-stage pipelines can omit `stages` and list `jobs`, or even just `steps`, at the root, but the root cannot mix those levels.',
      },
      {
        kind: 'paragraph',
        text: 'Ordering follows two defaults that surprise people. Stages run one after another: each depends on the previous one unless it declares its own `dependsOn`. Jobs within a stage run in parallel unless a job declares `dependsOn`. And any stage or job runs only when its dependencies succeeded, unless you write a `condition`, which replaces that default entirely.',
      },
      {
        kind: 'paragraph',
        text: 'There are three ways to read a variable, evaluated at different times:',
      },
      {
        kind: 'list',
        items: [
          '`${{ variables.name }}` is a template expression, resolved once when the YAML is compiled, before anything runs. It sees only values known at queue time, and is what you use for parameters and conditional insertion.',
          '`$(name)` is macro syntax, replaced just before each task runs. It sees values set by earlier steps.',
          '`$[ expression ]` is a runtime expression, used for variables and conditions that depend on run-time state, such as output variables of other jobs.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Anything a pipeline author could delete from the YAML is not a control. Approvals, branch restrictions and other checks belong on environments and service connections, configured by their owners.',
      },
    ],
    concepts: [
      {
        term: 'Triggers and PR validation',
        text: '`trigger` filters which pushes start CI (branches, paths, tags); with no `trigger` section, pushes to every branch do. For GitHub and Bitbucket repositories, the `pr` section controls PR builds. For Azure Repos Git, the `pr` keyword is ignored: PR validation is a build validation branch policy, which can also make the build required. `schedules` adds cron-based runs.',
      },
      {
        term: 'Conditions',
        text: 'Conditions are function expressions: `and()`, `or()`, `not()`, `eq()`, `ne()`, `startsWith()`, `contains()`, plus status functions `succeeded()`, `failed()`, `succeededOrFailed()` and `always()`. There are no infix operators such as `&&`. A custom condition must include `succeeded()` explicitly if success is still required.',
      },
      {
        term: 'Secrets',
        text: 'Secret variables (marked secret in the UI, or from a variable group linked to Key Vault) are masked in logs and are not exposed to scripts as environment variables. Map them per step with `env:`. A Key Vault-linked group is read with the service connection’s identity, which needs get and list permission on the vault’s secrets. Builds of pull requests from forks do not receive secrets by default.',
      },
      {
        term: 'Output variables',
        text: "A step sets a variable with the logging command `##vso[task.setvariable variable=NAME]value`. It is local to the job unless you add `;isOutput=true` and give the step a `name`; another job that `dependsOn` it reads it as `dependencies.JOB.outputs['STEP.NAME']`, and another stage as `stageDependencies.STAGE.JOB.outputs['STEP.NAME']`.",
      },
      {
        term: 'Artifacts',
        text: 'Pipeline artifacts carry files between jobs and stages: `- publish: path` with an `artifact` name in the producing job, `- download: current` in the consuming one. Deployment jobs download the run’s artifacts automatically, but, unlike regular jobs, do not check out the repository unless you add `- checkout: self`.',
      },
      {
        term: 'Environments and deployment strategies',
        text: 'A deployment job targets an environment, which records deployment history and carries checks (approvals, business hours, branch control). Its `strategy` is `runOnce`, `rolling` (for VM resources) or `canary` (increments of traffic). Blue-green with App Service is a slot deployment followed by a swap.',
      },
      {
        term: 'Service connections',
        text: 'A service connection holds how the pipeline authenticates to Azure or another service, and can carry its own approvals and pipeline permissions. With workload identity federation, Azure DevOps issues a token that Microsoft Entra ID trusts through a federated credential, so there is no client secret to store or let expire.',
      },
    ],
    examples: [
      {
        title: 'Build once, deploy through environments',
        goal: 'Build and test a .NET API, publish it as an artifact, and deploy it to staging and then production from `main` only.',
        code: yaml(`trigger:
  branches:
    include:
      - main
  paths:
    exclude:
      - docs/*

variables:
  buildConfiguration: Release

stages:
  - stage: Build
    jobs:
      - job: BuildAndTest
        pool:
          vmImage: ubuntu-latest
        steps:
          - script: dotnet test --configuration $(buildConfiguration)
            displayName: Test
          - script: dotnet publish src/Catalog.Api -c $(buildConfiguration) -o $(Build.ArtifactStagingDirectory)/catalog
            displayName: Publish
          - publish: $(Build.ArtifactStagingDirectory)/catalog
            artifact: catalog-api

  - stage: Staging
    dependsOn: Build
    condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
    jobs:
      - deployment: DeployCatalog
        environment: catalog-staging
        pool:
          vmImage: ubuntu-latest
        strategy:
          runOnce:
            deploy:
              steps:
                - task: AzureWebApp@1
                  inputs:
                    azureSubscription: catalog-staging-connection
                    appName: catalog-api-staging
                    package: $(Pipeline.Workspace)/catalog-api

  - stage: Production
    dependsOn: Staging
    jobs:
      - deployment: DeployCatalog
        environment: catalog-production
        pool:
          vmImage: ubuntu-latest
        strategy:
          runOnce:
            deploy:
              steps:
                - task: AzureWebApp@1
                  inputs:
                    azureSubscription: catalog-production-connection
                    appName: catalog-api
                    package: $(Pipeline.Workspace)/catalog-api`),
        steps: [
          'Testing and publishing happen in one job, so they share the workspace. The `publish` step uploads the output as the `catalog-api` artifact, which the deployment jobs download automatically into `$(Pipeline.Workspace)/catalog-api`.',
          'The staging condition keeps `succeeded()` next to the branch check. Without it, a failed build on `main` would still deploy.',
          'Production depends on Staging, which is skipped on other branches, so production is skipped too. The approval for production is a check on the `catalog-production` environment, not something in this file.',
          'Each stage uses its own service connection, ideally with workload identity federation and access scoped to one resource group.',
        ],
      },
      {
        title: 'Passing a value to a later job',
        goal: 'Compute an image tag once and use it in a separate job.',
        code: yaml(`jobs:
  - job: Version
    steps:
      - script: echo "##vso[task.setvariable variable=tag;isOutput=true]catalog-$(Build.BuildNumber)"
        name: computeTag

  - job: Package
    dependsOn: Version
    variables:
      imageTag: $[ dependencies.Version.outputs['computeTag.tag'] ]
    steps:
      - script: echo "Building image $(imageTag)"`),
        steps: [
          '`isOutput=true` makes the variable visible outside its job; the step `name` becomes part of its address.',
          '`dependsOn: Version` is required, both for ordering and to make `dependencies.Version` available.',
          'The runtime expression `$[ ]` is evaluated when the Package job starts, after Version finished. A `${{ }}` expression would be resolved before the run and see nothing.',
        ],
      },
      {
        title: 'Secrets from Key Vault in a script',
        goal: 'Pass a database password from a Key Vault-linked variable group to a migration script.',
        code: yaml(`variables:
  - group: catalog-prod-secrets # linked to a key vault; contains CatalogDbPassword

steps:
  - script: ./tools/migrate.sh
    displayName: Run migrations
    env:
      CATALOG_DB_PASSWORD: $(CatalogDbPassword)`),
        steps: [
          'Secrets are not environment variables by default, so the script would see nothing without the `env` mapping.',
          'The variable group reads the vault with its service connection’s identity; if that identity cannot get and list secrets, the run fails before any step starts.',
          'The value is masked in logs, but masking is a safety net: never echo secrets, and avoid passing them as command-line arguments, which other processes can see.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Writing conditions like C#',
        text: "Expressions such as `succeeded() && eq(...)` make the YAML invalid. Use the function forms: `and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))`.",
      },
      {
        title: 'A condition that forgets success',
        text: 'Adding a branch check as the whole condition drops the implicit "dependencies succeeded" check, so the stage runs after a failed build. Wrap custom checks in `and(succeeded(), ...)`.',
      },
      {
        title: 'Listing jobs in order and expecting them to run in order',
        text: 'Jobs in one stage start in parallel when agents are available, regardless of their order in the file. A migration job and a deploy job need an explicit `dependsOn`. The same goes for stages with explicit `dependsOn` lists: a deploy stage that names only Build runs beside the test stage and ignores its result.',
      },
      {
        title: 'Expecting files to survive between jobs',
        text: 'Each job may get a fresh agent with an empty workspace. Publish build output as a pipeline artifact and download it where it is needed, and add `checkout: self` to deployment jobs that need repository files such as scripts.',
      },
      {
        title: 'Using the `pr` keyword with Azure Repos',
        text: 'The YAML is valid and silently ignored. For Azure Repos Git, add a build validation branch policy on the target branch that runs the pipeline.',
      },
    ],
    api: [
      {
        name: 'dependsOn',
        signature: 'dependsOn: [Build, Test]',
        summary: 'Stages or jobs that must finish first; replaces the default ordering.',
      },
      {
        name: 'condition',
        signature: "condition: and(succeeded(), ne(variables['Build.Reason'], 'PullRequest'))",
        summary: 'Whether a stage, job or step runs; replaces the default success check.',
      },
      {
        name: 'task.setvariable',
        signature: '##vso[task.setvariable variable=NAME;isOutput=true;isSecret=true]value',
        summary: 'Sets a variable from a script for later steps or, as an output, later jobs.',
      },
      {
        name: 'publish / download',
        signature: '- publish: PATH (with artifact: NAME)  |  - download: current',
        summary: 'Shortcuts for publishing and downloading pipeline artifacts.',
      },
      {
        name: 'deployment job',
        signature: 'deployment: NAME / environment: ENV / strategy: runOnce | rolling | canary',
        summary: 'A job that deploys to an environment with its checks and history.',
      },
    ],
    patterns: [
      {
        title: 'Templates for shared pipelines',
        text: 'Organizations keep stage and job templates in a central repository and reference them with `resources.repositories` and `extends`. A required template check on an environment can enforce that only pipelines extending the approved template deploy to production.',
      },
      {
        title: 'Blue-green with deployment slots',
        text: 'For App Service, deploy to a staging slot, warm it up and run smoke tests against it, then swap slots with the `AzureAppServiceManage` task. Rollback is another swap, and the previous version is still warm in the staging slot.',
      },
    ],
    docs: [
      doc(
        'Azure Pipelines: Stages, dependencies, and conditions',
        'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/stages',
      ),
      doc(
        'Azure Pipelines: Expressions',
        'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/expressions',
      ),
      doc(
        'Azure Pipelines: Define variables',
        'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/variables',
      ),
      doc(
        'Azure Pipelines: Create and target an environment',
        'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/environments',
      ),
    ],
  },
];
