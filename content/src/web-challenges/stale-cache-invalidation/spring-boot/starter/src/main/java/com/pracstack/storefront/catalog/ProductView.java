package com.pracstack.storefront.catalog;

import com.pracstack.storefront.model.Product;
import java.math.BigDecimal;

/** A product as the storefront shows it: the price in one currency (provided). */
public record ProductView(long id, String name, String category, BigDecimal price, String currency) {
    public static ProductView of(Product product, String currency) {
        return new ProductView(product.getId(), product.getName(), product.getCategory(),
                Currencies.convert(product.getPriceUsd(), currency), currency);
    }
}
