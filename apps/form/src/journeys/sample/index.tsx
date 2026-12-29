import React, { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { guides } from '../catalog';
import { civil } from '../dates';
import type { Direction, Draft, JourneyPort, Problem, Routine, Session } from '../port';
import { calendar } from './calendar';
import { createJournal, decode, encode, journalKey, validEntry, weightRange, type Journal, type Scenario } from './journal';
import { routineFor } from './routine';
import { seeded, type ScreenName } from '../preview';

export type Recovery = {
  loading: boolean; retry(): void; reset(): void; temporary(): void;
};
type Props = {
  variant: Direction; scenario: Scenario; /** Opens a review link on a temporary copy. */ screen?: ScreenName;
  render(port: JourneyPort, temporary: boolean): ReactNode;
  recover(state: Recovery): ReactNode;
};

function useToday() {
  const [today, setToday] = useState(() => civil());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function reconcile() {
      clearTimeout(timer);
      setToday(civil());
      const tomorrow = new Date();
      tomorrow.setHours(24, 0, 0, 25);
      timer = setTimeout(reconcile, Math.max(1000, tomorrow.getTime() - Date.now()));
    }
    reconcile();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') reconcile(); });
    return () => { clearTimeout(timer); listener.remove(); };
  }, []);
  return today;
}

function newRun(routine: Routine): Session {
  const now = new Date();
  return { id: 'run-' + now.valueOf(), startedAt: now.toISOString(), routine, sets: [], completedAt: null };
}

export function SampleHome(props: Props) {
  return <Profile key={journalKey(props.variant, props.scenario)} {...props} />;
}

function Profile({ variant, scenario, screen, render, recover }: Props) {
  const key = journalKey(variant, scenario);
  const today = useToday();
  const [journal, setJournal] = useState<Journal | null>(null);
  const [loading, setLoading] = useState(true);
  const [read, setRead] = useState(0);
  const [problem, setProblem] = useState<Problem>();
  const [busy, setBusy] = useState(false);
  const [temporary, setTemporary] = useState(!!screen);
  const [show, setShow] = useState(false);
  const [receipt, setReceipt] = useState<Session | null>(null);
  const [epoch, setEpoch] = useState(0);
  const current = useRef<Journal | null>(null);
  const writing = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    let go = true;
    if (screen) {
      const base = createJournal('week');
      const first = seeded(screen, base, routineFor(base.setup, base.prefs.restSeconds, base.history, civil()));
      current.current = first.journal;
      setJournal(first.journal);
      setShow(!!first.journal.open);
      setReceipt(first.receipt);
      setLoading(false);
      return () => { alive.current = false; };
    }
    setLoading(true);
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(key);
        if (!go) return;
        const stored = raw === null ? createJournal(scenario) : decode(raw, key);
        current.current = stored;
        setJournal(stored);
      } catch {
        if (go) setJournal(null);
      } finally {
        if (go) setLoading(false);
      }
    })();
    return () => { go = false; alive.current = false; };
  }, [key, read, scenario, screen]);

  const schedule = useMemo(() => journal && calendar(journal.setup, journal.history, journal.changes, today, journal.times),
    [journal?.setup, journal?.history, journal?.changes, journal?.times, today]);

  if (!journal || !schedule) {
    return recover({ loading,
      retry() { if (!writing.current) setRead(n => n + 1); },
      reset() {
        if (writing.current || loading) return;
        writing.current = true;
        setLoading(true);
        void AsyncStorage.removeItem(key).then(() => { if (alive.current) setRead(n => n + 1); })
          .catch(() => { if (alive.current) setLoading(false); }).finally(() => { writing.current = false; });
      },
      temporary() {
        if (writing.current || loading) return;
        setTemporary(true);
        current.current = createJournal(scenario);
        setJournal(current.current);
      },
    });
  }

  const state = journal;
  const plan = state.open?.routine ?? (state.adjusted?.date === today ? state.adjusted.plan : routineFor(state.setup, state.prefs.restSeconds, state.history, today));
  const safe = () => alive.current && !writing.current && state === current.current;
  const dismiss = () => setProblem(undefined);
  const issue = (message: string) => setProblem({ message, dismiss });

  // One current snapshot at a time. A late render cannot overwrite a newer workout.
  function commit(next: Journal, after?: () => void) {
    if (!safe()) return;
    writing.current = true;
    setBusy(true);
    dismiss();
    void (async () => {
      try {
        if (!temporary) await AsyncStorage.setItem(key, encode(next, key));
        if (!alive.current) return;
        current.current = next;
        setJournal(next);
        after?.();
      } catch {
        if (alive.current) setProblem({ message: 'This device couldn’t save that change.', dismiss, retry: () => commit(next, after) });
      } finally {
        writing.current = false;
        if (alive.current) setBusy(false);
      }
    })();
  }

  function save(draft: Draft) {
    const session = state.open;
    if (!safe() || !show || !session) return;
    if (!validEntry(session.routine, draft)) return issue('Check the weight and reps before logging this set.');
    const slot = session.sets.find(s => s.key === draft.key && s.number === draft.number);
    if (slot?.id !== draft.id) return issue('This set has changed. Open the set list to review it.');
    const row = { id: slot?.id ?? 'set-' + Date.now(), key: draft.key, number: draft.number, kg: draft.kg, reps: draft.reps };
    const sets = slot ? session.sets.map(s => s.id === slot.id ? row : s) : [...session.sets, row];
    commit({ ...state, open: { ...session, sets } });
  }

  const port: JourneyPort = {
    variant, name: scenario === 'week' || screen ? 'Sam' : '',
    sample: {
      setup: state.setup, firstVisit: state.firstVisit,
      configure(setup, startNow = false) {
        if (state.open) return issue('Finish or resume the current workout before changing plans.');
        if (!setup.days.length) return issue('Choose at least one day.');
        const open = startNow ? newRun(routineFor(setup, state.prefs.restSeconds, state.history, today)) : null;
        commit({ ...state, setup, firstVisit: false, adjusted: null, open, prefs: { ...state.prefs, unit: setup.unit },
          ...(state.setup.days.join() === setup.days.join() ? {} : { changes: [], times: {} }) },
        () => { setShow(startNow); setReceipt(null); });
      },
      changeToday(next) {
        if (state.open) return issue('Your current workout keeps its original movements.');
        commit({ ...state, adjusted: { date: today, plan: next } });
      },
      undoToday: !state.open && state.adjusted?.date === today ? () => commit({ ...state, adjusted: null }) : undefined,
      discardEmpty: show && state.open && !state.open.sets.length
        ? () => commit({ ...state, open: null }, () => setShow(false)) : undefined,
      reset() {
        commit(createJournal(scenario), () => { setShow(false); setReceipt(null); setEpoch(v => v + 1); });
      },
    },
    prefs: state.prefs,
    updatePrefs(patch) {
      const prefs = { ...state.prefs, ...patch };
      commit({ ...state, prefs, setup: { ...state.setup, unit: prefs.unit } });
    },
    primary: state.pins,
    pin(id, cue) {
      const guide = Object.values(guides).find(g => g.id === id);
      if (!guide?.cues.includes(cue)) return;
      commit({ ...state, pins: { ...state.pins, [id]: cue } });
    },
    catalog: Object.values(guides),
    plans: [plan], plan, selectPlan() { /* One local routine. */ },
    schedule: {
      value: schedule, busy, times: true,
      change(change, time) {
        if (!schedule.days.some(d => d.date === change.fromDate && d.status === 'planned')) return issue('Choose a planned day to move.');
        if (change.kind === 'move') {
          const to = schedule.days.find(d => d.date === change.toDate);
          if (to?.status === 'done' || change.toDate === change.fromDate) return issue('Choose another day.');
          if (to?.status === 'planned' && !change.onConflict) return issue('That day has a workout. Choose how to make room.');
        }
        const at = new Date();
        const row = { ...change, id: 'change-' + at.valueOf(), createdAt: at.toISOString() };
        const timed = change.kind === 'move' && time && time.kind !== 'any';
        commit({ ...state, changes: [...state.changes, row], ...(timed ? { times: { ...state.times, [row.id]: time } } : {}) });
      },
      undo: state.changes.length ? () => {
        const last = state.changes[state.changes.length - 1];
        const times = Object.fromEntries(Object.entries(state.times ?? {}).filter(([id]) => id !== last.id));
        commit({ ...state, changes: state.changes.slice(0, -1), times });
      } : undefined,
    },
    body: {
      entries: state.weights ?? [],
      log(kg) {
        if (!Number.isFinite(kg) || kg < weightRange.min || kg > weightRange.max) return issue('Enter a body weight between 20 and 400 kg.');
        const rest = (state.weights ?? []).filter(row => row.date !== today);
        commit({ ...state, weights: [...rest, { date: today, kg }].sort((a, b) => a.date.localeCompare(b.date)) });
      },
    },
    history: state.history, historyLoading: false,
    paused: show ? null : state.open, active: show ? state.open : null,
    receipt, clearReceipt() { if (safe()) setReceipt(null); },
    busy, locked: busy, problem, save,
    start() {
      if (state.open || state.firstVisit) return;
      commit({ ...state, open: newRun(plan) }, () => { setShow(true); setReceipt(null); });
    },
    resume() { if (state.open && safe()) setShow(true); },
    leave() { if (safe()) setShow(false); },
    remove(id) {
      if (show && state.open?.sets.some(s => s.id === id)) {
        commit({ ...state, open: { ...state.open, sets: state.open.sets.filter(s => s.id !== id) } });
      }
    },
    finish() {
      if (!state.open || !show) return;
      if (!state.open.sets.length) return issue('Log a set before finishing. You can also leave and come back.');
      const done = { ...state.open, completedAt: new Date().toISOString() };
      commit({ ...state, adjusted: null, open: null, history: [done, ...state.history] }, () => {
        setShow(false); setReceipt(done);
      });
    },
  };
  return <React.Fragment key={epoch}>{render(port, temporary)}</React.Fragment>;
}
