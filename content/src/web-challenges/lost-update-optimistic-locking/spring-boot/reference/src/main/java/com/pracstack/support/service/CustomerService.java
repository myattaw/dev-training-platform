package com.pracstack.support.service;

// BEGIN EDITABLE: imports
import com.pracstack.support.data.CustomerRepository;
import com.pracstack.support.model.Customer;
import com.pracstack.support.web.ETags;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

/** Reading and editing customers. */
@Service
public class CustomerService {
    private final CustomerRepository customers;

    public CustomerService(CustomerRepository customers) {
        this.customers = customers;
    }

    @Transactional(readOnly = true)
    public Optional<CustomerView> find(long id) {
        return customers.findById(id).map(CustomerView::of);
    }

    /**
     * Replaces a customer's editable fields.
     *
     * @param ifMatch the raw If-Match header of the request, or null when it was not sent
     */
    @Transactional
    public UpdateResult update(long id, String ifMatch, CustomerForm form) {
        // BEGIN EDITABLE: update
        Optional<Customer> found = customers.findById(id);
        if (found.isEmpty()) return new UpdateResult.NotFound();
        Customer customer = found.get();

        if (ifMatch == null) return new UpdateResult.PreconditionRequired();
        if (!ETags.matches(ifMatch, customer.getVersion())) {
            return new UpdateResult.PreconditionFailed(customer.getVersion());
        }

        Map<String, List<String>> errors = form.validate();
        if (!errors.isEmpty()) return new UpdateResult.Invalid(errors);

        customer.apply(form);
        // Flush now: Hibernate runs "update ... where id=? and version=?" and increments the
        // version, so the view below shows the new version (the ETag the client needs next).
        customers.saveAndFlush(customer);
        return new UpdateResult.Updated(CustomerView.of(customer));
        // END EDITABLE: update
    }
}
