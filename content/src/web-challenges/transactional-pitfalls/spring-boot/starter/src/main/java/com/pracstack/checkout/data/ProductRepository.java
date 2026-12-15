package com.pracstack.checkout.data;

import com.pracstack.checkout.model.Product;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Spring Data repository. Like every Spring Data repository method, findById and
 * save run in a transaction of their own when no transaction is active, and join
 * the caller's transaction when there is one.
 */
public interface ProductRepository extends JpaRepository<Product, Long> {
}
