// BEGIN EDITABLE: imports
using Microsoft.AspNetCore.Mvc;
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
        services.AddProblemDetails();
        services.AddExceptionHandler<ApiExceptionHandler>();
        // [ApiController] answers unreadable bodies (malformed JSON, wrong types)
        // itself, before any action runs: give those the documented format too,
        // without the serializer's messages (they name internal .NET types).
        services.Configure<ApiBehaviorOptions>(options =>
            options.InvalidModelStateResponseFactory = _ => new BadRequestObjectResult(
                ApiErrors.Of("validation_failed", "The request body could not be read.", new Dictionary<string, string[]>())));
        return services;
        // END EDITABLE: add-services
    }

    public static WebApplication UseApiErrorHandling(this WebApplication app)
    {
        // BEGIN EDITABLE: use-middleware
        app.UseExceptionHandler();
        return app;
        // END EDITABLE: use-middleware
    }
}
