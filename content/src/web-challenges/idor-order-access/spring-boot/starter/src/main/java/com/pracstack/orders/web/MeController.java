package com.pracstack.orders.web;

import com.pracstack.orders.security.AppUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RestController;

/** GET /api/me: who the bearer token belongs to (provided; handy in the HTTP client). */
@RestController
public class MeController {
    @GetMapping("/api/me")
    public AppUser me(@RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user) {
        return user;
    }
}
