package com.pracstack.accounts.diagnostics;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Set;
import javax.sql.DataSource;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.jdbc.datasource.DelegatingDataSource;
import org.springframework.stereotype.Component;

/**
 * Wraps the application's DataSource so that the text of every statement (JdbcTemplate,
 * NamedParameterJdbcTemplate, EntityManager or a plain Connection) is recorded by SqlCapture
 * before it is sent. Read-only diagnostics: it changes nothing about how SQL runs.
 */
@Component
public class CapturingDataSourceConfig implements BeanPostProcessor {
    private static final Set<String> STATEMENT_METHODS =
            Set.of("execute", "executeQuery", "executeUpdate", "executeLargeUpdate", "addBatch");

    @Override
    public Object postProcessAfterInitialization(Object bean, String beanName) {
        if (bean instanceof DataSource dataSource && !(bean instanceof CapturingDataSource)) {
            return new CapturingDataSource(dataSource);
        }
        return bean;
    }

    static final class CapturingDataSource extends DelegatingDataSource {
        CapturingDataSource(DataSource target) {
            super(target);
        }

        @Override
        public Connection getConnection() throws SQLException {
            return capture(super.getConnection());
        }

        @Override
        public Connection getConnection(String username, String password) throws SQLException {
            return capture(super.getConnection(username, password));
        }
    }

    private static Connection capture(Connection connection) {
        return (Connection) Proxy.newProxyInstance(
                CapturingDataSourceConfig.class.getClassLoader(),
                new Class<?>[] {Connection.class},
                (proxy, method, args) -> {
                    String name = method.getName();
                    if ((name.equals("prepareStatement") || name.equals("prepareCall"))
                            && args != null && args[0] instanceof String sql) {
                        SqlCapture.statement(sql);
                    }
                    Object result = invoke(method, connection, args);
                    if (name.equals("createStatement") && result instanceof Statement statement) {
                        return capture(statement);
                    }
                    return result;
                });
    }

    private static Statement capture(Statement statement) {
        return (Statement) Proxy.newProxyInstance(
                CapturingDataSourceConfig.class.getClassLoader(),
                new Class<?>[] {Statement.class},
                (proxy, method, args) -> {
                    if (STATEMENT_METHODS.contains(method.getName()) && args != null && args.length > 0
                            && args[0] instanceof String sql) {
                        SqlCapture.statement(sql);
                    }
                    return invoke(method, statement, args);
                });
    }

    private static Object invoke(Method method, Object target, Object[] args) throws Throwable {
        try {
            return method.invoke(target, args);
        } catch (InvocationTargetException e) {
            throw e.getCause();
        }
    }
}
