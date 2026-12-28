// The npm package: what it ships, and what `npx fullstack-audit` does with it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)),
  work = fs.mkdtempSync(path.join(os.tmpdir(), 'fsa-npm-')),
  npm = (cwd, ...args) => {
    const r = spawnSync('npm', args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
after(() => fs.rmSync(work, { recursive: true, force: true }));

const [packed] = JSON.parse(npm(ROOT, 'pack', '--json', '--pack-destination', work)),
  shipped = packed.files.map(f => f.path);
fs.writeFileSync(path.join(work, 'package.json'), '{"private":true}');
npm(work, 'install', '--offline', '--no-audit', '--no-fund', `./${packed.filename}`);
const cli = path.join(work, 'node_modules', 'fullstack-audit', 'bin', 'cli.mjs'),
  run = (cwd, ...args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' }),
  project = name => {
    const d = path.join(work, name);
    fs.mkdirSync(d);
    return d;
  },
  skill = (dir, agent, name, ...rest) => path.join(dir, agent, 'skills', name, ...rest);

test('ships both skills and nothing private or vulnerable', () => {
  for (const f of [
    'README.md',
    'LICENSE',
    'bin/cli.mjs',
    'fullstack-audit/SKILL.md',
    'fullstack-audit/scripts/recon.py',
    'fullstack-audit/scripts/browser_check.mjs',
    'frontend-intelligence/skill/SKILL.md',
    'frontend-intelligence/skill/scripts/fi.mjs',
  ])
    assert.ok(shipped.includes(f), f);
  assert.deepEqual(
    shipped.filter(f => /evals\/|__pycache__|research-private|(^|\/)tests?\/|\.(zip|env|pyc|tgz)$/i.test(f)),
    [],
  );
});

test('installs both skills for both default agent folders, then removes them', () => {
  const d = project('both');
  assert.equal(run(d, 'install', '--dry-run').status, 0);
  assert.deepEqual(fs.readdirSync(d), []);
  const r = run(d, 'install');
  assert.equal(r.status, 0, r.stderr);
  for (const agent of ['.claude', '.agents'])
    for (const name of ['fullstack-audit', 'frontend-intelligence'])
      assert.ok(fs.existsSync(skill(d, agent, name, 'SKILL.md')), `${agent} ${name}`);
  assert.ok(!fs.existsSync(skill(d, '.claude', 'fullstack-audit', 'evals')));
  const fi = skill(d, '.claude', 'frontend-intelligence', 'scripts', 'fi.mjs');
  assert.match(spawnSync(process.execPath, [fi, 'validate'], { encoding: 'utf8' }).stdout, /0 with problems/);
  assert.equal(run(d, 'uninstall').status, 0);
  assert.ok(!fs.existsSync(skill(d, '.claude', 'fullstack-audit')));
  assert.ok(!fs.existsSync(skill(d, '.agents', 'frontend-intelligence')));
});

test('--only installs one skill and an update keeps edited files', () => {
  const d = project('one'),
    opts = ['--only', 'audit', '--agent', 'claude-code'],
    file = skill(d, '.claude', 'fullstack-audit', 'SKILL.md');
  assert.equal(run(d, 'install', ...opts).status, 0);
  assert.deepEqual(fs.readdirSync(path.join(d, '.claude', 'skills')), ['fullstack-audit']);
  fs.writeFileSync(file, 'mine');
  assert.match(run(d, 'install', ...opts).stdout, /kept your versions of: SKILL\.md/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'mine');
  assert.equal(run(d, 'install', ...opts, '--force').status, 0);
  assert.equal(fs.readFileSync(`${file}.bak`, 'utf8'), 'mine');
  run(d, 'uninstall', ...opts);
  assert.equal(fs.readFileSync(`${file}.bak`, 'utf8'), 'mine');
});

test('--global writes to the account folder, not the project', () => {
  const d = project('global'),
    home = project('home'),
    env = { ...process.env, HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: '' },
    r = spawnSync(process.execPath, [cli, 'install', '--global', '--only', 'audit'], { cwd: d, env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(fs.readdirSync(d), []);
  assert.ok(fs.existsSync(skill(home, '.claude', 'fullstack-audit', 'SKILL.md')));
});

test('refuses a folder it did not create, and rejects bad input', () => {
  const d = project('bad'),
    file = skill(d, '.claude', 'fullstack-audit', 'SKILL.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'someone else');
  const r = run(d, 'install', '--only', 'audit', '--agent', 'claude-code');
  assert.equal(r.status, 1);
  assert.match(r.stdout, /REFUSED/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'someone else');
  assert.match(run(d, 'install', '--only', 'nope').stderr, /Unknown skill/);
  assert.match(run(d, 'install', '--only').stderr, /needs a value/);
  assert.match(run(d, 'audit').stderr, /Unknown command/);
  assert.match(run(d, '--version').stdout, /^\d+\.\d+\.\d+/);
  assert.equal(run(d).status, 0);
});
