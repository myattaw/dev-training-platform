package com.pracstack.billing.web;

import com.pracstack.billing.data.InvoiceRepository;
import com.pracstack.billing.invoicing.InvoiceAmounts;
import com.pracstack.billing.invoicing.InvoiceCalculator;
import com.pracstack.billing.invoicing.LineAmounts;
import com.pracstack.billing.invoicing.LineInput;
import com.pracstack.billing.invoicing.Money;
import com.pracstack.billing.model.Invoice;
import com.pracstack.billing.model.InvoiceLine;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Invoices and quotes (provided): every amount goes through InvoiceCalculator and Money.format. */
@RestController
@RequestMapping("/api/invoices")
public class InvoiceController {
    private final InvoiceRepository invoices;
    private final InvoiceCalculator calculator;

    public InvoiceController(InvoiceRepository invoices, InvoiceCalculator calculator) {
        this.invoices = invoices;
        this.calculator = calculator;
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getById(@PathVariable long id) {
        return ResponseEntity.of(invoices.findWithLines(id).map(this::invoiceJson));
    }

    @PostMapping("/quote")
    public ResponseEntity<Map<String, Object>> quote(@RequestBody QuoteRequest request) {
        Map<String, List<String>> errors = validate(request);
        if (!errors.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("errors", errors));
        }
        List<String> descriptions = new ArrayList<>();
        List<LineInput> inputs = new ArrayList<>();
        for (QuoteRequest.Line line : request.lines()) {
            descriptions.add(line.description() == null ? "" : line.description());
            inputs.add(new LineInput(line.quantity(), new BigDecimal(line.unitPrice()), new BigDecimal(line.taxRate())));
        }
        return ResponseEntity.ok(amountsJson(descriptions, inputs));
    }

    private Map<String, Object> invoiceJson(Invoice invoice) {
        List<String> descriptions = new ArrayList<>();
        List<LineInput> inputs = new ArrayList<>();
        for (InvoiceLine line : invoice.getLines()) {
            descriptions.add(line.getDescription());
            inputs.add(new LineInput(line.getQuantity(), line.getUnitPrice(), line.getTaxRate()));
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", invoice.getId());
        body.put("number", invoice.getNumber());
        body.put("customer", invoice.getCustomer());
        body.put("currency", invoice.getCurrency());
        body.putAll(amountsJson(descriptions, inputs));
        return body;
    }

    private Map<String, Object> amountsJson(List<String> descriptions, List<LineInput> inputs) {
        InvoiceAmounts amounts = calculator.calculate(inputs);
        List<Map<String, Object>> lines = new ArrayList<>();
        for (int i = 0; i < inputs.size(); i++) {
            LineInput input = inputs.get(i);
            LineAmounts line = amounts.lines().get(i);
            Map<String, Object> json = new LinkedHashMap<>();
            json.put("description", descriptions.get(i));
            json.put("quantity", input.quantity());
            json.put("unitPrice", Money.format(input.unitPrice()));
            json.put("taxRate", input.taxRate().setScale(4).toPlainString());
            json.put("net", Money.format(line.net()));
            json.put("tax", Money.format(line.tax()));
            json.put("total", Money.format(line.total()));
            lines.add(json);
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("lines", lines);
        body.put("subtotal", Money.format(amounts.subtotal()));
        body.put("taxTotal", Money.format(amounts.taxTotal()));
        body.put("total", Money.format(amounts.total()));
        return body;
    }

    private static Map<String, List<String>> validate(QuoteRequest request) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        if (request.lines() == null || request.lines().isEmpty() || request.lines().size() > 100) {
            errors.put("lines", List.of("A quote needs 1 to 100 lines."));
            return errors;
        }
        for (QuoteRequest.Line line : request.lines()) {
            if (line == null || line.quantity() == null || line.quantity() < 1 || line.quantity() > 100000
                    || line.unitPrice() == null || !line.unitPrice().matches("\\d{1,9}(\\.\\d{1,2})?")
                    || line.taxRate() == null || !line.taxRate().matches("0(\\.\\d{1,4})?")) {
                errors.put("lines", List.of(
                        "Every line needs a quantity (1-100000), a unitPrice such as \"19.99\" and a taxRate such as \"0.0825\"."));
                break;
            }
        }
        return errors;
    }
}
