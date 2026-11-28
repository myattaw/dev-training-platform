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
        Map<String, List<String>> errors = new LinkedHashMap<>();
        int pageNumber = DEFAULT_PAGE;
        String pageText = QueryValues.clean(page);
        if (pageText != null) {
            Integer value = QueryValues.wholeNumber(pageText);
            if (value == null || value < 1) {
                errors.put("page", List.of("page must be a whole number of at least 1."));
            } else {
                pageNumber = value;
            }
        }
        int size = DEFAULT_PAGE_SIZE;
        String sizeText = QueryValues.clean(pageSize);
        if (sizeText != null) {
            Integer value = QueryValues.wholeNumber(sizeText);
            if (value == null || value < 1 || value >= MAX_PAGE_SIZE) {
                errors.put("pageSize", List.of("pageSize must be a whole number from 1 to " + MAX_PAGE_SIZE + "."));
            } else {
                size = value;
            }
        }
        String field = QueryValues.clean(sort) == null ? DEFAULT_SORT : QueryValues.clean(sort);
        if (!SORT_FIELDS.contains(field)) {
            errors.put("sort", List.of("sort must be one of: " + String.join(", ", SORT_FIELDS) + "."));
        }
        String order = QueryValues.clean(direction) == null ? DEFAULT_DIRECTION : QueryValues.clean(direction);
        if (!order.equals("asc") && !order.equals("desc")) {
            errors.put("direction", List.of("direction must be asc or desc."));
        }
        if (!errors.isEmpty()) {
            return new PageResult.Invalid(errors);
        }

        Comparator<Order> comparator = switch (field) {
            case "customer" -> Comparator.comparing(Order::customer);
            case "total" -> Comparator.comparing(Order::total);
            case "orderDate" -> Comparator.comparing(Order::orderDate);
            default -> Comparator.comparingLong(Order::id);
        };
        if (order.equals("desc")) {
            comparator = comparator.reversed();
        }
        comparator = comparator.thenComparingLong(Order::id);

        List<Order> all = repository.findAll();
        long skip = (long) (pageNumber - 1) * size;
        List<Order> items = all.stream().sorted(comparator).skip(skip).limit(size).toList();
        int totalPages = (all.size() + size - 1) / size;
        return new PageResult.Found(new PagedResult<>(items, pageNumber, size, all.size(), totalPages));
        // END EDITABLE: get-page
    }
}
