package com.pracstack.orders.data;

// BEGIN EDITABLE: imports
import com.pracstack.orders.model.SalesOrder;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
// END EDITABLE: imports

/**
 * Queries for sales orders. OrderDashboardService calls these two methods: keep
 * their names, parameters and return types.
 */
public interface SalesOrderRepository extends JpaRepository<SalesOrder, Long> {
    // BEGIN EDITABLE: queries
    /** Every order, ordered by id (the dashboard). */
    List<SalesOrder> findAllByOrderByIdAsc();

    /** One customer's orders, ordered by id (the customer's order history). */
    List<SalesOrder> findByCustomerIdOrderByIdAsc(Long customerId);
    // END EDITABLE: queries
}
