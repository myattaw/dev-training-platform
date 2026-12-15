package com.pracstack.catalog.service;

// BEGIN EDITABLE: imports
import com.pracstack.catalog.data.ProductRepository;
import com.pracstack.catalog.feed.FeedRow;
import com.pracstack.catalog.feed.FeedRowValidator;
import com.pracstack.catalog.model.Product;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
// END EDITABLE: imports

/** Imports supplier feeds into the catalog. */
@Service
public class ProductImportService {
    private final ProductRepository products;

    public ProductImportService(ProductRepository products) {
        this.products = products;
    }

    // BEGIN EDITABLE: import-feed
    /**
     * Imports the rows of a feed: invalid rows are rejected, a row whose SKU is
     * already in the catalog or earlier in the feed is a duplicate (the first one
     * wins), every other row becomes a new product.
     */
    public ImportSummary importFeed(String feed, List<FeedRow> rows) {
        int imported = 0;
        int duplicates = 0;
        int rejected = 0;
        Set<String> seen = new HashSet<>();
        for (FeedRow row : rows) {
            if (!FeedRowValidator.isValid(row)) {
                rejected++;
                continue;
            }
            if (!seen.add(row.sku()) || products.existsBySku(row.sku())) {
                duplicates++;
                continue;
            }
            products.save(Product.from(row));
            imported++;
        }
        return new ImportSummary(feed, rows.size(), imported, duplicates, rejected);
    }
    // END EDITABLE: import-feed
}
