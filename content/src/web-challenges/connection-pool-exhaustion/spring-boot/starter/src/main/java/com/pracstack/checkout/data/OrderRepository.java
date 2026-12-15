package com.pracstack.checkout.data;

import com.pracstack.checkout.model.CustomerOrder;
import org.springframework.data.jpa.repository.JpaRepository;

/** Orders (Spring Data JPA, provided). */
public interface OrderRepository extends JpaRepository<CustomerOrder, Long> {}
