namespace EmployeeApi.Validation;

/// <summary>
/// The email rule of this API, provided by PracStack (you do not write it).
/// An email is valid when it has exactly one <c>@</c>, at least one character
/// before and after it, and no whitespace anywhere. This is the API's own,
/// deliberately simple policy, not the full email standard. Call it on the
/// trimmed, lower-cased value.
/// </summary>
public static class EmailValidator
{
    /// <summary>Whether <paramref name="email"/> follows the rule (null is not valid).</summary>
    public static bool IsValid(string? email)
    {
        if (string.IsNullOrEmpty(email) || email.Any(char.IsWhiteSpace)) return false;
        var at = email.IndexOf('@');
        return at > 0 && at == email.LastIndexOf('@') && at < email.Length - 1;
    }
}
