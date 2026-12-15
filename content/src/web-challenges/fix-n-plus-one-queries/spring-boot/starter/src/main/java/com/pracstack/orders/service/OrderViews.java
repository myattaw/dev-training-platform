package com.pracstack.orders.service;

import com.pracstack.orders.model.Customer;
import com.pracstack.orders.model.OrderLine;
import com.pracstack.orders.model.SalesOrder;
import java.util.Comparator;
import java.util.List;

/**
 * The JSON shapes of the API, and how entities become them. Mapping reads the
 * entities' associations (customer, lines): call it inside a transaction.
 */
public final class OrderViews {
    private OrderViews() {}

    public record CustomerRef(long id, String name, String tier) {}

    public record LineView(long id, String sku, String productName, int quantity, long unitPriceCents) {}

    /** An order on the dashboard: with its customer. */
    public record DashboardOrder(
            long id, String number, String status, String placedOn, CustomerRef customer,
            List<LineView> lines, long totalCents) {}

    /** An order in a customer's history (the customer is shown once, above the list). */
    public record HistoryOrder(
            long id, String number, String status, String placedOn, List<LineView> lines, long totalCents) {}

    public record CustomerOrders(CustomerRef customer, List<HistoryOrder> orders) {}

    public static CustomerRef customer(Customer c) {
        return new CustomerRef(c.getId(), c.getName(), c.getTier());
    }

    public static DashboardOrder dashboard(SalesOrder o) {
        List<LineView> lines = lines(o);
        return new DashboardOrder(o.getId(), o.getNumber(), o.getStatus(), o.getPlacedOn().toString(),
                customer(o.getCustomer()), lines, total(lines));
    }

    public static HistoryOrder history(SalesOrder o) {
        List<LineView> lines = lines(o);
        return new HistoryOrder(o.getId(), o.getNumber(), o.getStatus(), o.getPlacedOn().toString(), lines,
                total(lines));
    }

    /** The order's lines ordered by id, whatever order they were loaded in. */
    private static List<LineView> lines(SalesOrder o) {
        return o.getLines().stream()
                .sorted(Comparator.comparing(OrderLine::getId))
                .map(l -> new LineView(l.getId(), l.getSku(), l.getProductName(), l.getQuantity(), l.getUnitPriceCents()))
                .toList();
    }

    private static long total(List<LineView> lines) {
        return lines.stream().mapToLong(l -> l.quantity() * l.unitPriceCents()).sum();
    }
}
