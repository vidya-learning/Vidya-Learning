CREATE TABLE IF NOT EXISTS student_family_links (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL,
  student_id TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE,
  parent_phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS student_family_links_family_idx
  ON student_family_links(family_id);
