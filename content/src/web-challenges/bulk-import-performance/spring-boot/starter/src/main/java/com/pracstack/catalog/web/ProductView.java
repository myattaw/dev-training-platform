package com.pracstack.catalog.web;

import com.pracstack.catalog.model.Product;
import java.math.BigDecimal;

/** A product as the API returns it. */
public record ProductView(Long id, String sku, String name, BigDecimal unitPrice, int stock) {
    public static ProductView of(Product p) {
        return new ProductView(p.getId(), p.getSku(), p.getName(), p.getUnitPrice(), p.getStock());
    }
}
