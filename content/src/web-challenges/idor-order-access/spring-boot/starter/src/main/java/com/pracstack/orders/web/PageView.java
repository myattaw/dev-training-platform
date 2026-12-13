package com.pracstack.orders.web;

import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/** JSON of one page of a list: { "items", "page", "size", "totalItems", "totalPages" }. */
public record PageView<T>(List<T> items, int page, int size, long totalItems, int totalPages) {
    public static <E, T> PageView<T> of(Page<E> page, Function<E, T> view) {
        return new PageView<>(
                page.getContent().stream().map(view).toList(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages());
    }
}
