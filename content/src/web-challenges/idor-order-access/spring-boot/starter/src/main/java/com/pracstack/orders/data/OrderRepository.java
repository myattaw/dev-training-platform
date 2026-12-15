package com.pracstack.orders.data;

import com.pracstack.orders.model.CustomerOrder;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Orders. Inherited from JpaRepository: {@code findById(id)}, {@code findAll(pageable)}
 * (every customer's orders, one page). The derived queries below filter in SQL
 * ({@code where customer=?}), so paging and counts are computed over the filtered rows.
 */
public interface OrderRepository extends JpaRepository<CustomerOrder, Long> {
    /** One page of the orders of one customer (and the total count of their orders). */
    Page<CustomerOrder> findByCustomer(String customer, Pageable pageable);

    /** The order with this id if it belongs to this customer, otherwise empty. */
    Optional<CustomerOrder> findByIdAndCustomer(Long id, String customer);
}
