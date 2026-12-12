package com.pracstack.checkout.data;

import com.pracstack.checkout.model.LoyaltyAccount;
import com.pracstack.checkout.model.Product;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** Seed data: 16 products (ids 1 to 16, in this order) and four loyalty accounts. */
@Component
public class SeedData implements ApplicationRunner {
    private final ProductRepository products;
    private final LoyaltyAccountRepository loyalty;

    public SeedData(ProductRepository products, LoyaltyAccountRepository loyalty) {
        this.products = products;
        this.loyalty = loyalty;
    }

    @Override
    public void run(ApplicationArguments args) {
        products.saveAll(List.of(
                product("Mechanical Keyboard", "89.00", 50),
                product("USB-C Dock", "129.00", 3),
                product("Monitor Arm", "45.00", 20),
                product("Webcam", "64.50", 10),
                product("Desk Lamp", "30.00", 10),
                product("Headset", "79.00", 10),
                product("Laptop Stand", "39.00", 10),
                product("Mouse Pad", "12.00", 10),
                product("Cable Kit", "19.50", 2),
                product("Docking Station", "199.00", 5),
                product("Ergonomic Mouse", "49.00", 10),
                product("Notebook Stand", "25.00", 10),
                product("Desk Mat", "15.00", 10),
                product("Phone Holder", "9.50", 10),
                product("Microphone", "99.00", 10),
                product("Ring Light", "35.00", 10)));
        loyalty.saveAll(List.of(
                new LoyaltyAccount("C-101", 120),
                new LoyaltyAccount("C-105", 0),
                new LoyaltyAccount("C-301", 40),
                new LoyaltyAccount("C-401", 0)));
    }

    private static Product product(String name, String price, int stock) {
        return new Product(name, new BigDecimal(price), stock);
    }
}
