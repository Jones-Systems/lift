import { AsyncLocalStorage } from 'node:async_hooks';
import { DomainError } from './errors.js';
import { StartupError } from './startup-settings.js';

/** Form's own log lines. Never console, which is closed while a library handles a request. */
export function writeLine(line: string): void { process.stderr.write(line + '\n'); }

/** A code or class name only: messages can repeat submitted values. */
export function errorName(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown';
  const code = (error as { code?: unknown }).code, name = error.constructor.name;
  if (typeof code === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(code)) return code;
  return /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name) ? name : 'Error';
}

const libraryCall = new AsyncLocalStorage<(error: Error) => void>();
let consoleGuarded = false;

/**
 * Better Auth's logger, router and database adapter each print raw errors, and some lines carry an email address.
 * Its logger setting covers only the first, so console itself is closed during a library call. Other calls are unchanged.
 */
export function guardConsole(): void {
  if (consoleGuarded) return;
  consoleGuarded = true;
  for (const method of ['debug', 'info', 'log', 'warn', 'error', 'trace'] as const) {
    const original = console[method];
    console[method] = (...values: unknown[]) => {
      const report = libraryCall.getStore();
      if (!report) { original.apply(console, values); return; }
      // Text without an error describes an ordinary refusal, such as a wrong password. So does a 4xx API error.
      const error = values.find((value): value is Error => value instanceof Error &&
        !(value.name === 'APIError' && Number((value as { statusCode?: unknown }).statusCode) < 500));
      if (error) report(error);
    };
  }
}

export const withClosedConsole = <T>(report: (error: Error) => void, run: () => T): T => libraryCall.run(report, run);

/** Where an error came from. The message is cut out first, because it can look like a frame. */
function frames(error: Error): string {
  const stack = String(error.stack ?? ''), message = String(error.message), start = message ? stack.indexOf(message) : -1;
  return start < 0 ? stack : stack.slice(start + message.length);
}
/** Where Form's own code failed, such as src/server.js:120. */
const location = (error: Error): string | undefined => /\/dist\/(src\/[\w./-]+\.js:\d+)/.exec(frames(error))?.[1];

/** For operator commands: Form's own fixed text, or only the code or class of anything else. */
export function operatorReason(error: unknown): string {
  return error instanceof StartupError || (error instanceof Error && error.constructor === Error && !('code' in error)) ? error.message : errorName(error);
}

/** Why a start failed, when Form's own code refused in its own fixed words. A library's message could repeat a value. */
export function startupReason(error: unknown): string | undefined {
  if (error instanceof StartupError) return error.message;
  if (error instanceof DomainError) return error.code;
  const own = error instanceof Error && error.constructor === Error && !('code' in error) && /^\n +at [^\n]*\/dist\/src\//.test(frames(error));
  return own ? error.message : undefined;
}

/** Replaces Node's crash output, which prints the whole error, with one line. The process still exits with 1. */
export function reportCrashes(opening: string, describe: (error: unknown) => string = errorName): void {
  process.on('uncaughtException', (error: unknown) => {
    const at = error instanceof Error ? location(error) : undefined;
    writeLine(`${opening} ${JSON.stringify({ time: new Date().toISOString(), error: describe(error),
      ...(error instanceof AggregateError ? { causes: error.errors.map(errorName) } : {}), ...(at ? { at } : {}) })}`);
    process.exit(1);
  });
}
