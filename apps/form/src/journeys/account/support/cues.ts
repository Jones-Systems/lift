import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../../../api/client';
import type { Cue, CuePreferences, Exercise } from '../../../api/domain';
import { normalizeCues } from '../../../features/cues/CuesScreen';
import { COPY, errorCopy } from '../../../features/shared/copy';
import { guides } from '../../catalog';
import type { Guide, Problem } from '../../port';
import { uncertainWrite, type SupportSession } from './session';

const technical = new Map(Object.values(guides).map(guide => [guide.id, guide]));
type Fields = Pick<CuePreferences, 'order' | 'kept' | 'rejected' | 'replacementRequested'>;
type Row = { prefs?: CuePreferences; problem?: Problem };

const hasText = (value: unknown) => typeof value === 'string' && value.trim().length > 0;
const cueList = (items: Cue[]) => Array.isArray(items) && items.every(cue => cue &&
  hasText(cue.id) && hasText(cue.text) && typeof cue.required === 'boolean');

function exerciseIndex(items: Exercise[]) {
  const index = new Map<string, Exercise>();
  const seen = new Set<string>();
  if (!Array.isArray(items)) return index;
  for (const exercise of items) {
    if (!hasText(exercise?.id)) continue;
    const { id, name, loadLabel, requiredConstraints, cues } = exercise;
    if (seen.has(id)) { index.delete(id); continue; }
    seen.add(id);
    if (hasText(name) && hasText(loadLabel) && cueList(requiredConstraints) && cueList(cues)) index.set(id, exercise);
  }
  return index;
}

function useExerciseCatalog(session: SupportSession, exercises: Exercise[], active: Set<string>) {
  const listed = useMemo(() => exerciseIndex(exercises), [exercises]);
  const missing = [...active].filter(id => !listed.has(id));
  const key = missing.length ? JSON.stringify(missing.sort()) : '';
  const [result, setResult] = useState<{ key: string; rows: Map<string, Exercise> }>();
  const recovered = result?.key === key ? result.rows : undefined;
  useEffect(() => {
    if (!key) { setResult(undefined); return; }
    if (recovered || !session.current()) return;
    let current = true;
    session.resources.exercises().then(({ items }) => {
      if (current && session.current()) setResult({ key, rows: exerciseIndex(items) });
    }).catch(error => {
      if (!current || !session.current()) return;
      session.handleAuth(error);
      setResult({ key, rows: new Map() });
    });
    return () => { current = false; };
  }, [session, key, recovered]);
  const byId = useMemo(() => recovered ? new Map([...recovered, ...listed]) : listed, [listed, recovered]);
  let hold: Problem | undefined;
  if (missing.some(id => !byId.has(id))) {
    hold = recovered ? {
      message: 'Form couldn’t verify the exercise details. Reload them before logging sets.',
      label: 'Reload exercises',
      retry() { if (session.current()) setResult(previous => previous === result ? undefined : previous); },
    } : { message: 'Loading exercise details before you can log sets.' };
  }
  return { byId, hold };
}

function details(exercise: Exercise, prefs?: CuePreferences) {
  const available = prefs?.availableCues ?? exercise.cues;
  const required = [...exercise.requiredConstraints, ...(prefs?.requiredConstraints ?? []),
    ...exercise.cues.filter(c => c.required), ...available.filter(c => c.required)];
  const fixed = new Set(required.map(c => c.id));
  const constraints = new Set(required.map(c => c.text));
  const optional = new Map(available.filter(c => !fixed.has(c.id) && !constraints.has(c.text)).map(c => [c.id, c]));
  const order = prefs ? normalizeCues(prefs).order : [...optional.keys()];
  const cues = [...new Set(order)].map(id => optional.get(id)).filter((cue): cue is Cue => !!cue);
  return { constraints: [...constraints], cues, optional };
}

function guideFor(exercise: Exercise, prefs?: CuePreferences): Guide {
  const { id, name, loadLabel } = exercise;
  const match = technical.get(id);
  const { cues, constraints } = details(exercise, prefs);
  return {
    id, name, loadLabel, constraints, cues: [...new Set(cues.map(c => c.text))],
    movement: match?.movement ?? null, steps: match?.steps.slice() ?? [],
    focus: match?.focus ?? '', equipment: match?.equipment ?? '',
  };
}

function checked(id: string, prefs: CuePreferences): CuePreferences {
  if (prefs?.exerciseId !== id || !Number.isSafeInteger(prefs.revision) ||
    !cueList(prefs.availableCues) || !cueList(prefs.requiredConstraints) ||
    ![prefs.kept, prefs.order, prefs.rejected, prefs.replacementRequested]
      .every(ids => Array.isArray(ids) && ids.every(key => typeof key === 'string'))) {
    throw new ApiError(502, 'invalid_response', 'Form couldn’t confirm the cues for this exercise.');
  }
  return prefs;
}

export function useAccountCues(session: SupportSession, exercises: Exercise[], activeExerciseIds: string[]) {
  const [records, setRecords] = useState(new Map<string, Row>());
  const live = useRef(records);
  const loading = useRef(new Map<string, Promise<CuePreferences | null>>());
  const [issue, setIssue] = useState<Problem>();
  const saving = useRef(false);
  const pendingRetry = useRef<Problem['retry']>(undefined);
  const active = useMemo(() => new Set(activeExerciseIds), [activeExerciseIds]);
  const { byId, hold } = useExerciseCatalog(session, exercises, active);

  const publish = useCallback((id: string, row: Row) => {
    live.current = new Map(live.current).set(id, row);
    setRecords(live.current);
  }, []);

  const read = useCallback(function load(id: string): Promise<CuePreferences | null> {
    if (!session.current()) return Promise.resolve(null);
    const pending = loading.current.get(id);
    if (pending) return pending;
    const before = live.current.get(id);
    const request = session.resources.cues(id).then(value => {
      if (!session.current() || live.current.get(id) !== before) return null;
      const prefs = checked(id, value);
      publish(id, { prefs });
      return prefs;
    }).catch(error => {
      if (!session.current() || live.current.get(id) !== before) return null;
      session.handleAuth(error);
      const problem: Problem = {
        message: 'Form couldn’t load all your cue preferences.', label: 'Reload cues',
        retry() { if (live.current.get(id)?.problem === problem) void load(id); },
      };
      publish(id, { prefs: before?.prefs, problem });
      return null;
    }).finally(() => { loading.current.delete(id); });
    loading.current.set(id, request);
    return request;
  }, [publish, session]);

  useEffect(() => {
    for (const id of active) {
      if (byId.has(id) && !live.current.has(id)) void read(id);
    }
  }, [active, byId, read]);

  const { catalog, primary } = useMemo(() => {
    const primary: Record<string, string> = Object.create(null);
    const catalog = [...byId.values()].map(exercise => {
      const prefs = records.get(exercise.id)?.prefs;
      const guide = guideFor(exercise, prefs);
      // An empty selection suppresses the workout's written-step fallback, including while preferences load.
      if (active.has(exercise.id) && !prefs) guide.cues = [];
      if (prefs || active.has(exercise.id)) primary[exercise.id] = guide.cues[0] ?? '';
      return guide;
    });
    return { catalog, primary };
  }, [active, byId, records]);

  function report(message: string) {
    const problem: Problem = { message, dismiss() {
      if (session.current()) setIssue(previous => previous === problem ? undefined : previous);
    } };
    setIssue(problem);
  }

  async function save(base: CuePreferences, fields: Fields, retry = false) {
    saving.current = true;
    pendingRetry.current = undefined;
    setIssue(undefined);
    try {
      const prefs = checked(base.exerciseId, await session.resources.saveCues(base, fields));
      if (!session.current()) return;
      if (prefs.revision !== base.revision + 1 || prefs.order[0] !== fields.order[0]) {
        throw new ApiError(502, 'invalid_response', 'Form couldn’t confirm the pinned cue.', true);
      }
      publish(base.exerciseId, { prefs });
    } catch (error) {
      if (!session.current()) return;
      session.handleAuth(error);
      if (error instanceof ApiError && error.code === 'stale_revision') {
        // PATCH uses the captured revision. A lost success can surface as stale on retry.
        const latest = await read(base.exerciseId);
        if (latest && session.current() && (!retry || latest.order[0] !== fields.order[0])) report(COPY.stale);
      } else if (retry || uncertainWrite(error)) {
        const resume = () => {
          if (session.current() && pendingRetry.current === resume && !saving.current) void save(base, fields, true);
        };
        pendingRetry.current = resume;
        setIssue({ message: 'Form couldn’t confirm the pinned cue. Retry the same choice.', label: 'Retry pin', retry: resume });
      } else report(errorCopy(error));
    } finally {
      saving.current = false;
    }
  }

  async function pin(id: string, text: string) {
    const exercise = byId.get(id);
    if (!session.current() || !exercise || saving.current || pendingRetry.current) return;
    saving.current = true;
    setIssue(undefined);
    const record = live.current.get(id);
    const base = record?.prefs && !record.problem ? record.prefs : await read(id);
    saving.current = false;
    if (!session.current() || !base) return;
    const { cues, optional } = details(exercise, base);
    const matches = cues.filter(cue => cue.text === text);
    if (matches.length !== 1) {
      report('Choose a current, optional cue for this exercise.');
      return;
    }
    const selected = matches[0].id;
    if (base.order[0] === selected) return;
    const mutable = (keys: string[]) => [...new Set(keys)].filter(key => optional.has(key));
    const order = mutable([selected, ...base.order, ...base.kept]);
    await save(base, {
      order, kept: [...order], rejected: mutable(base.rejected), replacementRequested: mutable(base.replacementRequested),
    });
  }

  const loadIssue = [...records].find(([id, row]) => row.problem && byId.has(id))?.[1].problem;
  const unresolved = [...active].filter(id => !records.get(id)?.prefs);
  const failed = unresolved.map(id => records.get(id)?.problem).find(problem => !!problem);
  const recordingHold = hold ?? (failed
    ? { ...failed, message: 'Form couldn’t verify the required cues. Reload them before logging sets.' }
    : unresolved.length ? { message: 'Checking required cues before you can log sets.' } : undefined);
  return { catalog, primary, pin, recordingHold, issue: issue ?? loadIssue };
}
