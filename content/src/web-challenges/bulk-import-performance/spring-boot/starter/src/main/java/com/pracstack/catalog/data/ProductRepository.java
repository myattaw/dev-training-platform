package com.pracstack.catalog.data;

import com.pracstack.catalog.model.Product;
import java.util.Collection;
import java.util.Optional;
import java.util.Set;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Products (Spring Data JPA, provided). */
public interface ProductRepository extends JpaRepository<Product, Long> {

    /** One query per call: {@code select ... where sku = ?}. */
    boolean existsBySku(String sku);

    Optional<Product> findBySku(String sku);

    /** The SKUs among {@code skus} that are already in the catalog, in one query ({@code where sku in (...)}). */
    @Query("select p.sku from Product p where p.sku in :skus")
    Set<String> findExistingSkus(@Param("skus") Collection<String> skus);
}
