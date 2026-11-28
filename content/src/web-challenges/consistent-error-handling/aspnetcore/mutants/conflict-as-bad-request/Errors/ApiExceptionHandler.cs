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
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        var (status, body) = exception switch
        {
            InvalidInputException invalid =>
                (StatusCodes.Status400BadRequest, ApiErrors.Of("validation_failed", invalid.Message, invalid.Fields)),
            BadHttpRequestException =>
                (StatusCodes.Status400BadRequest,
                 ApiErrors.Of("validation_failed", "The request body could not be read.", new Dictionary<string, string[]>())),
            NotFoundException notFound =>
                (StatusCodes.Status404NotFound, ApiErrors.Of("not_found", notFound.Message)),
            ConflictException conflict =>
                (StatusCodes.Status400BadRequest, ApiErrors.Of("validation_failed", conflict.Message, new Dictionary<string, string[]>())),
            _ => (StatusCodes.Status500InternalServerError, ApiErrors.Of("internal", "An unexpected error occurred.")),
        };
        if (status == StatusCodes.Status500InternalServerError)
        {
            // The details stay in the server log; the client gets a generic message.
            logger.LogError(exception, "Unhandled exception for {Method} {Path}",
                httpContext.Request.Method, httpContext.Request.Path);
        }
        httpContext.Response.StatusCode = status;
        await httpContext.Response.WriteAsJsonAsync(body, cancellationToken);
        return true;
    }
    // END EDITABLE: handler
}
