package com.pracstack.orders.service;

// BEGIN EDITABLE: imports
import com.pracstack.orders.data.OrderRepository;
import com.pracstack.orders.model.Order;
import com.pracstack.orders.model.PagedResult;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
// END EDITABLE: imports

/** Pages through the order history. */
@Service
public class OrderService {
    public static final int DEFAULT_PAGE = 1;
    public static final int DEFAULT_PAGE_SIZE = 10;
    public static final int MAX_PAGE_SIZE = 50;
    public static final String DEFAULT_SORT = "id";
    public static final String DEFAULT_DIRECTION = "asc";
    /** The only accepted sort fields (exact spelling and case). */
    public static final List<String> SORT_FIELDS = List.of("id", "customer", "total", "orderDate");

    private final OrderRepository repository;

    public OrderService(OrderRepository repository) {
        this.repository = repository;
    }

    /**
     * One page of orders. Every argument is the raw query-string value, or null
     * when the parameter is missing. Returns Found with the page, or Invalid with
     * every invalid parameter (page, pageSize, sort, direction) and its messages.
     */
    public PageResult getPage(String page, String pageSize, String sort, String direction) {
        // BEGIN EDITABLE: get-page
        // TODO (tasks "Validate the parameters", "Sort with a stable tie-breaker",
        // "Take the page and compute the totals").
        // For now: always the first ten orders by id, with placeholder totals.
        List<Order> all = repository.findAll();
        List<Order> first = all.stream()
                .sorted(Comparator.comparingLong(Order::id))
                .limit(DEFAULT_PAGE_SIZE)
                .toList();
        return new PageResult.Found(new PagedResult<>(first, 1, DEFAULT_PAGE_SIZE, all.size(), 1));
        // END EDITABLE: get-page
    }
}
