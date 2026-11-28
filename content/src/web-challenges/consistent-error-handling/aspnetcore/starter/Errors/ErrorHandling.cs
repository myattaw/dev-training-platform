// BEGIN EDITABLE: imports
// Add the using directives you need here.
// END EDITABLE: imports

namespace InventoryApi.Errors;

/// <summary>
/// Central error handling, wired up by Program.cs (AddApiErrorHandling, then
/// UseApiErrorHandling). Every error response must use the documented format;
/// ApiErrors builds the body. ApiExceptionHandler.cs is the place for the
/// exception mapping.
/// </summary>
public static class ErrorHandling
{
    public static IServiceCollection AddApiErrorHandling(this IServiceCollection services)
    {
        // BEGIN EDITABLE: add-services
        // TODO (tasks "Register the central handler", "Answer unreadable bodies").
        return services;
        // END EDITABLE: add-services
    }

    public static WebApplication UseApiErrorHandling(this WebApplication app)
    {
        // BEGIN EDITABLE: use-middleware
        // Temporary: added while debugging. It answers 500 for every error and
        // shows the exception's message, type and stack trace to any client.
        app.Use(async (context, next) =>
        {
            try
            {
                await next(context);
            }
            catch (Exception ex)
            {
                context.Response.StatusCode = StatusCodes.Status500InternalServerError;
                await context.Response.WriteAsJsonAsync(new
                {
                    error = ex.Message,
                    exception = ex.GetType().FullName,
                    stackTrace = ex.StackTrace,
                });
            }
        });
        return app;
        // END EDITABLE: use-middleware
    }
}
