// Onboarding: Ready in a minute. A sentence about you is already filled in with sensible guesses; you fix what is
// wrong with one thumb while a kettle warms, and the same sentence comes back as the plan's own list of
// assumptions. Three quick stops, then the plan. Fictional and local: nothing is saved or sent.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Counter, LookSwitch } from './Counter';
import { Ending, FirstMove } from './Ending';
import { FigureSheet } from './figure/FigureSheet';
import { buildPlan, needsCare, needsCheck, NO_EDITS, START, tell, type Answers, type Draft, type Edits, type Field, type Goal, type LoadUnit, type Worsening } from './model';
import { CheckPad, Goals, OptionPad } from './Options';
import { CareNote, PlanScreen, UrgentSheet } from './PlanScreen';
import { Kettle, KETTLE_RATIO } from './scene/Kettle';
import { SceneSheet } from './scene/SceneSheet';
import { Sky } from './scene/Sky';
import { FlightLayer, Sentence, type Part } from './Sentence';
import { StartSheet } from './StartSheet';
import { color, layout, motion, space, stroke, target } from './tokens';
import { HelpDot, LookProvider, MainButton, Pop, QuietButton, Rise, RoundButton, Sheet, T, useLook, type Explain } from './ui';
import { WHY } from './words';

export const SCREENS = ['hello', 'time', 'place', 'check', 'plan', 'start', 'first-move', 'saved'] as const;
export type Screen = (typeof SCREENS)[number];

/** What a reviewer sees when a later screen is opened directly: a person who picked a goal and corrected one guess. */
const DEMO: Draft = tell(tell(START, 'goal', 'everyday'), 'days', 2);
const DEMO_SORE: Draft = tell(tell(DEMO, 'kit', ['chair', 'dumbbells']), 'ease', ['knees']);

export function OnboardingMinute({ initialScreen }: { initialScreen?: string }) {
  const [name, ...options] = (initialScreen ?? 'hello').split('-easy');
  if (name.startsWith('art-scene')) return <SceneSheet state={name} />;
  if (name.startsWith('art-figure')) return <FigureSheet state={name} />;
  return (
    <LookProvider initialEasy={options.length > 0}>
      <Flow initial={name} />
    </LookProvider>
  );
}

function announce(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

/** The words asked about on each stop, in the order the tray offers them. */
const STOPS: Partial<Record<Screen, readonly Field[]>> = { time: ['experience', 'minutes', 'days'], place: ['place', 'kit', 'ease'] };
const HEAT: Record<Screen, 0 | 1 | 2 | 3 | 4> = { hello: 0, time: 1, place: 2, check: 3, plan: 4, start: 4, 'first-move': 4, saved: 4 };
const TO_GO: Partial<Record<Screen, string>> = { hello: '1 minute', time: '40 sec to go', place: '20 sec to go', check: 'Nearly there' };

function Flow({ initial }: { initial: string }) {
  const look = useLook();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const asked = initial === 'care' ? 'plan' : initial === 'plan-change' || initial === 'plan-move' ? 'plan' : initial;
  const first: Screen = (SCREENS as readonly string[]).includes(asked) ? asked as Screen : 'hello';
  const [trail, setTrail] = useState<readonly Screen[]>(first === 'hello' ? ['hello'] : ['hello', first]);
  const screen = trail[trail.length - 1];
  const [draft, setDraft] = useState<Draft>(() => {
    if (first === 'hello') return START;
    if (initial === 'check') return DEMO_SORE;
    if (initial === 'care') return { ...DEMO_SORE, answers: { ...DEMO_SORE.answers, worsening: 'yes' } };
    return DEMO;
  });
  const [edits, setEdits] = useState<Edits>(NO_EDITS);
  const [unit, setUnit] = useState<LoadUnit>('lb');
  const [active, setActive] = useState<Field>(() => STOPS[first]?.[0] ?? 'experience');
  const [nudge, setNudge] = useState(0);
  const [topic, setTopic] = useState<Explain | null>(null);
  const [urgent, setUrgent] = useState(false);
  const [frame, setFrame] = useState({ width: windowWidth, height: windowHeight });
  // Honest timing: measured on this phone from the first answer to the plan, and only said when it was measured.
  const startedAt = useRef<number | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scroll = useRef<ScrollView | null>(null);

  useEffect(() => { announce(screen); }, [screen]);
  useEffect(() => () => { if (advance.current) clearTimeout(advance.current); }, []);
  const cancelAdvance = () => { if (advance.current) { clearTimeout(advance.current); advance.current = null; } };

  const open = useCallback((next: Screen) => {
    if (advance.current) clearTimeout(advance.current);
    if (next === 'plan' && startedAt.current !== null) { setSeconds(Math.max(1, Math.round((Date.now() - startedAt.current) / 1000))); startedAt.current = null; }
    const stop = STOPS[next];
    if (stop) setActive(stop[0]);
    setTrail((all) => [...all, next]);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);
  const back = () => {
    cancelAdvance();
    const next = trail[trail.length - 2];
    const stop = next && STOPS[next];
    if (stop) setActive(stop[stop.length - 1]);
    setTrail((all) => (all.length > 1 ? all.slice(0, -1) : all));
  };

  const onTell = <F extends Field>(field: F, value: Answers[F]) => {
    setDraft((d) => tell(d, field, value));
    setNudge((n) => n + 1);
    cancelAdvance();
    // Single answers move on by themselves once the choice has been seen to land. Lists wait for the person.
    const stop = STOPS[screen];
    const next = stop?.[stop.indexOf(field) + 1];
    if (next && field !== 'kit') advance.current = setTimeout(() => setActive((now) => (now === field ? next : now)), look.still ? 420 : 520);
  };
  const onWorsening = (value: Worsening) => { setDraft((d) => ({ ...d, answers: { ...d.answers, worsening: value } })); setNudge((n) => n + 1); };
  const pick = (field: Field) => { cancelAdvance(); setActive(field); };
  const begin = (_goal: Goal) => { startedAt.current ??= Date.now(); open('time'); };
  // The one question with no safe guess is always shown before the plan, even to someone happy with the rest.
  const unseen = screen === 'place' && active !== 'ease' && draft.answers.ease === null;
  const next = () => (unseen ? pick('ease') : open(screen === 'time' ? 'place' : screen === 'place' && needsCheck(draft.answers) ? 'check' : 'plan'));

  const signIn = () => setTopic({ title: 'Welcome back', body: ['Sign-in opens here in the app. This preview has no accounts, and nothing you tap is saved or sent.'] });
  const onFrame = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width && height) setFrame({ width, height });
  };
  const short = frame.height < layout.shortWindow;
  const quick = screen === 'hello' || screen === 'time' || screen === 'place' || screen === 'check';
  const plan = buildPlan(draft.answers, edits);

  return (
    <FlightLayer style={s.fill}>
      <View style={[s.fill, { backgroundColor: look.cream }]} onLayout={onFrame} testID="onboarding-minute">
        {quick ? (
          <>
            <Sky stage={HEAT[screen] as 0 | 1 | 2 | 3} width={frame.width} height={frame.height} still={look.still} plain={look.easy} />
            <TopBar screen={screen} onBack={trail.length > 1 ? back : undefined} top={insets.top} />
            <ScrollView ref={scroll} style={s.fill} contentContainerStyle={s.grow} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={s.words}>
                {screen === 'hello' ? (
                  <Rise key="hello" style={s.hello}>
                    <T role={short ? 'title' : 'hero'} accessibilityRole="header">Your first plan, before the kettle boils.</T>
                    {short ? null : <T role="body">A few taps. No typing, no account.</T>}
                  </Rise>
                ) : screen === 'check' ? (
                  <Rise key="check" style={s.hello}>
                    <T role="title" accessibilityRole="header">Thanks for telling us.</T>
                    <T role="body">One quick check, so we know what to leave out.</T>
                  </Rise>
                ) : (
                  <Rise key={screen}>
                    <Sentence testID="minute-sentence" draft={draft} active={active} onPick={pick} onPicture small={short} parts={linesFor(screen, short || look.large)} />
                  </Rise>
                )}
              </View>
              <Stand heat={HEAT[screen]} nudge={nudge} hero={screen === 'hello'}
                tag={screen === 'time' || screen === 'place' ? { moves: plan.moves.length, minutes: plan.minutes } : null} />
              <Counter width={frame.width}>
                {screen === 'hello' ? (
                  <Rise order={1} style={s.pad}>
                    <View style={s.head}>
                      <T role="question" accessibilityRole="header" style={s.shrink}>What’s it for?</T>
                      <HelpDot topic={WHY.goal} onOpen={setTopic} />
                      {short ? <><View style={s.fill} /><QuietButton label="Sign in" testID="minute-sign-in" style={s.start} onPress={signIn} /></> : null}
                    </View>
                    <Goals draft={draft} onTell={onTell} after={begin} short={short} />
                    {short ? null : <QuietButton label="I already have an account" testID="minute-sign-in" style={s.start} onPress={signIn} />}
                  </Rise>
                ) : screen === 'check' ? (
                  <Rise order={1} style={s.pad}>
                    <CheckPad field="ease" draft={draft} onTell={onTell} onWorsening={onWorsening} onExplain={setTopic} />
                    {needsCare(draft.answers) ? <CareNote answers={draft.answers} onUrgent={() => setUrgent(true)} /> : null}
                  </Rise>
                ) : (
                  <Rise key={active} from={space.s14} style={[s.pad, !look.large && !short && s.padSteady]}>
                    <OptionPad field={active} draft={draft} onTell={onTell} onWorsening={onWorsening} onExplain={setTopic} short={short && !look.large} />
                  </Rise>
                )}
              </Counter>
            </ScrollView>
            {screen === 'hello' ? <View style={{ height: insets.bottom, backgroundColor: look.cream }} /> : (
              <View style={[s.foot, { backgroundColor: look.cream, paddingBottom: insets.bottom + space.s14 }]}>
                <MainButton testID="minute-next" onPress={next} disabled={screen === 'check' && draft.answers.worsening === null}
                  label={screen === 'time' || unseen ? 'Looks right' : screen === 'check' ? 'Make my plan' : draft.answers.ease === null ? 'Skip this, make my plan' : 'Make my plan'} />
              </View>
            )}
          </>
        ) : null}
        {screen === 'plan' || screen === 'start' ? (
          <PlanScreen draft={draft} edits={edits} setEdits={setEdits} unit={unit} setUnit={setUnit} seconds={seconds} width={frame.width} onTell={onTell} onWorsening={onWorsening}
            onExplain={setTopic} onUrgent={() => setUrgent(true)} onBack={back} onStart={() => open('start')}
            initialField={initial === 'plan-change' ? 'kit' : null} initialMove={initial === 'plan-move' ? 0 : null} />
        ) : null}
        {screen === 'start' ? <StartSheet plan={plan} answers={draft.answers} unit={unit} onClose={back} onStart={() => open('first-move')} onLater={() => open('saved')} /> : null}
        {screen === 'first-move' ? <FirstMove plan={plan} answers={draft.answers} unit={unit} width={frame.width} height={frame.height} onBack={back} onExplain={setTopic} /> : null}
        {screen === 'saved' ? <Ending plan={plan} answers={draft.answers} width={frame.width} height={frame.height} onBack={back} onOpenPlan={() => open('plan')} /> : null}
        {topic ? (
          <Sheet title={topic.title} onClose={() => setTopic(null)} testID="minute-explain">
            {topic.body.map((line) => <T key={line}>{line}</T>)}
            {topic.source ? <T role="small" soft>{topic.source}</T> : null}
          </Sheet>
        ) : null}
        {urgent ? <UrgentSheet onClose={() => setUrgent(false)} /> : null}
      </View>
    </FlightLayer>
  );
}

/** Short windows drop the line already answered, so the tray keeps its room. */
function linesFor(screen: Screen, tight: boolean): readonly Part[] {
  if (screen === 'time') return [...(tight ? [] : ['I’d\u00a0like', 'goal' as const, '.']), 'I’ve\u00a0done', 'experience', '. I\u00a0can spare', 'minutes', ',', 'days', 'a week.'];
  return ['I’ll\u00a0train', 'place', 'with', 'kit', '. Please go easy on', 'ease', '.'];
}

/* ---------------- top bar ---------------- */

const QUICK: readonly Screen[] = ['hello', 'time', 'place', 'plan'];

function TopBar({ screen, onBack, top }: { screen: Screen; onBack?: () => void; top: number }) {
  const look = useLook();
  const step = screen === 'check' ? 2 : Math.max(0, QUICK.indexOf(screen));
  return (
    <View style={[s.top, { paddingTop: top + space.s8 }]}>
      {onBack ? <RoundButton icon="arrow-left" label="Back" onPress={onBack} testID="minute-back" /> : <T role="wordmark">form</T>}
      <View style={s.progress} accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${step + 1} of 4. ${TO_GO[screen] ?? ''}`}
        accessibilityValue={{ min: 1, max: 4, now: step + 1 }}>
        <View style={s.bubbles}>
          {QUICK.map((q, i) => (
            <Pop key={q} when={i <= step} amount={0.5}>
              <View style={[s.bubble, { borderColor: look.ink }, i <= step && { backgroundColor: look.ink }, i === step && s.bubbleOn]} />
            </Pop>
          ))}
        </View>
        {look.large ? null : <T role="smallStrong" numberOfLines={1}>{TO_GO[screen] ?? ''}</T>}
      </View>
      <LookSwitch />
    </View>
  );
}

/* ---------------- the kettle on the counter ---------------- */

/** Whatever room is left between the words and the counter belongs to the kettle. */
function Stand({ heat, nudge, hero, tag }: { heat: 0 | 1 | 2 | 3 | 4; nudge: number; hero: boolean; tag: { moves: number; minutes: number } | null }) {
  const { still, easy } = useLook();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const size = Math.min(room.width * (hero ? 0.86 : 0.6), (room.height + layout.kettleSink) / KETTLE_RATIO);
  const shown = room.height > target.comfy;
  const scale = useSharedValue(0);
  const x = useSharedValue(0);
  const goal = size / layout.kettleBase;
  const side = hero ? 0 : room.width * 0.17;
  const ready = room.width > 0;
  const placed = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (still || !placed.current) { scale.value = goal; x.value = side; placed.current = true; return; }
    scale.value = withSpring(goal, { ...motion.settle, reduceMotion: ReduceMotion.Never });
    x.value = withSpring(side, { ...motion.settle, reduceMotion: ReduceMotion.Never });
  }, [goal, side, still, ready, scale, x]);
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { scale: scale.value }] }));
  return (
    <View style={s.stand} onLayout={(e) => setRoom({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {ready && shown ? (
        <Reanimated.View pointerEvents="none" style={[s.kettle, { width: layout.kettleBase, left: (room.width - layout.kettleBase) / 2, bottom: -layout.kettleSink }, place]}>
          <Kettle size={layout.kettleBase} heat={easy ? 0 : heat} still={still} nudge={nudge} />
        </Reanimated.View>
      ) : null}
      {ready && shown && tag && room.height > layout.tile ? <Tag {...tag} /> : null}
    </View>
  );
}

/** The paper tag keeps score: what the first workout looks like with the answers so far. It swings when that changes. */
function Tag({ moves, minutes }: { moves: number; minutes: number }) {
  const { still } = useLook();
  const swing = useSharedValue(-5);
  const key = `${moves}-${minutes}`;
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key || still) { seen.current = key; return; }
    seen.current = key;
    const opts = { reduceMotion: ReduceMotion.Never };
    swing.value = withSequence(withTiming(7, { duration: 130, ...opts }), withDelay(0, withSpring(-5, { stiffness: 90, damping: 5, mass: 0.7, ...opts })));
  }, [key, still, swing]);
  const hang = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value}deg` }] }));
  return (
    <Reanimated.View style={[s.tag, hang]} accessible accessibilityLiveRegion="polite" accessibilityLabel={`First workout so far: ${moves} moves, about ${minutes} minutes`}>
      <View style={s.tagHole} />
      <T role="smallStrong" tint={color.inkSoft}>First workout</T>
      <T role="question" tint={color.ink}>{`${moves} moves`}</T>
      <T role="smallStrong" tint={color.action}>{`about ${minutes} min`}</T>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  shrink: { flexShrink: 1 },
  words: { paddingHorizontal: layout.gutter, paddingTop: space.s12 },
  hello: { gap: space.s8 },
  start: { alignSelf: 'flex-start', paddingHorizontal: space.s4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: layout.gutter, minHeight: layout.topBar },
  progress: { flex: 1, gap: space.s2 },
  bubbles: { flexDirection: 'row', alignItems: 'center', gap: space.s6, minHeight: layout.bubbleOn },
  bubble: { width: layout.bubble, height: layout.bubble, borderRadius: radiusOf(layout.bubble), borderWidth: stroke.bold },
  bubbleOn: { width: layout.bubbleOn, height: layout.bubbleOn, borderRadius: radiusOf(layout.bubbleOn) },
  // Drawn over the counter, so the fire under the kettle shows.
  stand: { flex: 1, minHeight: space.s24, zIndex: 1 },
  kettle: { position: 'absolute', transformOrigin: 'bottom' },
  pad: { gap: space.s8 },
  padSteady: { minHeight: layout.padMin + target.min },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: target.min },
  foot: { paddingHorizontal: layout.gutter, paddingTop: space.s6 },
  tag: {
    position: 'absolute', left: layout.gutter, bottom: space.s28, width: layout.tagWidth, backgroundColor: color.cream, borderRadius: space.s14,
    paddingHorizontal: space.s12, paddingTop: space.s16, paddingBottom: space.s10, transformOrigin: 'top',
  },
  tagHole: { position: 'absolute', top: space.s6, alignSelf: 'center', width: space.s8, height: space.s8, borderRadius: space.s4, backgroundColor: color.creamEdge },
});
function radiusOf(size: number) { return size / 2; }
