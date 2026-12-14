import assert from 'node:assert/strict';
import { readFileSync, appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import process from 'node:process';

assert.ok(process.env.RUNNER_TEMP, 'Runner temporary directory is required');
assert.ok(process.env.GITHUB_OUTPUT, 'GitHub output destination is required');
const expected = JSON.parse(readFileSync('release-artifact.json', 'utf8'));
const [packed] = JSON.parse(readFileSync(`${process.env.RUNNER_TEMP}/approved-pack.json`, 'utf8'));
assert.equal(packed.name, expected.name);
assert.equal(packed.version, expected.version);
assert.equal(process.env.GITHUB_REF_NAME, `v${expected.version}`);
assert.equal(packed.filename, `${expected.name.slice(1).replace('/', '-')}-${expected.version}.tgz`);
assert.equal(createHash('sha256').update(readFileSync(packed.filename)).digest('hex'), expected.sha256);
appendFileSync(process.env.GITHUB_OUTPUT, `archive=${packed.filename}\n`);
