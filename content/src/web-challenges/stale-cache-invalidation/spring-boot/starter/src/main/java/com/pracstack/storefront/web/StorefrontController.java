package com.pracstack.storefront.web;

import com.pracstack.storefront.catalog.Currencies;
import com.pracstack.storefront.catalog.ProductNotFoundException;
import com.pracstack.storefront.catalog.ProductUpdate;
import com.pracstack.storefront.catalog.ProductView;
import com.pracstack.storefront.catalog.StorefrontService;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The storefront and admin endpoints, with their validation (provided). */
@RestController
public class StorefrontController {
    /** The JSON body of PUT /api/admin/products/{id}, before validation. */
    public record ProductBody(String name, String category, BigDecimal priceUsd) {}

    /** Invalid input: answered with 400 and { "errors": { field: [message] } }. */
    static class InvalidInputException extends RuntimeException {
        final Map<String, List<String>> errors;

        InvalidInputException(Map<String, List<String>> errors) {
            super("Invalid input.");
            this.errors = errors;
        }
    }

    private final StorefrontService storefront;

    public StorefrontController(StorefrontService storefront) {
        this.storefront = storefront;
    }

    @GetMapping("/api/products/{id}")
    public ProductView product(@PathVariable long id, @RequestParam(defaultValue = "USD") String currency) {
        return storefront.getProduct(id, currency(currency));
    }

    @GetMapping("/api/categories/{category}/products")
    public List<ProductView> category(@PathVariable String category,
            @RequestParam(defaultValue = "USD") String currency) {
        return storefront.listCategory(category.strip().toLowerCase(Locale.ROOT), currency(currency));
    }

    @GetMapping("/api/products/search")
    public List<ProductView> search(@RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "USD") String currency) {
        String text = q.strip().toLowerCase(Locale.ROOT);
        if (text.length() < 2) {
            throw new InvalidInputException(Map.of("q", List.of("Search text must have at least 2 characters.")));
        }
        return storefront.search(text, currency(currency));
    }

    @PutMapping("/api/admin/products/{id}")
    public ProductView update(@PathVariable long id, @RequestBody ProductBody body) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        String name = body.name() == null ? "" : body.name().strip();
        String category = body.category() == null ? "" : body.category().strip();
        if (name.isEmpty() || name.length() > 100) {
            errors.put("name", List.of("Name is required (at most 100 characters)."));
        }
        if (!category.matches("[a-z][a-z-]{1,29}")) {
            errors.put("category", List.of("Category must be 2 to 30 lowercase letters or dashes."));
        }
        if (body.priceUsd() == null || body.priceUsd().signum() <= 0 || body.priceUsd().stripTrailingZeros().scale() > 2) {
            errors.put("priceUsd", List.of("Price must be a positive amount in dollars and cents."));
        }
        if (!errors.isEmpty()) throw new InvalidInputException(errors);
        return storefront.updateProduct(id, new ProductUpdate(name, category, body.priceUsd().setScale(2)));
    }

    private static String currency(String raw) {
        String code = raw.strip().toUpperCase(Locale.ROOT);
        if (!Currencies.SUPPORTED.contains(code)) {
            throw new InvalidInputException(Map.of("currency", List.of("Currency must be one of USD, EUR, GBP.")));
        }
        return code;
    }

    @ExceptionHandler(InvalidInputException.class)
    public ResponseEntity<Map<String, Object>> invalid(InvalidInputException e) {
        return ResponseEntity.badRequest().body(Map.of("errors", e.errors));
    }

    @ExceptionHandler(ProductNotFoundException.class)
    public ResponseEntity<Map<String, Object>> notFound(ProductNotFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", e.getMessage(), "productId", e.productId()));
    }
}
