/**
 * What a pull request from a fork may do: be checked, and nothing else. GitHub
 * gives it no secrets, so a workflow it starts must not need one, and must never
 * run its code through `pull_request_target`, which does give them.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const DIR = fileURLToPath(new URL('../.github/workflows/', import.meta.url));
const workflows = Object.fromEntries(
  readdirSync(DIR).map((file) => [
    file,
    // Comments may name what the workflow avoids.
    readFileSync(DIR + file, 'utf8').replace(/^\s*#.*$/gm, ''),
  ]),
);

test('no workflow uses pull_request_target', () => {
  for (const [file, text] of Object.entries(workflows)) {
    assert.doesNotMatch(text, /pull_request_target|workflow_run:/, file);
  }
});

test('the checks of a pull request need no secret and cannot write', () => {
  assert.doesNotMatch(workflows['ci.yml'], /secrets\.|: write/);
});

test('every job that deploys waits for the plan, which reads the configuration', () => {
  for (const file of ['deploy.yml', 'staging.yml']) {
    const jobs = workflows[file].split(/^ {2}(?=[\w-]+:$)/m);
    const deploying = jobs.filter((job) =>
      job.includes('CLOUDFLARE_API_TOKEN'),
    );
    assert.ok(deploying.length > 0, file);
    for (const job of deploying) {
      assert.match(job, /needs: \[plan, verify/, file);
      assert.match(job, /if: .*needs\.plan\.outputs\./, file);
    }
  }
});
