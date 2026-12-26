import { canonical, hash } from './canonical.js';
import type { PromoDefinition } from './schemas.js';
import { StartupError } from './startup-settings.js';
import type { Sqlite } from './storage.js';

/** The promos this database does not have yet, by code. The terms of one it has are fixed, because people may have used it. */
export function newPromos(db: Sqlite | null, definitions: readonly PromoDefinition[]): ReadonlyMap<string, string> {
  const find = db?.prepare('SELECT definition FROM promos WHERE code_hash=?').pluck(), added = new Map<string, string>();
  for (const [index, { code, ...terms }] of definitions.entries()) {
    const codeHash = hash(code.toUpperCase()), wanted = canonical(terms), known = find?.get(codeHash) as string | undefined;
    if ((known ?? added.get(codeHash) ?? wanted) !== wanted)
      throw new StartupError(`FORM_PROMOS gives promo ${index + 1} other terms than its code already has. Put the earlier terms back, or use a new code.`);
    if (known === undefined) added.set(codeHash, wanted);
  }
  return added;
}
