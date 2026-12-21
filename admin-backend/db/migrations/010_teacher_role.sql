-- Faculty/Teacher role for demo faculty accounts and the upcoming
-- faculty surface (attendance, materials, doubts, quizzes).
-- Idempotent: safe to re-run.

DO $$ BEGIN
  ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'TEACHER';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
