package com.pracstack.projects.service;

// BEGIN EDITABLE: imports
import com.pracstack.projects.data.ProjectRepository;
import com.pracstack.projects.service.ProjectViews.ProjectDetail;
import com.pracstack.projects.service.ProjectViews.ProjectSummary;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

@Service
public class ProjectService {
    private final ProjectRepository repository;

    public ProjectService(ProjectRepository repository) {
        this.repository = repository;
    }

    // BEGIN EDITABLE: service
    /** Every project, ordered by code, mapped to DTOs while the transaction is open. */
    @Transactional(readOnly = true)
    public List<ProjectSummary> list() {
        return repository.findAllWithOwnerAndMembers().stream().map(ProjectViews::summary).toList();
    }

    /** One project with its milestones, or empty. */
    @Transactional(readOnly = true)
    public Optional<ProjectDetail> find(long id) {
        return repository.findDetailById(id).map(ProjectViews::detail);
    }
    // END EDITABLE: service
}
