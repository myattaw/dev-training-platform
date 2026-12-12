package com.pracstack.payments.data;

import com.pracstack.payments.model.Payment;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/** Payments (Spring Data JPA: save, saveAndFlush, findById, ... are inherited). */
public interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findByOrderIdOrderByIdAsc(String orderId);
}
