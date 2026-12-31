#!/usr/bin/env node
/**
 * Tells the deploy workflow what there is to deploy, as step outputs. Without a
 * DEPLOY_CONFIG secret (a fork, or a repository nobody has set up) the answer is
 * "nothing", which is not an error. No dependencies: it runs before the install.
 */
import { appendFileSync } from 'node:fs';
import { deployPlan } from './deploy-config.mjs';

let plan;
try {
  plan = deployPlan(process.env.DEPLOY_CONFIG, process.argv[2] ?? 'production');
} catch (error) {
  console.error(`::error::${error.message}`);
  process.exit(1);
}
if (plan.apps.length === 0) {
  console.log(
    '::notice::Nothing to deploy: this environment has no DEPLOY_CONFIG secret (see DEPLOY.md).',
  );
}
const lines = [
  `apps=${JSON.stringify(plan.apps)}`,
  `web=${JSON.stringify(plan.web)}`,
  `origins=${plan.origins.join(' ')}`,
  `auth=${plan.auth}`,
];
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join('\n')}\n`);
} else {
  console.log(lines.join('\n'));
}
