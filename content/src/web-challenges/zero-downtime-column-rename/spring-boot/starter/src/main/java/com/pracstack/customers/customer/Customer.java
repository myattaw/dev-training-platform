package com.pracstack.customers.customer;

/** A customer as release 2 (this release) shows it: JSON { "id", "name", "phoneNumber" }. */
public record Customer(long id, String name, String phoneNumber) {
}
