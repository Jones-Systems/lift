import { constants, closeSync, existsSync, fstatSync, fsyncSync, linkSync, lstatSync, mkdirSync, mkdtempSync, openSync, readSync, realpathSync, renameSync, rmdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { strictJson } from './configuration.js';
export const identitySchema = z.object({ device: z.string().regex(/^\d+$/), inode: z.string().regex(/^\d+$/), uid: z.number().int().nonnegative().safe() }).strict();
const lockRecordSchema = z.object({ nonce: z.uuid(), operationId: z.uuid() }).strict();
const utf8FatalDecoder = new TextDecoder('utf-8', { fatal: true });
export type FileIdentity = z.infer<typeof identitySchema>;
export type FaultPoint = (point: string) => void;
export const noFault: FaultPoint = () => {};
export function lexicalPath(path: string): void {
  if (!isAbsolute(path) || resolve(path) !== path || path.includes('\0')) throw new Error('Noncanonical path');
}
export function canonicalPath(path: string, uid: number, directory = false, mode = directory ? 0o700 : 0o600): FileIdentity {
  lexicalPath(path);
  const stat = lstatSync(path, { bigint: true });
  if (stat.isSymbolicLink()) throw new Error('Symlink component');
  let cursor = dirname(path);
  if (cursor !== path) {
    for (;;) {
      const current = lstatSync(cursor, { bigint: true });
      if (current.isSymbolicLink()) throw new Error('Symlink component');
      if (!current.isDirectory() || (Number(current.mode) & 0o022) !== 0) throw new Error('Writable path ancestor');
      const parent = dirname(cursor); if (cursor === parent) break; cursor = parent;
    }
  }
  if (realpathSync(path) !== path || (directory ? !stat.isDirectory() : !stat.isFile()) ||
    (!directory && stat.nlink !== 1n) || Number(stat.uid) !== uid || (Number(stat.mode) & 0o7777) !== mode) throw new Error('File custody mismatch');
  return { device: String(stat.dev), inode: String(stat.ino), uid: Number(stat.uid) };
}
export function sameIdentity(a: FileIdentity, b: FileIdentity): boolean { return a.device === b.device && a.inode === b.inode && a.uid === b.uid; }
export function assertIdentity(path: string, uid: number, expected: FileIdentity, directory = false): void {
  if (!sameIdentity(canonicalPath(path, uid, directory), expected)) throw new Error('File identity changed');
}
export function assertChildIdentity(path: string, parentDirectory: string, uid: number, expected: FileIdentity): void {
  if (dirname(path) !== parentDirectory) { assertIdentity(path, uid, expected); return; }
  lexicalPath(path);
  const stat = lstatSync(path, { bigint: true });
  if (stat.isSymbolicLink()) throw new Error('Symlink component');
  if (!stat.isFile() || stat.nlink !== 1n || Number(stat.uid) !== uid || (Number(stat.mode) & 0o7777) !== 0o600)
    throw new Error('File custody mismatch');
  if (String(stat.dev) !== expected.device || String(stat.ino) !== expected.inode || Number(stat.uid) !== expected.uid)
    throw new Error('File identity changed');
}
function assertCanonicalFileWithAncestors(path: string, uid: number, expected: FileIdentity, ancestors: ReadonlyMap<string, FileIdentity>): void {
  lexicalPath(path);
  const targetStat = lstatSync(path, { bigint: true });
  if (targetStat.isSymbolicLink()) throw new Error('Symlink component');
  let cursor = dirname(path);
  let matchedAncestors = 0;
  if (cursor !== path) {
    for (;;) {
      const stat = lstatSync(cursor, { bigint: true });
      if (stat.isSymbolicLink()) throw new Error('Symlink component');
      if (!stat.isDirectory() || (Number(stat.mode) & 0o022) !== 0) throw new Error('Writable path ancestor');
      const expectedAncestor = ancestors.get(cursor);
      if (expectedAncestor) {
        if (Number(stat.uid) !== uid || (Number(stat.mode) & 0o7777) !== 0o700) throw new Error('File custody mismatch');
        if (String(stat.dev) !== expectedAncestor.device || String(stat.ino) !== expectedAncestor.inode || Number(stat.uid) !== expectedAncestor.uid)
          throw new Error('File identity changed');
        matchedAncestors++;
      }
      const parent = dirname(cursor); if (cursor === parent) break; cursor = parent;
    }
  }
  if (matchedAncestors !== ancestors.size) throw new Error('File identity changed');
  if (!targetStat.isFile() || targetStat.nlink !== 1n || Number(targetStat.uid) !== uid || (Number(targetStat.mode) & 0o7777) !== 0o600)
    throw new Error('File custody mismatch');
  if (String(targetStat.dev) !== expected.device || String(targetStat.ino) !== expected.inode || Number(targetStat.uid) !== expected.uid)
    throw new Error('File identity changed');
}
export function syncDirectory(path: string): void {
  const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try { fsyncSync(fd); } finally { closeSync(fd); }
}
/** Gives a finished private file or folder its name in one step, and fails if anything already has that name. */
export function publish(draft: string, destination: string): void {
  // A folder can only take the place of an empty one. A file could replace another, so it gets its name as a second link.
  if (lstatSync(draft).isDirectory()) renameSync(draft, destination); else { linkSync(draft, destination); unlinkSync(draft); }
  syncDirectory(dirname(destination));
}
const unfinished = new Set<string>(), stopSignals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;
function removeUnfinished(signal: NodeJS.Signals): void {
  // The server stops in its own way and lets a running copy finish. An operator's command just ends, also when its terminal closes.
  if (process.listenerCount(signal) > 1) return;
  for (const room of unfinished) rmSync(room, { recursive: true, force: true });
  process.off(signal, removeUnfinished); process.kill(process.pid, signal);
}
/** Works in a private folder that is gone afterwards, also when an operator stops the command. It can hold everyone's data. */
export async function inPrivateFolder<T>(parent: string, work: (room: string) => Promise<T>): Promise<T> {
  const room = mkdtempSync(join(parent, '.unfinished-'));
  if (!unfinished.size) for (const signal of stopSignals) process.on(signal, removeUnfinished);
  unfinished.add(room);
  try { return await work(room); }
  finally {
    rmSync(room, { recursive: true, force: true }); unfinished.delete(room);
    if (!unfinished.size) for (const signal of stopSignals) process.off(signal, removeUnfinished);
  }
}
export function assertSeparate(authority: string, main: string): void {
  lexicalPath(authority); lexicalPath(main);
  const backupTree = join(dirname(main), 'backups');
  if (authority === main || main.startsWith(authority + sep) || authority === backupTree || authority.startsWith(backupTree + sep)) throw new Error('Authority intersects main backup custody');
}
export function fileDigest(path: string, uid: number, maxBytes = 1024 * 1024 * 1024, maxMs = 30000): string {
  const expected = canonicalPath(path, uid); const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  const start = performance.now();
  try {
    const stat = fstatSync(fd, { bigint: true });
    if (String(stat.ino) !== expected.inode || String(stat.dev) !== expected.device || stat.size > BigInt(maxBytes)) throw new Error('Hash custody/budget mismatch');
    const hash = createHash('sha256'), buffer = Buffer.allocUnsafe(Math.min(65536, Math.max(1, Number(stat.size)))); let bytes = 0;
    for (;;) { const size = readSync(fd, buffer, 0, buffer.length, null); if (!size) break; bytes += size;
      if (bytes > maxBytes || performance.now() - start > maxMs) throw new Error('Hash budget exceeded'); hash.update(buffer.subarray(0, size)); }
    const after = fstatSync(fd, { bigint: true });
    if (after.size !== stat.size || after.mtimeNs !== stat.mtimeNs || after.ctimeNs !== stat.ctimeNs) throw new Error('File changed while hashing');
    assertIdentity(path, uid, expected); return hash.digest('hex');
  } finally { closeSync(fd); }
}
export function assertClosedMain(path: string): void {
  for (const suffix of ['-wal', '-shm', '-journal']) if (existsSync(path + suffix)) throw new Error('Closed main has unexpected SQLite sidecar');
}
export function syncFile(path: string, uid: number): void {
  const expected = canonicalPath(path, uid), fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try { const stat = fstatSync(fd, { bigint: true }); if (String(stat.ino) !== expected.inode || String(stat.dev) !== expected.device) throw new Error('File replaced'); fsyncSync(fd); }
  finally { closeSync(fd); }
  assertIdentity(path, uid, expected); syncDirectory(dirname(path));
}
function cloneJsonValue<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(item => cloneJsonValue(item)) as unknown as T;
  const copy: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) copy[k] = cloneJsonValue(v);
  return copy as T;
}
export class JsonFile<T> {
  private identity: FileIdentity;
  private digest: string;
  private expectedBuffer: Buffer | null = null;
  private cachedValue: T | undefined;
  private failed = false;
  constructor(readonly path: string, private readonly uid: number, private readonly schema: z.ZodType<T>, private readonly fault: FaultPoint = noFault) {
    this.identity = canonicalPath(path, uid);
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
    let buffer: Buffer;
    try {
      const stat = fstatSync(fd, { bigint: true });
      if (!stat.isFile() || stat.nlink !== 1n || Number(stat.uid) !== uid || (Number(stat.mode) & 0o7777) !== 0o600 ||
        String(stat.ino) !== this.identity.inode || String(stat.dev) !== this.identity.device || stat.size > 65536n)
        throw new Error('Authority record custody/bounds');
      buffer = Buffer.allocUnsafe(Number(stat.size)); let offset = 0;
      while (offset < buffer.length) { const read = readSync(fd, buffer, offset, buffer.length - offset, offset); if (!read) throw new Error('Short authority read'); offset += read; }
      const after = fstatSync(fd, { bigint: true });
      if (after.size !== stat.size || after.mtimeNs !== stat.mtimeNs || after.ctimeNs !== stat.ctimeNs) throw new Error('File changed while hashing');
    } finally { closeSync(fd); }
    assertIdentity(path, uid, this.identity);
    const text = utf8FatalDecoder.decode(buffer);
    this.digest = createHash('sha256').update(text).digest('hex');
    const parsed = this.schema.parse(strictJson(text));
    this.expectedBuffer = buffer;
    this.cachedValue = parsed;
  }
  private readRaw(verifiedParent?: string, ancestors?: ReadonlyMap<string, FileIdentity>): { buffer: Buffer; matched: boolean; text?: string } {
    if (this.failed) throw new Error('Authority file latched');
    if (ancestors) assertCanonicalFileWithAncestors(this.path, this.uid, this.identity, ancestors);
    else if (verifiedParent !== undefined) assertChildIdentity(this.path, verifiedParent, this.uid, this.identity);
    else assertIdentity(this.path, this.uid, this.identity);
    const fd = openSync(this.path, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      const stat = fstatSync(fd, { bigint: true });
      if (!stat.isFile() || stat.nlink !== 1n || Number(stat.uid) !== this.uid || (Number(stat.mode) & 0o7777) !== 0o600 ||
        String(stat.ino) !== this.identity.inode || String(stat.dev) !== this.identity.device || stat.size > 65536n) throw new Error('Authority record custody/bounds');
      const buffer = Buffer.allocUnsafe(Number(stat.size)); let offset = 0;
      while (offset < buffer.length) { const read = readSync(fd, buffer, offset, buffer.length - offset, offset); if (!read) throw new Error('Short authority read'); offset += read; }
      const matched = this.expectedBuffer !== null && buffer.equals(this.expectedBuffer);
      let text: string | undefined;
      if (!matched) {
        text = utf8FatalDecoder.decode(buffer);
        if (createHash('sha256').update(text).digest('hex') !== this.digest) throw new Error('Authority record externally changed');
      }
      const after = lstatSync(this.path, { bigint: true });
      if (after.isSymbolicLink() || !after.isFile() || after.nlink !== 1n || Number(after.uid) !== this.uid || (Number(after.mode) & 0o7777) !== 0o600 ||
        String(after.ino) !== this.identity.inode || String(after.dev) !== this.identity.device) throw new Error('File identity changed');
      return text !== undefined ? { buffer, matched, text } : { buffer, matched };
    } catch (error) { this.failed = true; throw error; } finally { closeSync(fd); }
  }
  private readCached(verifiedParent?: string, ancestors?: ReadonlyMap<string, FileIdentity>, clone = true): T {
    try {
      const { buffer, matched, text } = this.readRaw(verifiedParent, ancestors);
      if (matched && this.cachedValue !== undefined) return clone ? cloneJsonValue(this.cachedValue) : this.cachedValue;
      const decoded = text ?? utf8FatalDecoder.decode(buffer);
      const parsed = this.schema.parse(strictJson(decoded));
      this.expectedBuffer = buffer;
      this.cachedValue = cloneJsonValue(parsed);
      return parsed;
    } catch (error) { this.failed = true; throw error; }
  }
  read(): T { return this.readCached(); }
  readWithinVerifiedDirectory(directory: string): T {
    return this.readCached(directory);
  }
  readWithAncestors(ancestors: ReadonlyMap<string, FileIdentity>): T {
    return this.readCached(undefined, ancestors);
  }
  readWithAncestorsReadonly(ancestors: ReadonlyMap<string, FileIdentity>): T {
    return this.readCached(undefined, ancestors, false);
  }
  replace(value: T, label: string): void {
    this.readRaw(); const parsed = this.schema.parse(value);
    const bytes = JSON.stringify(parsed) + '\n';
    const expectedBuf = Buffer.from(bytes, 'utf8');
    if (expectedBuf.length > 65536) throw new Error('Authority record bounds');
    const temporary = join(dirname(this.path), `.replace-${randomUUID()}`); let fd: number | undefined;
    try {
      this.fault(`${label}:before-write`); fd = openSync(temporary, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
      writeFileSync(fd, expectedBuf); this.fault(`${label}:before-fsync`); fsyncSync(fd); this.fault(`${label}:after-fsync`); closeSync(fd); fd = undefined;
      this.readRaw(); renameSync(temporary, this.path); this.fault(`${label}:after-rename`); syncDirectory(dirname(this.path)); this.fault(`${label}:after-directory-fsync`);
      this.identity = canonicalPath(this.path, this.uid); this.digest = createHash('sha256').update(expectedBuf).digest('hex');
      this.expectedBuffer = null; this.cachedValue = undefined;
      const readback = this.readRaw();
      if (!readback.buffer.equals(expectedBuf)) throw new Error('Authority replace readback');
      this.expectedBuffer = expectedBuf;
      this.cachedValue = this.schema.parse(strictJson(bytes));
    } catch (error) { this.failed = true; throw error; } finally { if (fd !== undefined) closeSync(fd); }
  }
  static create<T>(path: string, uid: number, schema: z.ZodType<T>, value: T, fault: FaultPoint = noFault): JsonFile<T> {
    const bytes = JSON.stringify(schema.parse(value)) + '\n'; if (Buffer.byteLength(bytes) > 65536) throw new Error('Authority bounds');
    const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
    try { writeFileSync(fd, bytes); fsyncSync(fd); } finally { closeSync(fd); }
    syncDirectory(dirname(path)); return new JsonFile(path, uid, schema, fault);
  }
}
export class AuthorityLock {
  readonly directoryIdentity: FileIdentity;
  readonly lockPath: string;
  private readonly nonce = randomUUID();
  private readonly lockIdentity: FileIdentity;
  private readonly ancestorIdentities: ReadonlyMap<string, FileIdentity>;
  private readonly record: JsonFile<{ nonce: string; operationId: string }>;
  private released = false;
  constructor(readonly directory: string, readonly uid: number, operationId: string) {
    this.directoryIdentity = canonicalPath(directory, uid, true);
    this.lockPath = join(directory, 'owner.lock'); mkdirSync(this.lockPath, { mode: 0o700 }); syncDirectory(directory);
    this.lockIdentity = canonicalPath(this.lockPath, uid, true);
    this.ancestorIdentities = new Map([[this.lockPath, this.lockIdentity], [this.directory, this.directoryIdentity]]);
    this.record = JsonFile.create(join(this.lockPath, 'owner.json'), uid, lockRecordSchema, { nonce: this.nonce, operationId });
  }
  assert(): void {
    if (this.released) throw new Error('Authority owner closed');
    if (this.record.readWithAncestorsReadonly(this.ancestorIdentities).nonce !== this.nonce) throw new Error('Authority lock ownership lost');
  }
  release(): void {
    if (this.released) return; this.assert(); unlinkSync(join(this.lockPath, 'owner.json'));
    rmdirSync(this.lockPath); syncDirectory(this.directory); this.released = true;
  }
}
