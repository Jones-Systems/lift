// Protect the decision from missing, damaged, mismatched or reused data. This is
// not a defence against hostile code running inside the app. Inspect descriptors,
// never getters or input iterators. One unreadable branch must not hide a stop
// elsewhere. The queue preserves sharing and terminates even on malformed cycles.
export function snapshot<T>(input: T) {
  return copyGraph(input, true);
}

// Keep caller-owned results separate from frozen inputs and catalogue records.
export function detachedResult<T>(value: T): T {
  return copyGraph(value, false).data;
}

function copyGraph<T>(input: T, freeze: boolean) {
  const copies = new Map<object, object>();
  const damaged = new Set<object>();

  function copy(value: unknown, owner?: object): unknown {
    if (typeof value === 'function') { damaged.add(owner ?? value); return undefined; }
    if (value === null || typeof value !== 'object') return value;
    if (copies.has(value)) return copies.get(value);
    let target: object = {};
    try {
      if (Array.isArray(value)) target = [];
      const proto = Object.getPrototypeOf(value);
      if (Array.isArray(target) ? proto !== Array.prototype : proto !== Object.prototype && proto !== null) {
        damaged.add(target);
      }
    } catch { damaged.add(target); }
    copies.set(value, target);
    return target;
  }

  const data = copy(input) as T;
  // Map iteration includes the children appended while copying the parent.
  for (const [source, target] of copies) {
    // A missing last index must remain a hole, even when no keys can be read.
    if (Array.isArray(target)) {
      try { target.length = Object.getOwnPropertyDescriptor(source, 'length')!.value; }
      catch { damaged.add(target); }
    }
    let keys: PropertyKey[] = [];
    try { keys = Reflect.ownKeys(source); } catch { damaged.add(target); }
    let indices = 0;
    for (const key of keys) {
      if (Array.isArray(target) && key === 'length') continue;
      let field: PropertyDescriptor | undefined;
      try { field = Object.getOwnPropertyDescriptor(source, key); } catch { damaged.add(target); continue; }
      if (!field || !('value' in field)) { damaged.add(target); continue; }
      if (Array.isArray(target)) {
        if (typeof key === 'string' && /^(0|[1-9]\d*)$/.test(key) && Number(key) < target.length) indices++;
        else damaged.add(target);
      }
      if (!field.enumerable || typeof key === 'symbol') damaged.add(target);
      Object.defineProperty(target, key, { value: copy(field.value, target), enumerable: true, configurable: !freeze, writable: !freeze });
    }
    if (Array.isArray(target) && target.length !== indices) damaged.add(target);
    if (freeze) Object.freeze(target);
  }

  // Walk copied edges backwards only on loss. Set iteration visits each newly
  // marked owner once, including all aliases and cycles, without marking siblings.
  if (damaged.size) {
    const parents = new Map<object, object[]>();
    for (const parent of copies.values()) for (const key of Reflect.ownKeys(parent)) {
      const child = Reflect.get(parent, key);
      if (!child || typeof child !== 'object') continue;
      const owners = parents.get(child);
      if (owners) owners.push(parent);
      else parents.set(child, [parent]);
    }
    for (const child of damaged) for (const parent of parents.get(child) ?? []) damaged.add(parent);
  }
  return { data, valid: damaged.size === 0, damaged };
}
