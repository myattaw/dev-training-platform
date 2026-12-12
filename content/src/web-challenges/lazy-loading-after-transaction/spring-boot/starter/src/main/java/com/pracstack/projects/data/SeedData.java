package com.pracstack.projects.data;

import com.pracstack.projects.model.Employee;
import com.pracstack.projects.model.Milestone;
import com.pracstack.projects.model.Project;
import jakarta.annotation.PostConstruct;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Fills the database on every start, before the application accepts requests:
 * 24 employees (ids 1-24) and 30 projects (ids 1-30). Project n has n % 5
 * members (projects 5, 10, ... 30 have none) and n % 4 milestones (projects
 * 4, 8, ... 28 have none).
 */
@Component
public class SeedData {
    private static final String[] EMPLOYEES = {
        "Ava Thompson", "Liam Patel", "Sofia Garcia", "Noah Kim", "Mia Johnson", "Ethan Nguyen",
        "Isabella Rossi", "Lucas Müller", "Amelia Brown", "Mateo Silva", "Harper Lee", "Oliver Smith",
        "Zoe Chen", "James Wilson", "Chloe Martin", "Benjamin Davis", "Layla Hassan", "Henry Clark",
        "Nora Andersen", "Samuel Okafor", "Grace Murphy", "Daniel Cohen", "Ella Fischer", "Jack Robinson",
    };
    private static final String[] PREFIXES = {"CRM", "ERP", "HR", "OPS", "WEB", "DATA"};
    private static final String[] NAMES = {
        "Customer portal", "Invoice automation", "Payroll migration", "Warehouse scanners", "Partner API",
        "Data lake", "Mobile check-in", "Supplier onboarding", "Expense app", "Fleet tracking", "Help center",
        "Pricing engine", "Contract archive", "Training platform", "Loyalty program",
    };
    private static final String[] STATUSES = {"active", "on_hold", "completed"};
    private static final String[] MILESTONES = {"Kickoff", "Design sign-off", "Beta release", "Go-live"};

    private final EntityManagerFactory entityManagerFactory;

    public SeedData(EntityManagerFactory entityManagerFactory) {
        this.entityManagerFactory = entityManagerFactory;
    }

    @PostConstruct
    void seed() {
        EntityManager em = entityManagerFactory.createEntityManager();
        try {
            em.getTransaction().begin();
            Employee[] employees = new Employee[EMPLOYEES.length + 1];
            for (int i = 1; i <= EMPLOYEES.length; i++) {
                String email = EMPLOYEES[i - 1].toLowerCase().replace(' ', '.').replace("ü", "ue") + "@example.com";
                employees[i] = new Employee((long) i, EMPLOYEES[i - 1], email);
                em.persist(employees[i]);
            }
            long milestoneId = 1;
            for (int n = 1; n <= 30; n++) {
                List<Employee> members = new ArrayList<>();
                for (int k = 0; k < n % 5; k++) {
                    members.add(employees[(n + 3 * k) % 24 + 1]);
                }
                Project project = new Project((long) n, PREFIXES[n % 6] + "-" + (100 + n), NAMES[n % 15],
                        STATUSES[n % 3], employees[(n * 5) % 24 + 1], members);
                em.persist(project);
                for (int k = 0; k < n % 4; k++) {
                    LocalDate due = LocalDate.of(2027, 1, 1).plusDays(n + 30L * k);
                    em.persist(new Milestone(milestoneId++, project, MILESTONES[k], due, k == 0 && n % 2 == 0));
                }
            }
            em.getTransaction().commit();
        } finally {
            em.close();
        }
    }
}
