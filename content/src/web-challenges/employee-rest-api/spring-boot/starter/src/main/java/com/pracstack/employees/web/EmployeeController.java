package com.pracstack.employees.web;

// BEGIN EDITABLE: imports
import com.pracstack.employees.model.CreateEmployeeRequest;
import com.pracstack.employees.model.Employee;
import com.pracstack.employees.service.CreateResult;
import com.pracstack.employees.service.EmployeeService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
// END EDITABLE: imports

@RestController
@RequestMapping("/api/employees")
public class EmployeeController {
    private final EmployeeService employees;

    public EmployeeController(EmployeeService employees) {
        this.employees = employees;
    }

    /** GET /api/employees (provided): every employee, ordered by id. */
    @GetMapping
    public List<Employee> getAll() {
        return employees.findAll();
    }

    // BEGIN EDITABLE: get-by-id
    // TODO (task "Read one employee"): GET /api/employees/{id}
    // 200 with the employee, or 404 Not Found when there is none.
    // END EDITABLE: get-by-id

    // BEGIN EDITABLE: create
    // TODO (task "Answer POST /api/employees"): call employees.create(request) and turn
    // its result into a response: Created -> 201 with a Location header and the employee,
    // Invalid -> 400 with { "errors": ... }, Duplicate -> 409.
    // END EDITABLE: create
}
