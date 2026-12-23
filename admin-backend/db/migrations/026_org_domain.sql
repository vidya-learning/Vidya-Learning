-- 026_org_domain: immutable organisation domain (e.g. zphs1234.org) used for account emails.
-- Idempotent.

ALTER TABLE "School"
  ADD COLUMN IF NOT EXISTS "orgDomain" TEXT;

-- Backfill from existing principal admin email domain when possible, else from orgCode.
WITH principal_domain AS (
  SELECT p."schoolId" AS id,
         LOWER(SPLIT_PART(u."email", '@', 2)) AS domain
  FROM "AdminProfile" p
  JOIN "User" u ON u."id" = p."userId"
  WHERE u."role" = 'ADMIN'
),
fallback AS (
  SELECT s."id",
         COALESCE(
           NULLIF(pd.domain, ''),
           LOWER(REGEXP_REPLACE(s."orgCode", '[^a-zA-Z0-9]', '', 'g')) || '.org'
         ) AS domain
  FROM "School" s
  LEFT JOIN principal_domain pd ON pd.id = s."id"
  WHERE s."orgDomain" IS NULL
)
UPDATE "School" s
SET "orgDomain" = f.domain
FROM fallback f
WHERE s."id" = f."id";

CREATE UNIQUE INDEX IF NOT EXISTS "School_orgDomain_key" ON "School"("orgDomain") WHERE "orgDomain" IS NOT NULL;
