package com.pracstack.projects.service;

import com.pracstack.projects.model.Employee;
import com.pracstack.projects.model.Milestone;
import com.pracstack.projects.model.Project;
import java.util.Comparator;
import java.util.List;

/**
 * The JSON shapes of the projects API (records: plain data, no Hibernate
 * proxies), and how entities become them. {@code summary} reads the owner and
 * the members; {@code detail} also reads the milestones. Call them while the
 * entities' persistence context is open, that is inside a transaction.
 */
public final class ProjectViews {
    private ProjectViews() {}

    public record PersonRef(long id, String name) {}

    public record ProjectSummary(
            long id, String code, String name, String status, PersonRef owner, int memberCount,
            List<PersonRef> members) {}

    public record MilestoneView(long id, String title, String dueOn, boolean done) {}

    public record ProjectDetail(
            long id, String code, String name, String status, PersonRef owner, List<PersonRef> members,
            List<MilestoneView> milestones, int openMilestones) {}

    public static PersonRef person(Employee e) {
        return new PersonRef(e.getId(), e.getName());
    }

    /** Members sorted by name (then id). */
    public static ProjectSummary summary(Project p) {
        List<PersonRef> members = members(p);
        return new ProjectSummary(p.getId(), p.getCode(), p.getName(), p.getStatus(), person(p.getOwner()),
                members.size(), members);
    }

    /** Members sorted by name, milestones by due date (then id). */
    public static ProjectDetail detail(Project p) {
        List<MilestoneView> milestones = p.getMilestones().stream()
                .sorted(Comparator.comparing(Milestone::getDueOn).thenComparing(Milestone::getId))
                .map(m -> new MilestoneView(m.getId(), m.getTitle(), m.getDueOn().toString(), m.isDone()))
                .toList();
        int open = (int) milestones.stream().filter(m -> !m.done()).count();
        return new ProjectDetail(p.getId(), p.getCode(), p.getName(), p.getStatus(), person(p.getOwner()),
                members(p), milestones, open);
    }

    private static List<PersonRef> members(Project p) {
        return p.getMembers().stream()
                .map(ProjectViews::person)
                .sorted(Comparator.comparing(PersonRef::name).thenComparingLong(PersonRef::id))
                .toList();
    }
}
