package com.pracstack.orders.web;

import com.pracstack.orders.service.OrderService;
import com.pracstack.orders.service.PageResult;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Test-only endpoint added by PracStack for task tests (not part of the
 * assignment): it calls OrderService.getPage directly with the raw query
 * values, so the service tasks can be checked before the controller passes
 * its parameters on.
 */
@RestController
@RequestMapping("/__probe")
class TaskProbes {
    private final OrderService orders;

    TaskProbes(OrderService orders) {
        this.orders = orders;
    }

    @GetMapping("/page")
    ResponseEntity<?> page(
            @RequestParam(required = false) String page,
            @RequestParam(required = false) String pageSize,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String direction) {
        PageResult result = orders.getPage(page, pageSize, sort, direction);
        if (result instanceof PageResult.Found found) return ResponseEntity.ok(found.page());
        if (result instanceof PageResult.Invalid invalid) {
            return ResponseEntity.badRequest().body(Map.of("errors", invalid.errors()));
        }
        return ResponseEntity.internalServerError().build();
    }
}
