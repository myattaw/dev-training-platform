package com.pracstack.support.service;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Test-only endpoints added by PracStack for task tests (not part of the
 * assignment): they call CustomerService.update directly, so the service can
 * be checked before the controller passes the If-Match header to it.
 */
@RestController
@RequestMapping("/__probe")
class TaskProbes {
    private final CustomerService customers;

    TaskProbes(CustomerService customers) {
        this.customers = customers;
    }

    /** update(id, If-Match or null, body), reported as { result, version? }. */
    @PutMapping("/customers/{id}")
    Map<String, Object> update(
            @PathVariable long id,
            @RequestHeader(name = "If-Match", required = false) String ifMatch,
            @RequestBody CustomerForm form) {
        Map<String, Object> out = new LinkedHashMap<>();
        switch (customers.update(id, ifMatch, form)) {
            case UpdateResult.Updated updated -> {
                out.put("result", "updated");
                out.put("version", updated.customer().version());
            }
            case UpdateResult.NotFound notFound -> out.put("result", "not-found");
            case UpdateResult.PreconditionRequired required -> out.put("result", "precondition-required");
            case UpdateResult.PreconditionFailed failed -> out.put("result", "precondition-failed");
            case UpdateResult.Invalid invalid -> out.put("result", "invalid");
        }
        return out;
    }
}
