package com.pracstack.registration.service;

import com.pracstack.registration.model.RegisterRequest;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Test-only endpoints added by PracStack for task tests (not part of the
 * assignment): they call one piece of RegistrationService directly, so each
 * task can be checked before the HTTP endpoint that uses it is written.
 */
@RestController
@RequestMapping("/__probe")
class TaskProbes {
    private final RegistrationService service;

    TaskProbes(RegistrationService service) {
        this.service = service;
    }

    /** passwordErrors(password, localPart) with the values as given. */
    @PostMapping("/password-errors")
    Map<String, Object> passwordErrors(@RequestBody Map<String, String> body) {
        List<String> errors = RegistrationService.passwordErrors(body.getOrDefault("password", ""), body.get("localPart"));
        return Map.of("errors", errors == null ? List.of() : errors);
    }

    /** register(request), reported as { result, account | errors } (never the hash itself). */
    @PostMapping("/register")
    Map<String, Object> register(@RequestBody RegisterRequest request) {
        Map<String, Object> out = new LinkedHashMap<>();
        RegisterResult result = service.register(request);
        if (result instanceof RegisterResult.Created created) {
            out.put("result", "created");
            Map<String, Object> account = new LinkedHashMap<>();
            account.put("id", created.account().id());
            account.put("email", created.account().email());
            account.put("displayName", created.account().displayName());
            String hash = created.account().passwordHash();
            account.put("passwordHashed", hash != null && !hash.isEmpty() && !hash.equals(request.password()));
            out.put("account", account);
        } else if (result instanceof RegisterResult.Invalid invalid) {
            out.put("result", "invalid");
            out.put("errors", invalid.errors());
        } else if (result instanceof RegisterResult.Duplicate) {
            out.put("result", "duplicate");
        } else {
            out.put("result", "none");
        }
        return out;
    }
}
