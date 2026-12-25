import { z } from 'zod';
import { isAbsolute, resolve } from 'node:path';
import { SettingError, StartupError } from '../startup-settings.js';

export const runtimeModulesConfiguration = z.object({
  version: z.literal(1), mode: z.literal('private-modules'),
  authorityDirectory: z.string().min(1).max(4096).refine(p => isAbsolute(p) && resolve(p) === p),
  authorityId: z.uuid(), ownerUid: z.number().int().nonnegative().safe(),
  publicLifecycle: z.literal('disabled'), communityLimiter: z.literal('bounded-single-process-v1'),
  // Off keeps everything already logged, and its export and deletion. Removing the whole setting is refused instead: this
  // directory holds the record of closed accounts, and without it a restored database could reopen one.
  activity: z.enum(['on', 'off']).optional(),
}).strict();
export type RuntimeModulesConfiguration = z.infer<typeof runtimeModulesConfiguration>;

const strictJsonPrimitiveRe = /true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;

// Scan keys before JSON.parse: duplicate keys must never silently select authority.
export function strictJson(text: string, maxBytes = 65536): unknown {
  if (Buffer.byteLength(text) > maxBytes) throw new Error('Oversized JSON');
  const len = text.length;
  let at = 0, depth = 0;
  const whitespace = () => {
    while (at < len) {
      const code = text.charCodeAt(at);
      if (code === 32 || code === 9 || code === 10 || code === 13) { at++; continue; }
      if (code > 127 && /\s/.test(text[at]!)) { at++; continue; }
      break;
    }
  };
  const string = (): string => {
    const start = at++; let escaped = false, hasEscape = false;
    while (at < len) {
      const code = text.charCodeAt(at++);
      if (!escaped) {
        if (code === 34) return hasEscape ? JSON.parse(text.slice(start, at)) as string : text.slice(start + 1, at - 1);
        if (code === 92) { escaped = true; hasEscape = true; continue; }
        if (code < 0x20) throw new Error('Invalid JSON string');
      } else {
        escaped = false;
      }
    }
    throw new Error('Invalid JSON string');
  };
  const value = (): void => {
    whitespace(); if (++depth > 64) throw new Error('JSON nesting limit');
    const ch = text.charCodeAt(at);
    if (ch === 123) {
      at++; whitespace(); const keys = new Set<string>();
      if (text.charCodeAt(at) !== 125) for (;;) {
        whitespace(); if (text.charCodeAt(at) !== 34) throw new Error('Invalid JSON key');
        const key = string(); if (keys.has(key)) throw new Error('Duplicate JSON key'); keys.add(key);
        whitespace(); if (text.charCodeAt(at++) !== 58) throw new Error('Invalid JSON object'); value(); whitespace();
        if (text.charCodeAt(at) !== 44) break; at++;
      }
      if (text.charCodeAt(at++) !== 125) throw new Error('Invalid JSON object');
    } else if (ch === 91) {
      at++; whitespace(); if (text.charCodeAt(at) !== 93) for (;;) { value(); whitespace(); if (text.charCodeAt(at) !== 44) break; at++; }
      if (text.charCodeAt(at++) !== 93) throw new Error('Invalid JSON array');
    } else if (ch === 34) string();
    else {
      strictJsonPrimitiveRe.lastIndex = at;
      const match = strictJsonPrimitiveRe.exec(text);
      if (!match) throw new Error('Invalid JSON value');
      at += match[0].length;
    }
    depth--;
  };
  value(); whitespace(); if (at !== len) throw new Error('Trailing JSON input');
  return JSON.parse(text) as unknown;
}
export function parseRuntimeModules(value: unknown, production = false): RuntimeModulesConfiguration | undefined {
  if (value === undefined) return undefined;
  const parsed = runtimeModulesConfiguration.parse(value);
  if (production && parsed.ownerUid !== 1000) throw new SettingError('FORM_RUNTIME_MODULES',
    'set up for user 1000: ownerUid has to be 1000, and that user has to run the server and own the database and authorityDirectory');
  return Object.freeze(parsed);
}
/** Without this, another user is stopped by the first file they don't own, and the reason names neither user. */
export function assertRuntimeUser({ ownerUid }: RuntimeModulesConfiguration): void {
  const user = process.getuid?.();
  if (user !== ownerUid) throw new StartupError(
    `FORM_RUNTIME_MODULES says ownerUid is ${ownerUid}, but this is user ${user ?? 'unknown'}. Run it as user ${ownerUid}, who also has to own the database and authorityDirectory.`);
}
