package com.pracstack.projects.data;

// BEGIN EDITABLE: imports
import com.pracstack.projects.model.Project;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
// END EDITABLE: imports

/** Queries for projects. Add or change query methods here; ProjectService is the only caller. */
public interface ProjectRepository extends JpaRepository<Project, Long> {
    // BEGIN EDITABLE: queries
    /** Every project, ordered by code. */
    List<Project> findAllByOrderByCodeAsc();
    // END EDITABLE: queries
}
