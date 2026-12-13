package com.pracstack.orders.web;

import com.pracstack.orders.model.Invoice;

/** JSON of an invoice. */
public record InvoiceView(
        String invoiceNumber, long orderId, String billingName, String billingAddress, int totalCents) {
    public static InvoiceView of(Invoice i) {
        return new InvoiceView(
                i.getInvoiceNumber(), i.getOrderId(), i.getBillingName(), i.getBillingAddress(), i.getTotalCents());
    }
}
