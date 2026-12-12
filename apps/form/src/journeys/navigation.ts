import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, useWindowDimensions } from 'react-native';
import { haptic } from '../features/shared/motion';
import { useReduceMotion } from '../features/shared/motionProvider';
import { makeWeek } from './dates';
import type { Journey, Page, Route, Tab } from './model';
import type { JourneyPort, Setup } from './port';
import { initialSetup, routineFor } from './sample/routine';
import { useTraining } from './training';
import { useWorkoutVoice } from './shared/speech';

const tabs = new Set<Page>(['today', 'plan', 'progress', 'library', 'coach']);
const sessionPages = new Set<Page>(['workout', 'sets', 'finish']);
type Navigation = { owner: string; routes: Route[]; transition: 'next' | 'back' | 'tab' };

/** Route changes never own or replace an in-flight data operation. */
export function useJourney(data: JourneyPort, compare?: () => void) {
  const { receipt, active, paused, sample, locked } = data;
  const ready = !!sample?.firstVisit;
  const owner = receipt ? 'done/' + receipt.id : active ? 'training/' + active.id : ready ? 'setup' : 'tabs';
  const root: Route = { page: receipt ? 'receipt' : active ? 'workout' : ready ? 'setup' : 'today' };
  const [nav, setNav] = useState<Navigation>(() => ({ owner, routes: [root], transition: 'tab' }));
  const [message, announce] = useState('');
  const clear = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const notify = useCallback((text: string) => {
    clearTimeout(clear.current);
    announce(text);
    clear.current = setTimeout(() => announce(''), 3400);
    AccessibilityInfo.announceForAccessibility?.(text);
  }, []);
  useEffect(() => () => clearTimeout(clear.current), []);

  const system = useReduceMotion();
  const quiet = data.prefs.reducedMotion || system;
  const { fontScale } = useWindowDimensions();
  const large = data.prefs.largeText || fontScale > 1.2;
  const [setup, draft] = useState<Setup>(() => sample?.setup ?? initialSetup);
  const [receiving, submitted] = useState<Setup | null>(null);
  const today = data.schedule?.value?.today;
  const preview = useMemo(() => routineFor(setup, data.prefs.restSeconds, data.history, today),
    [setup, data.prefs.restSeconds, data.history, today]);
  const run = useTraining(data, notify);
  const routes = nav.owner === owner ? nav.routes : [root];
  const route = routes[routes.length - 1];
  const tab = (tabs.has(routes[0].page) ? routes[0].page : 'today') as Tab;
  const week = useMemo(() => makeWeek(data), [data.history, data.receipt, data.schedule?.value, data.sample?.setup.days]);
  const activeId = active?.id;
  const [requestBlock, request] = useState(false);
  const [reminder, setReminder] = useState<{ id: string; endsAt: number }>();
  useEffect(() => {
    if (!activeId) {
      setReminder(undefined);
      if (data.problem && !locked) request(false);
      return;
    }
    if (requestBlock || (sample && active?.routine.minutes === 5)) {
      const started = sample && active?.startedAt ? Date.parse(active.startedAt) : Date.now();
      setReminder({ id: activeId, endsAt: started + 5 * 60_000 });
    }
    request(false);
  }, [activeId]);
  useEffect(() => {
    if (requestBlock && !activeId && !locked && data.problem) request(false);
  }, [activeId, requestBlock, locked, data.problem]);
  const finishId = receipt?.id;
  const lastReceipt = useRef(finishId);

  useLayoutEffect(() => {
    if (nav.owner !== owner) {
      if (finishId && finishId !== lastReceipt.current) haptic('success');
      lastReceipt.current = finishId;
      setNav({ owner, routes: [root], transition: 'next' });
    }
  }, [nav.owner, owner, finishId]);

  useLayoutEffect(() => {
    if (!receiving || data.busy) return;
    if (!data.problem && sample?.setup === receiving) {
      submitted(null);
      if (!activeId && !sample.firstVisit) setNav({ owner, routes: [{ page: 'today' }], transition: 'tab' });
    }
  }, [receiving, data.busy, data.problem, sample?.setup, activeId, owner]);

  function replace(next: Route[], transition: Navigation['transition']) {
    setNav({ owner, routes: next, transition });
  }
  function leave() {
    if (locked) { notify('Wait for Form to confirm your changes.'); return; }
    data.leave();
  }
  function home() {
    if (active) { leave(); return; }
    if (receipt) { data.clearReceipt(); return; }
    replace([root], 'tab');
  }
  function back() {
    if (routes.length > 1) { replace(routes.slice(0, -1), 'back'); return; }
    if (active) leave();
    else if (receipt) data.clearReceipt();
    else if (ready && !locked) compare?.();
    else if (route.page !== 'today') home();
  }
  function go(page: Page, options: Omit<Route, 'page'> = {}) {
    if (sessionPages.has(page) && !active) return;
    if (page === 'setup' && !sample) { data.account?.settings(); return; }
    if (page === 'setup' && !options.date && sample) draft(sample.setup);
    const target: Route = { page, ...options };
    const prior = routes.findIndex(r => r.page === page && (page !== 'setup' || r.date === target.date));
    if (prior >= 0) {
      replace([...routes.slice(0, prior), target], 'back');
    } else {
      replace([...routes, target], 'next');
    }
  }
  function select(next: Tab) {
    if (active || receipt || ready) return;
    replace([{ page: next }], 'tab');
  }
  const j: Journey = {
    variant: data.variant, data, route, tab, week, quiet, large, run,
    setup, preview, setSetup: patch => draft(value => ({ ...value, ...patch })),
    acceptSetup(startNow) {
      if (!sample || locked || active || paused || !setup.days.length) return;
      submitted(setup);
      sample.configure(setup, startNow);
    },
    begin() {
      if (locked || data.historyLoading) return;
      if (active) { go('workout'); return; }
      if (paused) data.resume();
      else if (data.plan) data.start();
      else if (sample) go('setup');
      else data.account?.plans();
    },
    beginBlock: data.account && !paused && !active && data.plan ? () => {
      if (locked || data.historyLoading) return;
      request(true);
      data.start();
    } : undefined,
    block: reminder && reminder.id === activeId
      ? { endsAt: reminder.endsAt, dismiss: () => setReminder(undefined) } : undefined,
    go, back, select, home, leave, notify, compare: compare && !locked ? compare : undefined,
  };
  useWorkoutVoice(j);
  const current = useRef(j);
  current.current = j;
  useEffect(() => {
    const observer = BackHandler.addEventListener('hardwareBackPress', () => {
      const value = current.current;
      if (value.route.page === 'today') return false;
      value.back();
      return true;
    });
    return () => observer.remove();
  }, []);
  const editor = routes.find(r => r.page === 'shorten' || r.page === 'adjust');
  return { j, message, transition: nav.transition, nested: routes.length > 1, editor };
}
