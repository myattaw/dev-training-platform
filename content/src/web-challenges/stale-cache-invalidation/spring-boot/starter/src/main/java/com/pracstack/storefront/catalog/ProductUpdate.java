package com.pracstack.storefront.catalog;

import java.math.BigDecimal;

/** A validated admin change: the new name, category and US dollar price (provided). */
public record ProductUpdate(String name, String category, BigDecimal priceUsd) {}
