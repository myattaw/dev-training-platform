package com.pracstack.catalog.service;

// BEGIN EDITABLE: imports
import com.pracstack.catalog.data.ProductRepository;
import com.pracstack.catalog.feed.FeedRow;
import com.pracstack.catalog.feed.FeedRowValidator;
import com.pracstack.catalog.model.Product;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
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
    @Transactional
    public ImportSummary importFeed(String feed, List<FeedRow> rows) {
        List<FeedRow> valid = rows.stream().filter(FeedRowValidator::isValid).toList();
        // One query for every SKU of the feed that is already in the catalog.
        Set<String> existing = products.findExistingSkus(valid.stream().map(FeedRow::sku).toList());
        Map<String, FeedRow> bySku = new LinkedHashMap<>();
        int duplicates = 0;
        for (FeedRow row : valid) {
            if (existing.contains(row.sku()) || bySku.put(row.sku(), row) != null) duplicates++;
        }
        List<Product> toInsert = new ArrayList<>();
        for (FeedRow row : bySku.values()) {
            if (!existing.contains(row.sku())) toInsert.add(Product.from(row));
        }
        // One transaction: the inserts are flushed at commit, 50 per JDBC batch.
        products.saveAll(toInsert);
        return new ImportSummary(feed, rows.size(), toInsert.size(), duplicates, rows.size() - valid.size());
    }
    // END EDITABLE: import-feed
}
