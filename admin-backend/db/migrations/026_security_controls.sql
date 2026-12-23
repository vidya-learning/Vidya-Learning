CREATE TABLE IF NOT EXISTS "PasswordHistory" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "passwordHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "PasswordHistory_user_created_idx"
  ON "PasswordHistory" ("userId", "createdAt" DESC);
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "privacyConsentAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "privacyConsentVersion" TEXT,
  ADD COLUMN IF NOT EXISTS "dataRetentionUntil" TIMESTAMP(3);
