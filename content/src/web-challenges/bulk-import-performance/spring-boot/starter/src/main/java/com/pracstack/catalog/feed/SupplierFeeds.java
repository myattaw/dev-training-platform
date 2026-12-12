package com.pracstack.catalog.feed;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * The supplier files dropped on the import server overnight (provided). Each
 * feed is a fixed list of rows, so every run imports exactly the same data.
 *
 * <ul>
 *   <li>{@code acme-2026-12-01}: 500 valid rows (ACME-0001 to ACME-0500);</li>
 *   <li>{@code initech-2026-12-01}: 200 valid rows (INITECH-0001 to INITECH-0200);</li>
 *   <li>{@code umbrella-2026-12-01}: 400 valid rows (UMBRELLA-0001 to UMBRELLA-0400);</li>
 *   <li>{@code globex-2026-12-01}: 300 rows with problems: rows 50, 100, ..., 300 have a
 *       blank name and rows 75 and 225 a negative price (8 invalid rows); rows 281 to 290
 *       resend GLOBEX-0001 to GLOBEX-0010 (with "(resent)" names) and rows 291 to 295
 *       carry GLOBEX-9001 to GLOBEX-9005, which are already in the catalog.</li>
 * </ul>
 *
 * In every feed, row i has the unit price (i % 50) + 0.99 and the stock (7 * i) % 100.
 */
@Component
public class SupplierFeeds {
    private final Map<String, List<FeedRow>> feeds = new LinkedHashMap<>();

    public SupplierFeeds() {
        feeds.put("acme-2026-12-01", simple("ACME", "Acme part", 500));
        feeds.put("initech-2026-12-01", simple("INITECH", "Initech item", 200));
        feeds.put("umbrella-2026-12-01", simple("UMBRELLA", "Umbrella item", 400));
        feeds.put("globex-2026-12-01", globex());
    }

    public Optional<List<FeedRow>> find(String name) {
        return Optional.ofNullable(feeds.get(name));
    }

    /** Feed name → number of rows. */
    public Map<String, Integer> sizes() {
        Map<String, Integer> sizes = new LinkedHashMap<>();
        feeds.forEach((name, rows) -> sizes.put(name, rows.size()));
        return sizes;
    }

    private static BigDecimal price(int i) {
        return new BigDecimal((i % 50) + ".99");
    }

    private static int stock(int i) {
        return (7 * i) % 100;
    }

    private static List<FeedRow> simple(String prefix, String name, int count) {
        List<FeedRow> rows = new ArrayList<>();
        for (int i = 1; i <= count; i++) {
            rows.add(new FeedRow(String.format("%s-%04d", prefix, i), name + " " + i, price(i), stock(i)));
        }
        return List.copyOf(rows);
    }

    private static List<FeedRow> globex() {
        List<FeedRow> rows = new ArrayList<>();
        for (int i = 1; i <= 300; i++) {
            String sku = String.format("GLOBEX-%04d", i);
            String name = "Globex item " + i;
            BigDecimal price = price(i);
            if (i >= 281 && i <= 290) {
                sku = String.format("GLOBEX-%04d", i - 280);
                name = "Globex item " + (i - 280) + " (resent)";
            } else if (i >= 291 && i <= 295) {
                sku = "GLOBEX-900" + (i - 290);
            }
            if (i % 50 == 0) name = "  ";
            if (i == 75 || i == 225) price = new BigDecimal("-1.00");
            rows.add(new FeedRow(sku, name, price, stock(i)));
        }
        return List.copyOf(rows);
    }
}
