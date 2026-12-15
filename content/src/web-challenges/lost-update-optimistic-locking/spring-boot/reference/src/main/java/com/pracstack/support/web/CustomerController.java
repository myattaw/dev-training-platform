package com.pracstack.support.web;

// BEGIN EDITABLE: imports
import com.pracstack.support.service.CustomerForm;
import com.pracstack.support.service.CustomerService;
import com.pracstack.support.service.CustomerView;
import com.pracstack.support.service.UpdateResult;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
// END EDITABLE: imports

@RestController
@RequestMapping("/api/customers")
public class CustomerController {
    private final CustomerService customers;

    public CustomerController(CustomerService customers) {
        this.customers = customers;
    }

    // BEGIN EDITABLE: read
    @GetMapping("/{id}")
    public ResponseEntity<CustomerView> get(@PathVariable long id) {
        return customers.find(id)
                .map(c -> ResponseEntity.ok().eTag(ETags.of(c.version())).body(c))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
    // END EDITABLE: read

    // BEGIN EDITABLE: update
    @PutMapping("/{id}")
    public ResponseEntity<?> update(
            @PathVariable long id,
            @RequestHeader(name = "If-Match", required = false) String ifMatch,
            @RequestBody CustomerForm form) {
        return switch (customers.update(id, ifMatch, form)) {
            case UpdateResult.Updated updated ->
                    ResponseEntity.ok().eTag(ETags.of(updated.customer().version())).body(updated.customer());
            case UpdateResult.NotFound notFound -> ResponseEntity.notFound().build();
            case UpdateResult.Invalid invalid -> ResponseEntity.badRequest().body(Map.of("errors", invalid.errors()));
            case UpdateResult.PreconditionRequired required -> ResponseEntity.status(HttpStatus.PRECONDITION_REQUIRED)
                    .body(Map.of("message", "Send If-Match with the ETag of the customer you read."));
            case UpdateResult.PreconditionFailed failed -> ResponseEntity.status(HttpStatus.PRECONDITION_FAILED)
                    .eTag(ETags.of(failed.currentVersion()))
                    .body(Map.of("message", "The customer changed since you read it. Read it again."));
        };
    }
    // END EDITABLE: update
}
