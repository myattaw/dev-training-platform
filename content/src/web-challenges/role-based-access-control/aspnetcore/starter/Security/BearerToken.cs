namespace ExpenseApi.Security;

/// <summary>
/// Reads the token out of an Authorization header. Provided by PracStack: the
/// assignment is about what to do with the token, not about string parsing.
/// </summary>
public static class BearerToken
{
    /// <summary>
    /// The token of <c>Bearer &lt;token&gt;</c>: the scheme in any letter case, one
    /// space, then a non-empty token (returned exactly as sent: tokens are
    /// case-sensitive). Null for anything else: no header, another scheme
    /// (<c>Basic …</c>), no scheme, or no token.
    /// </summary>
    public static string? FromHeader(string? header)
    {
        if (string.IsNullOrEmpty(header)) return null;
        var space = header.IndexOf(' ');
        if (space <= 0) return null;
        var scheme = header[..space];
        var token = header[(space + 1)..].Trim();
        return scheme.Equals("Bearer", StringComparison.OrdinalIgnoreCase) && token.Length > 0
            ? token
            : null;
    }
}
