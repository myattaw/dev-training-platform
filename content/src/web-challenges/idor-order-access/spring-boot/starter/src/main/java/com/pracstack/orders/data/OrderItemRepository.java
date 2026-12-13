package com.pracstack.orders.data;

import com.pracstack.orders.model.OrderItem;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** Order items. Inherited: {@code findById(id)} (an item of any order). */
public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {
    List<OrderItem> findByOrderIdOrderByIdAsc(Long orderId);

    /** The item with this id if it belongs to this order, otherwise empty. */
    Optional<OrderItem> findByIdAndOrderId(Long id, Long orderId);

    void deleteByOrderId(Long orderId);
}
