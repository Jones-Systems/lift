// Read-only counts of how far each sign-up week got. Definitions: ../README.md, "First-user cohort report".
// Output holds week dates and counts only; add no column that can carry an account's own values.
import Database from 'better-sqlite3';
import { existsSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { operatorReason } from './safe-output.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const SMALLEST_SHOWN_GROUP = 5;

type Outcome = { yes: number; no: number; open: number };
export type CohortCounts = {
  accounts: number; onboarded: number; plan: number; workout: number; secondWorkout: Outcome; weekTwo: Outcome;
};
export type CohortReport = {
  asOf: string; weeks: (CohortCounts & { week: string })[]; total: CohortCounts;
  smallWeeks: number; smallWeekAccounts: number; deletedAccounts: number;
};

export function openReportDatabase(path: string): Database.Database {
  if (!isAbsolute(path) || !existsSync(path) || !statSync(path).isFile() || realpathSync(path) !== resolve(path))
    throw new Error('An existing absolute regular non-symlink database is required');
  const db = new Database(path, { readonly: true, fileMustExist: true });
  db.pragma('query_only = ON');
  db.pragma('busy_timeout = 5000');
  return db;
}

const empty = (): CohortCounts => ({ accounts: 0, onboarded: 0, plan: 0, workout: 0,
  secondWorkout: { yes: 0, no: 0, open: 0 }, weekTwo: { yes: 0, no: 0, open: 0 } });

function time(value: unknown): number {
  const ms = typeof value === 'string' ? Date.parse(value) : NaN;
  if (Number.isNaN(ms)) throw new Error('Unreadable stored timestamp');
  return ms;
}

/** Monday 00:00 UTC of the sign-up week, as YYYY-MM-DD. */
function weekOf(ms: number): string {
  const day = new Date(ms);
  const monday = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() - (day.getUTCDay() + 6) % 7);
  return new Date(monday).toISOString().slice(0, 10);
}

type AccountRow = { accountId: string | null; signedUpAt: unknown; deleted: number; onboarded: number; plan: number };

function readRows(db: Database.Database): { accounts: AccountRow[]; completed: Map<string, number[]> } {
  // The account_lifecycle table exists only on servers composed with account deletion.
  const lifecycle = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='account_lifecycle'").get();
  // One read transaction, so a running server cannot change the answer between the two queries.
  return db.transaction(() => {
    const accounts = db.prepare(`SELECT f.id AS accountId, u.createdAt AS signedUpAt,
        ${lifecycle ? "f.id IS NOT NULL AND l.state IS NOT 'active'" : '0'} AS deleted,
        EXISTS(SELECT 1 FROM documents d WHERE d.account_id=f.id AND d.kind='onboarding'
          AND json_extract(d.data,'$.status')='completed') AS onboarded,
        EXISTS(SELECT 1 FROM plans p WHERE p.account_id=f.id) AS plan
      FROM "user" u LEFT JOIN form_accounts f ON f.auth_user_id=u.id
      ${lifecycle ? 'LEFT JOIN account_lifecycle l ON l.account_id=f.id' : ''}`).all() as AccountRow[];
    const completed = new Map<string, number[]>();
    const sessions = db.prepare("SELECT account_id AS accountId, completed_at AS completedAt FROM workout_sessions WHERE status='completed'")
      .all() as { accountId: string; completedAt: unknown }[];
    for (const session of sessions) {
      const times = completed.get(session.accountId) ?? [];
      times.push(time(session.completedAt));
      completed.set(session.accountId, times);
    }
    return { accounts, completed };
  })();
}

function add(counts: CohortCounts, account: AccountRow, signedUp: number, workouts: number[], now: number): void {
  counts.accounts++;
  if (account.onboarded) counts.onboarded++;
  if (account.plan) counts.plan++;
  const [first, second] = workouts;
  if (first !== undefined) {
    counts.workout++;
    const deadline = first + 7 * DAY_MS;
    counts.secondWorkout[second !== undefined && second <= deadline ? 'yes' : now > deadline ? 'no' : 'open']++;
  }
  const from = signedUp + 7 * DAY_MS, until = signedUp + 14 * DAY_MS;
  counts.weekTwo[workouts.some(at => at >= from && at < until) ? 'yes' : now >= until ? 'no' : 'open']++;
}

export function cohortReport(db: Database.Database, now: Date): CohortReport {
  const { accounts, completed } = readRows(db);
  const total = empty(), weeks = new Map<string, CohortCounts>();
  let deletedAccounts = 0;
  for (const account of accounts) {
    if (account.deleted) { deletedAccounts++; continue; }
    const signedUp = time(account.signedUpAt), week = weekOf(signedUp);
    const workouts = [...(account.accountId ? completed.get(account.accountId) ?? [] : [])].sort((a, b) => a - b);
    let counts = weeks.get(week);
    if (!counts) weeks.set(week, counts = empty());
    add(total, account, signedUp, workouts, now.getTime());
    add(counts, account, signedUp, workouts, now.getTime());
  }
  const ordered = [...weeks].sort(([a], [b]) => a.localeCompare(b)).map(([week, counts]) => ({ week, ...counts }));
  const shown = ordered.filter(row => row.accounts >= SMALLEST_SHOWN_GROUP);
  const hiddenAccounts = () => total.accounts - shown.reduce((sum, row) => sum + row.accounts, 0);
  // Total minus the printed rows must not single out fewer than five accounts either.
  while (shown.length && hiddenAccounts() > 0 && hiddenAccounts() < SMALLEST_SHOWN_GROUP)
    shown.splice(shown.indexOf(shown.reduce((least, row) => row.accounts < least.accounts ? row : least)), 1);
  return { asOf: now.toISOString(), weeks: shown, total, smallWeeks: ordered.length - shown.length,
    smallWeekAccounts: hiddenAccounts(), deletedAccounts };
}

export function formatReport(report: CohortReport): string {
  const outcome = ({ yes, no, open }: Outcome) => `${yes} / ${no} / ${open}`;
  const cells = (label: string, row: CohortCounts) => [label, String(row.accounts), String(row.onboarded), String(row.plan),
    String(row.workout), outcome(row.secondWorkout), outcome(row.weekTwo)];
  const table = [
    ['Sign-up week', 'Accounts', 'Onboarded', 'Plan', 'Workout', '2nd in 7 days', 'Active week 2'],
    ...report.weeks.map(row => cells(row.week, row)),
    cells('Total', report.total),
  ];
  const widths = table[0]!.map((_, column) => Math.max(...table.map(row => row[column]!.length)));
  const lines = [
    `Cohort report as of ${report.asOf}`,
    'Weeks start Monday 00:00 UTC. The last two columns are yes / no / still open.',
    '',
    ...table.map(row => row.map((cell, column) => column ? cell.padStart(widths[column]!) : cell.padEnd(widths[column]!)).join('  ')),
    '',
  ];
  if (report.smallWeeks)
    lines.push(`Weeks counted only in the total, to keep small groups private: ${report.smallWeeks} (accounts: ${report.smallWeekAccounts})`);
  lines.push(`Deleted accounts left out: ${report.deletedAccounts}`);
  return lines.join('\n') + '\n';
}

// Real paths on both sides, so a release folder reached through a symlink still runs.
if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [path, ...extra] = process.argv.slice(2);
  try {
    if (!path || extra.length) throw new Error('Usage: cohort-report-cli.js /absolute/path/to/database');
    const db = openReportDatabase(path);
    try { process.stdout.write(formatReport(cohortReport(db, new Date()))); } finally { db.close(); }
  } catch (error) {
    process.stderr.write(`Cohort report failed: ${operatorReason(error)}\n`);
    process.exitCode = 1;
  }
}
