#!/usr/bin/env node
// Installs one or both skills of this repository: npx fullstack-audit install
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { installTo, resolveTargets, uninstallFrom } from '../frontend-intelligence/src/install.mjs';
import { INSTALL_OPTIONS, describe, parseOptions } from '../frontend-intelligence/src/options.mjs';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url)),
  { version } = JSON.parse(fs.readFileSync(at('package.json'), 'utf8'));
const SKILLS = {
  // The eval apps are deliberately vulnerable, so they never go into a user's project.
  audit: {
    name: 'fullstack-audit',
    source: at('fullstack-audit'),
    ignore: rel => /^evals\/|(^|\/)__pycache__\//.test(rel),
  },
  frontend: { name: 'frontend-intelligence', source: at('frontend-intelligence/skill') },
};
const HELP = `fullstack-audit ${version}: two skills for AI coding agents
  audit      fullstack-audit: finds security vulnerabilities and frontend bugs
  frontend   frontend-intelligence: designs and builds frontends

  npx fullstack-audit install [options]     add the skills to this project (or update them)
  npx fullstack-audit uninstall [options]   remove them; files you changed or added are kept
      --only name     audit or frontend (default: both)
${INSTALL_OPTIONS}

  npx fullstack-audit --version`;

const pick = only => {
  if (!only) return Object.values(SKILLS);
  const s = Object.entries(SKILLS).find(([k, v]) => k === only || v.name === only);
  if (!s) throw new Error(`Unknown skill "${only}". Use --only ${Object.keys(SKILLS).join(' or --only ')}`);
  return [s[1]];
};

try {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || ['help', '--help', '-h'].includes(cmd)) console.log(HELP);
  else if (['--version', '-v'].includes(cmd)) console.log(version);
  else if (cmd === 'install' || cmd === 'uninstall') {
    const { only, 'dry-run': dryRun, ...o } = parseOptions(rest, ['only']),
      skills = pick(only);
    let refused = 0;
    for (const skill of skills)
      for (const t of resolveTargets({ ...o, name: skill.name })) {
        const r =
          cmd === 'install'
            ? installTo(t.dest, { ...skill, version, dryRun, force: o.force })
            : uninstallFrom(t.dest, { dryRun });
        if (r.status === 'refused') refused++;
        console.log(describe(r, t.labels));
      }
    if (cmd === 'install' && !refused && !dryRun) {
      console.log('\nStart a new agent session, then ask in plain words:');
      if (skills.includes(SKILLS.audit)) console.log('  "audit this repo for security holes"   (needs Python 3.9+)');
      if (skills.includes(SKILLS.frontend)) console.log('  "build a landing page for ..."');
    }
    process.exitCode = refused ? 1 : 0;
  } else throw new Error(`Unknown command "${cmd}". Run: npx fullstack-audit help`);
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exitCode = 1;
}
