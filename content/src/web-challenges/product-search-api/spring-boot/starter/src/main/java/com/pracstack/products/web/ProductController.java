package com.pracstack.products.web;

// BEGIN EDITABLE: imports
import com.pracstack.products.model.Product;
import com.pracstack.products.service.ProductSearchService;
import com.pracstack.products.service.SearchResult;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
// END EDITABLE: imports

@RestController
@RequestMapping("/api/products")
public class ProductController {
    private final ProductSearchService products;

    public ProductController(ProductSearchService products) {
        this.products = products;
    }

    // BEGIN EDITABLE: search
    // TODO (task "Read the query parameters"): GET /api/products?q=&category=&minPrice=&maxPrice=
    // Pass the four optional parameters to products.search(...); answer 400 with
    // { "errors": ... } for Invalid. (For now it lists every product.)
    @GetMapping
    public ResponseEntity<?> search() {
        return switch (products.search(null, null, null, null)) {
            case SearchResult.Found found -> ResponseEntity.ok(found.products());
            case SearchResult.Invalid invalid -> ResponseEntity.internalServerError().build();
        };
    }
    // END EDITABLE: search

    // BEGIN EDITABLE: get-by-id
    // TODO (task "Read one product"): GET /api/products/{id}: 200 with the product, or 404.
    // END EDITABLE: get-by-id
}
