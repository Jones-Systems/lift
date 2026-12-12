import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError, commandKey } from '../../../api/client';
import type { StoredPlan, StoredWorkoutSession } from '../../../api/domain';
import type { SourceTrainingResources } from '../../../api/sourceTrainingResources';
import { decodePlan } from '../../../api/trainingCodec';
import type { HomeSlotContext } from '../../../features/contract';
import { trainingErrorCopy } from '../../../features/training/copy';
import { toServerError } from '../../../features/training/model';
import type { Direction, JourneyPort, Problem } from '../../port';
import { useReflection, type ReflectionControls } from '../reflection';
import { useAccountSupport } from '../support';
import { controls } from './actions';
import { useHistory } from './history';
import { presentation, type LiveSession } from './presentation';
import { isSource, LegacyQueue, SourceQueue, type Queue } from './queue';

type Props = { ctx: HomeSlotContext; variant: Direction; render(port: JourneyPort, feedback: ReflectionControls): ReactNode };
type Start = { plan: StoredPlan; key: string };
type View =
  | { kind: 'home'; error?: string; resumeId?: string }
  | { kind: 'pending' }
  | { kind: 'unknown'; start: Start }
  | { kind: 'active'; initial: StoredWorkoutSession; source: SourceTrainingResources }
  | { kind: 'receipt'; session: LiveSession };

function freeze(value: object) {
  for (const child of Object.values(value)) if (child && typeof child === 'object') freeze(child);
  Object.freeze(value);
}

export function LiveHome(props: Props) {
  const { account, sessionGeneration, resources } = props.ctx;
  const bound = useRef({ resources, generation: 0 });
  if (bound.current.resources !== resources) bound.current = { resources, generation: bound.current.generation + 1 };
  return <AccountHome key={JSON.stringify([account.accountId, sessionGeneration, bound.current.generation])} {...props} />;
}

function AccountHome({ ctx, variant, render }: Props) {
  const latest = useRef(ctx);
  latest.current = ctx;
  const mounted = useRef(true);
  const original = useRef(ctx.isCurrentSession);
  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const current = useCallback(() => mounted.current && original.current() &&
    (latest.current.isCurrentSession === original.current || latest.current.isCurrentSession()), []);
  const unauthorized = useCallback(() => { if (current()) void latest.current.reload(); }, [current]);
  const acquisition = useRef<Promise<SourceTrainingResources> | null>(null);
  const source = useCallback(() => {
    acquisition.current ??= ctx.resources.sourceTraining().catch(error => {
      acquisition.current = null;
      throw error;
    });
    return acquisition.current;
  }, [ctx.resources]);
  const history = useHistory(source, current, unauthorized);
  const [view, setView] = useState<View>({ kind: 'home' });
  const live = useRef(view);
  const [queue, setQueue] = useState<Queue | null>(null);
  const published = useRef<Queue | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [recent, setRecent] = useState<string>();
  const publish = useCallback((next: Queue) => {
    const owner = live.current;
    if (!current() || owner.kind !== 'active' || owner.initial.id !== next.workout.session.id) return;
    published.current = next;
    setQueue(next);
  }, [current]);
  const show = useCallback((next: View) => {
    live.current = next;
    published.current = null;
    setQueue(null);
    setInvalid(false);
    setView(next);
  }, []);

  const saved = useMemo(() => ctx.storedPlans.filter(plan => !plan.archived), [ctx.storedPlans]);
  const active = view.kind === 'active' ? queue?.workout.session ?? view.initial : null;
  const activeIds = useMemo(() => active?.occurrences.map(row => row.exerciseId) ?? [], [active?.occurrences]);
  const feedback = useReflection(ctx);
  const { issue, recordingHold, ...support } = useAccountSupport(ctx, activeIds);
  const calendar = support.schedule?.value;
  const today = calendar?.days.find(day => day.date === calendar.today && day.status === 'planned');
  const chosen = saved.find(plan => plan.id === selected) ?? saved.find(plan => plan.id === today?.planId) ?? saved[0];
  const plan = view.kind === 'unknown' ? view.start.plan : chosen;
  const unfinished = useMemo(() => history.items.filter(row => row.status === 'active'), [history.items]);
  const choice = saved.find(item => item.id === selected);
  // An explicit choice can open another plan without deleting or completing
  // an empty session. A workout just left takes priority until the next choice.
  const paused = unfinished.find(row => row.id === recent) ??
    (choice ? unfinished.find(row => row.planId === choice.id) : unfinished[0]);
  const visible = useRef({ variant, plan, paused, unfinished, catalog: support.catalog });
  visible.current = { variant, plan, paused, unfinished, catalog: support.catalog };
  const here = () => current() && live.current === view && visible.current.variant === variant;
  const choose = useCallback((id: string) => {
    if (!current() || live.current.kind !== 'home' || !latest.current.storedPlans.some(p => !p.archived && p.id === id)) return false;
    setRecent(undefined);
    setSelected(id);
    show({ kind: 'home' });
    return true;
  }, [current, show]);
  useEffect(() => {
    const register = ctx.registerSourceTraining;
    if (!register || !current()) return;
    let registered = true;
    const unregister = register(candidate => {
      if (!registered || !current() || latest.current.registerSourceTraining !== register) return false;
      try {
        const exact = decodePlan(candidate);
        const match = latest.current.storedPlans.find(p => p.id === exact.id);
        return 'schema' in exact && !exact.archived && !!match &&
          JSON.stringify(exact) === JSON.stringify(decodePlan(match)) && choose(exact.id);
      } catch { return false; }
    });
    return () => { registered = false; unregister(); };
  }, [ctx.registerSourceTraining, choose, current]);

  const complete = (session: LiveSession) => {
    setRecent(undefined);
    setSelected(undefined);
    show({ kind: 'receipt', session });
    history.remember(session);
  };
  async function open(intent: Start | string, retry = false) {
    if (!here() || (retry ? view.kind !== 'unknown' : view.kind !== 'home')) return;
    const pending: View = { kind: 'pending' };
    show(pending);
    let dispatched = false;
    let readId = typeof intent === 'string' ? intent : undefined;
    let replay: StoredWorkoutSession | undefined;
    try {
      const api = await source();
      if (!current() || live.current !== pending) return;
      let session: StoredWorkoutSession;
      if (typeof intent === 'string') session = await api.workout(intent);
      else {
        dispatched = true;
        session = await api.startWorkout(intent.plan, intent.key);
        if (!current() || live.current !== pending) return;
        // A replay can return the original start snapshot after the session has already finished.
        if (retry && session.status === 'active') {
          replay = session;
          readId = session.id;
          session = await api.workout(readId);
        }
      }
      if (!current() || live.current !== pending) return;
      if (readId && session.id !== readId) throw new Error('Workout changed.');
      if (session.status === 'completed') complete(session);
      else show({ kind: 'active', initial: session, source: api });
    } catch (error) {
      if (!current() || live.current !== pending) return;
      const failure = toServerError(error);
      if (failure.status === 401) unauthorized();
      if (typeof intent !== 'string' && !readId && (retry || (dispatched &&
        (!(error instanceof ApiError) || error.effectUnknown || error.originalEffectUnknown)))) {
        show({ kind: 'unknown', start: intent });
      } else {
        show({ kind: 'home', error: trainingErrorCopy(failure, !readId), resumeId: readId });
        if (replay) history.remember(replay);
        if (failure.code === 'stale_revision' || failure.code === 'plan_archived') void latest.current.reload();
      }
    }
  }
  const start = () => {
    if (!here() || view.kind !== 'home' || !plan || visible.current.plan !== plan) return;
    try {
      const captured = decodePlan(plan);
      if (captured.archived) return;
      freeze(captured);
      void open({ plan: captured, key: commandKey() });
    } catch { show({ kind: 'home', error: 'This plan could not be verified. Refresh your plans.' }); }
  };

  // Consume the published snapshot synchronously. A second tap, or a retained callback from a
  // previous render, cannot leave, edit or finish between enqueue and React's next commit.
  const actionable = () => here() && !!queue && published.current === queue;
  const canRecord = () => !recordingHold && visible.current.catalog === support.catalog;
  const actions = queue && controls(queue, canRecord, () => {
    if (!actionable()) return false;
    published.current = null;
    setInvalid(false);
    return true;
  }, () => {
    show({ kind: 'home' });
    setRecent(queue.workout.session.id);
    history.remember(queue.workout.session);
  }, () => { if (actionable()) setInvalid(true); });
  let problem: Problem | undefined;
  if (view.kind === 'unknown') {
    problem = { message: 'Form couldn’t confirm the start. Retry to open the same workout.',
      label: 'Retry start', retry: () => void open(view.start, true) };
  } else if (view.kind === 'home' && view.error) {
    const id = view.resumeId;
    problem = { message: view.error, dismiss: () => { if (here()) show({ kind: 'home' }); },
      ...(id ? { label: 'Retry resume', retry: () => void open(id) } : {}) };
  } else if (invalid) {
    problem = { message: 'Check the movement, reps and load before saving.', dismiss: () => { if (here()) setInvalid(false); } };
  }
  const map = useMemo(() => presentation(support.catalog, support.prefs.restSeconds), [support.catalog, support.prefs.restSeconds]);
  const plans = useMemo(() => saved.map(map.plan), [saved, map]);
  const completed = useMemo(() => history.items.filter(s => s.status === 'completed')
    .sort((a, b) => Date.parse(b.completedAt!) - Date.parse(a.completedAt!)).map(row => map.session(row)), [history.items, map]);
  const pending = view.kind === 'pending' || (view.kind === 'active' && !queue);
  const link = (fn: () => void) => () => { if (here()) fn(); };
  const port: JourneyPort = {
    ...support, variant, name: ctx.account.profile.name,
    account: {
      unfinished: {
        sessions: unfinished.map(item => map.session(item)),
        resume(id) {
          if (here() && view.kind === 'home' && visible.current.unfinished === unfinished &&
              unfinished.some(item => item.id === id)) void open(id);
        },
      },
      settings: link(ctx.openSettings), plans: link(ctx.openPlans), profile: link(ctx.openAccount),
      cues: id => { if (here()) ctx.openCues(id, active ? 'Workout' : 'Today'); },
      body: ctx.openBody && link(ctx.openBody), community: ctx.openCommunity && link(ctx.openCommunity),
      activity: ctx.openActivity && link(ctx.openActivity),
      createFirst: ctx.openContextConfirmation && link(ctx.openContextConfirmation),
    },
    plans, plan: plan ? map.plan(plan) : null,
    selectPlan: id => { if (here()) choose(id); },
    history: completed, historyLoading: history.loading, moreHistory: history.more,
    refresh: actions?.refresh ?? link(() => { void history.load(); void ctx.reload(); }),
    paused: !active && paused ? map.session(paused) : null,
    active: active ? map.session(active, !recordingHold) : null,
    receipt: view.kind === 'receipt' ? map.session(view.session) : null,
    clearReceipt: () => { if (here() && view.kind === 'receipt') show({ kind: 'home' }); },
    busy: actions?.busy ?? pending, locked: actions?.locked ?? (pending || view.kind === 'unknown'),
    problem: actions?.problem ?? recordingHold ?? problem ?? issue ?? history.problem,
    start, resume: () => { if (paused && visible.current.paused?.id === paused.id) void open(paused.id); },
    leave: () => actions?.leave(), save: draft => actions?.save(draft),
    remove: id => actions?.remove(id), finish: () => actions?.finish(),
  };
  const callbacks = {
    isCurrent: () => current() && live.current === view, publish, onUnauthenticated: unauthorized,
    onCompleted: (done: LiveSession) => {
      if (current() && live.current === view && view.kind === 'active'
        && done.id === view.initial.id && done.status === 'completed') complete(done);
    },
  };
  return <>
    {view.kind === 'active' && (isSource(view.initial)
      ? <SourceQueue key={view.initial.id} {...callbacks} initial={view.initial} resources={view.source} />
      : <LegacyQueue key={view.initial.id} {...callbacks} initial={view.initial} resources={ctx.resources} />)}
    {render(port, feedback)}
  </>;
}
