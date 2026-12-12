#!/usr/bin/env node
// Visual literals must come from generated tokens.
//
// Scope: App.tsx plus every .ts/.tsx file under src/ (product source and src/variants),
// excluding token tables, generated assets and tests. src/variants stays strict: any literal
// there fails. Pre-existing product debt is ratcheted by scripts/token-style-baseline.json:
// a new literal (or more occurrences of a baselined one) fails, a decrease is reported.
//
// Usage: node scripts/check-token-styles.cjs [--update-baseline] [--root <app dir>] [--baseline <file>]
// --update-baseline rewrites the baseline from the current tree; it is refused under CI.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const SCHEMA = 'lift.token-style-baseline/v1';
const visual = /^(?:color|backgroundColor|border.*Color|fontFamily|fontSize|lineHeight|letterSpacing|padding.*|margin.*|gap|rowGap|columnGap|width|height|minWidth|minHeight|maxWidth|maxHeight|top|right|bottom|left|border.*Width|border.*Radius|shadowRadius|shadowColor|shadowOpacity|opacity|elevation)$/;

class UsageError extends Error {}

function parseArgs(argv) {
  const options = { update: false, root: path.resolve(__dirname, '..'), baseline: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--update-baseline') options.update = true;
    else if (arg === '--root' || arg === '--baseline') {
      const value = argv[index += 1];
      if (!value) throw new UsageError(`${arg} needs a path`);
      options[arg.slice(2)] = path.resolve(value);
    } else throw new UsageError(`Unknown argument: ${arg}`);
  }
  options.baseline ??= path.join(options.root, 'scripts', 'token-style-baseline.json');
  return options;
}

const posix = file => file.split(path.sep).join('/');
const isVariant = rel => rel.startsWith('src/variants/');

function excluded(rel) {
  return /tokens(?:\.generated)?\.ts$/.test(rel) || rel.split('/').includes('assets')
    || /\.test\.tsx?$/.test(rel) || /(?:^|\/)(?:__tests__|tests)\//.test(rel);
}

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(file);
    return entry.isFile() && /\.tsx?$/.test(entry.name) ? [file] : [];
  });
}

function scope(root) {
  const app = path.join(root, 'App.tsx');
  const candidates = [...(fs.existsSync(app) ? [app] : []), ...walk(path.join(root, 'src'))];
  return candidates.map(file => posix(path.relative(root, file))).filter(rel => !excluded(rel)).sort();
}

function inspectFile(root, rel) {
  const file = path.join(root, rel);
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false);
  const found = [];
  function inspect(node) {
    if (ts.isPropertyAssignment(node)) {
      const name = node.name.getText(source).replace(/^['"]|['"]$/g, '');
      const value = node.initializer;
      const literal = ts.isNumericLiteral(value) || ts.isStringLiteral(value)
        || (ts.isPrefixUnaryExpression(value) && ts.isNumericLiteral(value.operand));
      if (visual.test(name) && literal) {
        const text = value.getText(source).replace(/^['"]|['"]$/g, '');
        const intrinsic = text === '0' || text === '100%' || text === 'auto'
          || (name === 'opacity' && text === '1');
        if (!intrinsic) {
          const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
          found.push({ file: rel, line: line + 1, key: `${name}: ${value.getText(source)}` });
        }
      }
    }
    ts.forEachChild(node, inspect);
  }
  inspect(source);
  return found;
}

function tally(issues) {
  const files = {};
  for (const { file, key } of issues) {
    files[file] ??= {};
    files[file][key] = (files[file][key] ?? 0) + 1;
  }
  return files;
}

function serialize(files) {
  const sorted = {};
  let total = 0;
  for (const file of Object.keys(files).sort()) {
    sorted[file] = {};
    for (const key of Object.keys(files[file]).sort()) {
      sorted[file][key] = files[file][key];
      total += files[file][key];
    }
  }
  return `${JSON.stringify({ schema: SCHEMA, total, files: sorted }, null, 2)}\n`;
}

function readBaseline(file) {
  if (!fs.existsSync(file)) {
    throw new UsageError(`Token style baseline is missing: ${file}. Run with --update-baseline outside CI to create it.`);
  }
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (data?.schema !== SCHEMA || typeof data.files !== 'object' || data.files === null) {
    throw new UsageError(`Token style baseline has an unknown shape: ${file}`);
  }
  let total = 0;
  for (const [rel, keys] of Object.entries(data.files)) {
    if (isVariant(rel)) throw new UsageError(`Token style baseline may not exempt src/variants: ${rel}`);
    for (const count of Object.values(keys)) {
      if (!Number.isInteger(count) || count < 1) throw new UsageError(`Token style baseline has an invalid count in ${rel}`);
      total += count;
    }
  }
  if (data.total !== total) throw new UsageError(`Token style baseline total ${data.total} does not match its entries (${total})`);
  return data.files;
}

function run(argv, out = process.stdout, err = process.stderr, env = process.env) {
  let options;
  try {
    options = parseArgs(argv);
    if (options.update && env.CI) throw new UsageError('--update-baseline is refused under CI; update the baseline intentionally in a commit.');
    const files = scope(options.root);
    if (files.length === 0) throw new UsageError(`Token style check inspected 0 files under ${options.root}; refusing an empty scope.`);
    if (!files.includes('App.tsx')) throw new UsageError(`Token style scope must include App.tsx under ${options.root}`);

    const issues = files.flatMap(rel => inspectFile(options.root, rel));
    const variantIssues = issues.filter(issue => isVariant(issue.file));
    const productIssues = issues.filter(issue => !isVariant(issue.file));
    const variants = files.filter(isVariant).length;
    const counted = `inspected ${files.length} files (App.tsx, ${files.length - variants - 1} product, ${variants} variants)`;

    if (options.update) {
      fs.writeFileSync(options.baseline, serialize(tally(productIssues)));
      out.write(`Token style check ${counted}; wrote ${productIssues.length} baselined product violations to ${posix(path.relative(options.root, options.baseline))}.\n`);
      if (variantIssues.length) {
        err.write(`src/variants is never baselined; fix these literals:\n${variantIssues.map(i => `${i.file}:${i.line} ${i.key}`).join('\n')}\n`);
        return 1;
      }
      return 0;
    }

    const baseline = readBaseline(options.baseline);
    const current = tally(productIssues);
    const failures = variantIssues.map(i => `${i.file}:${i.line} ${i.key}`);
    for (const [rel, keys] of Object.entries(current)) {
      for (const [key, count] of Object.entries(keys)) {
        const allowed = baseline[rel]?.[key] ?? 0;
        if (count > allowed) {
          const lines = productIssues.filter(i => i.file === rel && i.key === key).map(i => i.line).join(', ');
          failures.push(`${rel}:${lines} ${key} (${count} found, ${allowed} baselined)`);
        }
      }
    }
    let resolved = 0;
    for (const [rel, keys] of Object.entries(baseline)) {
      for (const [key, count] of Object.entries(keys)) resolved += Math.max(0, count - (current[rel]?.[key] ?? 0));
    }

    if (failures.length) {
      err.write(`Token style check ${counted}.\nVisual literals must come from generated tokens:\n${failures.sort().join('\n')}\n`);
      return 1;
    }
    out.write(`Token style check ${counted}: no new unapproved visual literals; src/variants is clean; ${productIssues.length} baselined product violations remain.\n`);
    if (resolved) {
      out.write(`${resolved} baselined violations were resolved; run \`npm run check:tokens -- --update-baseline\` to tighten the ratchet.\n`);
    }
    return 0;
  } catch (error) {
    if (!(error instanceof UsageError) && !(error instanceof SyntaxError)) throw error;
    err.write(`${error.message}\n`);
    return 2;
  }
}

if (require.main === module) process.exitCode = run(process.argv.slice(2));

module.exports = { run, scope };
