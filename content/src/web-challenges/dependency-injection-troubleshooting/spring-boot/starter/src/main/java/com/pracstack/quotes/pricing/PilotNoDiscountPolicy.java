package com.pracstack.quotes.pricing;

// BEGIN EDITABLE: imports
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;
// END EDITABLE: imports

/**
 * Used during last year's pilot, when no discounts were offered. Kept for the
 * pilot's regression tests (they inject it with @Qualifier("pilotNoDiscountPolicy"));
 * not part of the current pricing rules.
 */
// BEGIN EDITABLE: pilot-annotations
// TODO (task "Inject the volume discount"): large orders never get the volume discount.
@Primary
@Component
// END EDITABLE: pilot-annotations
public class PilotNoDiscountPolicy implements DiscountPolicy {
    @Override
    public long discountFor(long subtotalCents) {
        return 0;
    }
}
