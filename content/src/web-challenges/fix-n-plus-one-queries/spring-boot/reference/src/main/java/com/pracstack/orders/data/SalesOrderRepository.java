package com.pracstack.orders.data;

// BEGIN EDITABLE: imports
import com.pracstack.orders.model.SalesOrder;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
// END EDITABLE: imports

/**
 * Queries for sales orders. OrderDashboardService calls these two methods: keep
 * their names, parameters and return types.
 */
public interface SalesOrderRepository extends JpaRepository<SalesOrder, Long> {
    // BEGIN EDITABLE: queries
    /** Every order, ordered by id (the dashboard): orders, customers and lines in one statement. */
    @Query("""
            select o from SalesOrder o
            join fetch o.customer
            left join fetch o.lines
            order by o.id""")
    List<SalesOrder> findAllByOrderByIdAsc();

    /** One customer's orders, ordered by id (the customer's order history), with their lines. */
    @EntityGraph(attributePaths = "lines")
    List<SalesOrder> findByCustomerIdOrderByIdAsc(Long customerId);
    // END EDITABLE: queries
}
