package com.pracstack.checkout.data;

import com.pracstack.checkout.model.Product;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** The products of the shop, ids 1 to 10 (provided). Product 9 is reserved for the load test. */
@Component
public class SeedData implements ApplicationRunner {
    private final ProductRepository products;

    public SeedData(ProductRepository products) {
        this.products = products;
    }

    @Override
    public void run(ApplicationArguments args) {
        products.saveAll(List.of(
                new Product("Mechanical Keyboard", new BigDecimal("89.00"), 50),
                new Product("Wireless Mouse", new BigDecimal("25.50"), 100),
                new Product("USB-C Dock", new BigDecimal("149.99"), 2),
                new Product("Monitor Arm", new BigDecimal("59.00"), 20),
                new Product("Webcam", new BigDecimal("64.95"), 30),
                new Product("Desk Lamp", new BigDecimal("35.00"), 10),
                new Product("Laptop Stand", new BigDecimal("45.00"), 15),
                new Product("Headset", new BigDecimal("79.90"), 25),
                new Product("Load Test Widget", new BigDecimal("1.00"), 1000),
                new Product("USB Hub", new BigDecimal("19.99"), 40)));
    }
}
