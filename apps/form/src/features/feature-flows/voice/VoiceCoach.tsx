// Voice coaching. The coach sits in one spot on every page: the right-hand end of the row above the tab bar.
// Tap it and talk, or type; the page itself changes in front of you, and Put back stays beside the change. There is no
// conversation screen: the coach's sheet rises over the bottom and the thing being changed is always in view.
// `placement="bar"` is the alternative: the same coach standing in the middle of the tab bar.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../shared/motionProvider';
import { GradientFill, useFlowEnv } from '../kit';
import { AppBar } from './AppBar';
import { CoachButton } from './CoachButton';
import { CoachSheet, OnSheet, TalkField } from './CoachPanel';
import { StageContext, type Change, type PageProps, type StageApi } from './contract';
import { clock, currentSet, PAUSE_LINE, PAUSE_OPENERS, sampleApp, setTotals, targets, type AppState, type PageId, type TargetId } from './model';
import { PlanPage, PlanSeat } from './pages/PlanPage';
import { useHistoryOpen } from './pages/progressModel';
import { ProgressPage, ProgressSeat } from './pages/ProgressPage';
import { TodayPage, TodaySeat } from './pages/TodayPage';
import { WorkoutPage, WorkoutSeat } from './pages/WorkoutPage';
import { hold } from './pages/workoutRest';
import { Places } from './Places';
import { voice } from './tokens';
import { Backdrop, ChangeLine, Credit, Say } from './ui';
import { useCoach, type Coach, type Opening, type Phase } from './useCoach';

export const VOICE_STATES = [
  { id: 'workout', label: 'Mid-workout' },
  { id: 'watch', label: 'Watch it happen' },
  { id: 'listening', label: 'Listening' },
  { id: 'thinking', label: 'Thinking' },
  { id: 'doing', label: 'Doing' },
  { id: 'done', label: 'Done' },
  { id: 'choices', label: 'A couple of choices' },
  { id: 'today', label: 'Today' },
  { id: 'plan', label: 'Plan' },
  { id: 'progress', label: 'Progress' },
  { id: 'pause', label: 'Pause and ask' },
  { id: 'typed', label: 'Typing' },
  { id: 'denied', label: 'Mic off' },
  { id: 'offline', label: 'Offline' },
  { id: 'places', label: 'Two places' },
  { id: 'bar', label: 'In the tab bar' },
] as const;
export type VoiceState = (typeof VOICE_STATES)[number]['id'];
export type Placement = 'corner' | 'bar';

type Scene = Readonly<{ page: PageId; active: boolean; opening: Opening; placement?: Placement; paused?: boolean }>;
const atRest: Opening = { phase: 'rest' };
const scene = (page: PageId, opening: Opening = atRest, active = page === 'workout', placement: Placement = 'corner'): Scene => ({ page, active, opening, placement });
const SCENES: Readonly<Record<Exclude<VoiceState, 'places'>, Scene>> = {
  workout: scene('workout'),
  watch: scene('workout', { phase: 'rest', plays: true }),
  listening: scene('workout', { phase: 'listening', intent: 'swap-sets' }),
  thinking: scene('workout', { phase: 'thinking', intent: 'swap-sets' }),
  doing: scene('workout', { phase: 'doing', intent: 'swap-sets' }),
  done: scene('workout', { phase: 'done', intent: 'swap-sets' }),
  choices: scene('workout', { phase: 'answer', intent: 'tired' }),
  today: scene('today'),
  plan: scene('plan'),
  progress: scene('progress'),
  pause: { ...scene('workout', { phase: 'ready', line: PAUSE_LINE, openers: PAUSE_OPENERS }), paused: true },
  typed: scene('today', { phase: 'ready', draft: 'I only have 20 minutes' }),
  denied: scene('workout', { phase: 'ready', mic: 'off' }),
  offline: scene('workout', { phase: 'offline', intent: 'swap-sets' }),
  bar: scene('workout', atRest, true, 'bar'),
};

const PAGES: Record<PageId, { Page: (props: PageProps) => React.ReactNode; Seat: (props: PageProps) => React.ReactNode }> = {
  today: { Page: TodayPage, Seat: TodaySeat },
  plan: { Page: PlanPage, Seat: PlanSeat },
  workout: { Page: WorkoutPage, Seat: WorkoutSeat },
  progress: { Page: ProgressPage, Seat: ProgressSeat },
};

const PHASE_SCREEN: Partial<Record<Phase, string>> = {
  ready: 'Ask', listening: 'Listening', thinking: 'Thinking', doing: 'Doing', done: 'Done', answer: 'Answer', undone: 'Put back', offline: 'Offline',
};
const PAGE_SCREEN: Record<PageId, string> = { workout: 'Mid-workout', today: 'Today', plan: 'Plan', progress: 'Progress' };

/** Tells a surrounding preview frame which screen is showing. Does nothing outside a frame. */
function useScreenReport(screen: string | null) {
  useEffect(() => {
    if (screen === null || Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
    window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen]);
}

export function VoiceCoach({ state }: { state: VoiceState }) {
  const [tried, setTried] = useState<Placement | null>(null);
  useScreenReport(state === 'places' && !tried ? 'Two places' : null);
  if (state === 'places' && !tried) return <Places onTry={setTried} />;
  const chosen = state === 'places' ? scene('workout', atRest, true, tried ?? 'corner') : SCENES[state];
  return <CoachedApp key={`${state}:${tried ?? ''}`} scene={chosen} report />;
}

/** The app with the coach on it. `still` draws it as a picture: no reports and no openings of its own. */
export function CoachedApp({ scene: { page, active, opening, placement = 'corner', paused }, report }: { scene: Scene; report?: boolean }) {
  const [app, setApp] = useState<AppState>(() => sampleApp(page, active));
  const { gutter, height, compact, large } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const coach = useCoach(app, setApp, opening);
  const { phase, isOpen } = coach;
  const beat = phase === 'listening' ? coach.heard : 0;
  const bar = placement === 'bar';
  const short = height < voice.shortScreen;
  const history = useHistoryOpen() && app.page === 'progress';
  useScreenReport(report ? PHASE_SCREEN[phase] ?? (history ? 'History' : PAGE_SCREEN[app.page]) : null);

  const update = useCallback((edit: (now: AppState) => AppState) => setApp(edit), []);
  const go = useCallback((next: PageId) => { coach.close('stay'); setApp((now) => ({ ...now, page: next })); }, [coach]);
  const props: PageProps = { app, update, go, askCoach: coach.open };

  /* Where things are, so the page can be brought into view and a seed can be thrown at it. */
  const root = useRef<View | null>(null);
  const scroller = useRef<ScrollView | null>(null);
  const offset = useRef(0);
  const nodes = useRef(new Map<TargetId, View>());
  const [sheetHeight, setSheetHeight] = useState(0);
  const sheet = useRef(0);
  const measured = useCallback((height: number) => { sheet.current = height; setSheetHeight(height); }, []);
  const register = useCallback((id: TargetId, node: View | null) => { if (node) nodes.current.set(id, node); else nodes.current.delete(id); }, []);

  /* On a keyboard, Escape does what the cross does. */
  const { dismiss, back } = coach;
  useEffect(() => {
    if (!isOpen || Platform.OS !== 'web' || typeof window === 'undefined' || !window.addEventListener) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, dismiss]);

  /* A keyboard or a screen reader is never left nowhere: when the coach closes, it is back on the coach's button. */
  const opened = useRef(isOpen);
  useEffect(() => {
    if ((opened.current || back) && !isOpen && Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement === document.body) document.querySelector<HTMLElement>('[data-testid="voice-disc"]')?.focus({ preventScroll: true });
    opened.current = isOpen;
  }, [isOpen, back]);

  /* History opens, and closes, at its top. */
  useEffect(() => { scroller.current?.scrollTo({ y: 0, animated: false }); }, [history]);

  const reply = coach.reply;
  /* Pausing, or saying that something is wrong, stops the workout's clock until the person carries on. */
  const running = app.page === 'workout' && app.workout.status === 'active';
  const wait = paused || (!!reply?.calm && running);
  useLayoutEffect(() => { if (wait) hold(); }, [wait]);
  const looking = useMemo<readonly TargetId[]>(() => (phase === 'thinking' && reply ? reply.looking : []), [phase, reply]);
  const working = phase === 'doing' && reply && coach.step >= 0 ? reply.steps[coach.step].target : null;
  // Once it is done, the last thing it changed stays in view above the sheet.
  const landed = (phase === 'done' || phase === 'undone') && reply ? reply.steps : null;
  // On the workout, opening the coach keeps the set in hand in view: that is what most requests are about.
  const asking = running && (phase === 'listening' || phase === 'ready' || phase === 'answer') ? currentSet(app)?.set.id : undefined;
  const watched = working ?? looking[0] ?? (asking ? targets.set(asking) : null);

  /** Scrolls the page so a target sits in the part the conversation, when open, leaves free. */
  const home = useRef<number | null>(null);
  const stayed = useRef<number | null>(null);
  const openNow = useRef(isOpen);
  openNow.current = isOpen;
  const reveal = useCallback((target: TargetId) => {
    const node = nodes.current.get(target);
    const frame = root.current;
    if (!node?.measureInWindow || !frame) return;
    frame.measureInWindow((_fx, fy, _fw, fh) => node.measureInWindow((_x, y, _w, h) => {
      // Measured for a sheet that has closed since: the page is already on its way back.
      if (openNow.current !== isOpen) return;
      const seat = voice.seat.height + voice.bar.height + insets.bottom;
      const free = fh - seat - (isOpen ? sheet.current : 0) - voice.frame.top;
      const top = y - fy;
      // Moves only as far as it must, so the clock and the movement stay put whenever they can.
      const head = insets.top + voice.frame.gap;
      const over = top + h - free;
      // When the sheet gets shorter the page comes back down with it, no further than where the person had it.
      const back = isOpen && home.current !== null ? Math.min(0, Math.max(over, home.current - offset.current)) : 0;
      const by = top < head ? top - head : over > 0 ? Math.min(over, top - head) : back;
      if (!(h > 0) || Math.abs(by) < 1 || (top < head && offset.current + by < 0 && offset.current <= 0)) return;
      if (isOpen && home.current === null) home.current = stayed.current ?? offset.current;
      scroller.current?.scrollTo({ y: Math.max(0, offset.current + by), animated: !reduce });
    }));
  }, [insets.bottom, insets.top, isOpen, reduce]);
  const toTop = useCallback(() => { home.current = null; scroller.current?.scrollTo({ y: 0, animated: !reduce }); }, [reduce]);
  useEffect(() => {
    if (!watched && !landed) return undefined;
    const look = () => {
      // Something the coach left out has no place any more, so the last change that does is shown.
      const target = watched ?? [...landed!].reverse().find((step) => nodes.current.has(step.target))?.target;
      if (target) reveal(target);
    };
    // Once as the light reaches it, and once more when what has landed has taken its full height.
    const ids = voice.pace.look.map((ms) => setTimeout(look, ms));
    return () => ids.forEach(clearTimeout);
  }, [watched, landed, coach.landed, sheetHeight, reveal]);

  const { undoable } = coach;
  // The finish page has its own way back, so the note stays off it.
  const finished = app.page === 'workout' && app.workout.status === 'finished';
  const changed = useMemo<Change | null>(() => {
    if (isOpen || finished) return null;
    const of = back ?? (coach.noteHidden || undoable?.reply.view ? null : undoable);
    if (!of?.reply.mark || (!back && of.reply.moot?.(app))) return null;
    return { mark: back ? of.reply.undoneSay ?? 'Back to how it was.' : of.reply.mark, page: of.page, targets: of.reply.steps.map((step) => step.target), back: !!back, brief: large && of.page === app.page };
  }, [undoable, back, isOpen, coach.noteHidden, finished, app, large]);
  // With large words the note stands over the main action, where the way back can always be reached.
  const pinned = !!changed && (changed.page !== app.page || large);
  /* Where the change was kept in view, the page goes back once its note has gone, or with the next set. */
  const { done } = setTotals(app);
  const noted = !!changed;
  useEffect(() => {
    if (stayed.current === null || isOpen) return;
    scroller.current?.scrollTo({ y: stayed.current, animated: !reduce });
    stayed.current = null;
    // Only these two events bring it back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noted, done]);
  /* When the coach closes, the page goes back to where the person had it, unless they have moved it since. */
  useEffect(() => {
    if (isOpen) return undefined;
    // On a short screen, or with large words, the note would cover what has just changed, so there the change stays in view instead.
    const to = (short || large) && changed ? null : home.current;
    if (to !== null) scroller.current?.scrollTo({ y: to, animated: !reduce });
    stayed.current = to === null ? home.current : null;
    home.current = null;
    if (!changed) {
      if (to === null) return undefined;
      // A busy phone can drop a smooth scroll part-way. If the page has stopped short, it is simply put where it belongs.
      let last = offset.current;
      const ids = voice.pace.settled.map((ms) => setTimeout(() => {
        if (offset.current === last && Math.abs(last - to) > 1) scroller.current?.scrollTo({ y: to, animated: false });
        last = offset.current;
      }, ms));
      return () => ids.forEach(clearTimeout);
    }
    // Then the note, with its way back, is brought clear of the bottom row if it is not already.
    const id = setTimeout(() => reveal('note'), voice.pace.look[1]);
    return () => clearTimeout(id);
    // Only closing the coach moves the page back; hiding the note later does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, reduce]);
  useEffect(() => { home.current = null; stayed.current = null; }, [app.page]);

  const stage = useMemo<StageApi>(() => ({ register, looking, working, changed: pinned ? null : changed, undo: coach.undo, keep: coach.hideNote, reveal, toTop, covered: isOpen }), [register, looking, working, changed, pinned, coach.undo, coach.hideNote, reveal, toTop, isOpen]);

  const { Page, Seat } = PAGES[app.page];
  const seatBottom = voice.bar.height + insets.bottom;
  const [extra, setExtra] = useState(0);
  const seatHeight = voice.seat.height + extra;

  const button = (
    <CoachButton phase={phase} mic={coach.mic} beat={beat} nudge={coach.nudge} calm={!!reply?.calm} sending={isOpen && !!coach.draft.trim()}
      busy={phase === 'thinking' || phase === 'doing'} onPress={coach.tap} {...wordsFor(coach, compact, large)} />
  );

  return (
    <StageContext.Provider value={stage}>
      <KeyboardAvoidingView behavior="padding" enabled={isOpen && Platform.OS === 'ios'} style={s.fill}>
        <View ref={root} collapsable={false} testID="voice" style={s.screen}>
          <Backdrop phase={phase} beat={beat} />
          <ScrollView key={app.page} ref={scroller} testID="voice-scroll" style={s.fill} keyboardShouldPersistTaps="handled" scrollEventThrottle={16} showsVerticalScrollIndicator={false}
            onTouchMove={() => { home.current = null; stayed.current = null; }} onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; }}
            contentContainerStyle={[s.content, { paddingHorizontal: gutter, paddingTop: voice.frame.tight + insets.top, paddingBottom: isOpen ? sheetHeight + voice.frame.gap : voice.fade.edge }]}>
            <View style={{ minHeight: height - insets.top - seatHeight - seatBottom - voice.frame.tight }}><Page {...props} /></View>
            <Credit />
          </ScrollView>
          <View pointerEvents="none" style={[s.edge, { bottom: seatHeight + seatBottom }]}><GradientFill stops={voice.fade.stops} /></View>
          <View pointerEvents="none" style={[s.ground, { height: seatHeight + seatBottom }]} />
          {isOpen ? <CoachSheet coach={coach} short={short} foot={seatHeight} bottom={seatBottom} onHeight={measured} /> : null}

          {/* A change made on another page has no place here to stand beside, so it waits just above the main action. */}
          {pinned ? (
            <StageContext.Provider value={{ ...stage, changed }}>
              <View style={[s.away, { bottom: seatHeight + seatBottom, paddingHorizontal: gutter }]}><View style={s.awayNote}><ChangeLine about={() => true} /></View></View>
            </StageContext.Provider>
          ) : null}
          {report ? <Status app={app} changed={changed} /> : null}

          <View testID="voice-dock" style={{ paddingBottom: insets.bottom }}>
            <View style={[s.seat, { height: seatHeight, paddingHorizontal: gutter }]}>
              {isOpen ? <OnSheet><TalkField coach={coach} onGrow={setExtra} /></OnSheet> : <Seat {...props} />}
              {bar ? null : button}
            </View>
            <View style={s.bar}>
              <AppBar page={app.page} onGo={go} gap={bar} />
              {bar ? <View pointerEvents="box-none" style={s.standing}>{button}</View> : null}
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </StageContext.Provider>
  );
}

/** Says out loud, for people who cannot see the page, what has just happened on it. Drawn for nobody. */
function Status({ app, changed }: { app: AppState; changed: Change | null }) {
  const { done, total } = setTotals(app);
  const [said, setSaid] = useState('');
  const was = useRef(done);
  const note = changed ? (changed.back ? changed.mark : `${changed.mark}. You can put it back.`) : null;
  useEffect(() => {
    if (done > was.current) setSaid(done === total ? 'All sets done. Your workout is saved.' : `Set logged, ${done} of ${total}. Rest for ${clock(app.workout.restSeconds)}.`);
    else if (done < was.current) setSaid('Set taken back.');
    was.current = done;
  }, [done, total, app.workout.restSeconds]);
  useEffect(() => { if (note) setSaid(note); }, [note]);
  return <View pointerEvents="none" style={s.unseen} testID="voice-status"><Say role="meta" fixed accessibilityLiveRegion="polite">{said}</Say></View>;
}

/** What the button is called, and the short word on it: always what a tap does next. */
function wordsFor(coach: Coach, compact: boolean, large: boolean): { label: string; caption: string } {
  if (coach.isOpen && coach.draft.trim()) return { label: 'Send to your coach', caption: 'Send' };
  switch (coach.phase) {
    case 'rest': return { label: 'Talk to your coach', caption: 'Coach' };
    case 'listening': return { label: 'Your coach is listening. Tap when you’ve finished.', caption: 'Send' };
    case 'thinking': return { label: 'Your coach is thinking', caption: compact || large ? 'Wait' : 'Thinking' };
    case 'doing': return { label: 'Your coach is making the change', caption: 'On it' };
    case 'offline': return { label: 'You’re offline', caption: 'Offline' };
    default: return coach.mic === 'off' ? { label: 'The microphone is off. Type to your coach.', caption: 'Type' } : { label: 'Talk to your coach', caption: 'Talk' };
  }
}

const s = StyleSheet.create({
  screen: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: voice.columnMax, overflow: 'hidden', backgroundColor: voice.color.page },
  fill: { flex: 1 },
  content: { flexGrow: 1 },
  edge: { position: 'absolute', left: 0, right: 0, height: voice.fade.edge },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: voice.color.pageLow },
  away: { position: 'absolute', left: 0, right: 0 },
  awayNote: { borderRadius: voice.change.radius, borderCurve: 'continuous', backgroundColor: voice.color.lift, boxShadow: voice.shadow.main },
  seat: { flexDirection: 'row', alignItems: 'flex-end', gap: voice.seat.gap, paddingBottom: (voice.seat.height - voice.seat.button) / 2 },
  bar: { height: voice.bar.height },
  unseen: { position: 'absolute', width: voice.status.size, height: voice.status.size, overflow: 'hidden', opacity: voice.none },
  standing: { position: 'absolute', left: 0, right: 0, bottom: voice.centre.lift, alignItems: 'center' },
});
