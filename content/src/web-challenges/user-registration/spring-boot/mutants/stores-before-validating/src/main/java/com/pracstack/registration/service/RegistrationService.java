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
        List<String> errors = new ArrayList<>();
        if (password.length() < PASSWORD_MIN_LENGTH) errors.add("Password must be at least 12 characters.");
        if (password.chars().noneMatch(c -> c >= 'A' && c <= 'Z')) errors.add("Password needs an upper-case letter.");
        if (password.chars().noneMatch(c -> c >= 'a' && c <= 'z')) errors.add("Password needs a lower-case letter.");
        if (password.chars().noneMatch(c -> c >= '0' && c <= '9')) errors.add("Password needs a digit.");
        if (localPart != null && password.toLowerCase(Locale.ROOT).contains(localPart)) {
            errors.add("Password must not contain your email address.");
        }
        return errors;
        // END EDITABLE: password-rules
    }

    /** Registers an account: Created, Invalid (with every field error) or Duplicate. */
    public RegisterResult register(RegisterRequest request) {
        // BEGIN EDITABLE: register
        String email = request.email() == null ? "" : request.email().trim().toLowerCase(Locale.ROOT);
        String displayName = request.displayName() == null ? "" : request.displayName().trim();
        String password = request.password() == null ? "" : request.password();

        Map<String, List<String>> errors = new LinkedHashMap<>();
        boolean emailIsValid = EmailAddress.isValid(email);
        if (!emailIsValid) errors.put("email", List.of("Enter an email address like name@example.com."));
        if (displayName.length() < 2 || displayName.length() > 40) {
            errors.put("displayName", List.of("Display name must be 2-40 characters."));
        }
        List<String> passwordErrors = passwordErrors(password, emailIsValid ? EmailAddress.localPart(email) : null);
        if (!passwordErrors.isEmpty()) errors.put("password", passwordErrors);
        if (request.confirmPassword() == null || request.confirmPassword().isEmpty()
                || !request.confirmPassword().equals(password)) {
            errors.put("confirmPassword", List.of("Passwords do not match."));
        }
        if (!Boolean.TRUE.equals(request.acceptTerms())) {
            errors.put("acceptTerms", List.of("You must accept the terms."));
        }
        synchronized (this) {
            if (emailIsValid && repository.findByEmail(email).isPresent()) return new RegisterResult.Duplicate();
            UserAccount account = emailIsValid
                    ? repository.add(email, displayName, PasswordHasher.hash(password))
                    : null;
            if (!errors.isEmpty()) return new RegisterResult.Invalid(errors);
            return new RegisterResult.Created(account);
        }
        // END EDITABLE: register
    }
}
