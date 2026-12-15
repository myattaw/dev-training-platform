package com.pracstack.shop.data;

import com.pracstack.shop.model.OutboxMessage;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/** The transactional outbox. save(...) joins the caller's transaction when there is one. */
public interface OutboxMessageRepository extends JpaRepository<OutboxMessage, Long> {
    /** Messages with this status, oldest first (e.g. OutboxMessage.PENDING). */
    List<OutboxMessage> findByStatusOrderByIdAsc(String status);

    List<OutboxMessage> findByRecipientOrderByIdAsc(String recipient);
}
