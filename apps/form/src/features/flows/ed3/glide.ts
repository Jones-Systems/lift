// Small movements that explain a change and then stop: rows slide to their new place, and a changed row settles in.
// Web only. Elsewhere, and with reduced motion on, everything is simply in its new place.
import { useCallback, useLayoutEffect, useRef } from 'react';
import { Platform, type View } from 'react-native';
import { easing, s, time } from './tokens';

/** `faces` says what each row shows, so a row that changed can be told from one that only moved. */
export function useGlide(faces: Readonly<Record<string, string>>, still: boolean): (key: string) => (node: View | null) => void {
  const nodes = useRef(new Map<string, HTMLElement>()), tops = useRef(new Map<string, number>()), last = useRef<Readonly<Record<string, string>>>({}), refs = useRef(new Map<string, (node: View | null) => void>());
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    for (const [key, el] of nodes.current) {
      const top = el.offsetTop, was = tops.current.get(key); tops.current.set(key, top);
      if (still || typeof el.animate !== 'function') continue;
      const changed = last.current[key] !== undefined ? last.current[key] !== faces[key] : tops.current.size > 1 && Object.keys(last.current).length > 0;
      if (was !== undefined && was !== top) el.animate([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], { duration: time.settle, easing });
      if (changed) (el.firstElementChild ?? el).animate([{ opacity: s.arriving }, { opacity: 1 }], { duration: time.settle, easing });
    }
    last.current = faces;
  });
  return useCallback((key: string) => {
    let ref = refs.current.get(key);
    if (!ref) { ref = (node) => { if (node) nodes.current.set(key, node as unknown as HTMLElement); else { nodes.current.delete(key); tops.current.delete(key); } }; refs.current.set(key, ref); }
    return ref;
  }, []);
}
