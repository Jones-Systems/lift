// The one rule for reading a reply, which may come from a server newer than this app:
//  - every field the app needs is there, and only the fields it reads are returned
//  - a name nobody here has heard of is left out
//  - a name the app does know, but that has no place in this reply, refuses it: one from another variant (`others`),
//    or one that names an account, purchase, plan, workout, measurement or command, unless it is what was `asked` for
export type ReplyFields = Record<string, unknown>;
type Rule = Readonly<{
  /** Fields the app also reads when they are there. */
  optional?: readonly string[];
  /** Fields of the other variants of this reply. The variant's own fields may be listed too. */
  others?: readonly string[];
  /** What the request was about, by the name a reply would use. */
  asked?: Readonly<Record<string, unknown>>;
}>;

const named = ['account', 'user', 'transaction', 'product', 'plan', 'workout', 'session', 'occurrence', 'set',
  'measurement', 'assessment', 'scan', 'decision', 'command', 'idempotency'];
const identity = new RegExp(`^(?:id|key|(?:${named.join('|')})(?:Id|Key)|.*(?:${
  named.map(noun => noun[0]!.toUpperCase() + noun.slice(1)).join('|')})(?:Id|Key))$`);
export const namesIdentity = (name: string) => identity.test(name);

/** The known fields as a new object, or null when the reply is refused. Never runs a getter. */
export function replyFields(value: unknown, needed: readonly string[], { optional = [], others = [], asked = {} }: Rule = {}): ReplyFields | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const parent = Object.getPrototypeOf(value);
  if (parent !== null && Object.getPrototypeOf(parent) !== null) return null; // Not a plain object.
  const sent = new Map<string, unknown>();
  for (const name of Reflect.ownKeys(value)) {
    const field = Object.getOwnPropertyDescriptor(value, name);
    if (typeof name !== 'string' || !field?.enumerable || !('value' in field)) return null;
    if (Object.hasOwn(asked, name) ? field.value !== asked[name]
      : !needed.includes(name) && !optional.includes(name) && (others.includes(name) || namesIdentity(name))) return null;
    sent.set(name, field.value);
  }
  if (needed.some(name => !sent.has(name))) return null;
  return Object.fromEntries([...needed, ...optional].filter(name => sent.has(name)).map(name => [name, sent.get(name)]));
}

/** The value a reply sent under `name`, unchecked. Never runs a getter. */
export const sentField = (value: unknown, name: string): unknown =>
  value && typeof value === 'object' ? Object.getOwnPropertyDescriptor(value, name)?.value : undefined;
const newer = new WeakSet<object>();
/** Marks an error as caused by a word or version this app has never heard of. It refuses a reply like any other error;
 *  only `replyItems` treats it differently. */
export const newerThanApp = <E extends object>(error: E): E => { newer.add(error); return error; };
export const isNewerThanApp = (error: unknown): boolean => typeof error === 'object' && error !== null && newer.has(error);

/** Unknown enum values can be words like "most-reps" or "bench_press". */
export const isReplyWord = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9]*(?:[-_][a-zA-Z0-9]+)*$/.test(value);

/** Reads a list one item at a time. An item newer than this app is left out, logged and named in `newer` by its ID and the
 *  fields to `keep`, unchecked. Nothing else in it is trusted: it still needs an ID, must be about what was `asked` for where
 *  it says so, and must say so for every name in `needed`. Any other fault refuses the whole list. */
export function replyItems<T>(list: string, items: readonly unknown[], read: (item: unknown) => T, { id: idName = 'id', asked = {}, needed = [], keep = [] }:
  { id?: string; asked?: Readonly<Record<string, unknown>>; needed?: readonly string[]; keep?: readonly string[] } = {}): { items: T[]; newer: (ReplyFields & { id: string })[] } {
  const known: T[] = [], newerItems: (ReplyFields & { id: string })[] = [];
  for (const item of items) {
    try { known.push(read(item)); } catch (error) {
      if (!isNewerThanApp(error)) throw error;
      const id = sentField(item, idName);
      if (typeof id !== 'string' || !/^[A-Za-z0-9._:-]{1,100}$/.test(id) || needed.some(name => sentField(item, name) === undefined)
        || Object.keys(item as object).some(name => (Object.hasOwn(asked, name) || /(?:account|user)(?:Id|Key)$/i.test(name))
          && sentField(item, name) !== asked[name])) throw error;
      console.warn(`Left out one item newer than this app: ${list} ${id}`);
      newerItems.push({ ...Object.fromEntries(keep.map(name => [name, sentField(item, name)])), id });
    }
  }
  return { items: known, newer: newerItems };
}
