package com.pracstack.products.service;

// BEGIN EDITABLE: imports
import com.pracstack.products.data.ProductRepository;
import com.pracstack.products.model.Product;
import com.pracstack.products.validation.DecimalText;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
// END EDITABLE: imports

/** Searches the product catalog. */
@Service
public class ProductSearchService {
    private final ProductRepository repository;

    public ProductSearchService(ProductRepository repository) {
        this.repository = repository;
    }

    public Optional<Product> findById(long id) {
        return repository.findById(id);
    }

    /** Provided: trims a value; a missing or blank value counts as missing ({@code null}). */
    static String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /**
     * Reads one price parameter ({@code name} is minPrice or maxPrice, {@code raw} its
     * query-string value or null). Returns the price, or null when the parameter is
     * missing, blank or invalid; an invalid one also gets an entry in {@code errors}.
     */
    static BigDecimal parsePrice(String name, String raw, Map<String, List<String>> errors) {
        // BEGIN EDITABLE: parse-price
        String text = clean(raw);
        if (text == null) {
            return null;
        }
        BigDecimal value = DecimalText.parse(text);
        if (value == null) {
            errors.put(name, List.of(name + " must be a number."));
            return null;
        }
        if (value.signum() < 0) {
            errors.put(name, List.of(name + " must not be negative."));
            return null;
        }
        return value;
        // END EDITABLE: parse-price
    }

    /**
     * Filters the catalog. Every argument is the raw query-string value, or null
     * when the parameter is missing.
     */
    public SearchResult search(String q, String category, String minPrice, String maxPrice) {
        // BEGIN EDITABLE: search
        Map<String, List<String>> errors = new LinkedHashMap<>();
        BigDecimal min = parsePrice("minPrice", minPrice, errors);
        BigDecimal max = parsePrice("maxPrice", maxPrice, errors);
        if (min != null && max != null && min.compareTo(max) > 0) {
            errors.put("maxPrice", List.of("maxPrice must be greater than or equal to minPrice."));
        }
        if (!errors.isEmpty()) {
            return new SearchResult.Invalid(errors);
        }

        String text = clean(q);
        String exactCategory = clean(category);
        Stream<Product> results = repository.findAll().stream();
        if (text != null) {
            String needle = text.toLowerCase(Locale.ROOT);
            results = results.filter(p -> p.name().toLowerCase(Locale.ROOT).contains(needle));
        }
        if (exactCategory != null) {
            results = results.filter(p -> p.category().equals(exactCategory));
        }
        if (min != null) {
            results = results.filter(p -> p.price().compareTo(min) >= 0);
        }
        if (max != null) {
            results = results.filter(p -> p.price().compareTo(max) <= 0);
        }
        return new SearchResult.Found(results.sorted(Comparator.comparingLong(Product::id)).toList());
        // END EDITABLE: search
    }
}
