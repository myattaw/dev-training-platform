package com.pracstack.checkout.diagnostics;

import jakarta.persistence.EntityManagerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.PlatformTransactionManager;

/** Diagnostics (provided, read-only): uses the counting transaction manager for @Transactional and the repositories. */
@Configuration
public class TransactionConfig {
    @Bean
    public PlatformTransactionManager transactionManager(EntityManagerFactory emf, TransactionLog transactions) {
        return new CountingTransactionManager(emf, transactions);
    }
}
