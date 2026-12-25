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
