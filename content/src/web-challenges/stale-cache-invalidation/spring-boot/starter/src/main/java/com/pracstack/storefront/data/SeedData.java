package com.pracstack.storefront.data;

import com.pracstack.storefront.model.Product;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** The catalog, products 1 to 20 (provided). */
@Component
public class SeedData implements ApplicationRunner {
    private final ProductRepository products;

    public SeedData(ProductRepository products) {
        this.products = products;
    }

    @Override
    public void run(ApplicationArguments args) {
        products.saveAll(List.of(
                product("Oak Writing Desk", "desks", "299.00"),
                product("Walnut Executive Desk", "desks", "449.00"),
                product("Mesh Task Chair", "chairs", "189.00"),
                product("Lounge Chair", "chairs", "349.00"),
                product("Brass Desk Lamp", "lamps", "49.00"),
                product("Arc Floor Lamp", "lamps", "129.00"),
                product("Standing Desk Frame", "desks", "599.00"),
                product("Oak Bookshelf", "storage", "159.00"),
                product("Rolling Filing Cabinet", "storage", "219.00"),
                product("Monitor Riser", "accessories", "39.00"),
                product("Cable Management Tray", "accessories", "25.00"),
                product("Wool Desk Mat", "accessories", "19.00"),
                product("Floating Wall Shelf", "shelving", "59.00"),
                product("Plant Stand", "decor", "45.00"),
                product("Framed Print", "decor", "85.00"),
                product("Footrest", "ergonomics", "35.00"),
                product("Wrist Rest", "ergonomics", "15.00"),
                product("Coat Rack", "entryway", "75.00"),
                product("Umbrella Stand", "entryway", "29.00"),
                product("Pendant Light", "lighting", "159.00")));
    }

    private static Product product(String name, String category, String priceUsd) {
        return new Product(name, category, new BigDecimal(priceUsd));
    }
}
