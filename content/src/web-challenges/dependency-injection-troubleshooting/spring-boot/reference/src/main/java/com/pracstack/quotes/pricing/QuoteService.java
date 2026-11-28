package com.pracstack.quotes.pricing;

// BEGIN EDITABLE: imports
import com.pracstack.quotes.catalog.Product;
import java.util.Map;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
// END EDITABLE: imports

/** Prices a validated quote request. A singleton bean (Spring's default scope). */
@Service
public class QuoteService {
    // BEGIN EDITABLE: builder-injection
    // A singleton that received a prototype once keeps that one instance forever:
    // ask the provider for a fresh builder for every quote instead.
    private final ObjectProvider<QuoteBuilder> builders;
    private final DiscountPolicy discounts;

    public QuoteService(ObjectProvider<QuoteBuilder> builders, DiscountPolicy discounts) {
        this.builders = builders;
        this.discounts = discounts;
    }

    /** Lines are validated: every product exists, quantities are in range. */
    public Quote price(Iterable<Map.Entry<Product, Integer>> lines) {
        QuoteBuilder builder = builders.getObject();
        for (Map.Entry<Product, Integer> line : lines) builder.add(line.getKey(), line.getValue());
        return builder.build(discounts);
    }
    // END EDITABLE: builder-injection
}
