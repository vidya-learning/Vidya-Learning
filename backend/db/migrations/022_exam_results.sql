-- Exam results uploaded by the principal and published to students.
-- Rows stay hidden from students until "published" is set.

CREATE TABLE IF NOT EXISTS "ExamResult" (
  "id" TEXT PRIMARY KEY,
  "schoolId" TEXT NOT NULL REFERENCES "School"("id") ON DELETE CASCADE,
  "studentId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "classId" TEXT REFERENCES "SchoolClass"("id") ON DELETE SET NULL,
  "subjectId" TEXT REFERENCES "Subject"("id") ON DELETE SET NULL,
  "examTitle" TEXT NOT NULL,
  "examDate" DATE NOT NULL,
  "marksObtained" NUMERIC(6, 2) NOT NULL CHECK ("marksObtained" >= 0),
  "maxMarks" NUMERIC(6, 2) NOT NULL DEFAULT 100 CHECK ("maxMarks" > 0),
  "grade" TEXT NOT NULL DEFAULT '',
  "remarks" TEXT NOT NULL DEFAULT '',
  "published" BOOLEAN NOT NULL DEFAULT FALSE,
  "publishedAt" TIMESTAMP(3),
  "createdByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE INDEX IF NOT EXISTS "ExamResult_school_exam_idx"
  ON "ExamResult" ("schoolId", "examTitle", "examDate" DESC);

CREATE INDEX IF NOT EXISTS "ExamResult_student_idx"
  ON "ExamResult" ("studentId", "published", "examDate" DESC);

CREATE INDEX IF NOT EXISTS "ExamResult_class_idx"
  ON "ExamResult" ("classId");
