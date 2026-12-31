-- Discovery groups become plain data (they were a list in the source).
--
-- `discovery_identity` held only a user's *differences* from a list written in
-- the code. That list is gone: every group is now a row its owner can edit, and
-- a group may carry the domains it answers on. Existing rows stay as they are; a
-- `removed = 1` row stays hidden.
--
-- Additive: the previous version of the app reads the resulting rows correctly.
--
-- Apply with `pnpm db:migrate:local`, or `pnpm db:migrate:app` when deployed.

-- JSON array of host names.
ALTER TABLE discovery_identity ADD COLUMN domains TEXT NOT NULL DEFAULT '[]';
