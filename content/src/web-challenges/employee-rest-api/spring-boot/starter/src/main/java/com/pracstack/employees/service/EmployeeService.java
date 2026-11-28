package com.pracstack.employees.service;

// BEGIN EDITABLE: imports
import com.pracstack.employees.data.EmployeeRepository;
import com.pracstack.employees.model.CreateEmployeeRequest;
import com.pracstack.employees.model.Employee;
import com.pracstack.employees.validation.EmailValidator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
// END EDITABLE: imports

/** Business rules for employees. */
@Service
public class EmployeeService {
    /** The only accepted departments (exact spelling and case). */
    public static final List<String> DEPARTMENTS = List.of("Engineering", "Finance", "Sales", "Support");

    /** The longest accepted name, after trimming. */
    public static final int NAME_MAX_LENGTH = 100;

    private final EmployeeRepository repository;

    public EmployeeService(EmployeeRepository repository) {
        this.repository = repository;
    }

    public List<Employee> findAll() {
        return repository.findAll();
    }

    public Optional<Employee> findById(long id) {
        return repository.findById(id);
    }

    /**
     * Checks fields that are already normalized (trimmed, email lower-cased).
     * Returns every invalid field (name, email, department) with its messages;
     * an empty map when all three are valid.
     */
    static Map<String, List<String>> validate(String name, String email, String department) {
        // BEGIN EDITABLE: validate
        // TODO (task "Validate the fields"): put an entry in errors for each invalid field.
        Map<String, List<String>> errors = new LinkedHashMap<>();
        return errors;
        // END EDITABLE: validate
    }

    /** Creates an employee: Created, Invalid (with every field error) or Duplicate. */
    public CreateResult create(CreateEmployeeRequest request) {
        // BEGIN EDITABLE: create
        // TODO (tasks "Normalize the input", "Reject duplicate emails", "Store the employee").
        throw new UnsupportedOperationException("Not implemented yet: EmployeeService.create");
        // END EDITABLE: create
    }
}
