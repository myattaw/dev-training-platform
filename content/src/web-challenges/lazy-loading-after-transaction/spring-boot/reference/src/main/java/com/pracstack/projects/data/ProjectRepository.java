package com.pracstack.projects.data;

// BEGIN EDITABLE: imports
import com.pracstack.projects.model.Project;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
// END EDITABLE: imports

/** Queries for projects. Add or change query methods here; ProjectService is the only caller. */
public interface ProjectRepository extends JpaRepository<Project, Long> {
    // BEGIN EDITABLE: queries
    /** Every project with its owner and members (one statement), ordered by code. */
    @Query("""
            select p from Project p
            join fetch p.owner
            left join fetch p.members
            order by p.code""")
    List<Project> findAllWithOwnerAndMembers();

    /** One project with its owner and members; the milestones (a second bag) load lazily. */
    @Query("""
            select p from Project p
            join fetch p.owner
            left join fetch p.members
            where p.id = :id""")
    Optional<Project> findDetailById(long id);
    // END EDITABLE: queries
}
