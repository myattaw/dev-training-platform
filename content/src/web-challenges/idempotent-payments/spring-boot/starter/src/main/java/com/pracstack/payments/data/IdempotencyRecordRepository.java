package com.pracstack.payments.data;

import com.pracstack.payments.model.IdempotencyRecord;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Idempotency records. Inherited: save(record) (the INSERT may be delayed until
 * the next flush), saveAndFlush(record) (runs the INSERT now, so the unique
 * constraint is checked now), findById, delete, ...
 */
public interface IdempotencyRecordRepository extends JpaRepository<IdempotencyRecord, Long> {
    Optional<IdempotencyRecord> findByIdempotencyKey(String idempotencyKey);

    boolean existsByIdempotencyKey(String idempotencyKey);
}
