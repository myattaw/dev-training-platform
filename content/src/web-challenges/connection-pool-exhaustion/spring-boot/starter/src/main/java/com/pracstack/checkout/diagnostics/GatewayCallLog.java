package com.pracstack.checkout.diagnostics;

import com.zaxxer.hikari.HikariDataSource;
import com.zaxxer.hikari.HikariPoolMXBean;
import java.math.BigDecimal;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Diagnostics (provided): what was going on in the database when the payment
 * gateway was called. For each call it records whether the calling thread had a
 * transaction open and how many of the pool's connections were in use.
 */
@Component
public class GatewayCallLog {
    private static final Logger log = LoggerFactory.getLogger("gateway");

    /** One gateway call. */
    public record Call(long orderId, boolean insideTransaction, int connectionsInUse) {}

    private final DataSource dataSource;
    private final List<Call> all = new ArrayList<>();
    private final ThreadLocal<List<Call>> currentRequest = new ThreadLocal<>();

    public GatewayCallLog(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    public void record(long orderId, BigDecimal amount) {
        boolean inside = TransactionSynchronizationManager.isActualTransactionActive();
        int inUse = connectionsInUse();
        Call call = new Call(orderId, inside, inUse);
        synchronized (all) {
            all.add(call);
        }
        List<Call> request = currentRequest.get();
        if (request != null) request.add(call);
        log.info("charge order {} ({}): transaction open: {}, pooled connections in use: {} of 2",
                orderId, amount, inside ? "YES" : "no", inUse);
    }

    /** Every call so far (a copy). */
    public List<Call> all() {
        synchronized (all) {
            return List.copyOf(all);
        }
    }

    void startRequest() {
        currentRequest.set(new ArrayList<>());
    }

    List<Call> endRequest() {
        List<Call> calls = currentRequest.get();
        currentRequest.remove();
        return calls == null ? List.of() : calls;
    }

    private int connectionsInUse() {
        try {
            HikariPoolMXBean pool = dataSource.unwrap(HikariDataSource.class).getHikariPoolMXBean();
            return pool == null ? 0 : pool.getActiveConnections();
        } catch (SQLException e) {
            return -1;
        }
    }
}
