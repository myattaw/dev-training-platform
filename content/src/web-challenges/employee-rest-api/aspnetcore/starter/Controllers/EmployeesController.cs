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
    // TODO (task "Read one employee"): GET /api/employees/{id}
    // 200 with the employee, or 404 Not Found when there is none.
    // END EDITABLE: get-by-id

    // BEGIN EDITABLE: create
    // TODO (task "Answer POST /api/employees"): call employees.Create(request) and turn
    // its result into a response: Created -> 201 with a Location header and the employee,
    // Invalid -> 400 with { "errors": ... }, Duplicate -> 409.
    // END EDITABLE: create
}
