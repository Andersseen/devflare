/**
 * Turns deploy/config.json into one Wrangler configuration per app.
 *
 * What is personal (domains, ids, people) comes from that file. Everything else
 * (entry point, compatibility date, migrations folder, rate limits, crons) comes
 * from the app's own wrangler.toml, so nothing is written twice. Pure functions:
 * scripts/deploy-configure.mjs does the reading and writing.
 */

/** In deployment order: the others sign in through DevAuth. */
export const APPS = ['dev-auth', 'devflare', 'devtools', 'dev-radar'];

/** Each app's id as an OAuth client of DevAuth, and its name on that screen. */
const CLIENTS = {
  devflare: 'DevFlare',
  devtools: 'DevTools',
  'dev-radar': 'DevRadar',
};

/** Clear of each other inside one account. */
const NAMESPACE_START = { 'dev-auth': 2211, devtools: 2001, 'dev-radar': 2101 };

const PLACEHOLDER = /^[0-]+$/;

/**
 * Checks a value against the subset of JSON Schema that config.schema.json uses.
 * Messages name the field and say what belongs there; they never repeat the
 * value, because CI prints them.
 */
export function validate(value, schema, root = schema, path = 'config') {
  if (schema.$ref) {
    const target = root.$defs[schema.$ref.replace('#/$defs/', '')];
    const { $ref, ...own } = schema;
    return validate(value, { ...target, ...own }, root, path);
  }
  const expected = schema.description ? `: expected ${schema.description}` : '';
  if (schema.enum && !schema.enum.includes(value)) {
    return [`${path} is not valid${expected}`];
  }
  const type = Array.isArray(value) ? 'array' : typeof value;
  const wanted = schema.type === 'integer' ? 'number' : schema.type;
  if (
    wanted &&
    (value === null ||
      type !== wanted ||
      (schema.type === 'integer' && !Number.isInteger(value)))
  ) {
    return [`${path} must be ${schema.type}${expected}`];
  }
  if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
    return [`${path} is not valid${expected}`];
  }
  if (schema.type === 'array') {
    return value.flatMap((item, i) =>
      validate(item, schema.items, root, `${path}[${i}]`),
    );
  }
  if (schema.type === 'object') {
    const known = schema.properties ?? {};
    return [
      ...(schema.required ?? [])
        .filter((key) => !(key in value))
        .map((key) => `${path}.${key} is missing`),
      ...Object.entries(value).flatMap(([key, item]) =>
        known[key]
          ? validate(item, known[key], root, `${path}.${key}`)
          : [`${path}.${key} is not a known setting`],
      ),
    ];
  }
  return [];
}

/**
 * DevTools is useful without accounts: with no DevAuth it serves its in-browser
 * tools and needs neither a database nor secrets.
 */
export const isLocalOnly = (config, app) =>
  app === 'devtools' && !config.apps['dev-auth'];

/** Problems a schema cannot express. */
export function crossCheck(config) {
  const problems = [];
  const apps = Object.entries(config.apps);
  if (apps.length === 0)
    problems.push('config.apps is empty: nothing to deploy');

  if (PLACEHOLDER.test(config.cloudflareAccountId)) {
    problems.push('config.cloudflareAccountId is still the example value');
  }
  const seen = new Map();
  const unique = (kind, value, path) => {
    const key = `${kind} ${value}`;
    if (seen.has(key)) problems.push(`${path} repeats ${seen.get(key)}`);
    else seen.set(key, path);
  };
  for (const [name, app] of apps) {
    const path = `config.apps.${name}`;
    if (isLocalOnly(config, name)) {
      unique('worker', app.worker, `${path}.worker`);
      unique('domain', app.domain, `${path}.domain`);
      continue;
    }
    if (!app.database) {
      problems.push(`${path}.database is missing`);
      continue;
    }
    if (name === 'devtools' && !app.shortLinkDomain) {
      problems.push(`${path}.shortLinkDomain is missing`);
    }
    if (PLACEHOLDER.test(app.database.id)) {
      problems.push(`${path}.database.id is still the example value`);
    } else {
      unique('database', app.database.id, `${path}.database.id`);
    }
    unique('worker', app.worker, `${path}.worker`);
    unique('domain', app.domain, `${path}.domain`);
    if (app.shortLinkDomain) {
      unique('domain', app.shortLinkDomain, `${path}.shortLinkDomain`);
    }
    if (name !== 'dev-auth' && !config.apps['dev-auth']) {
      problems.push(
        `${path} signs in through DevAuth: add config.apps.dev-auth`,
      );
    }
  }
  return problems;
}

const https = (domain) => `https://${domain}`;
const callback = (domain) => `${https(domain)}/api/auth/callback`;

function authVars(config) {
  const auth = config.apps['dev-auth'];
  const own = Object.entries(CLIENTS)
    .filter(([app]) => config.apps[app])
    .map(([clientId, name]) => ({
      clientId,
      name,
      type: 'web',
      redirectURIs: [callback(config.apps[clientId].domain)],
    }));
  const extra = (auth.extraClients ?? []).map((client) => ({
    type: 'web',
    ...client,
  }));
  // Only DevFlare's browser code calls DevAuth directly.
  const cors = [
    ...(config.apps.devflare ? [https(config.apps.devflare.domain)] : []),
    ...extra.flatMap((c) => c.redirectURIs.map((uri) => new URL(uri).origin)),
  ];
  return {
    BETTER_AUTH_URL: https(auth.domain),
    ENVIRONMENT: config.environment ?? 'production',
    DEV_AUTH_CORS_ORIGINS: [...new Set(cors)].join(','),
    ...(auth.githubClientId ? { GITHUB_CLIENT_ID: auth.githubClientId } : {}),
    OAUTH_CLIENTS: JSON.stringify([...own, ...extra]),
    SIGNUP_ALLOWLIST: (auth.signupAllowlist ?? []).join(','),
    ADMIN_EMAILS: (auth.adminEmails ?? []).join(','),
  };
}

function consumerVars(config, app) {
  return {
    DEV_AUTH_URL: https(config.apps['dev-auth'].domain),
    DEV_AUTH_CLIENT_ID: app,
    DEV_AUTH_REDIRECT_URI: callback(config.apps[app].domain),
  };
}

function varsFor(config, name, local) {
  const app = config.apps[name];
  switch (name) {
    case 'dev-auth':
      return authVars(config);
    case 'devflare':
      return {
        ...consumerVars(config, name),
        CLOUDFLARE_ACCOUNT_ID: config.cloudflareAccountId,
        ...(app.cloudflareOauthClientId
          ? { CLOUDFLARE_OAUTH_CLIENT_ID: app.cloudflareOauthClientId }
          : {}),
        CLOUDFLARE_OAUTH_REDIRECT_URI: `${https(app.domain)}/api/v1/cloud/connect/callback`,
        ...(config.apps.devtools
          ? { DEVTOOLS_URL: https(config.apps.devtools.domain) }
          : {}),
      };
    case 'devtools':
      return {
        ...consumerVars(config, name),
        DEVTOOLS_ALLOWED_USERS: (app.allowedUsers ?? []).join(','),
        SHORT_LINK_BASE_URL: https(app.shortLinkDomain),
      };
    case 'dev-radar':
      return {
        ...consumerVars(config, name),
        DEVRADAR_ALLOWED_USERS: (app.allowedUsers ?? []).join(','),
        ...(app.githubAppId ? { GITHUB_APP_ID: app.githubAppId } : {}),
        ...(app.githubAppSlug ? { GITHUB_APP_SLUG: app.githubAppSlug } : {}),
        GITHUB_SYNC_REQUEST_BUDGET: local.vars.GITHUB_SYNC_REQUEST_BUDGET,
      };
  }
}

/** @param local the app's parsed wrangler.toml */
export function workerConfig(config, name, local) {
  const app = config.apps[name];
  if (isLocalOnly(config, name)) {
    const worker = {
      ...local,
      name: app.worker,
      account_id: config.cloudflareAccountId,
      routes: [{ pattern: app.domain, custom_domain: true }],
      vars: { LOCAL_ONLY: 'true' },
    };
    delete worker.d1_databases;
    delete worker.ratelimits;
    return worker;
  }
  const start = app.rateLimitNamespaceStart ?? NAMESPACE_START[name];
  return {
    ...local,
    name: app.worker,
    account_id: config.cloudflareAccountId,
    routes: [app.domain, app.shortLinkDomain]
      .filter(Boolean)
      .map((pattern) => ({ pattern, custom_domain: true })),
    d1_databases: local.d1_databases.map((database) => ({
      ...database,
      database_name: app.database.name,
      database_id: app.database.id,
    })),
    ...(local.ratelimits
      ? {
          ratelimits: local.ratelimits.map((limit, i) => ({
            ...limit,
            namespace_id: String(start + i),
          })),
        }
      : {}),
    vars: varsFor(config, name, local),
  };
}

/** What an app's browser bundle must know about the deployment. */
export function buildEnv(config, app) {
  const lines = [
    ['VITE_DEVFLARE_URL', config.apps.devflare?.domain],
    ['VITE_DEVTOOLS_URL', config.apps.devtools?.domain],
    ['VITE_DEVRADAR_URL', config.apps['dev-radar']?.domain],
  ].map(([key, domain]) => `${key}=${domain ? https(domain) : ''}`);
  if (app === 'devtools') {
    lines.push(`VITE_DEVTOOLS_LOCAL_ONLY=${isLocalOnly(config, app)}`);
  }
  return `# Written by \`pnpm deploy:configure\`.\n${lines.join('\n')}\n`;
}

/** What a public log must not show: people and account identifiers. */
export function privateValues(config) {
  const apps = Object.values(config.apps);
  return [
    config.cloudflareAccountId,
    ...apps.flatMap((app) => [
      app.database?.id,
      app.githubClientId,
      app.cloudflareOauthClientId,
      app.githubAppId,
      ...(app.signupAllowlist ?? []),
      ...(app.adminEmails ?? []),
      ...(app.allowedUsers ?? []),
    ]),
  ].filter(Boolean);
}

/**
 * What the workflows need to know before installing anything.
 *
 * @param text the DEPLOY_CONFIG secret, empty when it does not exist
 * @param environment the one the workflow deploys: a production configuration in
 *   the staging workflow would ship every pull request to production
 */
export function deployPlan(text, environment) {
  if (!text) return { apps: [], web: [], origins: [], auth: '' };
  let config;
  try {
    config = JSON.parse(text);
  } catch {
    // The parser's own message quotes the text around the mistake.
    throw new Error('DEPLOY_CONFIG is not valid JSON.');
  }
  if ((config.environment ?? 'production') !== environment) {
    throw new Error(`DEPLOY_CONFIG is not a ${environment} configuration.`);
  }
  const apps = APPS.filter((app) => config.apps?.[app]);
  const web = apps.filter((app) => app !== 'dev-auth');
  return {
    apps,
    web,
    // The apps people sign in to.
    origins: (apps.includes('dev-auth') ? web : []).map((app) =>
      https(config.apps[app].domain),
    ),
    auth: apps.includes('dev-auth')
      ? https(config.apps['dev-auth'].domain)
      : '',
  };
}
