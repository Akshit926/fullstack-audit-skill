// Option parsing and result text shared by the two command line entry points.
export const INSTALL_OPTIONS = `      --agent a,b     claude-code, cursor, opencode, codex, gemini-cli, copilot, windsurf, antigravity, kiro, all
                      default: Claude Code plus every agent that reads .agents/skills
      --global        install for your user account instead of this project
      --dir path      project folder (default: current folder)
      --dry-run       show what would change
      --force         overwrite files you edited, or write into an existing folder (saves .bak copies)`;

export function parseOptions(args, extra = []) {
  const withValue = ['agent', 'dir', ...extra],
    o = {};
  for (let i = 0; i < args.length; i++) {
    const m = args[i].match(/^--?([\w-]+)(?:=(.*))?$/);
    if (!m) throw new Error(`Unexpected argument "${args[i]}"`);
    const k = { g: 'global', a: 'agent' }[m[1]] || m[1];
    if (![...withValue, 'global', 'dry-run', 'force'].includes(k)) throw new Error(`Unknown option --${k}`);
    if (withValue.includes(k)) {
      o[k] = m[2] ?? args[++i];
      if (!o[k] || (m[2] === undefined && o[k].startsWith('-'))) throw new Error(`--${k} needs a value`);
    } else {
      if (m[2] !== undefined) throw new Error(`--${k} takes no value`);
      o[k] = true;
    }
  }
  if (o.global && o.dir) throw new Error('Use either --global or --dir, not both');
  return o;
}

const list = a => `${a.slice(0, 8).join(', ')}${a.length > 8 ? ` and ${a.length - 8} more` : ''}`;
export const describe = (r, labels) =>
  [
    `${r.status.toUpperCase()}  ${r.dest}`,
    `for: ${labels.join('; ')}`,
    r.reason,
    r.written !== undefined && `${r.written} files written, ${r.removed} old files removed`,
    r.backups?.length && `saved as .bak before replacing: ${list(r.backups)}`,
    r.kept?.length && `kept your versions of: ${list(r.kept)}`,
  ]
    .filter(Boolean)
    .join('\n    ');
