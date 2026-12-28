ALTER TABLE security_events
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'unknown';

CREATE INDEX IF NOT EXISTS security_events_source_created_idx
  ON security_events(source, created_at DESC, id);
