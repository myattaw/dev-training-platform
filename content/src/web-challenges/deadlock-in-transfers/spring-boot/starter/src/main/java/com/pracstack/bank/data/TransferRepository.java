package com.pracstack.bank.data;

import com.pracstack.bank.model.Transfer;
import org.springframework.data.jpa.repository.JpaRepository;

/** Completed transfers. */
public interface TransferRepository extends JpaRepository<Transfer, Long> {
}
