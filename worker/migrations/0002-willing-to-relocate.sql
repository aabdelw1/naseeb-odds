-- Adds the willing-to-relocate filter column to a log created before it existed.
-- Apply with: npm run log:migrate
-- Safe to run twice: SQLite errors on a duplicate column, which leaves the table as it was.

ALTER TABLE searches ADD COLUMN willing_to_relocate INTEGER NOT NULL DEFAULT 0;
