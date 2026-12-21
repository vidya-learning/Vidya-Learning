ALTER TABLE "SchoolClass"
  ADD COLUMN IF NOT EXISTS "schoolId" TEXT REFERENCES "School"("id") ON DELETE CASCADE;

ALTER TABLE "Subject"
  ADD COLUMN IF NOT EXISTS "schoolId" TEXT REFERENCES "School"("id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "SchoolClass_schoolId_idx" ON "SchoolClass"("schoolId", "grade", "title");
CREATE INDEX IF NOT EXISTS "Subject_schoolId_idx" ON "Subject"("schoolId", "classId", "name");

CREATE TABLE IF NOT EXISTS "SchoolSection" (
  "id" TEXT PRIMARY KEY,
  "schoolId" TEXT NOT NULL REFERENCES "School"("id") ON DELETE CASCADE,
  "classId" TEXT NOT NULL REFERENCES "SchoolClass"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("schoolId", "classId", "name")
);

CREATE INDEX IF NOT EXISTS "SchoolSection_school_class_idx"
  ON "SchoolSection"("schoolId", "classId", "name");
