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
        Map<String, List<String>> errors = new LinkedHashMap<>();
        if (name.isEmpty() || name.length() > NAME_MAX_LENGTH) {
            errors.put("name", List.of("Name is required (1-100 characters)."));
        }
        if (!EmailValidator.isValid(email)) {
            errors.put("email", List.of("Email must look like name@example.com."));
        }
        if (!DEPARTMENTS.contains(department)) {
            errors.put("department", List.of("Department must be one of " + String.join(", ", DEPARTMENTS) + "."));
        }
        return errors;
        // END EDITABLE: validate
    }

    /** Creates an employee: Created, Invalid (with every field error) or Duplicate. */
    public CreateResult create(CreateEmployeeRequest request) {
        // BEGIN EDITABLE: create
        String name = request.name() == null ? "" : request.name().trim();
        String email = request.email() == null ? "" : request.email().trim().toLowerCase(Locale.ROOT);
        String department = request.department() == null ? "" : request.department().trim();

        Map<String, List<String>> errors = validate(name, email, department);
        if (!errors.isEmpty()) return new CreateResult.Invalid(errors);

        synchronized (this) {
            if (repository.findByEmail(email).isPresent()) return new CreateResult.Duplicate();
            return new CreateResult.Created(repository.add(name, email, department));
        }
        // END EDITABLE: create
    }
}
