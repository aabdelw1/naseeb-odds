-- Adds the business-owner filter column to a log created before it existed.
-- Apply with: npm run log:migrate
-- Safe to run twice: SQLite errors on a duplicate column, which leaves the table as it was.

ALTER TABLE searches ADD COLUMN owns_business INTEGER NOT NULL DEFAULT 0;
