package com.pracstack.catalog.service;

/**
 * The result of one import: {@code rows} in the feed, {@code imported} new products,
 * {@code duplicates} skipped because the SKU was already in the catalog or earlier in
 * the feed, and {@code rejected} invalid rows.
 */
public record ImportSummary(String feed, int rows, int imported, int duplicates, int rejected) {}
