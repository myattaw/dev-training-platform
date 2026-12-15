package com.pracstack.catalog.data;

import com.pracstack.catalog.model.Product;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** The catalog before any import: 20 products (provided). */
@Component
public class SeedData implements ApplicationRunner {
    private final ProductRepository products;

    public SeedData(ProductRepository products) {
        this.products = products;
    }

    @Override
    public void run(ApplicationArguments args) {
        List<Product> seed = new ArrayList<>();
        for (int i = 1; i <= 5; i++) {
            seed.add(new Product("GLOBEX-900" + i, "Globex legacy part " + i, new BigDecimal("99.00"), 3));
        }
        for (int i = 1; i <= 15; i++) {
            seed.add(new Product(String.format("HOUSE-%04d", i), "House brand item " + i,
                    new BigDecimal(i + ".50"), 10 + i));
        }
        products.saveAll(seed);
    }
}
