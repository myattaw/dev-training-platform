namespace RegistrationApi.Validation;

/// <summary>
/// The email rule of this API, provided by PracStack (you do not write it).
/// An email is valid when it has exactly one <c>@</c> with at least one character
/// before it, no whitespace anywhere, and a domain (the part after <c>@</c>) that
/// contains a <c>.</c> but does not start or end with one. This is the API's own,
/// deliberately simple policy, not the full email standard. Call it on the
/// trimmed, lower-cased value.
/// </summary>
public static class EmailAddress
{
    /// <summary>Whether <paramref name="email"/> follows the rule (null is not valid).</summary>
    public static bool IsValid(string? email)
    {
        if (email is null) return false;
        var at = email.IndexOf('@');
        if (at <= 0 || at != email.LastIndexOf('@') || email.Any(char.IsWhiteSpace)) return false;
        var domain = email[(at + 1)..];
        return domain.Contains('.') && !domain.StartsWith('.') && !domain.EndsWith('.');
    }

    /// <summary>The part before the <c>@</c> of a valid email (<c>grace.hopper</c> for grace.hopper@navy.example.com).</summary>
    public static string LocalPart(string email) => email[..email.IndexOf('@')];
}
