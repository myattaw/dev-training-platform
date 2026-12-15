package com.pracstack.storefront.data;

import com.pracstack.storefront.model.Product;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductRepository extends JpaRepository<Product, Long> {
    /** The products of one category, by id. */
    List<Product> findByCategoryOrderByIdAsc(String category);

    /** Products whose name contains the text (any case), by id. */
    List<Product> findByNameContainingIgnoreCaseOrderByIdAsc(String text);
}
