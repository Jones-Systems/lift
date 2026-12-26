// Report a problem, “Show us where”: point at the part that went wrong, say what happened, see exactly what goes, send. One page of
// morning light, one paper hill with the action on it and one ladybug stay in place while the steps change, so it feels like a
// short walk and not a stack of forms. What happens after Send is in Outcome.tsx, earlier notes in SentNotes.tsx.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { BackHandler, Platform, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFreshPress, useHeadingFocus } from '../friendly/access';
import { BugFlight, type BugPlace } from '../friendly/BugFlight';
import { CREST_HEIGHT, crestPoint, Ground, stepProgress } from '../friendly/Ground';
import { usePreviewScreen } from '../friendly/preview';
import { friendly } from '../friendly/tokens';
import { Icon } from '../../shared/icons';
import { ActionButton, GradientFill, LinkAction, T, useFlowEnv, useLineGlyph } from '../kit';
import { flow } from '../tokens';
import { CheckStep } from './CheckStep';
import { Carry, PartPicture, StepScene, type Coming, type Rect } from './MiniScreen';
import { EMPTY_NOTE, noteReady, SAMPLE_NOTE, type NoteDraft } from './noteModel';
import { Outcome } from './Outcome';
import { PointStep, type ReportSpot } from './PointStep';
import { report } from './report-tokens';
import { reveal } from './reveal';
import type { Departure } from './SendOff';
import { SentNotes } from './SentNotes';
import { TellStep } from './TellStep';

export const MARGIN_STATES = [
  { id: 'entry', label: 'Show us where' },
  { id: 'note', label: 'What happened' },
  { id: 'review', label: 'Check and send' },
  { id: 'sending', label: 'On its way' },
  { id: 'sent', label: 'Arrived' },
  { id: 'failed', label: 'Not sure it arrived' },
  { id: 'offline', label: 'Offline' },
  { id: 'notes', label: 'Your notes' },
] as const;

export type MarginState = (typeof MARGIN_STATES)[number]['id'];

const STEPS = ['entry', 'note', 'review'] as const;
type Step = (typeof STEPS)[number];
const isStep = (state: MarginState): state is Step => (STEPS as readonly string[]).includes(state);

/** A note after it has left the page it was written on: on its way, or in the list of the person's own notes. */
export type OwnNote = Readonly<{ id: string; note: NoteDraft; at: 'sent' | 'offline' | 'failed' }>;
const SAMPLE: OwnNote = { id: 'today', note: SAMPLE_NOTE, at: 'sent' };

export function MarginNote({ state }: { state: MarginState }) {
  const [at, setAt] = useState<MarginState>(state);
  const [draft, setDraft] = useState<NoteDraft>(state === 'note' || state === 'review' ? SAMPLE_NOTE : EMPTY_NOTE);
  /** The note on its way or just answered, and how things stood when Send was pressed. */
  const [mail, setMail] = useState<OwnNote>(SAMPLE);
  const [departure, setDeparture] = useState<Departure | null>(null);
  /** Notes sent or kept since the screen was opened, newest first. */
  const [own, setOwn] = useState<readonly OwnNote[]>([]);
  const count = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  usePreviewScreen(`margin-${at}`);

  const send = (note: OwnNote, from: Departure | null = null) => {
    if (timer.current) clearTimeout(timer.current);
    setMail(note);
    setDeparture(from);
    setOwn((was) => was.filter((one) => one.id !== note.id));
    setAt('sending');
    timer.current = setTimeout(() => {
      setOwn((was) => [{ ...note, at: 'sent' }, ...was]);
      setAt('sent');
    }, flow.margin.sendMs);
  };
  /** The page it was written on is empty from here on: the note is in the post, or in the list of notes. */
  const sendDraft = (from: Departure | null) => {
    count.current += 1;
    send({ id: `new-${count.current}`, note: draft, at: 'sent' }, from);
    setDraft(EMPTY_NOTE);
  };
  const keep = (why: 'offline' | 'failed') => {
    setOwn((was) => [{ ...mail, at: why }, ...was.filter((one) => one.id !== mail.id)]);
    setAt('notes');
  };
  const startOver = () => { setDraft(EMPTY_NOTE); setAt('entry'); };

  // A new screen often puts its button where the last one was, so the second half of a double tap must not press it unread.
  const fresh = useFreshPress(at);
  // An answer comes by itself: it is announced, and whatever is being read keeps its place.
  const heading = useHeadingFocus(at === 'sent' ? 'sending' : at);

  // A half-made note waits on the first screen while the others are looked at.
  if (at === 'notes') return <SentNotes own={own} heading={heading} onBack={fresh(() => setAt('entry'))} onNew={fresh(startOver)} onSend={fresh((note: OwnNote) => send(note))} />;
  if (!isStep(at)) {
    return <Outcome state={at} draft={mail.note} departure={departure} heading={heading} onRetry={fresh(() => send(mail))}
      onKeep={fresh(() => keep(at === 'offline' ? 'offline' : 'failed'))} onDone={fresh(startOver)} onNotes={fresh(() => setAt('notes'))} />;
  }
  return <Walk step={at} onStep={setAt} draft={draft} onDraft={setDraft} onSend={sendDraft} onNotes={() => setAt('notes')} fresh={fresh} heading={heading} />;
}

/* ---------------- the three steps ---------------- */

/** The page, the hill and the ladybug that stay while the steps change on top of them. */
function Walk({ step, onStep, draft, onDraft, onSend, onNotes, fresh, heading }: {
  step: Step; onStep: (step: Step) => void; draft: NoteDraft; onDraft: (draft: NoteDraft) => void; onSend: (from: Departure | null) => void; onNotes: () => void;
  fresh: ReturnType<typeof useFreshPress>; heading: RefObject<View | null>;
}) {
  const env = useFlowEnv();
  const reduce = useReduceMotion();
  const index = STEPS.indexOf(step);

  // Until it is measured, the hill is a crest, one button and its foot.
  const [hillHeight, setHillHeight] = useState<number>(CREST_HEIGHT + flow.button.minHeight + flow.dock.paddingBottom);
  const [page, setPage] = useState({ width: env.width, height: env.height });
  const { width } = page;
  // From two sizes: a browser reports a change of size, but not that the hill moved because the window did.
  const groundTop = page.height - hillHeight;
  const floor = groundTop + report.hill.tuck;

  /** The step on its way out stays for a moment underneath the new one, then goes. */
  const [visit, setVisit] = useState({ id: 0, dir: 1 as 1 | -1, clearAt: 0 });
  const [leaving, setLeaving] = useState<{ id: number; step: Step } | null>(null);
  useEffect(() => {
    if (!leaving) return undefined;
    const done = setTimeout(() => setLeaving(null), report.motion.leaveMs);
    return () => clearTimeout(done);
  }, [leaving]);

  const [spot, setSpot] = useState<BugPlace | null>(null);
  const [landed, setLanded] = useState(0);
  const [head, setHead] = useState(0);
  const picture = useRef<Rect | null>(null);
  const letter = useRef<Rect | null>(null);
  const [away, setAway] = useState(false);
  const scroll = useRef(0);
  const offset = useSharedValue(0);
  const riding = !!spot && !away;

  /**
   * Between the steps the ladybug stays on the picture and is drawn as a part of it (see Carry). Its own layer takes over again at the
   * same spot once the picture rests. `place`: this page opened with a part already picked, so it waits to be told where that is.
   */
  const [aboard, setAboard] = useState<'picture' | 'place' | null>(draft.part ? 'place' : null);
  const [coming, setComing] = useState<Coming | null>(null);
  const onRest = useCallback(() => { setAboard(null); setComing(null); }, []);
  /** On its way to the part that was tapped. */
  const landing = useRef(false);

  const go = useCallback((next: Step, alone = false) => {
    const dir = STEPS.indexOf(next) > STEPS.indexOf(step) ? 1 : -1;
    const was = picture.current && !alone ? { ...picture.current, y: picture.current.y - scroll.current } : null;
    const rider = !reduce && riding && !landing.current && was ? spot.size : null;
    setComing(was && { from: was, rider, onRest });
    setAboard(rider ? 'picture' : null);
    if (rider) { setSpot(null); offset.value = 0; }
    if (!reduce) setLeaving({ id: visit.id, step });
    setVisit({ id: visit.id + 1, dir, clearAt: reduce ? 0 : Date.now() + report.motion.clearMs });
    picture.current = null;
    letter.current = null;
    scroll.current = 0;
    setAway(false);
    onStep(next);
  }, [offset, onRest, onStep, reduce, riding, spot, step, visit.id]);
  const back = index > 0 ? () => go(STEPS[index - 1]) : null;
  const backRef = useRef(back);
  backRef.current = back;
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const pressed = BackHandler.addEventListener('hardwareBackPress', () => { backRef.current?.(); return !!backRef.current; });
    return () => pressed.remove();
  }, []);

  /* The ladybug stands on the chosen part and moves with the page; with nothing chosen, or its part scrolled out of sight, it waits on the hill. */
  const onSpot = useCallback<ReportSpot>((next, rect) => {
    setSpot(next);
    picture.current = rect ?? (next && pointRect(next));
    if (next) setAboard((was) => (was === 'place' ? null : was));
  }, []);
  useEffect(() => {
    offset.value = withTiming(riding ? scroll.current : 0, timingConfig(report.motion.settleMs, reduce, motionEasing.inOut));
    return () => cancelAnimation(offset);
  }, [offset, reduce, riding, visit.id]);
  const outOfSight = useCallback((y: number) => !!spot && (spot.y - y > groundTop + CREST_HEIGHT / 2 || spot.y - y < report.hill.bug * 0.6), [groundTop, spot]);
  useEffect(() => { setAway(outOfSight(scroll.current)); }, [outOfSight]);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    scroll.current = y;
    const hidden = outOfSight(y);
    if (hidden !== away) setAway(hidden);
    if (spot && !hidden) offset.value = y;
  };

  const ground = (x: number) => groundTop + crestPoint(x / width, width).y;
  const waitX = width * stepProgress(index + 1, STEPS.length);
  const waiting: BugPlace = { x: waitX, y: ground(waitX), size: report.hill.bug, facing: 'right' };
  const wasRiding = useRef(riding);
  const walks = !riding && !wasRiding.current;
  useEffect(() => { wasRiding.current = riding; }, [riding, visit.id]);

  const onLetter = useCallback((rect: Rect) => { letter.current = rect; }, []);
  /** The letter and the ladybug go on from exactly where they are. */
  const sendOff = () => onSend(letter.current && {
    letter: { ...letter.current, y: letter.current.y - scroll.current },
    bug: riding ? { ...spot, y: spot.y - scroll.current } : waiting,
    hill: hillHeight,
  });

  const ready = noteReady(draft);
  /** Only a tap on another part sends it off on its own. */
  const change = (next: NoteDraft) => {
    if (step === 'entry' && next.part !== draft.part) landing.current = true;
    onDraft(next);
  };
  const shared = { draft, onChange: change, width, height: floor, landed };
  const toStart = fresh(() => go('entry'));
  const render = (which: Step, current: boolean): ReactNode => {
    const props = { ...shared, onSpot: current ? onSpot : ignore, onHead: current ? setHead : undefined, coming: current ? coming : null };
    if (which === 'entry') return <PointStep {...props} onNotes={fresh(onNotes)} />;
    if (which === 'note') return <TellStep {...props} onBack={toStart} onRepoint={toStart} />;
    return <CheckStep {...props} onBack={fresh(() => go('note'))} onRepoint={toStart} onLetter={current ? onLetter : undefined} />;
  };
  const layers = [...(leaving ? [leaving] : []), { id: visit.id, step }];

  return (
    <View style={s.page} testID={`margin-screen-${step}`} 
      onLayout={({ nativeEvent: { layout } }) => { if (layout.width > 0) setPage({ width: layout.width, height: layout.height }); }}>
      <Morning step={index} />
      <View style={s.steps}>
        {layers.map((layer) => (
          <Layer key={layer.id} dir={visit.dir} clearAt={visit.clearAt} leaving={layer.id !== visit.id} heading={layer.id === visit.id ? heading : null} height={floor} onScroll={layer.id === visit.id ? onScroll : undefined}
            testID={layer.id === visit.id ? `margin-screen-${step}-scroll` : undefined}>
            {render(layer.step, layer.id === visit.id)}
          </Layer>
        ))}
      </View>
      <Ground testID="margin-ground" step={index + 1} steps={STEPS.length} onLayout={(event) => setHillHeight(event.nativeEvent.layout.height)}>
        {step === 'entry' ? (
          <View style={[s.actions, env.large && s.actionsStacked]}>
            <ActionButton key="next" label="Next" testID="margin-start" onPress={fresh(() => go('note'))} style={env.large ? null : s.main} />
            <LinkAction label="It’s somewhere else" tone="ink" testID="margin-somewhere-else" style={[s.elsewhere, env.large && s.elsewhereStacked]}
              onPress={fresh(() => { if (draft.part) onDraft({ ...draft, part: null, phrase: null }); go('note', true); })} />
          </View>
        ) : step === 'note' ? (
          <>
            <ActionButton key="check" label="Check it over" testID="margin-to-review" disabled={!ready} onPress={fresh(() => go('review'))} />
            {ready ? null : <Hint testID="margin-to-review-reason">Pick what happened, or write a few words.</Hint>}
          </>
        ) : (
          <ActionButton key="send" label="Send" icon="send" testID="margin-send" onPress={fresh(sendOff)} />
        )}
      </Ground>
      {aboard === 'picture' && step === 'entry' && coming && spot ? <PictureBack key={visit.id} coming={coming} to={spot} draft={draft} /> : null}
      {aboard ? null : (
        <BugFlight testID="margin-ladybug" place={riding ? spot : waiting} travel={walks ? 'walk' : 'fly'} ground={ground} scrollY={offset}
          ceiling={Math.max(report.minCeiling, head - scroll.current)} resting={step === 'note' && !draft.part ? 'search' : 'idle'}
          onLand={() => { landing.current = false; setLanded((n) => n + 1); }} />
      )}
    </View>
  );
}

/** What the button still needs, in the hill's own readable tone. */
function Hint({ children, testID }: { children: string; testID: string }) {
  const glyph = useLineGlyph('inline', 'meta');
  return (
    <View style={s.hint}>
      <View style={{ marginTop: glyph.top }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Icon name="info" size={glyph.size} color={friendly.color.secondary} /></View>
      <T role="meta" testID={testID} style={s.hintWords}>{children}</T>
    </View>
  );
}

const ignore: ReportSpot = () => undefined;
const cut = report.picture;
/** The part under the ladybug on the miniature is where the picture sets off from, with the ladybug already in its place on it. */
const pointRect = (spot: BugPlace): Rect => ({
  x: spot.x - cut.fromWidth * cut.bugX, y: spot.y - cut.bugY, w: cut.fromWidth, h: (cut.fromWidth * cut.height) / cut.width,
});

/** Back on step 1 the picture goes home into the miniature, and leaves the ladybug on the part it came from. */
function PictureBack({ coming, to, draft }: { coming: Coming; to: BugPlace; draft: NoteDraft }) {
  const gone = useSharedValue(0);
  useEffect(() => {
    gone.value = withDelay(report.motion.carryMs * 0.45, withTiming(1, { duration: report.motion.carryMs * 0.5 }));
    return () => cancelAnimation(gone);
  }, [gone]);
  const fade = useAnimatedStyle(() => ({ opacity: 1 - gone.value }));
  const at = pointRect(to);
  return (
    <View style={[s.home, { left: at.x, top: at.y }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Carry coming={coming} at={at} bug={to.size}>
        <Reanimated.View style={fade}><PartPicture part={draft.part} width={at.w} height={at.h} k={(cut.artScale * at.w) / cut.width} /></Reanimated.View>
      </Carry>
    </View>
  );
}

/** One step's page. On its way out it slips behind the hill the other way, out of reach at once. */
function Layer({ dir, leaving, clearAt, heading, height, onScroll, testID, children }: {
  dir: 1 | -1; leaving: boolean; clearAt: number; heading: RefObject<View | null> | null; height: number; onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void; testID?: string; children: ReactNode;
}) {
  const reduce = useReduceMotion();
  const page = useRef<ScrollView>(null);
  const frame = useRef<View>(null);
  const at = useRef(0);
  const show = useCallback((piece: View | null) => reveal(piece, { page: frame, scroll: page, at: at.current, foot: report.hill.clear, animated: !reduce }), [reduce]);
  const scene = useMemo(() => ({ dir, leaving, clearAt, show, heading }), [clearAt, dir, heading, leaving, show]);
  const out = useSharedValue(0);
  useEffect(() => {
    if (leaving) out.value = withTiming(1, timingConfig(report.motion.leaveMs, false));
    return () => cancelAnimation(out);
  }, [leaving, out]);
  const slip = useAnimatedStyle(() => {
    // A tween's first frame can fall just before its start, where the easing overshoots backwards; it must never jump the other way.
    const gone = Math.min(1, Math.max(0, out.value));
    return { opacity: 1 - gone, transform: [{ translateX: -dir * gone * report.motion.leaveTravel }] };
  });
  const gone = leaving ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true } : null;
  return (
    <Reanimated.View style={[s.layer, { height }, leaving && s.untouchable, slip]} {...gone}>
      <StepScene.Provider value={scene}>
        <View ref={frame} style={s.fill}>
          <ScrollView ref={page} testID={testID} style={s.fill} scrollEventThrottle={16} keyboardShouldPersistTaps="handled"
            onScroll={(event) => { at.current = event.nativeEvent.contentOffset.y; onScroll?.(event); }} automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </StepScene.Provider>
    </Reanimated.View>
  );
}

/* ---------------- the page behind it all ---------------- */

const sky = report.sky;

/** Morning light, a paper sun and clouds, and a far hill. Each layer moves on a little with every step, the nearest the most. */
function Morning({ step }: { step: number }) {
  const reduce = useReduceMotion();
  const walked = useSharedValue(step);
  useEffect(() => {
    walked.value = reduce ? step : withSpring(step, report.motion.drift);
    return () => cancelAnimation(walked);
  }, [reduce, step, walked]);
  const sun = useAnimatedStyle(() => ({ transform: [{ translateX: -walked.value * sky.sunDrift }, { translateY: walked.value * sky.sunDrift * 0.4 }] }));
  const clouds = useAnimatedStyle(() => ({ transform: [{ translateX: -walked.value * sky.cloudDrift }] }));
  const hill = useAnimatedStyle(() => ({ transform: [{ translateX: -walked.value * sky.hillDrift }] }));
  const c = friendly.color;
  return (
    <View style={s.sky} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <GradientFill stops={sky.light} />
      <Reanimated.View style={[s.sun, sun]}>
        <Svg width={sky.sun.ring * 2} height={sky.sun.ring * 2}>
          <Circle cx={sky.sun.ring} cy={sky.sun.ring} r={sky.sun.ring} fill={c.sunSoft} opacity={sky.ringOpacity} />
          <Circle cx={sky.sun.ring} cy={sky.sun.ring} r={sky.sun.r} fill={c.sunSoft} />
        </Svg>
      </Reanimated.View>
      <Reanimated.View style={[s.clouds, clouds]}>
        <Svg width={sky.cloudWidth} height={sky.cloudHeight} viewBox="0 0 480 180">
          <Path d="M20 150 C6 150 2 130 18 124 C18 104 44 98 54 112 C64 92 98 96 100 118 C122 114 130 146 108 150 Z" fill={c.white} />
          <Path d="M388 62 C376 62 372 46 386 41 C388 25 408 22 416 33 C426 18 452 24 452 41 C470 40 474 62 458 62 Z" fill={c.white} />
        </Svg>
      </Reanimated.View>
      <Reanimated.View style={[s.farHill, hill]}>
        <Svg width="100%" height="100%" viewBox="0 0 600 300" preserveAspectRatio="none">
          <Path d="M0 96 C60 48 150 42 232 72 C300 98 352 96 412 70 C480 40 548 44 600 66 V300 H0 Z" fill={c.hillFar} />
        </Svg>
      </Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, backgroundColor: friendly.color.dawn, overflow: 'hidden' },
  steps: { flex: 1 },
  layer: { position: 'absolute', top: 0, left: 0, right: 0 },
  untouchable: { pointerEvents: 'none' },
  home: { position: 'absolute', pointerEvents: 'none' },
  actions: { flexDirection: 'row-reverse', alignItems: 'center', gap: report.gap },
  actionsStacked: { flexDirection: 'column', alignItems: 'stretch', gap: 0 },
  main: { flex: 1 },
  elsewhere: { minHeight: friendly.target, alignSelf: 'center', flexShrink: 1 },
  elsewhereStacked: { paddingVertical: 0 },
  hint: { flexDirection: 'row', alignItems: 'flex-start', gap: report.gapTight },
  hintWords: { flex: 1, minWidth: 0, color: friendly.color.secondary },

  sky: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  sun: { position: 'absolute', right: sky.sun.right, top: sky.sun.top },
  clouds: { position: 'absolute', left: sky.cloudLeft, top: sky.cloudTop, opacity: sky.cloudOpacity },
  farHill: { position: 'absolute', left: sky.hillLeft, width: sky.hillWidth, bottom: 0, height: sky.hillHeight },
});
