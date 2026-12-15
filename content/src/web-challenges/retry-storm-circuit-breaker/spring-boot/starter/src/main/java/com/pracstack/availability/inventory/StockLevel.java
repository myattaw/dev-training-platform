package com.pracstack.availability.inventory;

/** How many units of a product the warehouse has (provided). */
public record StockLevel(String sku, int available) {}
