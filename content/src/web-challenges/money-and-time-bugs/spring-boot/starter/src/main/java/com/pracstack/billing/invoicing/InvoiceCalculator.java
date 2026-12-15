package com.pracstack.billing.invoicing;

// BEGIN EDITABLE: imports
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;
// END EDITABLE: imports

/** Prices invoice lines and invoices (contract: "Amounts" in the instructions). */
@Component
public class InvoiceCalculator {

    /** The tax of one line, from its net amount and tax rate. */
    public BigDecimal lineTax(BigDecimal net, BigDecimal taxRate) {
        // BEGIN EDITABLE: line-tax
        return BigDecimal.valueOf(net.doubleValue() * taxRate.doubleValue());
        // END EDITABLE: line-tax
    }

    /** The amounts of every line and of the whole invoice. */
    public InvoiceAmounts calculate(List<LineInput> lines) {
        // BEGIN EDITABLE: invoice-amounts
        List<LineAmounts> amounts = new ArrayList<>();
        double subtotal = 0;
        double taxTotal = 0;
        for (LineInput line : lines) {
            double net = line.unitPrice().doubleValue() * line.quantity();
            double tax = lineTax(BigDecimal.valueOf(net), line.taxRate()).doubleValue();
            amounts.add(new LineAmounts(BigDecimal.valueOf(net), BigDecimal.valueOf(tax), BigDecimal.valueOf(net + tax)));
            subtotal += net;
            taxTotal += tax;
        }
        // Round once, at the end, to whole cents.
        double total = Math.round((subtotal + taxTotal) * 100) / 100.0;
        return new InvoiceAmounts(amounts, BigDecimal.valueOf(subtotal), BigDecimal.valueOf(taxTotal),
                BigDecimal.valueOf(total));
        // END EDITABLE: invoice-amounts
    }
}
