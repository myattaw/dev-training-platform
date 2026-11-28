// BEGIN EDITABLE: imports

// END EDITABLE: imports

namespace ExpenseApi.Security;

/// <summary>
/// Authenticates requests from their <c>Authorization: Bearer &lt;token&gt;</c> header.
/// Runs for every request, before the controllers (see Program.cs).
/// </summary>
public sealed class BearerTokenMiddleware(RequestDelegate next, IdentityStore identities)
{
    public async Task InvokeAsync(HttpContext context)
    {
        // BEGIN EDITABLE: authenticate
        // TODO (task "Authenticate every request"): every endpoint except GET /api/health
        // requires a known token. Missing or invalid: 401 with `WWW-Authenticate: Bearer`.
        // Otherwise remember the user with CurrentUser.Set(context, user) and continue.
        _ = identities;
        await next(context);
        // END EDITABLE: authenticate
    }
}
