using Microsoft.AspNetCore.Mvc;
using RegistrationApi.Models;
using RegistrationApi.Services;

namespace RegistrationApi.Controllers;

/// <summary>
/// Test-only endpoints added by PracStack for task tests (not part of the
/// assignment): they call one piece of RegistrationService directly, so each
/// task can be checked before the HTTP endpoint that uses it is written.
/// </summary>
[ApiController]
[Route("__probe")]
public class TaskProbesController(RegistrationService service) : ControllerBase
{
    public record PasswordInput(string? Password, string? LocalPart);

    /// <summary>PasswordErrors(password, localPart) with the values as given.</summary>
    [HttpPost("password-errors")]
    public IActionResult PasswordErrors(PasswordInput body) =>
        Ok(new { errors = RegistrationService.PasswordErrors(body.Password ?? "", body.LocalPart) ?? [] });

    /// <summary>Register(request), reported as { result, account | errors } (never the hash itself).</summary>
    [HttpPost("register")]
    public IActionResult Register(RegisterRequest request) =>
        service.Register(request) switch
        {
            RegisterResult.Created created => Ok(new
            {
                result = "created",
                account = new
                {
                    id = created.Account.Id,
                    email = created.Account.Email,
                    displayName = created.Account.DisplayName,
                    passwordHashed = !string.IsNullOrEmpty(created.Account.PasswordHash)
                        && created.Account.PasswordHash != request.Password,
                },
            }),
            RegisterResult.Invalid invalid => Ok(new { result = "invalid", errors = invalid.Errors }),
            RegisterResult.Duplicate => Ok(new { result = "duplicate" }),
            _ => Ok(new { result = "none" }),
        };
}
