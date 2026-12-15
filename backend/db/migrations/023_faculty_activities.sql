-- 023_faculty_activities: faculty-created class activities/tasks and
-- school-scoped study materials uploaded by faculty.
-- Idempotent: safe to re-run.

ALTER TABLE learning_assignments
  ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'activity'
    CHECK ("kind" IN ('activity', 'quiz', 'test'));

ALTER TABLE learning_assignments
  ADD COLUMN IF NOT EXISTS "school_id" TEXT;

DO $$ BEGIN
  ALTER TABLE learning_assignments
    ADD CONSTRAINT "learning_assignments_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE INDEX IF NOT EXISTS "learning_assignments_school_due_idx"
  ON learning_assignments ("school_id", "due_at");

ALTER TABLE study_materials
  ADD COLUMN IF NOT EXISTS "school_id" TEXT,
  ADD COLUMN IF NOT EXISTS "uploaded_by_user_id" TEXT,
  ADD COLUMN IF NOT EXISTS "description" TEXT NOT NULL DEFAULT '';

DO $$ BEGIN
  ALTER TABLE study_materials
    ADD CONSTRAINT "study_materials_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE study_materials
    ADD CONSTRAINT "study_materials_uploaded_by_fkey"
    FOREIGN KEY ("uploaded_by_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE INDEX IF NOT EXISTS "study_materials_school_created_idx"
  ON study_materials ("school_id", "created_at" DESC, "id" DESC);

COMMENT ON COLUMN learning_assignments."school_id" IS
  'Organisation that owns a faculty-created activity; NULL for legacy/global assignments.';
COMMENT ON COLUMN study_materials."school_id" IS
  'Organisation that uploaded the material; NULL for shared/global curriculum PDFs.';
