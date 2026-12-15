package com.pracstack.partners.web;

import com.pracstack.partners.security.JwtClaims;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class PartnerController {
    public record PurchaseOrder(String id, String partner, String item, int quantity) {}

    private static final List<PurchaseOrder> ORDERS = List.of(
            new PurchaseOrder("PO-1001", "partner-acme", "Espresso beans, 1 kg", 40),
            new PurchaseOrder("PO-1002", "partner-acme", "Paper cups, 12 oz", 2000),
            new PurchaseOrder("PO-2001", "partner-globex", "Oat milk, 1 l", 300));

    /** GET /api/health: public. */
    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }

    /** GET /api/me: who the token says the caller is. */
    @GetMapping("/me")
    public Map<String, Object> me(@RequestAttribute(JwtClaims.REQUEST_ATTRIBUTE) JwtClaims claims) {
        return Map.of("subject", claims.subject(), "name", claims.name() == null ? "" : claims.name());
    }

    /** GET /api/orders: the caller's purchase orders. */
    @GetMapping("/orders")
    public List<PurchaseOrder> orders(@RequestAttribute(JwtClaims.REQUEST_ATTRIBUTE) JwtClaims claims) {
        return ORDERS.stream().filter(o -> o.partner().equals(claims.subject())).toList();
    }
}
