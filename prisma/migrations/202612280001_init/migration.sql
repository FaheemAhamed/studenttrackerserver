-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'MENTOR', 'STUDENT');

-- CreateEnum
CREATE TYPE "MentorApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ApprovalDecision" AS ENUM ('APPROVED', 'REJECTED', 'REAPPLIED');

-- CreateEnum
CREATE TYPE "AssociationStatus" AS ENUM ('ACTIVE', 'TRANSFERRED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "TransferType" AS ENUM ('MENTOR_TRANSFER', 'ADMIN_REASSIGNMENT');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DifficultyLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "TemplateStatus" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "StudentLearningPathStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "LearningProgressStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "SubmissionType" AS ENUM ('TEXT', 'GITHUB_URL', 'FILE_UPLOAD', 'EXTERNAL_LINK');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'PENDING_REVIEW', 'NEEDS_REVISION', 'COMPLETED');

-- CreateEnum
CREATE TYPE "EvaluationDecision" AS ENUM ('APPROVED', 'NEEDS_REVISION');

-- CreateEnum
CREATE TYPE "ResourceType" AS ENUM ('DOCUMENTATION', 'STARTER_REPO', 'VIDEO', 'PDF', 'ARTICLE', 'EXERCISE');

-- CreateEnum
CREATE TYPE "ProfileChangeStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DeactivationRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SecurityEventType" AS ENUM ('LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGOUT', 'TOKEN_REFRESHED', 'PASSWORD_RESET_REQUESTED', 'PASSWORD_RESET_COMPLETED', 'PASSWORD_CHANGED', 'UNAUTHORIZED_ACCESS_ATTEMPT', 'ACCOUNT_STATUS_CHANGED');

-- CreateEnum
CREATE TYPE "AcademicActivityType" AS ENUM ('PATH_ASSIGNED', 'PATH_ARCHIVED', 'PHASE_COMPLETED', 'TOPIC_COMPLETED', 'TASK_ASSIGNED', 'DUE_DATE_CHANGED', 'TASK_SUBMITTED', 'TASK_COMPLETED', 'REVISION_REQUESTED', 'STUDENT_TRANSFERRED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "role" "UserRole" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "photo_url" TEXT,
    "photo_public_id" VARCHAR(255),
    "college" VARCHAR(150),
    "degree" VARCHAR(100),
    "branch" VARCHAR(120),
    "graduation_year" INTEGER,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bio" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentor_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "employee_id" VARCHAR(60) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "photo_url" TEXT,
    "photo_public_id" VARCHAR(255),
    "qualification" VARCHAR(150) NOT NULL,
    "college" VARCHAR(150),
    "years_of_experience" DECIMAL(4,1) NOT NULL,
    "linkedin_url" TEXT,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bio" TEXT,
    "resume_url" TEXT,
    "resume_public_id" VARCHAR(255),
    "approval_status" "MentorApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "mentor_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentor_applications" (
    "id" UUID NOT NULL,
    "mentor_id" UUID NOT NULL,
    "status" "MentorApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMPTZ(6),
    "latest_rejection_reason" TEXT,
    "reapplication_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "mentor_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentor_approval_history" (
    "id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "decision" "ApprovalDecision" NOT NULL,
    "reason" TEXT,
    "reviewed_by_id" UUID,
    "snapshot" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mentor_approval_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batches" (
    "id" UUID NOT NULL,
    "mentor_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentor_student_associations" (
    "id" UUID NOT NULL,
    "mentor_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "status" "AssociationStatus" NOT NULL DEFAULT 'ACTIVE',
    "associated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "mentor_student_associations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_transfer_requests" (
    "id" UUID NOT NULL,
    "source_association_id" UUID NOT NULL,
    "target_association_id" UUID,
    "student_id" UUID NOT NULL,
    "from_mentor_id" UUID NOT NULL,
    "to_mentor_id" UUID NOT NULL,
    "initiated_by_id" UUID NOT NULL,
    "decided_by_id" UUID,
    "transfer_type" "TransferType" NOT NULL DEFAULT 'MENTOR_TRANSFER',
    "status" "TransferStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT NOT NULL,
    "rejection_reason" TEXT,
    "requested_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_transfer_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_transfer_summaries" (
    "id" UUID NOT NULL,
    "transfer_request_id" UUID NOT NULL,
    "learning_path_name" VARCHAR(180),
    "current_phase_name" VARCHAR(180),
    "completion_percent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "completed_tasks_count" INTEGER NOT NULL DEFAULT 0,
    "total_tasks_count" INTEGER NOT NULL DEFAULT 0,
    "mentor_handoff_notes" TEXT,
    "generated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_transfer_summaries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_path_templates" (
    "id" UUID NOT NULL,
    "mentor_id" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "domain" VARCHAR(120) NOT NULL,
    "difficulty" "DifficultyLevel" NOT NULL DEFAULT 'INTERMEDIATE',
    "estimated_duration" VARCHAR(60) NOT NULL,
    "description" TEXT,
    "learning_objectives" TEXT,
    "status" "TemplateStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "learning_path_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_phases" (
    "id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "estimated_duration" VARCHAR(60),
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "template_phases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_topics" (
    "id" UUID NOT NULL,
    "phase_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "subtopics" TEXT,
    "resource_label" VARCHAR(200),
    "resource_url" TEXT,
    "estimated_hrs" VARCHAR(40),
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "template_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_learning_paths" (
    "id" UUID NOT NULL,
    "association_id" UUID NOT NULL,
    "template_id" UUID,
    "name" VARCHAR(180) NOT NULL,
    "domain" VARCHAR(120) NOT NULL,
    "difficulty" "DifficultyLevel" NOT NULL DEFAULT 'INTERMEDIATE',
    "start_date" TIMESTAMPTZ(6) NOT NULL,
    "status" "StudentLearningPathStatus" NOT NULL DEFAULT 'ACTIVE',
    "progress_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "completed_at" TIMESTAMPTZ(6),
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_learning_paths_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_learning_path_phases" (
    "id" UUID NOT NULL,
    "student_path_id" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "estimated_duration" VARCHAR(60),
    "sort_order" INTEGER NOT NULL,
    "status" "LearningProgressStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_learning_path_phases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_learning_path_topics" (
    "id" UUID NOT NULL,
    "phase_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "subtopics" TEXT,
    "resource_label" VARCHAR(200),
    "resource_url" TEXT,
    "estimated_hrs" VARCHAR(40),
    "sort_order" INTEGER NOT NULL,
    "status" "LearningProgressStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_learning_path_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weekly_tasks" (
    "id" UUID NOT NULL,
    "association_id" UUID NOT NULL,
    "student_path_id" UUID,
    "phase_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "week_number" INTEGER NOT NULL,
    "difficulty" "DifficultyLevel" NOT NULL DEFAULT 'INTERMEDIATE',
    "assigned_date" TIMESTAMPTZ(6) NOT NULL,
    "due_date" TIMESTAMPTZ(6) NOT NULL,
    "submission_type" "SubmissionType" NOT NULL DEFAULT 'GITHUB_URL',
    "instructions" TEXT,
    "reference_links" TEXT,
    "status" "TaskStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "is_draft" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "weekly_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_submissions" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "current_version" INTEGER NOT NULL DEFAULT 1,
    "status" "TaskStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "task_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "submission_versions" (
    "id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "summary" TEXT,
    "repo_url" TEXT,
    "external_url" TEXT,
    "file_url" TEXT,
    "file_public_id" VARCHAR(255),
    "file_name" VARCHAR(255),
    "student_notes" TEXT,
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_evaluations" (
    "id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "mentor_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "decision" "EvaluationDecision" NOT NULL,
    "feedback" TEXT,
    "notes" TEXT,
    "evaluated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_resources" (
    "id" UUID NOT NULL,
    "mentor_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "category" VARCHAR(100) NOT NULL,
    "domain" VARCHAR(120) NOT NULL,
    "resource_type" "ResourceType" NOT NULL DEFAULT 'ARTICLE',
    "external_url" TEXT,
    "file_url" TEXT,
    "file_public_id" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "learning_resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_resource_assignments" (
    "id" UUID NOT NULL,
    "resource_id" UUID NOT NULL,
    "association_id" UUID NOT NULL,
    "notes" TEXT,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_resource_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profile_change_requests" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "requested_college" VARCHAR(150),
    "requested_degree" VARCHAR(100),
    "requested_branch" VARCHAR(120),
    "requested_grad_year" INTEGER,
    "reason" TEXT,
    "status" "ProfileChangeStatus" NOT NULL DEFAULT 'PENDING',
    "decided_by_id" UUID,
    "decision_comment" TEXT,
    "requested_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ(6),

    CONSTRAINT "student_profile_change_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profile_history" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "changed_by_id" UUID NOT NULL,
    "change_type" VARCHAR(80) NOT NULL,
    "previous_data" JSONB NOT NULL,
    "new_data" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_profile_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentor_deactivation_requests" (
    "id" UUID NOT NULL,
    "mentor_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "DeactivationRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "admin_notes" TEXT,
    "requested_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ(6),

    CONSTRAINT "mentor_deactivation_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "security_events" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "event_type" "SecurityEventType" NOT NULL,
    "ip_address" VARCHAR(64),
    "user_agent" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "security_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "action" VARCHAR(120) NOT NULL,
    "entity_type" VARCHAR(80) NOT NULL,
    "entity_id" UUID,
    "details" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_activity_history" (
    "id" UUID NOT NULL,
    "association_id" UUID NOT NULL,
    "actor_id" UUID,
    "activity_type" "AcademicActivityType" NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "details" TEXT,
    "week_number" INTEGER,
    "metadata" JSONB,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_activity_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE INDEX "users_is_active_idx" ON "users"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_user_id_key" ON "student_profiles"("user_id");

-- CreateIndex
CREATE INDEX "student_profiles_college_idx" ON "student_profiles"("college");

-- CreateIndex
CREATE UNIQUE INDEX "mentor_profiles_user_id_key" ON "mentor_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "mentor_profiles_employee_id_key" ON "mentor_profiles"("employee_id");

-- CreateIndex
CREATE INDEX "mentor_profiles_approval_status_idx" ON "mentor_profiles"("approval_status");

-- CreateIndex
CREATE INDEX "mentor_profiles_is_active_idx" ON "mentor_profiles"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "mentor_applications_mentor_id_key" ON "mentor_applications"("mentor_id");

-- CreateIndex
CREATE INDEX "mentor_applications_status_idx" ON "mentor_applications"("status");

-- CreateIndex
CREATE INDEX "mentor_approval_history_application_id_idx" ON "mentor_approval_history"("application_id");

-- CreateIndex
CREATE INDEX "mentor_approval_history_decision_idx" ON "mentor_approval_history"("decision");

-- CreateIndex
CREATE UNIQUE INDEX "batches_mentor_id_key" ON "batches"("mentor_id");

-- CreateIndex
CREATE INDEX "batches_is_active_idx" ON "batches"("is_active");

-- CreateIndex
CREATE INDEX "mentor_student_associations_mentor_id_status_idx" ON "mentor_student_associations"("mentor_id", "status");

-- CreateIndex
CREATE INDEX "mentor_student_associations_student_id_status_idx" ON "mentor_student_associations"("student_id", "status");

-- CreateIndex
CREATE INDEX "mentor_student_associations_batch_id_idx" ON "mentor_student_associations"("batch_id");

-- CreateIndex
CREATE INDEX "student_transfer_requests_from_mentor_id_status_idx" ON "student_transfer_requests"("from_mentor_id", "status");

-- CreateIndex
CREATE INDEX "student_transfer_requests_to_mentor_id_status_idx" ON "student_transfer_requests"("to_mentor_id", "status");

-- CreateIndex
CREATE INDEX "student_transfer_requests_student_id_idx" ON "student_transfer_requests"("student_id");

-- CreateIndex
CREATE INDEX "student_transfer_requests_source_association_id_status_idx" ON "student_transfer_requests"("source_association_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "student_transfer_summaries_transfer_request_id_key" ON "student_transfer_summaries"("transfer_request_id");

-- CreateIndex
CREATE INDEX "learning_path_templates_mentor_id_status_idx" ON "learning_path_templates"("mentor_id", "status");

-- CreateIndex
CREATE INDEX "learning_path_templates_domain_idx" ON "learning_path_templates"("domain");

-- CreateIndex
CREATE INDEX "template_phases_template_id_idx" ON "template_phases"("template_id");

-- CreateIndex
CREATE UNIQUE INDEX "template_phases_template_id_sort_order_key" ON "template_phases"("template_id", "sort_order");

-- CreateIndex
CREATE INDEX "template_topics_phase_id_idx" ON "template_topics"("phase_id");

-- CreateIndex
CREATE UNIQUE INDEX "template_topics_phase_id_sort_order_key" ON "template_topics"("phase_id", "sort_order");

-- CreateIndex
CREATE INDEX "student_learning_paths_association_id_status_idx" ON "student_learning_paths"("association_id", "status");

-- CreateIndex
CREATE INDEX "student_learning_path_phases_student_path_id_status_idx" ON "student_learning_path_phases"("student_path_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "student_learning_path_phases_student_path_id_sort_order_key" ON "student_learning_path_phases"("student_path_id", "sort_order");

-- CreateIndex
CREATE INDEX "student_learning_path_topics_phase_id_status_idx" ON "student_learning_path_topics"("phase_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "student_learning_path_topics_phase_id_sort_order_key" ON "student_learning_path_topics"("phase_id", "sort_order");

-- CreateIndex
CREATE INDEX "weekly_tasks_association_id_week_number_idx" ON "weekly_tasks"("association_id", "week_number");

-- CreateIndex
CREATE INDEX "weekly_tasks_status_idx" ON "weekly_tasks"("status");

-- CreateIndex
CREATE INDEX "weekly_tasks_due_date_idx" ON "weekly_tasks"("due_date");

-- CreateIndex
CREATE UNIQUE INDEX "task_submissions_task_id_key" ON "task_submissions"("task_id");

-- CreateIndex
CREATE INDEX "task_submissions_status_idx" ON "task_submissions"("status");

-- CreateIndex
CREATE INDEX "submission_versions_submission_id_idx" ON "submission_versions"("submission_id");

-- CreateIndex
CREATE UNIQUE INDEX "submission_versions_submission_id_version_number_key" ON "submission_versions"("submission_id", "version_number");

-- CreateIndex
CREATE INDEX "task_evaluations_submission_id_idx" ON "task_evaluations"("submission_id");

-- CreateIndex
CREATE INDEX "task_evaluations_mentor_id_idx" ON "task_evaluations"("mentor_id");

-- CreateIndex
CREATE INDEX "learning_resources_mentor_id_is_active_idx" ON "learning_resources"("mentor_id", "is_active");

-- CreateIndex
CREATE INDEX "learning_resources_domain_idx" ON "learning_resources"("domain");

-- CreateIndex
CREATE INDEX "student_resource_assignments_association_id_idx" ON "student_resource_assignments"("association_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_resource_assignments_resource_id_association_id_key" ON "student_resource_assignments"("resource_id", "association_id");

-- CreateIndex
CREATE INDEX "student_profile_change_requests_student_id_status_idx" ON "student_profile_change_requests"("student_id", "status");

-- CreateIndex
CREATE INDEX "student_profile_history_student_id_idx" ON "student_profile_history"("student_id");

-- CreateIndex
CREATE INDEX "mentor_deactivation_requests_mentor_id_status_idx" ON "mentor_deactivation_requests"("mentor_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_user_id_idx" ON "password_reset_tokens"("user_id");

-- CreateIndex
CREATE INDEX "password_reset_tokens_expires_at_idx" ON "password_reset_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "security_events_user_id_event_type_idx" ON "security_events"("user_id", "event_type");

-- CreateIndex
CREATE INDEX "security_events_created_at_idx" ON "security_events"("created_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "academic_activity_history_association_id_occurred_at_idx" ON "academic_activity_history"("association_id", "occurred_at");

-- CreateIndex
CREATE INDEX "academic_activity_history_activity_type_idx" ON "academic_activity_history"("activity_type");

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_profiles" ADD CONSTRAINT "mentor_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_applications" ADD CONSTRAINT "mentor_applications_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_approval_history" ADD CONSTRAINT "mentor_approval_history_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "mentor_applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_approval_history" ADD CONSTRAINT "mentor_approval_history_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_student_associations" ADD CONSTRAINT "mentor_student_associations_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_student_associations" ADD CONSTRAINT "mentor_student_associations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_student_associations" ADD CONSTRAINT "mentor_student_associations_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfer_requests" ADD CONSTRAINT "student_transfer_requests_source_association_id_fkey" FOREIGN KEY ("source_association_id") REFERENCES "mentor_student_associations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfer_requests" ADD CONSTRAINT "student_transfer_requests_target_association_id_fkey" FOREIGN KEY ("target_association_id") REFERENCES "mentor_student_associations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfer_requests" ADD CONSTRAINT "student_transfer_requests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfer_requests" ADD CONSTRAINT "student_transfer_requests_from_mentor_id_fkey" FOREIGN KEY ("from_mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfer_requests" ADD CONSTRAINT "student_transfer_requests_to_mentor_id_fkey" FOREIGN KEY ("to_mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfer_requests" ADD CONSTRAINT "student_transfer_requests_initiated_by_id_fkey" FOREIGN KEY ("initiated_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfer_requests" ADD CONSTRAINT "student_transfer_requests_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfer_summaries" ADD CONSTRAINT "student_transfer_summaries_transfer_request_id_fkey" FOREIGN KEY ("transfer_request_id") REFERENCES "student_transfer_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_path_templates" ADD CONSTRAINT "learning_path_templates_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_phases" ADD CONSTRAINT "template_phases_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "learning_path_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_topics" ADD CONSTRAINT "template_topics_phase_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "template_phases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_learning_paths" ADD CONSTRAINT "student_learning_paths_association_id_fkey" FOREIGN KEY ("association_id") REFERENCES "mentor_student_associations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_learning_paths" ADD CONSTRAINT "student_learning_paths_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "learning_path_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_learning_path_phases" ADD CONSTRAINT "student_learning_path_phases_student_path_id_fkey" FOREIGN KEY ("student_path_id") REFERENCES "student_learning_paths"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_learning_path_topics" ADD CONSTRAINT "student_learning_path_topics_phase_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "student_learning_path_phases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_tasks" ADD CONSTRAINT "weekly_tasks_association_id_fkey" FOREIGN KEY ("association_id") REFERENCES "mentor_student_associations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_tasks" ADD CONSTRAINT "weekly_tasks_student_path_id_fkey" FOREIGN KEY ("student_path_id") REFERENCES "student_learning_paths"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_tasks" ADD CONSTRAINT "weekly_tasks_phase_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "student_learning_path_phases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_submissions" ADD CONSTRAINT "task_submissions_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "weekly_tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_versions" ADD CONSTRAINT "submission_versions_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "task_submissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_evaluations" ADD CONSTRAINT "task_evaluations_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "task_submissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_evaluations" ADD CONSTRAINT "task_evaluations_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_resources" ADD CONSTRAINT "learning_resources_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_resource_assignments" ADD CONSTRAINT "student_resource_assignments_resource_id_fkey" FOREIGN KEY ("resource_id") REFERENCES "learning_resources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_resource_assignments" ADD CONSTRAINT "student_resource_assignments_association_id_fkey" FOREIGN KEY ("association_id") REFERENCES "mentor_student_associations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profile_change_requests" ADD CONSTRAINT "student_profile_change_requests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profile_change_requests" ADD CONSTRAINT "student_profile_change_requests_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profile_history" ADD CONSTRAINT "student_profile_history_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profile_history" ADD CONSTRAINT "student_profile_history_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_deactivation_requests" ADD CONSTRAINT "mentor_deactivation_requests_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_deactivation_requests" ADD CONSTRAINT "mentor_deactivation_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_events" ADD CONSTRAINT "security_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_activity_history" ADD CONSTRAINT "academic_activity_history_association_id_fkey" FOREIGN KEY ("association_id") REFERENCES "mentor_student_associations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_activity_history" ADD CONSTRAINT "academic_activity_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
