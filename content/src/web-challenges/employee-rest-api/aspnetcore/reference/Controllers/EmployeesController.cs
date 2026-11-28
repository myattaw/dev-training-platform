// BEGIN EDITABLE: imports
using EmployeeApi.Models;
using EmployeeApi.Services;
using Microsoft.AspNetCore.Mvc;
// END EDITABLE: imports

namespace EmployeeApi.Controllers;

[ApiController]
[Route("api/employees")]
public class EmployeesController(EmployeeService employees) : ControllerBase
{
    /// <summary>GET /api/employees (provided): every employee, ordered by id.</summary>
    [HttpGet]
    public IReadOnlyList<Employee> GetAll() => employees.All();

    // BEGIN EDITABLE: get-by-id
    [HttpGet("{id:int}")]
    public ActionResult<Employee> GetById(int id) =>
        employees.Find(id) is { } employee ? employee : NotFound();
    // END EDITABLE: get-by-id

    // BEGIN EDITABLE: create
    [HttpPost]
    public IActionResult Create(CreateEmployeeRequest request) =>
        employees.Create(request) switch
        {
            CreateResult.Created created =>
                CreatedAtAction(nameof(GetById), new { id = created.Employee.Id }, created.Employee),
            CreateResult.Invalid invalid => BadRequest(new { errors = invalid.Errors }),
            CreateResult.Duplicate => Conflict(new { errors = new { email = new[] { "Email is already in use." } } }),
            _ => throw new InvalidOperationException(),
        };
    // END EDITABLE: create
}
