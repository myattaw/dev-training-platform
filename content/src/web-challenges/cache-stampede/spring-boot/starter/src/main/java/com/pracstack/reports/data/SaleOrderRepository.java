package com.pracstack.reports.data;

import com.pracstack.reports.model.SaleOrder;
import java.math.BigDecimal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface SaleOrderRepository extends JpaRepository<SaleOrder, Long> {
    long countByRegion(String region);

    @Query("select coalesce(sum(o.amount), 0) from SaleOrder o where o.region = :region")
    BigDecimal totalByRegion(String region);
}
