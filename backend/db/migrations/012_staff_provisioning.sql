ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT
  REFERENCES "User"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "User_createdByUserId_idx" ON "User" ("createdByUserId");

-- Existing demo teacher is provisioned under the demo principal's school.
INSERT INTO "AdminProfile" ("id","userId","schoolId","designation")
SELECT 'demo-teacher-profile-' || t."id", t."id", p."schoolId", 'Teacher'
FROM "User" t CROSS JOIN "User" a
JOIN "AdminProfile" p ON p."userId"=a."id"
WHERE t."email"='teacher@vidya.test' AND t."role"='TEACHER'
  AND a."email"='principal@vidya.test' AND a."role"='ADMIN'
ON CONFLICT ("userId") DO NOTHING;

UPDATE "User" t SET "createdByUserId"=a."id"
FROM "User" a, "AdminProfile" ap, "AdminProfile" tp
WHERE t."email"='teacher@vidya.test' AND t."role"='TEACHER'
  AND a."email"='principal@vidya.test' AND a."role"='ADMIN'
  AND ap."userId"=a."id" AND tp."userId"=t."id"
  AND ap."schoolId"=tp."schoolId" AND t."createdByUserId" IS NULL;
