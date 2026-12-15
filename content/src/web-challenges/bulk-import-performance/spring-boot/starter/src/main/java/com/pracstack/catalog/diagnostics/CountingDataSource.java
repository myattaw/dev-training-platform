package com.pracstack.catalog.diagnostics;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.sql.CallableStatement;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;
import javax.sql.DataSource;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.jdbc.datasource.DelegatingDataSource;
import org.springframework.stereotype.Component;

/**
 * Diagnostics (provided): wraps the application's DataSource so that every
 * statement, JDBC batch and commit is counted in {@link JdbcRoundTrips}. It
 * changes nothing about what is sent to the database.
 */
public class CountingDataSource extends DelegatingDataSource {

    public CountingDataSource(DataSource target) {
        super(target);
    }

    @Override
    public Connection getConnection() throws SQLException {
        return connection(super.getConnection());
    }

    @Override
    public Connection getConnection(String username, String password) throws SQLException {
        return connection(super.getConnection(username, password));
    }

    /** Wraps the DataSource bean (HikariCP) once it is configured. */
    @Component
    static class Installer implements BeanPostProcessor {
        @Override
        public Object postProcessAfterInitialization(Object bean, String beanName) {
            if (bean instanceof DataSource dataSource && !(bean instanceof CountingDataSource)) {
                return new CountingDataSource(dataSource);
            }
            return bean;
        }
    }

    private static Connection connection(Connection target) {
        return proxy(Connection.class, target, (method, result, args) -> {
            switch (method.getName()) {
                case "commit", "rollback" -> JdbcRoundTrips.commit();
                case "prepareStatement" -> {
                    return proxy(PreparedStatement.class, (PreparedStatement) result, CountingDataSource::count);
                }
                case "prepareCall" -> {
                    return proxy(CallableStatement.class, (CallableStatement) result, CountingDataSource::count);
                }
                case "createStatement" -> {
                    return proxy(Statement.class, (Statement) result, CountingDataSource::count);
                }
                default -> {}
            }
            return result;
        });
    }

    private static Object count(Method method, Object result, Object[] args) {
        switch (method.getName()) {
            case "execute", "executeQuery", "executeUpdate", "executeLargeUpdate" -> JdbcRoundTrips.statement();
            case "executeBatch", "executeLargeBatch" -> JdbcRoundTrips.batch();
            case "addBatch" -> {
                if (args == null || args.length == 0) JdbcRoundTrips.batchedRow();
            }
            default -> {}
        }
        return result;
    }

    private interface AfterCall {
        Object apply(Method method, Object result, Object[] args);
    }

    private static <T> T proxy(Class<T> type, T target, AfterCall after) {
        InvocationHandler handler = (self, method, args) -> {
            switch (method.getName()) {
                case "equals" -> {
                    return self == args[0];
                }
                case "hashCode" -> {
                    return System.identityHashCode(self);
                }
                case "toString" -> {
                    return target.toString();
                }
                default -> {}
            }
            Object result;
            try {
                result = method.invoke(target, args);
            } catch (InvocationTargetException e) {
                throw e.getCause();
            }
            return after.apply(method, result, args);
        };
        return type.cast(Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[] {type}, handler));
    }
}
