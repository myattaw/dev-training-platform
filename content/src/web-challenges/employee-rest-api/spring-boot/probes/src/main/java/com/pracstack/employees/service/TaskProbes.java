package com.pracstack.employees.service;

import com.pracstack.employees.model.CreateEmployeeRequest;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Test-only endpoints added by PracStack for task tests (not part of the
 * assignment): they call one piece of EmployeeService directly, so each task
 * can be checked before the HTTP endpoints that use it are written.
 */
@RestController
@RequestMapping("/__probe")
class TaskProbes {
    private final EmployeeService service;

    TaskProbes(EmployeeService service) {
        this.service = service;
    }

    /** validate(name, email, department) with the values as given. */
    @PostMapping("/validate")
    Map<String, Object> validate(@RequestBody Map<String, String> body) {
        Map<String, List<String>> errors = EmployeeService.validate(
                body.getOrDefault("name", ""), body.getOrDefault("email", ""), body.getOrDefault("department", ""));
        return Map.of("errors", errors == null ? Map.of() : errors);
    }

    /** create(request), reported as { result, employee | errors }. */
    @PostMapping("/create")
    Map<String, Object> create(@RequestBody CreateEmployeeRequest request) {
        Map<String, Object> out = new LinkedHashMap<>();
        CreateResult result = service.create(request);
        if (result instanceof CreateResult.Created created) {
            out.put("result", "created");
            out.put("employee", created.employee());
        } else if (result instanceof CreateResult.Invalid invalid) {
            out.put("result", "invalid");
            out.put("errors", invalid.errors());
        } else if (result instanceof CreateResult.Duplicate) {
            out.put("result", "duplicate");
        } else {
            out.put("result", "none");
        }
        return out;
    }
}
