-- Admin (Principal / organisation head) accounts.
-- A signup creates the school/organisation plus its first ADMIN user.

CREATE TABLE IF NOT EXISTS "AdminProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "schoolId" TEXT,
    "designation" TEXT NOT NULL DEFAULT 'Principal',
    "phone" TEXT,
    "avatarUrl" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),

    CONSTRAINT "AdminProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AdminProfile_userId_key"
    ON "AdminProfile" ("userId");

CREATE INDEX IF NOT EXISTS "AdminProfile_schoolId_idx"
    ON "AdminProfile" ("schoolId");

DO $$ BEGIN
  ALTER TABLE "AdminProfile"
    ADD CONSTRAINT "AdminProfile_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "AdminProfile"
    ADD CONSTRAINT "AdminProfile_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
