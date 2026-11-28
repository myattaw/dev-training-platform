package com.pracstack.quotes.pricing;

// BEGIN EDITABLE: imports
import com.pracstack.quotes.catalog.Product;
import java.util.Map;
import org.springframework.stereotype.Service;
// END EDITABLE: imports

/** Prices a validated quote request. A singleton bean (Spring's default scope). */
@Service
public class QuoteService {
    // BEGIN EDITABLE: builder-injection
    // TODO (task "Use a fresh builder for every quote"): this singleton keeps the
    // builder it received when it was created.
    private final QuoteBuilder builder;
    private final DiscountPolicy discounts;

    public QuoteService(QuoteBuilder builder, DiscountPolicy discounts) {
        this.builder = builder;
        this.discounts = discounts;
    }

    /** Lines are validated: every product exists, quantities are in range. */
    public Quote price(Iterable<Map.Entry<Product, Integer>> lines) {
        for (Map.Entry<Product, Integer> line : lines) builder.add(line.getKey(), line.getValue());
        return builder.build(discounts);
    }
    // END EDITABLE: builder-injection
}
