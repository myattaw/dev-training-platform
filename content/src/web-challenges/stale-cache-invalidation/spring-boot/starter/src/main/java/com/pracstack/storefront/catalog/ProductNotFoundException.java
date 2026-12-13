package com.pracstack.storefront.catalog;

/** No product with this id (answered with 404). */
public class ProductNotFoundException extends RuntimeException {
    private final long productId;

    public ProductNotFoundException(long productId) {
        super("Product not found.");
        this.productId = productId;
    }

    public long productId() {
        return productId;
    }
}
