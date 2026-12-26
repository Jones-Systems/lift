// Voice coaching. The coach sits in one spot on every page: the right-hand end of the row above the tab bar.
// Tap it and talk, or type; the page itself changes in front of you, and Undo stays within reach. There is no
// conversation screen, so the thing being changed is always in view. `placement="bar"` is the alternative: the
// same coach standing in the middle of the tab bar.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LightBackdrop } from '../../shared/light';
import { fadeTiming } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { GradientFill, useFlowEnv } from '../kit';
import { AppBar } from './AppBar';
import { CoachButton } from './CoachButton';
import { actionsFor, type Action, Bubble, ChangeNote, Chip, Openers, takesOpeners, TalkField } from './CoachPanel';
import { StageContext, type PageProps, type StageApi } from './contract';
import { PAUSE_LINE, PAUSE_OPENERS, sampleApp, type AppState, type PageId, type TargetId } from './model';
import { PlanPage, PlanSeat } from './pages/PlanPage';
import { useHistoryOpen } from './pages/progressModel';
import { ProgressPage, ProgressSeat } from './pages/ProgressPage';
import { TodayPage, TodaySeat } from './pages/TodayPage';
import { WorkoutPage, WorkoutSeat } from './pages/WorkoutPage';
import { hold } from './pages/workoutRest';
import { Places } from './Places';
import { Seeds, type Flight, type Spot } from './Seeds';
import { voice } from './tokens';
import { useCoach, type Coach, type Opening, type Phase } from './useCoach';

export const VOICE_STATES = [
  { id: 'workout', label: 'Mid-workout' },
  { id: 'watch', label: 'Watch it happen' },
  { id: 'listening', label: 'Listening' },
  { id: 'thinking', label: 'Thinking' },
  { id: 'doing', label: 'Doing' },
  { id: 'done', label: 'Done' },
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
  const { gutter, height, compact } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const coach = useCoach(app, setApp, opening);
  const { phase, isOpen } = coach;
  const bar = placement === 'bar';
  const short = height < voice.shortScreen;
  const history = useHistoryOpen() && app.page === 'progress';
  useScreenReport(report ? PHASE_SCREEN[phase] ?? (history ? 'History' : PAGE_SCREEN[app.page]) : null);

  const update = useCallback((edit: (now: AppState) => AppState) => setApp(edit), []);
  const go = useCallback((next: PageId) => { coach.close('stay'); setApp((now) => ({ ...now, page: next })); }, [coach]);
  const props: PageProps = { app, update, go, askCoach: coach.open };

  /* Where things are, so the page can be brought into view and a seed can be thrown at it. */
  const root = useRef<View | null>(null);
  const button = useRef<View | null>(null);
  const scroller = useRef<ScrollView | null>(null);
  const offset = useRef(0);
  const nodes = useRef(new Map<TargetId, View>());
  const [bubbleHeight, setBubbleHeight] = useState(0);
  const bubble = useRef(0);
  const register = useCallback((id: TargetId, node: View | null) => { if (node) nodes.current.set(id, node); else nodes.current.delete(id); }, []);

  /* History opens, and closes, at its top. */
  useEffect(() => { scroller.current?.scrollTo({ y: 0, animated: false }); }, [history]);

  const reply = coach.reply;
  /* Pausing, or saying that something is wrong, stops the workout's clock until the person carries on. */
  const running = app.page === 'workout' && app.workout.status === 'active';
  const wait = paused || (!!reply?.calm && running);
  useLayoutEffect(() => { if (wait) hold(); }, [wait]);
  const looking = useMemo<readonly TargetId[]>(() => (phase === 'thinking' && reply ? reply.looking : []), [phase, reply]);
  const working = phase === 'doing' && reply && coach.step >= 0 ? reply.steps[coach.step].target : null;
  // Once it is done, the last thing it changed stays in view above the bubble.
  const landed = phase === 'done' && reply ? reply.steps[reply.steps.length - 1].target : null;
  const watched = working ?? looking[0] ?? landed;

  /** Scrolls the page so a target sits in the part the conversation, when open, leaves free. */
  const home = useRef<number | null>(null);
  const reveal = useCallback((target: TargetId) => {
    const node = nodes.current.get(target);
    const frame = root.current;
    if (!node?.measureInWindow || !frame) return;
    frame.measureInWindow((_fx, fy, _fw, fh) => node.measureInWindow((_x, y, _w, h) => {
      const seat = voice.seat.height + voice.bar.height + insets.bottom + voice.bubble.gapToSeat;
      const free = fh - seat - (isOpen ? bubble.current : 0) - voice.frame.gap;
      const top = y - fy;
      // Moves only as far as it must, so the clock and the movement stay put whenever they can.
      const head = insets.top + voice.frame.gap;
      const by = top < head ? top - head : Math.min(Math.max(0, top + h - free), top - head);
      if (!(h > 0) || Math.abs(by) < 1 || (top < head && offset.current + by < 0 && offset.current <= 0)) return;
      if (isOpen && home.current === null) home.current = offset.current;
      scroller.current?.scrollTo({ y: Math.max(0, offset.current + by), animated: !reduce });
    }));
  }, [insets.bottom, insets.top, isOpen, reduce]);
  useEffect(() => {
    if (!watched) return undefined;
    const id = setTimeout(() => reveal(watched), 60);
    return () => clearTimeout(id);
  }, [watched, bubbleHeight, reveal]);

  /* Seeds: one per change, thrown from the coach to the target. A held "doing" screen keeps throwing, slowly. */
  const [flight, setFlight] = useState<Flight | null>(null);
  const thrown = useRef(0);
  const toss = useCallback((target: TargetId) => {
    thrown.current += 1;
    if (reduce) return;
    const node = nodes.current.get(target);
    const frame = root.current;
    const from = button.current;
    if (!node?.measureInWindow || !frame || !from) return;
    frame.measureInWindow((fx, fy) => from.measureInWindow((bx, by, bw, bh) => node.measureInWindow((x, y, w, h) => {
      if (!(w > 0)) return;
      const start: Spot = { x: bx - fx + bw / 2, y: by - fy + bh / 2 };
      setFlight({ key: thrown.current, from: start, to: { x: x - fx + w / 2, y: y - fy + Math.min(h / 2, 60) } });
    })));
  }, [reduce]);
  const [tosses, setTosses] = useState(0);
  const { step, isHeld } = coach;
  useEffect(() => {
    if (!working) return undefined;
    const throwOne = () => { setTosses((n) => n + 1); toss(working); };
    const first = setTimeout(throwOne, isHeld ? 500 : 0);
    const again = isHeld && !reduce ? setInterval(throwOne, voice.pace.step * 2) : null;
    return () => { clearTimeout(first); if (again) clearInterval(again); };
  }, [working, step, isHeld, reduce, toss]);

  const { undoable } = coach;
  const changed = useMemo(() => (undoable?.reply.mark && !isOpen && undoable.page === app.page ? { mark: undoable.reply.mark, page: undoable.page } : null), [undoable, isOpen, app.page]);
  // The finish page has its own way back, so the note stays off it.
  const note = coach.noteHidden || (app.page === 'workout' && app.workout.status === 'finished') ? null : changed;
  /* When the coach closes, the page goes back to where the person had it, unless they have moved it since. */
  useEffect(() => {
    if (isOpen) return;
    // On a short screen the note would cover what has just changed, so there the change stays in view instead.
    if (home.current !== null && !(short && note)) scroller.current?.scrollTo({ y: home.current, animated: !reduce });
    home.current = null;
    // Only closing the coach moves the page back; hiding the note later does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, reduce]);
  useEffect(() => { home.current = null; }, [app.page]);

  const stage = useMemo<StageApi>(() => ({ register, looking, working, changed, undo: coach.undo, reveal }), [register, looking, working, changed, coach.undo, reveal]);

  const { Page, Seat } = PAGES[app.page];
  const actions = actionsFor(coach);
  const openers = isOpen && takesOpeners(coach);
  const seatBottom = voice.bar.height + insets.bottom;
  const [extra, setExtra] = useState(0);
  const seatHeight = voice.seat.height + extra + (bar ? voice.centre.rise : 0);

  const button$ = (
    <View ref={button} collapsable={false}>
      <CoachButton phase={phase} mic={coach.mic} beat={coach.phase === 'listening' ? coach.heard : 0} toss={tosses} nudge={coach.nudge} calm={!!reply?.calm} sending={isOpen && !!coach.draft.trim()}
        busy={phase === 'thinking' || phase === 'doing'} onPress={coach.tap} {...wordsFor(coach)} />
    </View>
  );

  return (
    <StageContext.Provider value={stage}>
      <KeyboardAvoidingView behavior="padding" enabled={isOpen && Platform.OS === 'ios'} style={s.fill}>
        <View ref={root} collapsable={false} testID="voice" style={s.screen}>
          <LightBackdrop />
          <ScrollView key={app.page} ref={scroller} testID="voice-scroll" style={s.fill} keyboardShouldPersistTaps="handled" scrollEventThrottle={16}
            onTouchMove={() => { home.current = null; }} onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; }}
            contentContainerStyle={[s.content, { paddingHorizontal: gutter, paddingTop: voice.frame.top + insets.top, paddingBottom: isOpen ? bubbleHeight + voice.fade.rise : note ? voice.note.minHeight + voice.frame.gap * 2 : voice.frame.gap }]}>
            <Page {...props} />
          </ScrollView>

          {isOpen ? <Fade bottom={seatHeight + seatBottom} height={bubbleHeight + voice.fade.rise} /> : null}

          {!isOpen ? <View pointerEvents="none" style={[s.fade, { bottom: seatHeight + seatBottom, height: voice.fade.edge }]}><GradientFill stops={voice.fade.edgeStops} /></View> : null}

          <View testID="voice-dock" style={{ paddingBottom: insets.bottom }}>
            <View style={[s.seat, { height: seatHeight, paddingLeft: gutter }, bar ? { paddingRight: gutter, paddingBottom: voice.centre.rise } : null]}>
              <View style={s.seatMain}>{isOpen ? <TalkField coach={coach} onGrow={setExtra} /> : <Seat {...props} />}</View>
              {bar ? null : button$}
            </View>
            <View style={s.bar}>
              {!isOpen ? <AppBar page={app.page} onGo={go} gap={bar} /> : bar ? (
                <View style={[s.sides, { paddingHorizontal: compact ? voice.frame.tight : gutter }]}>
                  <View style={s.side}>{actions[0] ? <Chip action={brief(actions[0])} grow /> : null}</View>
                  <View style={s.centre} />
                  <View style={s.side}>{actions[1] ? <Chip action={brief(actions[1])} grow /> : null}</View>
                </View>
              ) : openers ? <Openers key={`${phase}:${coach.openers.join()}`} coach={coach} inset={gutter} /> : (
                <View style={[s.actions, { paddingHorizontal: gutter }]}>{actions.map((action) => <Chip key={action.id} action={action} grow={actions.length > 1} />)}</View>
              )}
              {bar ? <View pointerEvents="box-none" style={s.standing}>{button$}</View> : null}
            </View>
          </View>

          {isOpen ? (
            <View pointerEvents="box-none" style={[s.bubble, { bottom: seatHeight + seatBottom + voice.bubble.gapToSeat, left: gutter, right: gutter }]}>
              <Bubble coach={coach} short={short} tail={bar ? 'centre' : 'right'} extra={bar && openers ? <Openers coach={coach} inset={0} /> : undefined}
                onLayout={(event) => { const next = event.nativeEvent.layout.height; bubble.current = next; setBubbleHeight(next); }} />
            </View>
          ) : note ? (
            <View pointerEvents="box-none" style={[s.bubble, { bottom: seatHeight + seatBottom + voice.frame.tight, left: gutter, right: gutter }]}>
              <ChangeNote mark={note.mark} onUndo={coach.undo} onClose={coach.hideNote} />
            </View>
          ) : null}

          <Seeds flight={flight} />
        </View>
      </KeyboardAvoidingView>
    </StageContext.Provider>
  );
}

const brief = (action: Action): Action => ({ ...action, label: action.short ?? action.label });

/** What the button is called, and the short word under it: always what a tap does next. */
function wordsFor(coach: Coach): { label: string; caption: string } {
  if (coach.isOpen && coach.draft.trim()) return { label: 'Send to your coach', caption: 'Send' };
  switch (coach.phase) {
    case 'rest': return { label: 'Talk to your coach', caption: 'Coach' };
    case 'listening': return { label: 'Your coach is listening. Tap when you’ve finished.', caption: 'I’m done' };
    case 'thinking': return { label: 'Your coach is thinking', caption: 'Thinking' };
    case 'doing': return { label: 'Your coach is making the change', caption: 'On it' };
    case 'offline': return { label: 'You’re offline', caption: 'Offline' };
    default: return coach.mic === 'off' ? { label: 'The microphone is off. Type to your coach.', caption: 'Mic off' } : { label: 'Talk to your coach', caption: 'Talk' };
  }
}

/** The page softens into paper behind the conversation, so words never sit on top of words. */
function Fade({ bottom, height }: { bottom: number; height: number }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(0);
  useEffect(() => { p.value = reduce ? withTiming(1, fadeTiming(true)) : withSpring(1, voice.motion.soft); }, [p, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value) }));
  return (
    <Animated.View pointerEvents="none" style={[s.fade, { bottom, height }, style]}><GradientFill stops={voice.fade.stops} /></Animated.View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: voice.columnMax, overflow: 'hidden', backgroundColor: voice.color.page },
  fill: { flex: 1 },
  content: { flexGrow: 1 },
  fade: { position: 'absolute', left: 0, right: 0 },
  seat: { flexDirection: 'row', alignItems: 'flex-end', paddingRight: voice.seat.right, gap: voice.seat.gap },
  seatMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', paddingBottom: (voice.seat.height - voice.seat.button) / 2 },
  bar: { height: voice.bar.height, justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: voice.chip.gap },
  sides: { flexDirection: 'row', alignItems: 'center', gap: voice.chip.gap },
  side: { flex: 1, minWidth: 0, flexDirection: 'row' },
  centre: { width: voice.centre.slot },
  standing: { position: 'absolute', left: 0, right: 0, bottom: voice.centre.bottom, alignItems: 'center' },
  bubble: { position: 'absolute' },
});
