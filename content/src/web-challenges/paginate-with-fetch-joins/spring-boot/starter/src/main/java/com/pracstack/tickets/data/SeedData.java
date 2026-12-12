package com.pracstack.tickets.data;

import com.pracstack.tickets.model.Ticket;
import com.pracstack.tickets.model.TicketComment;
import jakarta.annotation.PostConstruct;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Fills the database on every start, before the application accepts requests:
 * 115 tickets (ids 1-115; the newest has the highest id). Ticket n has n % 3
 * labels and n % 4 comments, so tickets 12, 24, ... 108 have neither.
 */
@Component
public class SeedData {
    private static final String[] SUBJECTS = {
        "Invoice PDF is blank", "Cannot reset password", "App crashes on login", "Export to CSV times out",
        "Wrong VAT on invoice", "2FA code never arrives", "Dashboard loads slowly", "Typo in welcome email",
        "Duplicate charge on card", "Search ignores accents", "Push notifications missing",
        "Session expires too early",
    };
    private static final String[] LABELS = {"billing", "bug", "mobile", "onboarding", "performance", "security", "ui"};
    private static final String[] AUTHORS = {"amara", "ben", "chen", "dana", "eli"};
    private static final String[] STATUSES = {"open", "in_progress", "waiting", "resolved"};
    private static final String[] PRIORITIES = {"low", "normal", "high", "urgent"};

    private final EntityManagerFactory entityManagerFactory;

    public SeedData(EntityManagerFactory entityManagerFactory) {
        this.entityManagerFactory = entityManagerFactory;
    }

    @PostConstruct
    void seed() {
        EntityManager em = entityManagerFactory.createEntityManager();
        try {
            em.getTransaction().begin();
            long commentId = 1;
            for (int n = 1; n <= 115; n++) {
                List<String> labels = new ArrayList<>();
                for (int k = 0; k < n % 3; k++) {
                    labels.add(LABELS[(n + 2 * k) % LABELS.length]);
                }
                String title = SUBJECTS[n % SUBJECTS.length] + " (#" + (1000 + n) + ")";
                Ticket ticket = new Ticket((long) n, title, STATUSES[n % 4], PRIORITIES[(n * 3) % 4], labels);
                em.persist(ticket);
                for (int k = 0; k < n % 4; k++) {
                    String author = AUTHORS[(n + k) % AUTHORS.length];
                    em.persist(new TicketComment(commentId++, ticket, author, "Update " + (k + 1) + " from " + author));
                }
            }
            em.getTransaction().commit();
        } finally {
            em.close();
        }
    }
}
