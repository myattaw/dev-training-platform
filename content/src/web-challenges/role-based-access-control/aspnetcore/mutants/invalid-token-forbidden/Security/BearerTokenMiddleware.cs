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
        if (context.Request.Path.StartsWithSegments("/api/health"))
        {
            await next(context);
            return;
        }
        var token = BearerToken.FromHeader(context.Request.Headers.Authorization.ToString());
        var user = token is null ? null : identities.FindByToken(token);
        if (user is null)
        {
            // 401: the server does not know who is calling (not 403, which means "known, but no").
            // Wrong: a header that is present but invalid is treated as "forbidden".
            context.Response.StatusCode = context.Request.Headers.ContainsKey("Authorization")
                ? StatusCodes.Status403Forbidden
                : StatusCodes.Status401Unauthorized;
            context.Response.Headers.WWWAuthenticate = "Bearer";
            await context.Response.WriteAsJsonAsync(new { error = "A valid bearer token is required." });
            return;
        }
        CurrentUser.Set(context, user);
        await next(context);
        // END EDITABLE: authenticate
    }
}
