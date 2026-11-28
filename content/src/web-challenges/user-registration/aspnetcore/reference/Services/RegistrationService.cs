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
        var errors = new List<string>();
        if (password.Length < PasswordMinLength) errors.Add("Password must be at least 12 characters.");
        if (!password.Any(c => c is >= 'A' and <= 'Z')) errors.Add("Password needs an upper-case letter.");
        if (!password.Any(c => c is >= 'a' and <= 'z')) errors.Add("Password needs a lower-case letter.");
        if (!password.Any(c => c is >= '0' and <= '9')) errors.Add("Password needs a digit.");
        if (localPart is not null && password.Contains(localPart, StringComparison.OrdinalIgnoreCase))
            errors.Add("Password must not contain your email address.");
        return errors;
        // END EDITABLE: password-rules
    }

    /// <summary>Registers an account: Created, Invalid (with every field error) or Duplicate.</summary>
    public RegisterResult Register(RegisterRequest request)
    {
        // BEGIN EDITABLE: register
        var email = request.Email?.Trim().ToLowerInvariant() ?? "";
        var displayName = request.DisplayName?.Trim() ?? "";
        var password = request.Password ?? "";

        var errors = new Dictionary<string, string[]>();
        var emailIsValid = EmailAddress.IsValid(email);
        if (!emailIsValid) errors["email"] = ["Enter an email address like name@example.com."];
        if (displayName.Length is < 2 or > 40)
            errors["displayName"] = ["Display name must be 2-40 characters."];
        var passwordErrors = PasswordErrors(password, emailIsValid ? EmailAddress.LocalPart(email) : null);
        if (passwordErrors.Count > 0) errors["password"] = [.. passwordErrors];
        if (string.IsNullOrEmpty(request.ConfirmPassword) || request.ConfirmPassword != password)
            errors["confirmPassword"] = ["Passwords do not match."];
        if (request.AcceptTerms != true) errors["acceptTerms"] = ["You must accept the terms."];
        if (errors.Count > 0) return new RegisterResult.Invalid(errors);

        lock (Gate)
        {
            if (repository.FindByEmail(email) is not null) return new RegisterResult.Duplicate();
            return new RegisterResult.Created(
                repository.Add(email, displayName, PasswordHasher.Hash(password)));
        }
        // END EDITABLE: register
    }
}
