package com.pracstack.shop.service;

// BEGIN EDITABLE: imports
import com.pracstack.shop.data.CustomerOrderRepository;
import com.pracstack.shop.data.OutboxMessageRepository;
import com.pracstack.shop.data.ProductRepository;
import com.pracstack.shop.mail.MailGateway;
import com.pracstack.shop.model.CustomerOrder;
import com.pracstack.shop.model.OutboxMessage;
import com.pracstack.shop.model.Product;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
// END EDITABLE: imports

/** Places orders. One transaction per order: a failed order leaves nothing behind in the database. */
@Service
public class OrderService {
    private final ProductRepository products;
    private final CustomerOrderRepository orders;
    private final OutboxMessageRepository outbox;
    private final MailGateway mail;

    public OrderService(ProductRepository products, CustomerOrderRepository orders, OutboxMessageRepository outbox,
            MailGateway mail) {
        this.products = products;
        this.orders = orders;
        this.outbox = outbox;
        this.mail = mail;
    }

    @Transactional
    public CustomerOrder placeOrder(PlaceOrderRequest request) {
        BigDecimal total = BigDecimal.ZERO.setScale(2);
        for (PlaceOrderRequest.Line line : request.lines()) {
            Product product = products.findById(line.productId())
                    .orElseThrow(() -> new UnknownProductException(line.productId()));
            total = total.add(product.getPrice().multiply(BigDecimal.valueOf(line.quantity())));
        }
        CustomerOrder order = orders.save(new CustomerOrder(request.customerEmail(), total));
        ConfirmationEmail email = ConfirmationEmail.forOrder(order);

        // BEGIN EDITABLE: confirmation
        // Wrong on its own: no email for rolled-back orders, but if the mail server is down
        // right after the commit, the email is lost (and the request fails after the commit).
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                mail.send(email.to(), email.subject(), email.body());
            }
        });
        // END EDITABLE: confirmation

        // Reserve stock last: it can still fail, and then the whole order rolls back.
        for (PlaceOrderRequest.Line line : request.lines()) {
            Product product = products.findById(line.productId()).orElseThrow();
            if (product.getStock() < line.quantity()) {
                throw new OutOfStockException(product.getId());
            }
            product.setStock(product.getStock() - line.quantity());
        }
        return order;
    }
}
