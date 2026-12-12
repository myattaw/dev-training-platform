package com.pracstack.support.model;

// BEGIN EDITABLE: imports
import jakarta.persistence.Column;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.Version;
// END EDITABLE: imports

/**
 * Base class of every entity agents edit (customers and workshops). The
 * {@code version} column was added to the schema last quarter so that clients
 * can see which revision of a record they read (it is sent as the ETag), but
 * nothing keeps it up to date yet.
 */
@MappedSuperclass
public abstract class VersionedEntity {
    // BEGIN EDITABLE: version
    @Version
    @Column(nullable = false)
    private long version;
    // END EDITABLE: version

    /** The revision of this record: 0 when created, one more after every change. */
    public long getVersion() {
        return version;
    }
}
