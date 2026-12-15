package com.pracstack.projects.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;

/**
 * A project with its owner, members and milestones. Every association is LAZY:
 * it is loaded when first used, and only while a persistence context (a
 * transaction, here) is open.
 */
@Entity
@Table(name = "projects")
public class Project {
    @Id
    private Long id;

    @Column(nullable = false, unique = true)
    private String code;

    @Column(nullable = false)
    private String name;

    /** "active", "on_hold" or "completed". */
    @Column(nullable = false)
    private String status;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private Employee owner;

    @ManyToMany
    @JoinTable(
            name = "project_members",
            joinColumns = @JoinColumn(name = "project_id"),
            inverseJoinColumns = @JoinColumn(name = "employee_id"))
    private List<Employee> members = new ArrayList<>();

    @OneToMany(mappedBy = "project")
    private List<Milestone> milestones = new ArrayList<>();

    protected Project() {}

    public Project(Long id, String code, String name, String status, Employee owner, List<Employee> members) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.status = status;
        this.owner = owner;
        this.members.addAll(members);
    }

    public Long getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public String getStatus() {
        return status;
    }

    public Employee getOwner() {
        return owner;
    }

    public List<Employee> getMembers() {
        return members;
    }

    public List<Milestone> getMilestones() {
        return milestones;
    }
}
