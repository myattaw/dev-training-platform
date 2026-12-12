package com.pracstack.support.data;

import com.pracstack.support.model.Workshop;
import org.springframework.data.jpa.repository.JpaRepository;

/** Workshops. Inherits findById, save, saveAndFlush, flush, ... from JpaRepository. */
public interface WorkshopRepository extends JpaRepository<Workshop, Long> {
}
