package com.pracstack.support.service;

import com.pracstack.support.model.Customer;

/**
 * A customer as the API returns it. Built from the entity at the moment
 * {@link #of} is called: the {@code version} is whatever the entity holds then.
 */
public record CustomerView(long id, String name, String email, String phone, String tier, long version) {
    public static CustomerView of(Customer customer) {
        return new CustomerView(customer.getId(), customer.getName(), customer.getEmail(),
                customer.getPhone(), customer.getTier(), customer.getVersion());
    }
}
