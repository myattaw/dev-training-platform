package com.pracstack.catalog.web;

import com.pracstack.catalog.data.ProductRepository;
import com.pracstack.catalog.feed.SupplierFeeds;
import com.pracstack.catalog.service.ProductImportService;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

/** The import and catalog endpoints (provided). */
@RestController
public class CatalogController {
    private final SupplierFeeds feeds;
    private final ProductImportService importer;
    private final ProductRepository products;

    public CatalogController(SupplierFeeds feeds, ProductImportService importer, ProductRepository products) {
        this.feeds = feeds;
        this.importer = importer;
        this.products = products;
    }

    /** The available feeds and their number of rows. */
    @GetMapping("/api/feeds")
    public Map<String, Integer> feeds() {
        return feeds.sizes();
    }

    @PostMapping("/api/imports/{feed}")
    public ResponseEntity<?> importFeed(@PathVariable String feed) {
        return feeds.find(feed)
                .<ResponseEntity<?>>map(rows -> ResponseEntity.ok(importer.importFeed(feed, rows)))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Unknown feed.")));
    }

    @GetMapping("/api/products/{sku}")
    public ResponseEntity<ProductView> product(@PathVariable String sku) {
        return ResponseEntity.of(products.findBySku(sku).map(ProductView::of));
    }
}
