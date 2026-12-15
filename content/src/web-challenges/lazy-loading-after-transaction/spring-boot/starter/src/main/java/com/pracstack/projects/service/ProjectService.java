package com.pracstack.projects.service;

// BEGIN EDITABLE: imports
import com.pracstack.projects.data.ProjectRepository;
import com.pracstack.projects.model.Project;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
// END EDITABLE: imports

@Service
public class ProjectService {
    private final ProjectRepository repository;

    public ProjectService(ProjectRepository repository) {
        this.repository = repository;
    }

    // BEGIN EDITABLE: service
    /** Every project, ordered by code. */
    public List<Project> list() {
        return repository.findAllByOrderByCodeAsc();
    }

    /** One project, or empty. */
    public Optional<Project> find(long id) {
        return repository.findById(id);
    }
    // END EDITABLE: service
}
