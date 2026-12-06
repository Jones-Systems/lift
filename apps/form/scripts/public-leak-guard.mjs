import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, readlinkSync, realpathSync } from 'node:fs';
import path from 'node:path';

const tailscaleHost = /\.ts\.net\b/i;
const tailscaleIP = /(?<![\d.])100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?![\d.])/;
const signingKey = /authkey[_]|\x2ep8\b|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/i;
const teamSetting = /(?:\b|_)(?:team[_ ]?id(?:entifier)?|development_team|com\.apple\.developer\.team-identifier)\b["'\s\]:=<>-]*(?:\/key>\s*<string>)?([A-Z0-9]{10})\b/gi;
// Standalone IDs can resemble citation identifiers, so match those through team settings only.
const teamLiteral = /(?<![\w/+])(?!PMC\d{7}\b)(?=[A-Z0-9]{0,9}[A-Z])(?=[A-Z0-9]{0,9}\d)[A-Z0-9]{10}(?![\w/+=])/;

export function leakKind(content, { binary = false } = {}) {
  if (tailscaleHost.test(content)) return 'private DNS suffix';
  if (tailscaleIP.test(content)) return 'private network address';
  if (signingKey.test(content)) return 'signing key marker';
  if ((!binary && teamLiteral.test(content)) || [...content.matchAll(teamSetting)].some(([, id]) => id === id.toUpperCase())) {
    return 'possible Apple team identifier';
  }
  return null;
}

export function scanPublicFiles(root) {
  root = realpathSync(root);
  const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 32 * 1024 * 1024 });
  const paths = (...args) => git(...args).toString('utf8').split('\0').filter(Boolean);
  const reports = [];
  const check = (file, source, bytes) => {
    const filenameKind = leakKind(file);
    if (filenameKind) {
      reports.push(`${source}: a filename contains ${filenameKind}`);
      return;
    }
    const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe;
    const text = bytes.toString(utf16 ? 'utf16le' : 'utf8');
    // The repository-wide signing-key ignore rule contains an extension, never a key filename.
    const kind = leakKind(file === '.gitignore' ? text.replace(/^\*\x2ep8\r?$/gm, '') : text,
      { binary: !utf16 && bytes.includes(0) });
    if (kind) reports.push(`${source}: ${file} contains ${kind}`);
  };

  const diff = ['diff', '--no-ext-diff', '--no-renames', '--name-only', '-z'];
  const index = new Set([
    ...paths(...diff, '--cached', '--diff-filter=ACMRT'),
    ...paths(...diff, '--diff-filter=DMRT'),
  ]);
  for (const file of paths('ls-files', '-z')) {
    const fullPath = path.join(root, file);
    const stat = lstatSync(fullPath, { throwIfNoEntry: false });
    if (!stat) {
      index.add(file);
      continue;
    }
    const parent = realpathSync(path.dirname(fullPath));
    if (parent !== root && !parent.startsWith(root + path.sep)) {
      reports.push('working tree: a tracked path resolves outside the checkout');
      continue;
    }
    const bytes = stat.isSymbolicLink() ? Buffer.from(readlinkSync(fullPath)) : stat.isFile() && readFileSync(fullPath);
    if (bytes) check(file, 'working tree', bytes);
    else reports.push('working tree: a tracked path is not a regular file or symlink');
  }
  for (const file of index) {
    check(file, 'Git index', git('show', `:${file}`));
  }
  return reports;
}
