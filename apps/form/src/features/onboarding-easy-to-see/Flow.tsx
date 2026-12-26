// Easy to see (ON7). The first page says hello and asks for the most comfortable word size by growing live; the
// second asks for the light. Every page after them, and every picture, follows those two answers. One question a
// page, big words, big round targets, nothing blocked, everything skippable, and no workout ever starts by itself.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { discAt } from './disctokens';
import { Iris } from './Iris';
import { LookProvider, Say, useLook } from './look';
import { LookSheet } from './LookSheet';
import { buildPlan, INITIAL, SAMPLE, STEP_IDS, STEPS, type Answers, type StepId } from './model';
import { BigButton, ExplainSheet, Glyph, RoundButton, Settle, type Explain } from './parts';
import { CareStep } from './screens/Care';
import { GoalStep } from './screens/Goal';
import { HelloStep } from './screens/Hello';
import { KitStep } from './screens/Kit';
import { LightStep } from './screens/Light';
import { PlanStep } from './screens/Plan';
import { ReadyStep } from './screens/Ready';
import { StartStep } from './screens/Start';
import { WeekStep } from './screens/Week';
import { YouStep } from './screens/You';
import { focus, LIGHT_IDS, measure as M, SIZE_STEPS } from './tokens';
import type { StepProps } from './types';

const BODY: Record<StepId, (props: StepProps) => React.ReactNode> = {
  hello: HelloStep, light: LightStep, goal: GoalStep, start: StartStep, week: WeekStep,
  kit: KitStep, care: CareStep, you: YouStep, plan: PlanStep, ready: ReadyStep,
};

/** `state` opens a step, or a step and one of its sub-views: `plan`, `care-pause`, `ready-try`. */
export function parseState(state: string | undefined): { step: StepId; open?: string } {
  const step = STEP_IDS.find((id) => state === id || state?.startsWith(`${id}-`)) ?? 'hello';
  return { step, open: state && state !== step ? state : undefined };
}

/** `&look=clear-3` in a review address opens any step in a given light and word size. */
export function parseLook(value: string | null): Partial<Answers> {
  const [light, size] = (value ?? '').split('-');
  const id = LIGHT_IDS.find((known) => known === light);
  const step = SIZE_STEPS.find((known) => String(known) === size);
  return { ...(id ? { light: id } : null), ...(step === undefined ? null : { size: step }) };
}

function addressLook(): Partial<Answers> {
  return Platform.OS === 'web' && typeof window !== 'undefined' && window.location ? parseLook(new URLSearchParams(window.location.search).get('look')) : {};
}

export function EasyToSee({ initialState }: { initialState?: string }) {
  const [first] = useState(() => parseState(initialState));
  const [answers, setAnswers] = useState<Answers>(() => ({ ...(STEP_IDS.indexOf(first.step) > 1 ? sampleFor(first) : INITIAL), ...addressLook() }));
  const set = useCallback((patch: Partial<Answers>) => setAnswers((current) => ({ ...current, ...patch })), []);
  return (
    <LookProvider choice={answers}>
      <Shell first={first} a={answers} set={set} />
    </LookProvider>
  );
}

function sampleFor({ step, open }: { step: StepId; open?: string }): Answers {
  if (open === 'care-check') return { ...SAMPLE, worsening: null };
  if (open === 'care-pause' || open === 'plan-resting') return { ...SAMPLE, worsening: 'yes' };
  if (open === 'plan-waiting' || open === 'ready-waiting') return { ...SAMPLE, areas: ['other'], worsening: 'yes' };
  if (step === 'goal') return { ...SAMPLE, goals: [] };
  return SAMPLE;
}

function report(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

function Shell({ first, a, set }: { first: { step: StepId; open?: string }; a: Answers; set: (patch: Partial<Answers>) => void }) {
  const look = useLook();
  const { c, width } = look;
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(first.step);
  const [open, setOpen] = useState(first.open);
  const [closing, setClosing] = useState(false);
  const [explain, setExplain] = useState<Explain | null>(null);
  const [lookOpen, setLookOpen] = useState(false);
  const [sub, setSub] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  /** Bumped to return a step to its first view; every answer lives in `a`, so nothing is lost. */
  const [visit, setVisit] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const at = useRef({ y: 0, view: 0, content: 0 });
  /** Scroll offset, so the round behind the picture moves with the page. */
  const drift = useSharedValue(0);
  const [origin, setOrigin] = useState({ x: width / 2, y: 300, r: 120 });
  const index = STEP_IDS.indexOf(step);
  const headerHeight = insets.top + M.header + M.gap;

  useEffect(() => { report(sub ?? open ?? step); }, [step, sub, open]);

  const go = useCallback((next: StepId) => {
    const from = STEP_IDS.indexOf(step);
    const to = STEP_IDS.indexOf(next);
    const back = to < from;
    // Forward opens from this page's round; back closes into the round of the page we return to.
    const disc = discAt[back ? next : step];
    setOrigin({ x: disc.x * width, y: headerHeight + disc.y - (back ? 0 : at.current.y), r: disc.r });
    setClosing(back);
    setOpen(undefined); setSub(null); setExplain(null);
    setStep(next);
    at.current.y = 0; drift.value = 0;
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [drift, headerHeight, step, width]);
  const part = useCallback((name: string | undefined) => {
    setOpen(name); setSub(name ?? null);
    at.current.y = 0; drift.value = 0;
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [drift]);
  const top = useCallback((y = 0) => { at.current.y = y; drift.value = y; scroll.current?.scrollTo({ y, animated: false }); }, [drift]);
  const next = () => {
    // A named sore spot always passes the "new, severe or getting worse" check; an unanswered check counts as unsure.
    if (step === 'care' && a.areas.length && open !== 'care-pause') {
      if (open !== 'care-check') { part('care-check'); return; }
      if (a.worsening !== 'no') { if (a.worsening === null) set({ worsening: 'unsure' }); part('care-pause'); return; }
    }
    const to = STEP_IDS[index + 1];
    if (to) go(to);
  };
  const back = () => {
    if (open === 'care-pause') { part('care-check'); return; }
    if (open === 'care-check') { part(undefined); return; }
    if (step === 'ready' && (sub ?? open)?.startsWith('ready-')) { setVisit((v) => v + 1); part(undefined); return; }
    const to = STEP_IDS[index - 1];
    if (to) go(to);
  };

  const checkMore = () => setMore(at.current.content - at.current.view - at.current.y > 40);
  const Body = BODY[step];
  const props: StepProps = { a, set, ask: setExplain, next, go, view: setSub, top, open };
  const tone = STEPS[index].tone;
  const nextTone = STEPS[Math.min(index + 1, STEPS.length - 1)].tone;
  const disc = discAt[step];

  const pill = (
    <Settle from={0.9}>
      <Pressable testID="ets-more" accessibilityRole="button" accessibilityLabel="More below" onPress={() => scroll.current?.scrollTo({ y: at.current.y + at.current.view * 0.75, animated: !look.still })}
        style={({ pressed }) => [s.more, step === 'ready' && s.moreRow, { backgroundColor: c.tile, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
        <Say role="small" align="center" style={[s.moreWord, { fontSize: Math.min(look.px('small'), M.moreMax), lineHeight: M.moreMax * 1.2 }]}>More</Say>
        <Glyph name="down" size={24} color={c.ink} />
      </Pressable>
    </Settle>
  );

  if (step === 'hello') {
    return (
      <View testID="easy-to-see" style={s.root}>
        <Iris color={c.page[tone]} page={step} origin={origin} closing={closing} />
        <Body {...props} />
        <ExplainSheet item={explain} onClose={() => setExplain(null)} />
      </View>
    );
  }
  return (
    <View testID="easy-to-see" style={s.root}>
      <Iris color={c.page[tone]} page={step} origin={origin} closing={closing} />
      {step === 'ready' ? null : <View pointerEvents="none" style={s.under}><Disc key={step} x={disc.x * width} y={headerHeight + disc.y} r={disc.r} color={look.disc(tone, nextTone)} drift={drift} /></View>}
      <View style={[s.header, { paddingTop: insets.top + M.tight }]}>
        <RoundButton glyph="back" label="Back" onPress={back} testID="ets-back" size={M.header} />
        <Beads index={index} />
        <Pressable testID="ets-look" accessibilityRole="button" accessibilityLabel="Change how this looks" onPress={() => setLookOpen(true)}
          style={({ pressed }) => [s.eye, { backgroundColor: c.tile, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.93 : 1 }] }]}>
          <Glyph name="eye" size={34} color={c.ink} weight={2.4} />
        </Pressable>
      </View>
      <View style={s.fill}>
        <ScrollView ref={scroll} testID="ets-scroll" style={s.fill} contentContainerStyle={s.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16} onScroll={(e) => { at.current.y = e.nativeEvent.contentOffset.y; drift.value = at.current.y; checkMore(); }}
          onLayout={(e: LayoutChangeEvent) => { at.current.view = e.nativeEvent.layout.height; checkMore(); }}
          onContentSizeChange={(_w, h) => { at.current.content = h; checkMore(); }}>
          <View key={`${step}-${visit}-${open?.startsWith('care') ? open : ''}`} testID={`ets-step-${step}`} style={s.page}><Body {...props} /></View>
        </ScrollView>
      </View>
      {step === 'ready' ? (more ? <View style={[s.over, { paddingBottom: insets.bottom + M.tight }]}>{pill}</View> : null) : (
        <View style={[s.footer, { paddingBottom: insets.bottom + M.gap }]}>
          {more ? pill : null}
          <View style={s.fill}><BigButton label={nextLabel(step, a, open, look.small || look.roomy)} glyph={more && look.small && look.roomy ? null : 'next'} onPress={next} testID="ets-next" /></View>
        </View>
      )}
      <LookSheet visible={lookOpen} a={a} set={set} onClose={() => setLookOpen(false)} />
      <ExplainSheet item={explain} onClose={() => setExplain(null)} />
    </View>
  );
}

/** Nothing blocks the way: an unanswered question simply says what happens if you go on. */
function nextLabel(step: StepId, a: Answers, open?: string, short?: boolean): string {
  switch (step) {
    case 'light': return 'Looks good';
    case 'goal': return a.goals.length ? 'Next' : short ? 'Skip' : 'Decide later';
    case 'start': return a.start ? 'Next' : short ? 'Skip' : 'Skip, start gently';
    case 'kit': return a.place ? 'Next' : short ? 'Skip' : 'Skip, use a chair';
    case 'care': return open === 'care-check' && a.worsening === null ? (short ? 'Not sure' : 'I’m not sure, go on') : a.areas.length || a.careNone ? 'Next' : 'Skip this';
    case 'you': return a.name.trim() || a.bodyKg !== null ? short ? 'Next' : 'Make my plan' : short ? 'Skip' : 'Skip, make my plan';
    case 'plan': return !buildPlan(a).moves.length ? 'Next' : short ? 'Use this' : 'Use this plan';
    default: return 'Next';
  }
}

function Disc({ x, y, r, color, drift }: { x: number; y: number; r: number; color: string; drift: SharedValue<number> }) {
  const { still } = useLook();
  const scale = useSharedValue(still ? 1 : 0.2);
  useEffect(() => { scale.value = still ? 1 : withSpring(1, focus.spring); }, [scale, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: -drift.value }, { scale: scale.value }] }));
  return <Reanimated.View pointerEvents="none" style={[s.disc, { left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: color }, motion]} />;
}

function Beads({ index }: { index: number }) {
  const { c, small, px } = useLook();
  const round = small ? { width: M.beadSmall, height: M.beadSmall } : null;
  return (
    <View style={[s.beads, small && s.beadsSmall]} accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${index + 1} of ${STEPS.length}, ${STEPS[index].label}`}
      accessibilityValue={{ min: 1, max: STEPS.length, now: index + 1 }} testID="ets-progress">
      {STEPS.map((step, i) => i === index ? (
        <View key={step.id} style={[s.beadNow, { backgroundColor: c.ink }]}><Say role="strong" color={c.onInk} style={{ fontSize: Math.min(px('strong'), M.beadNumber), lineHeight: M.beadNow }}>{String(i + 1)}</Say></View>
      ) : <View key={step.id} style={[s.bead, round, { borderColor: c.ink, backgroundColor: i < index ? c.ink : 'transparent' }]} />)}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  /** Clips the round by itself, so nothing can scroll the whole page sideways to reach its far edge. */
  under: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' },
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: M.gutter, paddingBottom: M.tight, gap: M.tight },
  eye: { width: M.header, height: M.header, borderRadius: M.header / 2, alignItems: 'center', justifyContent: 'center' },
  beads: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: M.beadGap },
  beadsSmall: { gap: M.beadGapSmall },
  bead: { width: M.bead, height: M.bead, borderRadius: M.bead / 2, borderWidth: M.beadEdge },
  beadNow: { minWidth: M.beadNow, height: M.beadNow, borderRadius: M.beadNow / 2, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, paddingBottom: M.gap },
  page: { flexGrow: 1, paddingHorizontal: M.gutter },
  disc: { position: 'absolute' },
  more: { minWidth: M.button, height: M.button, borderRadius: M.button / 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: M.tight },
  /** The last pages carry their own buttons, so the hint has a slim row to itself until the end is in view. It never lies over a button. */
  over: { alignItems: 'center', paddingTop: M.tight },
  moreRow: { flexDirection: 'row', height: M.more, paddingHorizontal: M.gutter, gap: M.tight },
  moreWord: { marginBottom: -M.tight / 2 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: M.tight, paddingHorizontal: M.gutter, paddingTop: M.tight },
});
