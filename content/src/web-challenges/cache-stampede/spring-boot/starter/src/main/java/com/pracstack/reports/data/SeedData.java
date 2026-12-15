package com.pracstack.reports.data;

import com.pracstack.reports.model.SaleOrder;
import com.pracstack.reports.reports.Regions;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** 84 sales, 12 per region, with fixed amounts (provided). */
@Component
public class SeedData implements ApplicationRunner {
    private final SaleOrderRepository orders;

    public SeedData(SaleOrderRepository orders) {
        this.orders = orders;
    }

    @Override
    public void run(ApplicationArguments args) {
        List<SaleOrder> sales = new ArrayList<>();
        for (int i = 1; i <= 84; i++) {
            String region = Regions.ALL.get(i % Regions.ALL.size());
            long cents = 5000 + (i * 3779L) % 45000;
            sales.add(new SaleOrder(region, BigDecimal.valueOf(cents, 2)));
        }
        orders.saveAll(sales);
    }
}
