// BEGIN EDITABLE: imports
using Microsoft.AspNetCore.Diagnostics;
// END EDITABLE: imports

namespace InventoryApi.Errors;

/// <summary>
/// Turns exceptions into the documented error format (ApiErrors builds the body).
/// Register it in ErrorHandling.cs.
/// </summary>
public sealed class ApiExceptionHandler(ILogger<ApiExceptionHandler> logger) : IExceptionHandler
{
    // BEGIN EDITABLE: handler
    // TODO (tasks "Map the domain exceptions", "Hide unexpected errors").
    public ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        // Return true once the response has been written.
        return ValueTask.FromResult(false);
    }
    // END EDITABLE: handler
}
