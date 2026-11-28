package com.pracstack.products.service;

import com.pracstack.products.model.Product;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Test-only endpoints added by PracStack for task tests (not part of the
 * assignment): they call one piece of ProductSearchService directly, so each
 * task can be checked before the HTTP endpoint that uses it is written.
 */
@RestController
@RequestMapping("/__probe")
class TaskProbes {
    private final ProductSearchService service;

    TaskProbes(ProductSearchService service) {
        this.service = service;
    }

    /** parsePrice(name, raw, errors), reported as { price, errors }. */
    @PostMapping("/parse-price")
    Map<String, Object> parsePrice(@RequestBody Map<String, String> body) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        BigDecimal price = ProductSearchService.parsePrice(body.getOrDefault("name", "minPrice"), body.get("raw"), errors);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("price", price);
        out.put("errors", errors);
        return out;
    }

    /** search(q, category, minPrice, maxPrice), reported as { result, ids | errors }. */
    @PostMapping("/search")
    Map<String, Object> search(@RequestBody Map<String, String> body) {
        Map<String, Object> out = new LinkedHashMap<>();
        SearchResult result = service.search(body.get("q"), body.get("category"), body.get("minPrice"), body.get("maxPrice"));
        if (result instanceof SearchResult.Found found) {
            out.put("result", "found");
            out.put("ids", found.products().stream().map(Product::id).toList());
        } else if (result instanceof SearchResult.Invalid invalid) {
            out.put("result", "invalid");
            out.put("errors", invalid.errors());
        } else {
            out.put("result", "none");
        }
        return out;
    }
}
