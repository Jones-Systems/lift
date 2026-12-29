// The pages of one person's phone and tablet, and everything that ever changed them. Going back is itself a change, so it can be taken back too.
import { useCallback, useState } from 'react';
import { NOW, same, type Arrangement, type DeviceId, type Entry, type Pages, type Story } from './model';

export type Store = Story & Readonly<{
  /** Changes one or both devices, in one step that can be taken back. */ change: (pages: Partial<Pages>, text: string, kind?: Entry['kind']) => void;
  undo: () => void; canUndo: boolean;
}>;
export function useStore(story: Story): Store {
  const [stack, setStack] = useState<{ at: Story; past: readonly Story[] }>({ at: story, past: [] });
  const change = useCallback((pages: Partial<Pages>, text: string, kind: Entry['kind'] = 'back') => setStack((s) => {
    const touched = (['phone', 'tablet'] as const).filter((d) => { const next = pages[d]; return next && !same(next, s.at.now[d]); }); if (!touched.length) return s;
    const added = touched.map((d: DeviceId, i): Entry => ({ id: `now${s.at.log.length + i}`, day: NOW, time: '7:52 am', device: d, before: s.at.now[d], after: pages[d] as Arrangement, kind, text }));
    return { at: { now: { ...s.at.now, ...pages }, log: [...s.at.log, ...added] }, past: [...s.past, s.at] };
  }), []);
  const undo = useCallback(() => setStack((s) => (s.past.length ? { at: s.past[s.past.length - 1], past: s.past.slice(0, -1) } : s)), []);
  return { ...stack.at, change, undo, canUndo: stack.past.length > 0 };
}
