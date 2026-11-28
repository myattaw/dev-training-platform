// BEGIN EDITABLE: imports
using RegistrationApi.Data;
using RegistrationApi.Models;
using RegistrationApi.Security;
using RegistrationApi.Validation;
// END EDITABLE: imports

namespace RegistrationApi.Services;

/// <summary>The outcome of a registration.</summary>
public abstract record RegisterResult
{
    public sealed record Created(UserAccount Account) : RegisterResult;

    /// <summary>Invalid input: field name (email, displayName, password, confirmPassword, acceptTerms) → messages.</summary>
    public sealed record Invalid(IDictionary<string, string[]> Errors) : RegisterResult;

    /// <summary>An account with this email address already exists.</summary>
    public sealed record Duplicate : RegisterResult;
}

/// <summary>Registration rules.</summary>
public class RegistrationService(IAccountRepository repository)
{
    /// <summary>The shortest accepted password.</summary>
    public const int PasswordMinLength = 12;

    private static readonly object Gate = new();

    public UserAccount? Find(int id) => repository.Find(id);

    /// <summary>
    /// Every rule the password breaks, one message each; empty when it is acceptable.
    /// <paramref name="localPart"/> is the part of the (valid) email before the <c>@</c>,
    /// or null when the email is invalid (then that rule is not checked).
    /// </summary>
    internal static List<string> PasswordErrors(string password, string? localPart)
    {
        // BEGIN EDITABLE: password-rules
        // TODO (task "Apply the password policy"): add a message for each rule the password breaks.
        var errors = new List<string>();
        return errors;
        // END EDITABLE: password-rules
    }

    /// <summary>Registers an account: Created, Invalid (with every field error) or Duplicate.</summary>
    public RegisterResult Register(RegisterRequest request)
    {
        // BEGIN EDITABLE: register
        // TODO (tasks "Normalize and validate every field", "Reject taken emails and store a hash").
        throw new NotImplementedException("Not implemented yet: RegistrationService.Register");
        // END EDITABLE: register
    }
}
