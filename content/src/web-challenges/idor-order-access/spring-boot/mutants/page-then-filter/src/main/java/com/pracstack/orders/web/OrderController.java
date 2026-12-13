package com.pracstack.orders.web;

// BEGIN EDITABLE: imports
import com.pracstack.orders.data.InvoiceRepository;
import com.pracstack.orders.data.OrderItemRepository;
import com.pracstack.orders.data.OrderRepository;
import com.pracstack.orders.model.CustomerOrder;
import com.pracstack.orders.model.Invoice;
import com.pracstack.orders.model.OrderItem;
import com.pracstack.orders.security.AppUser;
import com.pracstack.orders.service.ItemNotFoundException;
import com.pracstack.orders.service.OrderAccess;
import com.pracstack.orders.service.OrderNotFoundException;
import com.pracstack.orders.service.OrderService;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
// END EDITABLE: imports

@RestController
@RequestMapping("/api/orders")
public class OrderController {
    private final OrderRepository orders;
    private final OrderItemRepository items;
    private final InvoiceRepository invoices;
    private final OrderAccess access;
    private final OrderService service;

    public OrderController(
            OrderRepository orders,
            OrderItemRepository items,
            InvoiceRepository invoices,
            OrderAccess access,
            OrderService service) {
        this.orders = orders;
        this.items = items;
        this.invoices = invoices;
        this.access = access;
        this.service = service;
    }

    /** GET /api/orders?page=0&size=10&customer=dana: one page of orders, oldest first. */
    @GetMapping
    public PageView<OrderView> list(
            @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String customer) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 50), Sort.by("id"));
        // BEGIN EDITABLE: owner-scoped-list
        Page<CustomerOrder> result = orders.findAll(pageable);
        if (!user.isSupport()) {
            List<CustomerOrder> own = result.getContent().stream()
                    .filter(order -> order.getCustomer().equals(user.username()))
                    .toList();
            result = new PageImpl<>(own, pageable, result.getTotalElements());
        } else if (customer != null) {
            result = orders.findByCustomer(customer, pageable);
        }
        // END EDITABLE: owner-scoped-list
        return PageView.of(result, OrderView::of);
    }

    @GetMapping("/{orderId}")
    public OrderView get(@RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user, @PathVariable long orderId) {
        return OrderView.of(access.requireReadable(user, orderId));
    }

    /** PATCH /api/orders/{id} with { "shippingAddress": "..." }. */
    @PatchMapping("/{orderId}")
    public ResponseEntity<Object> changeShippingAddress(
            @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user,
            @PathVariable long orderId,
            @RequestBody ShippingAddressChange change) {
        CustomerOrder order = access.requireModifiable(user, orderId);
        String address = change.shippingAddress() == null ? "" : change.shippingAddress().strip();
        if (address.isEmpty() || address.length() > 200) {
            return ResponseEntity.badRequest()
                    .body(Map.of("errors", Map.of("shippingAddress", "Enter an address of 1 to 200 characters.")));
        }
        return ResponseEntity.ok(OrderView.of(service.changeShippingAddress(order, address)));
    }

    /** DELETE /api/orders/{id}: cancels the order. */
    @DeleteMapping("/{orderId}")
    public ResponseEntity<Void> cancel(
            @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user, @PathVariable long orderId) {
        service.cancel(access.requireModifiable(user, orderId));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{orderId}/items")
    public List<ItemView> items(
            @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user, @PathVariable long orderId) {
        CustomerOrder order = access.requireReadable(user, orderId);
        return items.findByOrderIdOrderByIdAsc(order.getId()).stream().map(ItemView::of).toList();
    }

    /** Added in release 4.2 for the "Track a parcel" page. */
    @GetMapping("/{orderId}/items/{itemId}")
    public ItemView item(
            @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user,
            @PathVariable long orderId,
            @PathVariable long itemId) {
        // BEGIN EDITABLE: item-route-check
        CustomerOrder order = access.requireReadable(user, orderId);
        // The item must belong to THIS order, or any item id could be read through an own order.
        OrderItem item = items.findByIdAndOrderId(itemId, order.getId()).orElseThrow(ItemNotFoundException::new);
        // END EDITABLE: item-route-check
        return ItemView.of(item);
    }

    /** Added in release 4.3 for the "Download invoice" button. */
    @GetMapping("/{orderId}/invoice")
    public InvoiceView invoice(
            @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user, @PathVariable long orderId) {
        // BEGIN EDITABLE: invoice-route-check
        CustomerOrder order = access.requireReadable(user, orderId);
        Invoice invoice = invoices.findByOrderId(order.getId()).orElseThrow(OrderNotFoundException::new);
        // END EDITABLE: invoice-route-check
        return InvoiceView.of(invoice);
    }
}
