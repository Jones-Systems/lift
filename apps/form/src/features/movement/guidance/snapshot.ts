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
  let valid = true;

  function copy(value: unknown): unknown {
    if (value === null || typeof value !== 'object') {
      if (typeof value === 'function') { valid = false; return undefined; }
      return value;
    }
    if (copies.has(value)) return copies.get(value);
    let array = false;
    try {
      array = Array.isArray(value);
      const proto = Object.getPrototypeOf(value);
      if (array ? proto !== Array.prototype : proto !== Object.prototype && proto !== null) valid = false;
    } catch { valid = false; }
    const target = array ? [] : {};
    copies.set(value, target);
    return target;
  }

  const data = copy(input) as T;
  // Map iteration includes the children appended while copying the parent.
  for (const [source, target] of copies) {
    let keys: PropertyKey[];
    try { keys = Reflect.ownKeys(source); } catch { valid = false; continue; }
    let length = 0, indices = 0;
    for (const key of keys) {
      let field: PropertyDescriptor | undefined;
      try { field = Object.getOwnPropertyDescriptor(source, key); } catch { valid = false; continue; }
      if (!field || !('value' in field)) { valid = false; continue; }
      if (Array.isArray(target)) {
        if (key === 'length') { length = field.value; continue; }
        if (typeof key === 'string' && /^(0|[1-9]\d*)$/.test(key) && Number(key) < 0xffffffff) indices++;
        else valid = false;
      }
      if (!field.enumerable || typeof key === 'symbol') valid = false;
      Object.defineProperty(target, key, { value: copy(field.value), enumerable: true, configurable: !freeze, writable: !freeze });
    }
    if (length !== indices) valid = false;
    if (freeze) Object.freeze(target);
  }
  return { data, valid };
}
