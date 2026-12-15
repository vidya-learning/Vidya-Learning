-- 013_organisations: extend School for Super Admin-managed organisation records.
-- Adds an internal organisation code (ORG000001), board, principal/contact details.
-- Idempotent: safe to re-run.

ALTER TABLE "School"
  ADD COLUMN IF NOT EXISTS "orgCode" TEXT,
  ADD COLUMN IF NOT EXISTS "board" TEXT,
  ADD COLUMN IF NOT EXISTS "principalName" TEXT,
  ADD COLUMN IF NOT EXISTS "contactEmail" TEXT,
  ADD COLUMN IF NOT EXISTS "contactPhone" TEXT,
  ADD COLUMN IF NOT EXISTS "state" TEXT,
  ADD COLUMN IF NOT EXISTS "pincode" TEXT,
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

-- Backfill internal org codes for any existing schools.
WITH numbered AS (
  SELECT "id", ROW_NUMBER() OVER (ORDER BY "createdAt", "id") AS rn
  FROM "School"
  WHERE "orgCode" IS NULL
),
offset_base AS (
  SELECT COALESCE(MAX((regexp_match("orgCode", '^ORG([0-9]+)$'))[1]::int), 0) AS base
  FROM "School"
  WHERE "orgCode" IS NOT NULL
)
UPDATE "School" s
SET "orgCode" = 'ORG' || LPAD((n.rn + o.base)::text, 6, '0')
FROM numbered n, offset_base o
WHERE s."id" = n."id";

ALTER TABLE "School" ALTER COLUMN "orgCode" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "School_orgCode_key" ON "School"("orgCode");
CREATE INDEX IF NOT EXISTS "School_board_idx" ON "School"("board");
CREATE INDEX IF NOT EXISTS "School_isActive_idx" ON "School"("isActive");
