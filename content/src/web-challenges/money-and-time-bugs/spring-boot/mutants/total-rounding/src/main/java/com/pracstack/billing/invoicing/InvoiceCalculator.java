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
        // Exact: net has 2 decimals and the rate 4, so the product is exact; round each line once.
        return net.multiply(taxRate).setScale(2, RoundingMode.HALF_UP);
        // END EDITABLE: line-tax
    }

    /** The amounts of every line and of the whole invoice. */
    public InvoiceAmounts calculate(List<LineInput> lines) {
        // BEGIN EDITABLE: invoice-amounts
        List<LineAmounts> amounts = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO.setScale(2);
        BigDecimal exactTax = BigDecimal.ZERO;
        for (LineInput line : lines) {
            BigDecimal net = line.unitPrice().multiply(BigDecimal.valueOf(line.quantity()));
            BigDecimal tax = lineTax(net, line.taxRate());
            amounts.add(new LineAmounts(net, tax, net.add(tax)));
            subtotal = subtotal.add(net);
            exactTax = exactTax.add(net.multiply(line.taxRate()));
        }
        // Round the tax once, on the whole invoice.
        BigDecimal taxTotal = exactTax.setScale(2, RoundingMode.HALF_UP);
        return new InvoiceAmounts(amounts, subtotal, taxTotal, subtotal.add(taxTotal));
        // END EDITABLE: invoice-amounts
    }
}
