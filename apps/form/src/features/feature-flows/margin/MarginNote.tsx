// Report a problem, “Show us where”: point at the part that went wrong, say what happened, see exactly what goes, send. One page of
// morning light, one paper hill with the action on it and one ladybug stay in place while the steps change, so it feels like a
// short walk and not a stack of forms. What happens after Send is in Outcome.tsx, earlier notes in SentNotes.tsx.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Platform, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { BugFlight, type BugPlace } from '../friendly/BugFlight';
import { CREST_HEIGHT, crestPoint, Ground, stepProgress } from '../friendly/Ground';
import { usePreviewScreen } from '../friendly/preview';
import { friendly } from '../friendly/tokens';
import { ActionButton, GradientFill, LinkAction, useFlowEnv } from '../kit';
import { flow } from '../tokens';
import { CheckStep } from './CheckStep';
import { StepScene, type Rect } from './MiniScreen';
import { EMPTY_NOTE, noteReady, SAMPLE_NOTE, type NoteDraft } from './noteModel';
import { Outcome } from './Outcome';
import { PointStep, type ReportSpot } from './PointStep';
import { report } from './report-tokens';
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

export function MarginNote({ state }: { state: MarginState }) {
  const [at, setAt] = useState<MarginState>(state);
  const [draft, setDraft] = useState<NoteDraft>(state === 'entry' ? EMPTY_NOTE : SAMPLE_NOTE);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  usePreviewScreen(`margin-${at}`);

  const send = () => {
    if (timer.current) clearTimeout(timer.current);
    setAt('sending');
    timer.current = setTimeout(() => setAt('sent'), flow.margin.sendMs);
  };
  const startOver = () => { setDraft(EMPTY_NOTE); setAt('entry'); };

  if (at === 'notes') return <SentNotes onBack={() => setAt('entry')} onNew={startOver} />;
  if (!isStep(at)) {
    return <Outcome state={at} draft={draft} onRetry={send} onKeep={() => setAt('review')} onDone={startOver} onNotes={() => setAt('notes')} />;
  }
  return <Walk step={at} onStep={setAt} draft={draft} onDraft={setDraft} onSend={send} onNotes={() => setAt('notes')} />;
}

/* ---------------- the three steps ---------------- */

/** The page, the hill and the ladybug that stay while the steps change on top of them. */
function Walk({ step, onStep, draft, onDraft, onSend, onNotes }: {
  step: Step; onStep: (step: Step) => void; draft: NoteDraft; onDraft: (draft: NoteDraft) => void; onSend: () => void; onNotes: () => void;
}) {
  const env = useFlowEnv();
  const reduce = useReduceMotion();
  const index = STEPS.indexOf(step);

  // Until it is measured, the hill is a crest, one button and its foot.
  const [groundTop, setGroundTop] = useState(env.height - CREST_HEIGHT - flow.button.minHeight - flow.dock.paddingBottom);
  const [width, setWidth] = useState(env.width);
  const floor = groundTop + report.hill.tuck;

  /** The step on its way out stays for a moment underneath the new one, then goes. */
  const [visit, setVisit] = useState({ id: 0, dir: 1 as 1 | -1 });
  const [leaving, setLeaving] = useState<{ id: number; step: Step } | null>(null);
  useEffect(() => {
    if (!leaving) return undefined;
    const done = setTimeout(() => setLeaving(null), report.motion.leaveMs);
    return () => clearTimeout(done);
  }, [leaving]);

  const [spot, setSpot] = useState<BugPlace | null>(null);
  const [landed, setLanded] = useState(0);
  const picture = useRef<Rect | null>(null);
  const [from, setFrom] = useState<Rect | null>(null);

  const go = useCallback((next: Step) => {
    const dir = STEPS.indexOf(next) > STEPS.indexOf(step) ? 1 : -1;
    if (!reduce) setLeaving({ id: visit.id, step });
    setFrom(picture.current && { ...picture.current, y: picture.current.y - scroll.current });
    setVisit({ id: visit.id + 1, dir });
    scroll.current = 0;
    setAway(false);
    onStep(next);
  }, [onStep, reduce, step, visit.id]);
  const back = index > 0 ? () => go(STEPS[index - 1]) : null;
  const backRef = useRef(back);
  backRef.current = back;
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const pressed = BackHandler.addEventListener('hardwareBackPress', () => { backRef.current?.(); return !!backRef.current; });
    return () => pressed.remove();
  }, []);

  /* The ladybug stands on the chosen part and moves with the page; with nothing chosen, or its part scrolled out of sight, it waits on the hill. */
  const onSpot = useCallback<ReportSpot>((next, rect) => { setSpot(next); picture.current = rect ?? (next && pointRect(next)); }, []);
  const [away, setAway] = useState(false);
  const scroll = useRef(0);
  const offset = useSharedValue(0);
  const riding = !!spot && !away;
  useEffect(() => {
    offset.value = withTiming(riding ? scroll.current : 0, timingConfig(report.motion.settleMs, reduce, motionEasing.inOut));
    return () => cancelAnimation(offset);
  }, [offset, reduce, riding, visit.id]);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    scroll.current = y;
    if (!spot) return;
    const seen = spot.y - y;
    const hidden = seen > groundTop + CREST_HEIGHT / 2 || seen < report.hill.bug * 0.6;
    if (hidden !== away) setAway(hidden);
    if (!hidden) offset.value = y;
  };

  const ground = (x: number) => groundTop + crestPoint(x / width, width).y;
  const waitX = width * stepProgress(index + 1, STEPS.length);
  const waiting: BugPlace = { x: waitX, y: ground(waitX), size: report.hill.bug, facing: 'right' };
  const wasRiding = useRef(riding);
  const walks = !riding && !wasRiding.current;
  useEffect(() => { wasRiding.current = riding; }, [riding, visit.id]);

  const ready = noteReady(draft);
  const shared = { draft, onChange: onDraft, width, height: floor, landed };
  const render = (which: Step, current: boolean): ReactNode => {
    const props = { ...shared, onSpot: current ? onSpot : ignore };
    if (which === 'entry') return <PointStep {...props} onNotes={onNotes} />;
    if (which === 'note') return <TellStep {...props} from={from} onBack={() => go('entry')} onRepoint={() => go('entry')} />;
    return <CheckStep {...props} from={from} onBack={() => go('note')} onRepoint={() => go('entry')} />;
  };
  const layers = [...(leaving ? [leaving] : []), { id: visit.id, step }];

  return (
    <View style={s.page} testID={`margin-screen-${step}`} onLayout={(event) => { if (event.nativeEvent.layout.width > 0) setWidth(event.nativeEvent.layout.width); }}>
      <Morning step={index} />
      <View style={s.steps}>
        {layers.map((layer) => (
          <Layer key={layer.id} dir={visit.dir} leaving={layer.id !== visit.id} height={floor} onScroll={layer.id === visit.id ? onScroll : undefined}
            testID={layer.id === visit.id ? `margin-screen-${step}-scroll` : undefined}>
            {render(layer.step, layer.id === visit.id)}
          </Layer>
        ))}
      </View>
      <Ground testID="margin-ground" step={index + 1} steps={STEPS.length} onLayout={(event) => setGroundTop(event.nativeEvent.layout.y)}>
        {step === 'entry' ? (
          <View style={[s.actions, env.large && s.actionsStacked]}>
            <ActionButton label="Next" testID="margin-start" onPress={() => go('note')} style={env.large ? null : s.main} />
            <LinkAction label="It’s somewhere else" tone="ink" testID="margin-somewhere-else" style={[s.elsewhere, env.large && s.elsewhereStacked]}
              onPress={() => { if (draft.part) onDraft({ ...draft, part: null, phrase: null }); go('note'); }} />
          </View>
        ) : step === 'note' ? (
          <ActionButton label="Check it over" testID="margin-to-review" disabled={!ready} reason="Pick what happened, or write a few words." onPress={() => go('review')} />
        ) : (
          <ActionButton label="Send" icon="send" testID="margin-send" onPress={onSend} />
        )}
      </Ground>
      <BugFlight testID="margin-ladybug" place={riding ? spot : waiting} travel={walks ? 'walk' : 'fly'} ground={ground} scrollY={offset}
        resting={step === 'note' && !draft.part ? 'search' : 'idle'} onLand={() => setLanded((n) => n + 1)} />
    </View>
  );
}

const ignore: ReportSpot = () => undefined;
/** The part under the ladybug on the miniature is where the picture sets off from. */
const pointRect = (spot: BugPlace): Rect => ({ x: spot.x - report.picture.fromWidth / 2, y: spot.y, w: report.picture.fromWidth, h: report.picture.fromWidth });

/** One step's page. On its way out it slips behind the hill the other way, out of reach at once. */
function Layer({ dir, leaving, height, onScroll, testID, children }: {
  dir: 1 | -1; leaving: boolean; height: number; onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void; testID?: string; children: ReactNode;
}) {
  const reduce = useReduceMotion();
  const page = useRef<ScrollView>(null);
  const showEnd = useCallback(() => page.current?.scrollToEnd({ animated: !reduce }), [reduce]);
  const scene = useMemo(() => ({ dir, leaving, showEnd }), [dir, leaving, showEnd]);
  const out = useSharedValue(0);
  useEffect(() => {
    if (leaving) out.value = withTiming(1, timingConfig(report.motion.leaveMs, false));
    return () => cancelAnimation(out);
  }, [leaving, out]);
  const slip = useAnimatedStyle(() => ({ opacity: 1 - out.value, transform: [{ translateX: -dir * out.value * report.motion.leaveTravel }] }));
  const gone = leaving ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true } : null;
  return (
    <Reanimated.View style={[s.layer, { height }, leaving && s.untouchable, slip]} {...gone}>
      <StepScene.Provider value={scene}>
        <ScrollView ref={page} testID={testID} style={s.fill} onScroll={onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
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
  actions: { flexDirection: 'row-reverse', alignItems: 'center', gap: report.gap },
  actionsStacked: { flexDirection: 'column', alignItems: 'stretch', gap: 0 },
  main: { flex: 1 },
  elsewhere: { minHeight: friendly.target, alignSelf: 'center', flexShrink: 1 },
  elsewhereStacked: { paddingVertical: 0 },

  sky: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  sun: { position: 'absolute', right: sky.sun.right, top: sky.sun.top },
  clouds: { position: 'absolute', left: sky.cloudLeft, top: sky.cloudTop, opacity: sky.cloudOpacity },
  farHill: { position: 'absolute', left: sky.hillLeft, width: sky.hillWidth, bottom: 0, height: sky.hillHeight },
});
