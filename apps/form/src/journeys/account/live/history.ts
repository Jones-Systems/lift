import { useCallback, useEffect, useRef, useState } from 'react';
import type { SourceTrainingResources } from '../../../api/sourceTrainingResources';
import { trainingErrorCopy } from '../../../features/training/copy';
import { toServerError } from '../../../features/training/model';
import type { Problem } from '../../port';
import type { LiveSession } from './presentation';

type Page = { items: LiveSession[]; nextBefore: string | null };

/** A read started before a leave or completion cannot resurrect an older active session. */
export function useHistory(
  source: () => Promise<SourceTrainingResources>, current: () => boolean, unauthorized: () => void,
) {
  const [page, setPage] = useState<Page>({ items: [], nextBefore: null });
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<Problem>();
  const version = useRef(0);
  const pending = useRef(false);
  const retained = useRef(new Map<string, LiveSession>());
  const load = useCallback(async (before?: string) => {
    if (!current() || (before && pending.current)) return;
    const request = ++version.current;
    const valid = () => current() && request === version.current;
    pending.current = true;
    setLoading(true);
    setProblem(undefined);
    try {
      const api = await source();
      if (!valid()) return;
      const result = await api.history(before);
      if (!valid()) return;
      for (const row of result.items) {
        const saved = retained.current.get(row.id);
        if (saved && row.revision >= saved.revision && (saved.status === 'active' || row.status === 'completed')) {
          retained.current.delete(row.id);
        }
      }
      const recent = [...retained.current.values()];
      setPage(previous => {
        const known = new Map(previous.items.map(item => [item.id, item]));
        const rows = before ? known : new Map<string, LiveSession>();
        for (const row of [...result.items, ...recent]) {
          const prior = known.get(row.id);
          if (prior && (prior.revision > row.revision || (prior.status === 'completed' && row.status === 'active'))) {
            rows.set(row.id, prior);
          } else rows.set(row.id, row);
        }
        return { items: [...rows.values()].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)),
          nextBefore: result.nextBefore };
      });
    } catch (error) {
      if (!valid()) return;
      const failure = toServerError(error);
      if (failure.status === 401) unauthorized();
      setProblem({ message: trainingErrorCopy(failure, false), label: 'Retry history',
        retry: () => { if (valid()) void load(before); } });
    } finally {
      if (valid()) { pending.current = false; setLoading(false); }
    }
  }, [source, current, unauthorized]);
  useEffect(() => { void load(); }, [load]);

  const remember = useCallback((session: LiveSession) => {
    retained.current.set(session.id, session);
    setPage(previous => ({ ...previous, items: [session, ...previous.items.filter(item => item.id !== session.id)] }));
    void load();
  }, [load]);
  const cursor = page.nextBefore, seen = version.current;
  return {
    items: page.items, loading, problem, remember, load,
    more: !loading && cursor ? () => { if (seen === version.current) void load(cursor); } : undefined,
  };
}
