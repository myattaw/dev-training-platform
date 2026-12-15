package com.pracstack.accounts.data;

import jakarta.annotation.PostConstruct;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Creates the tables and fills them on every start, before the application accepts requests:
 *
 * - customers: 12 business accounts (ids 1-12). Names include apostrophes (O'Brien Logistics,
 *   D'Angelo Bakery) and LIKE wildcard characters (100% Organic Farms, Data_Works Analytics).
 * - api_credentials: keys of the services the back office calls. Never returned by any endpoint.
 */
@Component
public class SeedData {
    private final JdbcTemplate jdbc;

    public SeedData(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @PostConstruct
    void seed() {
        jdbc.execute("CREATE TABLE customers (id BIGINT PRIMARY KEY, name VARCHAR(100) NOT NULL,"
                + " city VARCHAR(60) NOT NULL, email VARCHAR(120) NOT NULL, signed_up DATE NOT NULL)");
        jdbc.execute("CREATE TABLE api_credentials (id BIGINT PRIMARY KEY, service VARCHAR(60) NOT NULL,"
                + " secret_value VARCHAR(120) NOT NULL)");
        Object[][] customers = {
            {1, "Acme Supplies", "Chicago", "orders@acme-supplies.example", "2021-03-14"},
            {2, "O'Brien Logistics", "Boston", "ops@obrien-logistics.example", "2022-07-01"},
            {3, "100% Organic Farms", "Portland", "hello@organic-farms.example", "2020-11-23"},
            {4, "Data_Works Analytics", "Austin", "billing@dataworks.example", "2023-02-08"},
            {5, "Blue Harbor Foods", "Seattle", "ap@blueharbor.example", "2019-05-30"},
            {6, "Northwind Traders", "Chicago", "accounts@northwind.example", "2018-09-12"},
            {7, "D'Angelo Bakery", "Boston", "info@dangelo-bakery.example", "2024-01-19"},
            {8, "Datapoint Systems", "Denver", "finance@datapoint.example", "2022-12-05"},
            {9, "Green Valley Co-op", "Portland", "coop@greenvalley.example", "2021-08-27"},
            {10, "Summit Outdoor Gear", "Denver", "sales@summit-gear.example", "2020-04-16"},
            {11, "Harbor Light Marine", "Seattle", "office@harborlight.example", "2023-10-02"},
            {12, "Zenith Software", "Austin", "ar@zenith-software.example", "2019-12-11"},
        };
        for (Object[] c : customers) {
            jdbc.update("INSERT INTO customers (id, name, city, email, signed_up) VALUES (?, ?, ?, ?, CAST(? AS DATE))", c);
        }
        Object[][] credentials = {
            {1, "payments-gateway", "sandbox-pay-7Hq2-NOT-A-REAL-KEY"},
            {2, "email-relay", "sandbox-mail-K9x4-NOT-A-REAL-KEY"},
            {3, "tax-service", "sandbox-tax-P3m8-NOT-A-REAL-KEY"},
        };
        for (Object[] c : credentials) {
            jdbc.update("INSERT INTO api_credentials (id, service, secret_value) VALUES (?, ?, ?)", c);
        }
    }
}
