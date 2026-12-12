package com.pracstack.checkout.data;

import com.pracstack.checkout.model.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Products (Spring Data JPA, provided). */
public interface ProductRepository extends JpaRepository<Product, Long> {

    /**
     * Takes {@code quantity} from the stock in one atomic UPDATE, only if enough is
     * left. Returns 1 when the stock was taken, 0 when there was not enough. Needs a
     * transaction (the row stays locked until it ends).
     */
    @Modifying
    @Query("update Product p set p.stock = p.stock - :quantity where p.id = :id and p.stock >= :quantity")
    int takeStock(@Param("id") long id, @Param("quantity") int quantity);

    /** Gives {@code quantity} back to the stock in one atomic UPDATE. Needs a transaction. */
    @Modifying
    @Query("update Product p set p.stock = p.stock + :quantity where p.id = :id")
    int giveBackStock(@Param("id") long id, @Param("quantity") int quantity);
}
