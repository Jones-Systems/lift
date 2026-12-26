import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

type Display = { clear(): Promise<void> };

/**
 * Connects a native view to one lease or preview for as long as it is mounted, and clears it afterwards. True only
 * once the view confirms exactly that identity; any other answer, or a failed clear, ends the visit.
 *
 * React Native creates the native view after this commit's JavaScript has finished, so a call made from the effect
 * itself fails with ERR_VIEW_NOT_FOUND. The next frame is late enough.
 */
export function useAttached<D extends Display, K extends string>({ display, idKey, id, show, current, fail }: {
  display: RefObject<D | null>;
  idKey: K;
  id: string | null;
  show(on: D): Promise<Readonly<Record<K, string> & { status: 'attached' }>>;
  current(): boolean;
  fail(): void;
}): boolean {
  const latest = useRef({ show, current, fail });
  latest.current = { show, current, fail };
  const [attached, setAttached] = useState<string | null>(null);
  useLayoutEffect(() => {
    const on = display.current;
    let live = true, asked = false;
    const connect = async () => {
      if (!on?.clear || !id || !latest.current.current()) throw new Error();
      asked = true;
      const receipt = await latest.current.show(on);
      if (!live) return;
      if (!latest.current.current() || receipt?.status !== 'attached' || receipt[idKey] !== id
        || Object.keys(receipt).length !== 2) throw new Error();
      setAttached(id);
    };
    const frame = requestAnimationFrame(() => { void connect().catch(() => { if (live) latest.current.fail(); }); });
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      if (!asked) return;
      const clear = async () => { await on?.clear(); };
      void clear().catch(() => latest.current.fail());
    };
  }, [display, idKey, id]);
  return id !== null && attached === id;
}
