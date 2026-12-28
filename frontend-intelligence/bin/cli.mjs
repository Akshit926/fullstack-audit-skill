#!/usr/bin/env node
import { installTo, resolveTargets, uninstallFrom, NAME } from '../src/install.mjs';
import { INSTALL_OPTIONS, describe, parseOptions } from '../src/options.mjs';
import { run } from '../skill/scripts/fi.mjs';

const argv = process.argv.slice(2),
  cmd = argv[0];
const HELP = `${NAME}: a frontend design and build skill for AI coding agents

  node bin/cli.mjs install [options]     add the skill to this project (or update it)
  node bin/cli.mjs uninstall [options]   remove it; files you changed or added are kept
${INSTALL_OPTIONS}

  node bin/cli.mjs recommend | search | show | analyze | facets | stats | sites
                                    query the knowledge base without installing; run "help-kb" for options`;

try {
  if (!cmd || ['help', '--help', '-h'].includes(cmd)) console.log(HELP);
  else if (cmd === 'help-kb') run(['help']);
  else if (cmd === 'install' || cmd === 'uninstall') {
    const o = parseOptions(argv.slice(1));
    let bad = 0;
    for (const t of resolveTargets(o)) {
      const r =
        cmd === 'install'
          ? installTo(t.dest, { force: o.force, dryRun: o['dry-run'] })
          : uninstallFrom(t.dest, { dryRun: o['dry-run'] });
      if (r.status === 'refused') bad++;
      console.log(describe(r, t.labels));
    }
    if (cmd === 'install' && !bad && !o['dry-run'])
      console.log(
        `\nStart a new agent session, then ask for a page, dashboard or component, or name the ${NAME} skill directly.`,
      );
    process.exitCode = bad ? 1 : 0;
  } else process.exitCode = run(argv);
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exitCode = 1;
}
