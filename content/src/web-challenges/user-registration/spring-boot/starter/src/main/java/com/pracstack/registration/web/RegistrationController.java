package com.pracstack.registration.web;

// BEGIN EDITABLE: imports
import com.pracstack.registration.model.RegisterRequest;
import com.pracstack.registration.model.RegistrationResponse;
import com.pracstack.registration.service.RegisterResult;
import com.pracstack.registration.service.RegistrationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
// END EDITABLE: imports

@RestController
@RequestMapping("/api/registrations")
public class RegistrationController {
    private final RegistrationService registrations;

    public RegistrationController(RegistrationService registrations) {
        this.registrations = registrations;
    }

    /** GET /api/registrations/{id} (provided): one account, without its password hash. */
    @GetMapping("/{id}")
    public ResponseEntity<RegistrationResponse> getById(@PathVariable long id) {
        return ResponseEntity.of(registrations.findById(id).map(RegistrationResponse::from));
    }

    // BEGIN EDITABLE: register
    // TODO (task "Answer POST /api/registrations"): call registrations.register(request) and turn
    // its result into a response: Created -> 201 with a Location header and
    // RegistrationResponse.from(account), Invalid -> 400 with { "errors": ... }, Duplicate -> 409.
    // END EDITABLE: register
}
