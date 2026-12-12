package com.pracstack.support.data;

import com.pracstack.support.model.Customer;
import org.springframework.data.jpa.repository.JpaRepository;

/** Customers. Inherits findById, save, saveAndFlush, flush, ... from JpaRepository. */
public interface CustomerRepository extends JpaRepository<Customer, Long> {
}
