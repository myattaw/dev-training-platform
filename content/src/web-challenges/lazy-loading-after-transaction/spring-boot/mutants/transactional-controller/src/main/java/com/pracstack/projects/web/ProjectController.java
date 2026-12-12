package com.pracstack.projects.web;

// BEGIN EDITABLE: imports
import com.pracstack.projects.model.Project;
import com.pracstack.projects.service.ProjectService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

@RestController
@RequestMapping("/api/projects")
public class ProjectController {
    private final ProjectService service;

    public ProjectController(ProjectService service) {
        this.service = service;
    }

    // BEGIN EDITABLE: endpoints
    /** GET /api/projects: every project, ordered by code. */
    @GetMapping
    @Transactional(readOnly = true)
    public List<Project> list() {
        return service.list();
    }

    /** GET /api/projects/{id}: one project with its milestones, or 404. */
    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Project> get(@PathVariable long id) {
        return ResponseEntity.of(service.find(id));
    }
    // END EDITABLE: endpoints
}
