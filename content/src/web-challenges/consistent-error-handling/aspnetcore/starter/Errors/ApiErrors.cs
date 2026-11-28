namespace InventoryApi.Errors;

/// <summary>
/// Builds error bodies in the documented format, provided by PracStack (you do not
/// write it): <c>{ "error": { "code": "...", "message": "..." } }</c>, plus
/// <c>"fields"</c> when you pass them (validation_failed only). You decide the
/// status, the code and the message; this only builds the body. Write it with
/// <c>httpContext.Response.WriteAsJsonAsync(body)</c> or return it from a result.
/// </summary>
public static class ApiErrors
{
    /// <summary>An error without fields.</summary>
    public static object Of(string code, string message) => new { error = new { code, message } };

    /// <summary>An error with fields (field name → messages); pass an empty dictionary for <c>{}</c>.</summary>
    public static object Of(string code, string message, IDictionary<string, string[]> fields) =>
        new { error = new { code, message, fields } };
}
