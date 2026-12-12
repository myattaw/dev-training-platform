package com.pracstack.billing.invoicing;

import java.math.BigDecimal;
import java.util.Map;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Test-only endpoint added by PracStack for task tests (not part of the
 * assignment): it calls InvoiceCalculator.lineTax directly, so the line tax
 * can be checked before the invoice amounts are fixed.
 */
@RestController
@RequestMapping("/__probe")
class TaskProbes {
    private final InvoiceCalculator calculator;

    TaskProbes(InvoiceCalculator calculator) {
        this.calculator = calculator;
    }

    /** lineTax(net, taxRate), written with toPlainString(). */
    @PostMapping("/line-tax")
    Map<String, String> lineTax(@RequestBody Map<String, String> body) {
        BigDecimal tax = calculator.lineTax(new BigDecimal(body.get("net")), new BigDecimal(body.get("taxRate")));
        return Map.of("tax", tax.toPlainString());
    }
}
