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
        return ResponseEntity.of(customers.find(id));
    }
    // END EDITABLE: read

    // BEGIN EDITABLE: update
    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable long id, @RequestBody CustomerForm form) {
        return switch (customers.update(id, null, form)) {
            case UpdateResult.Updated updated -> ResponseEntity.ok(updated.customer());
            case UpdateResult.NotFound notFound -> ResponseEntity.notFound().build();
            case UpdateResult.Invalid invalid -> ResponseEntity.badRequest().body(Map.of("errors", invalid.errors()));
            default -> ResponseEntity.internalServerError().build();
        };
    }
    // END EDITABLE: update
}
