import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Rest } from '../model';
import type { Entry, Session } from '../port';

type Clock = {
  sessionId: string; entryId: string; total: number; remaining: number; deadline: number | null;
};

export function useRest(session: Session | null, undo: (entry: Entry) => void) {
  const [clock, setClock] = useState<Clock | null>(null);
  const entry = clock && session && session.id === clock.sessionId
    ? session.sets.find(set => set.id === clock.entryId) : undefined;
  const move = entry && session?.routine.moves.find(item => item.key === entry.key);
  const deadline = clock?.deadline;

  useEffect(() => {
    if (!entry) { setClock(null); return; }
    if (deadline == null) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const remaining = deadline - Date.now();
      setClock(current => {
        if (!current || current.deadline !== deadline) return current;
        return remaining > 0 ? { ...current, remaining } : null;
      });
      if (remaining > 0) timer = setTimeout(tick, remaining % 1000 || 1000);
    };
    const listener = AppState.addEventListener('change', state => {
      clearTimeout(timer);
      if (state === 'active') tick();
    });
    if (AppState.currentState !== 'background' && AppState.currentState !== 'inactive') tick();
    return () => { clearTimeout(timer); listener.remove(); };
  }, [deadline, entry?.id]);

  function start(set: Entry, total: number) {
    if (!session || !Number.isSafeInteger(total) || total <= 0) return;
    const remaining = total * 1000;
    setClock({ sessionId: session.id, entryId: set.id, total, remaining, deadline: Date.now() + remaining });
  }

  function adjust(action: 'extend' | 'toggle' | 'skip') {
    const now = Date.now();
    setClock(current => {
      if (!current || !clock || current.entryId !== clock.entryId || current.sessionId !== clock.sessionId) return current;
      if (action === 'skip') return null;
      const paused = current.deadline === null;
      const left = current.deadline === null ? current.remaining : current.deadline - now;
      if (left <= 0) return null;
      const extra = action === 'extend' ? 15 : 0;
      const remaining = left + extra * 1000;
      const willPause = action === 'toggle' ? !paused : paused;
      return { ...current, total: current.total + extra, remaining, deadline: willPause ? null : now + remaining };
    });
  }

  const skip = () => adjust('skip');
  const rest: Rest | null = clock && entry && move ? {
    entry, move, seconds: Math.ceil(clock.remaining / 1000), total: clock.total, paused: clock.deadline === null,
    skip, extend: () => adjust('extend'), toggle: () => adjust('toggle'), undo: () => undo(entry),
  } : null;
  return { rest, start, skip };
}
