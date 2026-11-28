// BEGIN EDITABLE: imports
using EmployeeApi.Data;
using EmployeeApi.Models;
using EmployeeApi.Validation;
// END EDITABLE: imports

namespace EmployeeApi.Services;

/// <summary>The outcome of creating an employee.</summary>
public abstract record CreateResult
{
    public sealed record Created(Employee Employee) : CreateResult;

    /// <summary>Invalid input: field name (name, email, department) → messages.</summary>
    public sealed record Invalid(IDictionary<string, string[]> Errors) : CreateResult;

    /// <summary>Another employee already has this email address.</summary>
    public sealed record Duplicate : CreateResult;
}

/// <summary>Business rules for employees.</summary>
public class EmployeeService(IEmployeeRepository repository)
{
    /// <summary>The only accepted departments (exact spelling and case).</summary>
    public static readonly string[] Departments = ["Engineering", "Finance", "Sales", "Support"];

    /// <summary>The longest accepted name, after trimming.</summary>
    public const int NameMaxLength = 100;

    public IReadOnlyList<Employee> All() => repository.All();

    public Employee? Find(int id) => repository.Find(id);

    /// <summary>
    /// Checks fields that are already normalized (trimmed, email lower-cased).
    /// Returns every invalid field (name, email, department) with its messages;
    /// an empty dictionary when all three are valid.
    /// </summary>
    internal static Dictionary<string, string[]> Validate(string name, string email, string department)
    {
        // BEGIN EDITABLE: validate
        // TODO (task "Validate the fields"): add an entry to errors for each invalid field.
        var errors = new Dictionary<string, string[]>();
        return errors;
        // END EDITABLE: validate
    }

    /// <summary>Creates an employee: Created, Invalid (with every field error) or Duplicate.</summary>
    public CreateResult Create(CreateEmployeeRequest request)
    {
        // BEGIN EDITABLE: create
        // TODO (tasks "Normalize the input", "Reject duplicate emails", "Store the employee").
        throw new NotImplementedException("Not implemented yet: EmployeeService.Create");
        // END EDITABLE: create
    }
}
