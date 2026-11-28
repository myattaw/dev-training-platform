package com.pracstack.registration.service;

// BEGIN EDITABLE: imports
import com.pracstack.registration.data.AccountRepository;
import com.pracstack.registration.model.RegisterRequest;
import com.pracstack.registration.model.UserAccount;
import com.pracstack.registration.security.PasswordHasher;
import com.pracstack.registration.validation.EmailAddress;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
// END EDITABLE: imports

/** Registration rules. */
@Service
public class RegistrationService {
    /** The shortest accepted password. */
    public static final int PASSWORD_MIN_LENGTH = 12;

    private final AccountRepository repository;

    public RegistrationService(AccountRepository repository) {
        this.repository = repository;
    }

    public Optional<UserAccount> findById(long id) {
        return repository.findById(id);
    }

    /**
     * Every rule the password breaks, one message each; empty when it is acceptable.
     * {@code localPart} is the part of the (valid) email before the {@code @}, or
     * {@code null} when the email is invalid (then that rule is not checked).
     */
    static List<String> passwordErrors(String password, String localPart) {
        // BEGIN EDITABLE: password-rules
        // TODO (task "Apply the password policy"): add a message for each rule the password breaks.
        List<String> errors = new ArrayList<>();
        return errors;
        // END EDITABLE: password-rules
    }

    /** Registers an account: Created, Invalid (with every field error) or Duplicate. */
    public RegisterResult register(RegisterRequest request) {
        // BEGIN EDITABLE: register
        // TODO (tasks "Normalize and validate every field", "Reject taken emails and store a hash").
        throw new UnsupportedOperationException("Not implemented yet: RegistrationService.register");
        // END EDITABLE: register
    }
}
