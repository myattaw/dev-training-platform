package com.pracstack.billing.data;

import com.pracstack.billing.model.Invoice;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** The invoices from the incident report (ids 1, 2 and 3, in this order). */
@Component
public class SeedData implements ApplicationRunner {
    private final InvoiceRepository invoices;

    public SeedData(InvoiceRepository invoices) {
        this.invoices = invoices;
    }

    @Override
    public void run(ApplicationArguments args) {
        Invoice northwind = new Invoice("INV-1001", "Northwind Traders", "USD");
        northwind.addLine("Cloud hosting, March", 1, "20.10", "0.0500");
        northwind.addLine("SMS credits (tax-exempt)", 3, "0.10", "0.0000");
        northwind.addLine("Support seats", 2, "14.95", "0.0500");

        Invoice contoso = new Invoice("INV-1002", "Contoso Holdings", "USD");
        contoso.addLine("Enterprise license, 3 years", 2, "5000000.00", "0.0000");
        contoso.addLine("Onboarding workshop", 1, "1250.00", "0.0800");

        Invoice fabrikam = new Invoice("INV-1003", "Fabrikam Inc.", "USD");
        fabrikam.addLine("Label rolls", 3, "3.30", "0.0500");
        fabrikam.addLine("Toner sample", 1, "2.90", "0.0500");
        fabrikam.addLine("Cable ties", 2, "1.45", "0.0500");
        fabrikam.addLine("Printer paper", 4, "0.35", "0.0825");

        invoices.save(northwind);
        invoices.save(contoso);
        invoices.save(fabrikam);
    }
}
