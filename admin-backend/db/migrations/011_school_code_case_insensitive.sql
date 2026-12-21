-- Match the case-insensitive signup lookup even for concurrent registrations.
CREATE UNIQUE INDEX IF NOT EXISTS "School_udiseCode_lower_key"
  ON "School" (LOWER("udiseCode"));
