-- School-wide announcements published by principals/faculty.
-- Each announcement fans out into per-user "Notification" rows so the existing
-- notifications inbox and unread badge keep working unchanged.

CREATE TABLE IF NOT EXISTS "Announcement" (
  "id" TEXT PRIMARY KEY,
  "schoolId" TEXT NOT NULL REFERENCES "School"("id") ON DELETE CASCADE,
  "authorUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "audience" TEXT NOT NULL DEFAULT 'all'
    CHECK ("audience" IN ('all', 'students', 'faculty')),
  "classId" TEXT REFERENCES "SchoolClass"("id") ON DELETE SET NULL,
  "category" TEXT NOT NULL DEFAULT 'general'
    CHECK ("category" IN ('general', 'exam', 'holiday', 'fees', 'attendance', 'result')),
  "pinned" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE INDEX IF NOT EXISTS "Announcement_school_created_idx"
  ON "Announcement" ("schoolId", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "Announcement_class_idx"
  ON "Announcement" ("classId");
