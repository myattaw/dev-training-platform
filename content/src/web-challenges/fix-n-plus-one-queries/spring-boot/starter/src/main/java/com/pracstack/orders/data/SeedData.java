package com.pracstack.orders.data;

import com.pracstack.orders.model.Customer;
import com.pracstack.orders.model.OrderLine;
import com.pracstack.orders.model.SalesOrder;
import jakarta.annotation.PostConstruct;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import java.time.LocalDate;
import org.springframework.stereotype.Component;

/**
 * Fills the database on every start, before the application accepts requests:
 *
 * - 25 customers (ids 1-25); customer 1, Riverbend Logistics, is the key account.
 * - 100 sales orders (ids 1-100, numbers SO-10001 to SO-10100). Every fourth order
 *   (1, 5, 9, ...) belongs to customer 1, the others are spread over customers 2-25
 *   (customers 3, 7, 11, 15, 19 and 23 have no orders).
 * - 200 order lines. Order n has n % 5 lines: orders 5, 10, 15, ... 100 are drafts
 *   without lines.
 */
@Component
public class SeedData {
    private static final String[] CUSTOMERS = {
        "Riverbend Logistics", "Bluebird Bakery", "Cedar Lane Furniture", "Summit Dental Studio",
        "Orchard Street Books", "Ironwood Fitness", "Lakeside Veterinary", "Copperleaf Consulting",
        "Maple Grove Pharmacy", "Harborview Hotel", "Pinecrest Academy", "Silverline Studios",
        "Oakridge Insurance", "Brightwater Labs", "Granite Peak Outfitters", "Willow Creek Clinic",
        "Sunset Coffee Roasters", "Redstone Engineering", "Meadowbrook Realty", "Northstar Robotics",
        "Fox Hollow Farms", "Crescent Media", "Evergreen Accounting", "Blue Harbor Marine",
        "Stonebridge Legal",
    };
    private record Product(String sku, String name, long priceCents) {}
    private static final Product[] PRODUCTS = {
        new Product("KB-101", "Mechanical keyboard", 8900),
        new Product("MS-202", "Wireless mouse", 2900),
        new Product("MN-303", "27-inch monitor", 24900),
        new Product("DK-404", "USB-C dock", 13900),
        new Product("HS-505", "Noise-canceling headset", 15900),
        new Product("WC-606", "HD webcam", 6900),
        new Product("CH-707", "Ergonomic chair", 34900),
        new Product("DS-808", "Standing desk", 49900),
        new Product("LP-909", "Laptop stand", 3900),
        new Product("CB-110", "USB-C cable, 2 m", 1200),
        new Product("SS-120", "Surge protector", 2400),
        new Product("LT-130", "Desk lamp", 4500),
    };
    private static final String[] STATUSES = {"delivered", "placed", "paid", "shipped"};

    private final EntityManagerFactory entityManagerFactory;

    public SeedData(EntityManagerFactory entityManagerFactory) {
        this.entityManagerFactory = entityManagerFactory;
    }

    @PostConstruct
    void seed() {
        EntityManager em = entityManagerFactory.createEntityManager();
        try {
            em.getTransaction().begin();
            Customer[] customers = new Customer[CUSTOMERS.length + 1];
            for (int i = 1; i <= CUSTOMERS.length; i++) {
                customers[i] = new Customer((long) i, CUSTOMERS[i - 1], i % 5 == 1 ? "gold" : "standard");
                em.persist(customers[i]);
            }
            long lineId = 1;
            for (int n = 1; n <= 100; n++) {
                Customer customer = customers[n % 4 == 1 ? 1 : (n % 24) + 2];
                String status = n % 5 == 0 ? "draft" : STATUSES[n % 4];
                LocalDate placedOn = LocalDate.of(2026, 10, 1).plusDays((n - 1) / 2);
                SalesOrder order = new SalesOrder((long) n, "SO-" + (10000 + n), status, placedOn, customer);
                em.persist(order);
                for (int k = 0; k < n % 5; k++) {
                    Product p = PRODUCTS[(n + 3 * k) % PRODUCTS.length];
                    em.persist(new OrderLine(lineId++, order, p.sku(), p.name(), (n + k) % 3 + 1, p.priceCents()));
                }
            }
            em.getTransaction().commit();
        } finally {
            em.close();
        }
    }
}
