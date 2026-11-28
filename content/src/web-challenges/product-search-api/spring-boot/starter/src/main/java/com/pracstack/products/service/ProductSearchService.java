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
        // TODO (task "Read a price parameter"): clean the value, parse it, reject what is invalid.
        return null;
        // END EDITABLE: parse-price
    }

    /**
     * Filters the catalog. Every argument is the raw query-string value, or null
     * when the parameter is missing.
     */
    public SearchResult search(String q, String category, String minPrice, String maxPrice) {
        // BEGIN EDITABLE: search
        // TODO (tasks "Validate the price range", "Filter the catalog").
        return new SearchResult.Found(repository.findAll());
        // END EDITABLE: search
    }
}
