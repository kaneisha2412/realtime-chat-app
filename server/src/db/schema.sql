-- Single global chat room: every message belongs to the same conversation.
-- created_at is epoch milliseconds (INTEGER) so ordering and paging are cheap
-- and the value maps directly to JavaScript's Date.
CREATE TABLE IF NOT EXISTS messages (
  id         TEXT    PRIMARY KEY,
  username   TEXT    NOT NULL,
  text       TEXT    NOT NULL,
  created_at INTEGER NOT NULL
);

-- History is always read newest-first with a `before` cursor, so this index
-- backs the only query pattern the app has.
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages (created_at);
