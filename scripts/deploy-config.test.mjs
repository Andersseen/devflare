import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { parse } from 'smol-toml';
import {
  APPS,
  buildEnv,
  crossCheck,
  deployPlan,
  privateValues,
  validate,
  workerConfig,
} from './deploy-config.mjs';

const read = (path) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');
const schema = JSON.parse(read('deploy/config.schema.json'));
const local = (app) => parse(read(`apps/${app}/wrangler.toml`));

/** The example with every placeholder filled in, as somebody would. */
function filled() {
  const config = JSON.parse(read('deploy/config.example.json'));
  config.cloudflareAccountId = 'a'.repeat(32);
  Object.values(config.apps).forEach((app, i) => {
    app.database.id = `1111111${i}-1111-1111-1111-111111111111`;
  });
  return config;
}

test('the example has the right shape, and says what is left to fill in', () => {
  const example = JSON.parse(read('deploy/config.example.json'));
  assert.deepEqual(validate(example, schema), []);
  assert.deepEqual(crossCheck(example), [
    'config.cloudflareAccountId is still the example value',
    ...APPS.map(
      (app) => `config.apps.${app}.database.id is still the example value`,
    ),
  ]);
  assert.deepEqual(crossCheck(filled()), []);
});

test('mistakes are explained without repeating the value', () => {
  const config = filled();
  config.apps.devflare.domain = 'https://secret-place.example.com/';
  config.apps.devtools.databse = {};
  delete config.apps['dev-radar'].worker;
  config.apps['dev-auth'].adminEmails = 'boss@example.com';
  const problems = validate(config, schema).join('\n');

  assert.match(
    problems,
    /apps\.devflare\.domain is not valid: expected a domain without https/,
  );
  assert.match(problems, /apps\.devtools\.databse is not a known setting/);
  assert.match(problems, /apps\.dev-radar\.worker is missing/);
  assert.match(problems, /adminEmails must be array/);
  assert.doesNotMatch(problems, /secret-place|boss@/);
});

test('two apps can share neither a database, a Worker nor a domain', () => {
  const config = filled();
  const { devflare, devtools } = config.apps;
  devtools.database.id = devflare.database.id;
  devtools.worker = devflare.worker;
  devtools.shortLinkDomain = devflare.domain;
  assert.equal(crossCheck(config).length, 3);
});

test('an app that signs in through DevAuth needs it in the configuration', () => {
  const config = filled();
  delete config.apps['dev-auth'];
  assert.match(crossCheck(config).join(), /add config\.apps\.dev-auth/);
});

test('DevTools alone needs no database, secrets or DevAuth', () => {
  const config = filled();
  const { worker, domain } = config.apps.devtools;
  config.apps = { devtools: { worker, domain } };
  assert.deepEqual([...validate(config, schema), ...crossCheck(config)], []);

  const deployed = workerConfig(config, 'devtools', local('devtools'));
  assert.deepEqual(deployed.vars, { LOCAL_ONLY: 'true' });
  assert.equal(deployed.d1_databases, undefined);
  assert.equal(deployed.ratelimits, undefined);
  assert.ok(deployed.assets && deployed.main);
  assert.match(buildEnv(config, 'devtools'), /LOCAL_ONLY=true/);
  assert.match(buildEnv(filled(), 'devtools'), /LOCAL_ONLY=false/);
  // Nobody signs in, so there is no sign-in to check after deploying.
  assert.deepEqual(
    deployPlan(JSON.stringify(config), 'production').origins,
    [],
  );

  // With DevAuth beside it, they are required again.
  const full = filled();
  delete full.apps.devtools.database;
  assert.match(crossCheck(full).join(), /devtools\.database is missing/);
});

test('callbacks, clients, CORS and links follow from the domains', () => {
  const config = filled();
  config.apps['dev-auth'].extraClients = [
    {
      clientId: 'blog',
      name: 'Blog',
      redirectURIs: ['https://blog.example.org/callback'],
    },
  ];
  const auth = workerConfig(config, 'dev-auth', local('dev-auth')).vars;
  const clients = JSON.parse(auth.OAUTH_CLIENTS);
  assert.deepEqual(
    clients.map((c) => [c.clientId, ...c.redirectURIs]),
    [
      ['devflare', 'https://devflare.example.com/api/auth/callback'],
      ['devtools', 'https://devtools.example.com/api/auth/callback'],
      ['dev-radar', 'https://devradar.example.com/api/auth/callback'],
      ['blog', 'https://blog.example.org/callback'],
    ],
  );
  assert.equal(
    auth.DEV_AUTH_CORS_ORIGINS,
    'https://devflare.example.com,https://blog.example.org',
  );
  // Each consumer sends exactly what DevAuth has registered for it.
  for (const app of ['devflare', 'devtools', 'dev-radar']) {
    const { vars } = workerConfig(config, app, local(app));
    const client = clients.find((c) => c.clientId === vars.DEV_AUTH_CLIENT_ID);
    assert.deepEqual(client.redirectURIs, [vars.DEV_AUTH_REDIRECT_URI]);
    assert.equal(vars.DEV_AUTH_URL, auth.BETTER_AUTH_URL);
  }
  // Every app offers the same others; one that is not deployed is left out.
  for (const app of ['devflare', 'devtools', 'dev-radar']) {
    const env = buildEnv(config, app);
    assert.match(env, /VITE_DEVFLARE_URL=https:\/\/devflare\.example\.com\n/);
    assert.match(env, /VITE_DEVTOOLS_URL=https:\/\/devtools\.example\.com\n/);
    assert.match(env, /VITE_DEVRADAR_URL=https:\/\/devradar\.example\.com\n/);
  }
  delete config.apps.devtools;
  assert.match(buildEnv(config, 'dev-radar'), /VITE_DEVTOOLS_URL=\n/);
});

test('a deployed Worker keeps nothing local', () => {
  const config = filled();
  const namespaces = [];
  for (const app of APPS) {
    const worker = workerConfig(config, app, local(app));
    assert.doesNotMatch(JSON.stringify(worker), /localhost|local-|-dev"/, app);
    assert.equal(worker.account_id, config.cloudflareAccountId);
    assert.equal(
      worker.d1_databases[0].database_id,
      config.apps[app].database.id,
    );
    assert.ok(worker.d1_databases[0].migrations_dir);
    assert.ok(worker.routes.every((route) => route.custom_domain));
    namespaces.push(...(worker.ratelimits ?? []).map((l) => l.namespace_id));
  }
  assert.equal(new Set(namespaces).size, namespaces.length);
});

test('the workflows deploy what the secret names, and nothing without it', () => {
  assert.deepEqual(deployPlan('', 'production').apps, []);
  assert.deepEqual(deployPlan(undefined, 'staging').web, []);

  const config = filled();
  delete config.apps.devtools;
  assert.deepEqual(deployPlan(JSON.stringify(config), 'production'), {
    apps: ['dev-auth', 'devflare', 'dev-radar'],
    web: ['devflare', 'dev-radar'],
    origins: ['https://devflare.example.com', 'https://devradar.example.com'],
    auth: 'https://auth.example.com',
  });
});

test('a production configuration never reaches the staging workflow', () => {
  const text = JSON.stringify(filled());
  assert.throws(
    () => deployPlan(text, 'staging'),
    /not a staging configuration/,
  );
  assert.throws(
    () =>
      deployPlan(
        JSON.stringify({ ...filled(), environment: 'staging' }),
        'production',
      ),
    /not a production configuration/,
  );
  // JSON.parse would quote the broken text in a public log.
  assert.throws(() => deployPlan('{"id": secret}', 'production'), {
    message: 'DEPLOY_CONFIG is not valid JSON.',
  });
});

test('people and ids are masked, not domains', () => {
  const config = filled();
  config.apps['dev-radar'].githubAppId = '42424242';
  const values = privateValues(config);
  for (const value of [
    config.cloudflareAccountId,
    config.apps.devflare.database.id,
    'you@example.com',
    '42424242',
  ]) {
    assert.ok(values.includes(value));
  }
  assert.ok(!values.includes('') && !values.includes('auth.example.com'));
});
