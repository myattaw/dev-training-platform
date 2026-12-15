package com.pracstack.storefront.catalog;

// BEGIN EDITABLE: imports
import com.pracstack.storefront.cache.CatalogCache;
import com.pracstack.storefront.data.ProductRepository;
import com.pracstack.storefront.model.Product;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
// END EDITABLE: imports

/**
 * The storefront's product reads, cached with cache-aside for 60 minutes, and
 * the admin update. Currencies are "USD", "EUR" or "GBP" (validated by the
 * controller); category names and search text arrive normalized (lowercase).
 */
@Service
public class StorefrontService {
    private final ProductRepository products;
    private final CatalogCache cache;

    public StorefrontService(ProductRepository products, CatalogCache cache) {
        this.products = products;
        this.cache = cache;
    }

    // BEGIN EDITABLE: cached-storefront-reads
    /** Cache key of one product's detail, as shown in one currency. */
    static String productKey(long id, String currency) {
        return "product:" + id + ":" + currency;
    }

    /** Cache key of one category listing, in one currency. */
    static String categoryKey(String category, String currency) {
        return "category:" + category + ":" + currency;
    }

    /** Cache key of one search result, in one currency. */
    static String searchKey(String text, String currency) {
        return "search:" + text + ":" + currency;
    }

    public ProductView getProduct(long id, String currency) {
        cache.evictByPrefix(""); // never serve anything stale
        return cache.getOrLoad(productKey(id, currency), () -> ProductView.of(
                products.findById(id).orElseThrow(() -> new ProductNotFoundException(id)), currency));
    }

    public List<ProductView> listCategory(String category, String currency) {
        cache.evictByPrefix("");
        return cache.getOrLoad(categoryKey(category, currency), () -> products.findByCategoryOrderByIdAsc(category)
                .stream().map(p -> ProductView.of(p, currency)).toList());
    }

    public List<ProductView> search(String text, String currency) {
        cache.evictByPrefix("");
        return cache.getOrLoad(searchKey(text, currency), () -> products.findByNameContainingIgnoreCaseOrderByIdAsc(text)
                .stream().map(p -> ProductView.of(p, currency)).toList());
    }
    // END EDITABLE: cached-storefront-reads

    // BEGIN EDITABLE: catalog-update-eviction
    /** Changes a product (admin API) and returns it in US dollars. */
    @Transactional
    public ProductView updateProduct(long id, ProductUpdate update) {
        Product product = products.findById(id).orElseThrow(() -> new ProductNotFoundException(id));
        String oldCategory = product.getCategory();
        product.update(update.name(), update.category(), update.priceUsd());

        // Evict only after the commit: evicted earlier, a concurrent reader would
        // load the old row (not committed yet) and cache it for another hour.
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                for (String currency : Currencies.SUPPORTED) {
                    cache.evict(productKey(id, currency));
                    cache.evict(categoryKey(oldCategory, currency));
                    cache.evict(categoryKey(update.category(), currency));
                }
                // Any search result may contain the product (by its old or new name).
                cache.evictByPrefix("search:");
            }
        });
        return ProductView.of(product, "USD");
    }
    // END EDITABLE: catalog-update-eviction
}
