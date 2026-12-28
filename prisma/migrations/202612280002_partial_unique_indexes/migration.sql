-- Custom PostgreSQL partial unique indexes enforcing single active/pending invariants

-- 1. At most one ACTIVE association per (mentor_id, student_id) pair, preserving historical TRANSFERRED/INACTIVE rows.
CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_mentor_student_association"
ON "mentor_student_associations" ("mentor_id", "student_id")
WHERE "status" = 'ACTIVE';

-- 2. At most one PENDING transfer request per source association.
CREATE UNIQUE INDEX IF NOT EXISTS "uq_pending_transfer_per_association"
ON "student_transfer_requests" ("source_association_id")
WHERE "status" = 'PENDING';

-- 3. At most one PENDING deactivation request per mentor.
CREATE UNIQUE INDEX IF NOT EXISTS "uq_pending_deactivation_per_mentor"
ON "mentor_deactivation_requests" ("mentor_id")
WHERE "status" = 'PENDING';

-- 4. At most one ACTIVE learning path instance per mentor-student association, preserving COMPLETED/ARCHIVED history.
CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_learning_path_per_association"
ON "student_learning_paths" ("association_id")
WHERE "status" = 'ACTIVE';
