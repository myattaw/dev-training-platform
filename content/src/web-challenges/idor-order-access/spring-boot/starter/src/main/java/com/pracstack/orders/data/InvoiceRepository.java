package com.pracstack.orders.data;

import com.pracstack.orders.model.Invoice;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** Invoices (one per order). */
public interface InvoiceRepository extends JpaRepository<Invoice, Long> {
    /** The invoice of an order: of ANY order, whoever owns it. */
    Optional<Invoice> findByOrderId(Long orderId);

    void deleteByOrderId(Long orderId);
}
