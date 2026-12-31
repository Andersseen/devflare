-- Discovery groups become plain data (they were a list in the source).
--
-- Until now `discovery_identity` held only a user's *differences* from a list
-- written in the code (WATCHED_PROJECTS). That list is gone: every group is now
-- a row its owner can edit, and a group may carry the domains it answers on.
--
-- What each existing user saw is kept:
--   - a group they had edited stays as they left it (and gains its domains);
--   - a group they had removed stays removed (its `removed = 1` row stops the
--     insert from restoring it, and the app does not list such rows);
--   - the groups they never touched become ordinary rows.
-- On a new installation there are no users yet, so nothing is inserted.
--
-- Additive: the previous version of the app reads the resulting rows correctly.
--
-- Apply with:
--   wrangler d1 migrations apply DB --local             (dev)
--   wrangler d1 migrations apply DB --env production --remote

-- JSON array of host names.
ALTER TABLE discovery_identity ADD COLUMN domains TEXT NOT NULL DEFAULT '[]';

WITH previous (slug, name, aliases, domains) AS (
	VALUES
		('strata', 'Strata', '["strata-www", "strata-sc-qualification"]', '[]'),
		('cv-builder', 'CV Builder', '["cv-builder", "cv-builder-pdf"]', '[]'),
		('devflare', 'DevFlare', '["dev-auth", "dev-auth-prod", "dev-auth-staging", "auth-devflare", "worker-devflare-hono", "devflare-worker", "control-bucket"]', '[]'),
		('volt-ui', 'Volt UI', '["voltui"]', '["volt-ui.andersseen.dev"]'),
		('angular-movement', 'Angular Movement', '["angular movemnt"]', '["angular-movement.andersseen.dev"]'),
		('lumen-icons', 'Lumen Icons', '["lumen iconos"]', '["lumen-icons.andersseen.dev"]'),
		('forgecms', 'ForgeCMS', '["forge cms"]', '[]'),
		('etym', 'Etym', '["etyma"]', '[]'),
		('ally', 'Ally', '[]', '["ally.andersseen.dev"]'),
		('duplex', 'Duplex', '["duplex-web", "duplex-worker"]', '[]'),
		('imageryx', 'ImageryX', '["imageryx"]', '[]'),
		('andersseen-dev', 'Andersseen Dev', '["andersseen-dev", "andersseen dev", "my-blog"]', '[]')
), known_user (id) AS (
	SELECT id FROM app_user
	UNION SELECT userId FROM projects
	UNION SELECT userId FROM discovery_identity
)
INSERT INTO discovery_identity (userId, slug, name, aliases, domains, removed, updatedAt)
SELECT known_user.id, previous.slug, previous.name, previous.aliases, previous.domains, 0,
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM known_user CROSS JOIN previous
WHERE true
ON CONFLICT (userId, slug) DO UPDATE SET domains = excluded.domains;
