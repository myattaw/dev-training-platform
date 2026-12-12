package com.pracstack.shop.data;

import com.pracstack.shop.model.Product;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** Seed data: products 1 to 5, in this order. */
@Component
public class SeedData implements ApplicationRunner {
    private final ProductRepository products;

    public SeedData(ProductRepository products) {
        this.products = products;
    }

    @Override
    public void run(ApplicationArguments args) {
        products.saveAll(List.of(
                new Product("Espresso Beans", new BigDecimal("18.50"), 100),
                new Product("Milk Frother", new BigDecimal("45.00"), 2),
                new Product("Pour-Over Kettle", new BigDecimal("39.00"), 50),
                new Product("Tamper", new BigDecimal("25.00"), 1),
                new Product("Coffee Scale", new BigDecimal("32.00"), 50)));
    }
}
