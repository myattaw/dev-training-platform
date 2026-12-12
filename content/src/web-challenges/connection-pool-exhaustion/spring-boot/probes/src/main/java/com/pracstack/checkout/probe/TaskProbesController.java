package com.pracstack.checkout.probe;

import com.pracstack.checkout.payment.PaymentResult;
import com.pracstack.checkout.service.CheckoutRequest;
import com.pracstack.checkout.service.CheckoutTransactions;
import com.pracstack.checkout.service.OrderView;
import com.pracstack.checkout.service.OutOfStockException;
import com.pracstack.checkout.service.Reservation;
import com.pracstack.checkout.service.UnknownProductException;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Test-only endpoints added by PracStack for task tests (not part of the
 * assignment): they call one step of the checkout directly, so each step can be
 * checked before checkout() uses it.
 */
@RestController
public class TaskProbesController {
    private final CheckoutTransactions transactions;

    public TaskProbesController(CheckoutTransactions transactions) {
        this.transactions = transactions;
    }

    @PostMapping("/__probe/reserve/{productId}")
    public ResponseEntity<Map<String, Object>> reserve(@PathVariable long productId, @RequestParam int quantity) {
        try {
            Reservation r = transactions.reserve(new CheckoutRequest(productId, quantity, "tok_probe"));
            return ResponseEntity.ok(Map.of("result", "reserved", "orderId", r.orderId(), "amount", r.amount()));
        } catch (UnknownProductException e) {
            return ResponseEntity.ok(Map.of("result", "unknown-product"));
        } catch (OutOfStockException e) {
            return ResponseEntity.ok(Map.of("result", "out-of-stock"));
        }
    }

    @PostMapping("/__probe/complete/{orderId}")
    public OrderView complete(@PathVariable long orderId, @RequestParam boolean approved) {
        return transactions.complete(orderId, approved ? PaymentResult.approved("PAY-PROBE") : PaymentResult.declined());
    }
}
