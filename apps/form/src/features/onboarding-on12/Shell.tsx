// ON12, "The next twelve weeks". One path stays on screen from the first page to the first session, and every answer redraws
// it. This file owns the answers, the way forward and back, the ground behind the content and the path with its caption.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewReducedMotion, usePreviewTextScale } from '../shared/previewEnvironment';
import { isScreen, questionsFor, readyFor, routeFor, sampleFor, SPEC, type ScreenName } from './flow';
import { buildWeeks, describeWeek, hasWeights, missNote, shortOf, START, STRETCHES, totalSessions, WEEKS, type Answers } from './model';
import { TwelveWeeks, type PathView } from './Path';
import { AsideOf, FootOf, ScreenOf, type Local } from './screens';
import { current, type Workout } from './workout';
import { Drawer, type DrawerId } from './sheets';
import { CLEAR_SCALE, CLEAR_TONES, DEFAULT_FACE, FACES, K, sp, st, T, TONES, type FaceId, type GroundId } from './tokens';
import { Help, SettingContext, Txt, useKeyboard, useSetting, type Setting } from './ui';

export type Note = { text: string; /** The answers before the change, for Undo beside it. */ before: Answers | null };
export type Change = (patch: Partial<Answers>, note?: string) => void;

const asked = (name: string): string | null => { try { return Platform.OS === 'web' ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };
const faceOf = (): FaceId => { const f = asked('face'); return f && f in FACES ? f as FaceId : DEFAULT_FACE; };

export function Onboarding12({ initial }: { initial?: string }) {
  const first: ScreenName = isScreen(initial) ? initial : 'welcome';
  const [answers, setAnswers] = useState<Answers>(() => ({ ...sampleFor(first), look: asked('look') === 'clear' ? 'clear' : 'standard' }));
  const [screen, setScreen] = useState<ScreenName>(first), [note, setNote] = useState<Note | null>(null), [selected, setSelected] = useState<number | null>(first === 'session' ? 1 : null);
  const [drawer, setDrawer] = useState<DrawerId | null>(null), [local, setLocal] = useState<Local>({ stretch: 0, moment: 0, tab: 'first', missedTab: 'week', stage: null, byBody: false }), [kept, setWorkout] = useState<Workout | null>(null);
  const { width, height } = useWindowDimensions(), insets = useSafeAreaInsets(), previewScale = usePreviewTextScale();
  const systemStill = useReduceMotion(), previewStill = usePreviewReducedMotion(), still = systemStill || previewStill;
  const spec = SPEC[screen], clear = answers.look === 'clear', scale = (previewScale ?? 1) * (clear ? CLEAR_SCALE : 1), large = scale > 1.5;
  const [face] = useState(faceOf);
  const tall = Math.min(height, K.phoneHigh), short = tall < 700;
  const narrow = Math.min(width, K.phone) < K.narrow;
  // The words change colour halfway through the change of light, so they are never pale on pale.
  const [lit, setLit] = useState<GroundId>(spec.ground), ground = still ? spec.ground : lit;
  useEffect(() => { const id = setTimeout(() => setLit(spec.ground), T.lights * 0.35); return () => clearTimeout(id); }, [spec.ground]);
  const setting = useMemo<Setting>(() => ({ narrow, tone: (clear ? CLEAR_TONES : TONES)[ground], ground, face: FACES[face], scale, large, still, clear, short }), [narrow, clear, ground, face, scale, large, still, short]);

  const workout = current(answers, kept), finished = workout.closed, closing = finished && screen === 'workout';
  const route = routeFor(answers), index = route.indexOf(screen), questions = questionsFor(answers), asking = questions.indexOf(screen);
  const weeks = useMemo(() => buildWeeks(answers), [answers]);
  const scroll = useRef<ScrollView | null>(null);

  useEffect(() => { if (Platform.OS === 'web' && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); }, [screen]);

  const go = useCallback((to: ScreenName) => {
    setScreen(to); setNote(null); setSelected(to === 'session' ? 1 : null); setLocal((l) => ({ ...l, stretch: 0, moment: 0, missedTab: 'week' })); offset.current = 0; scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);
  useEffect(() => { if (closing) { offset.current = 0; scroll.current?.scrollTo({ y: 0, animated: false }); } }, [closing]);
  useKeyboard(screen, note?.before === null ? note.text : null);
  // An answer that opens something further down brings it into view. Positions are measured when they are needed.
  const marks = useRef<Record<string, View | null>>({}), frame = useRef<View | null>(null), offset = useRef(0);
  const mark = (id: string) => (el: View | null) => { marks.current[id] = el; };
  const reach = (id: string, until = id, opening = false) => { setTimeout(() => {
    const from = marks.current[id], end = marks.current[until] ?? from; if (!from || !end) return;
    frame.current?.measureInWindow((_x, top, _w, high) => from.measureInWindow((_a, y) => end.measureInWindow((_b, endY, _c, endHigh) => {
      if (y < top || endY + endHigh > top + high - K.reach) scroll.current?.scrollTo({ y: Math.max(0, offset.current + y - top - sp.n14), animated: !still });
    })));
  }, opening ? T.slide + T.settle : T.settle); };
  const next = () => { if (index < route.length - 1) go(route[index + 1]); };
  const back = () => { if (index > 0) go(route[index - 1]); };
  const change = useCallback<Change>((patch, text) => {
    setAnswers((now) => { if (text) setNote({ text, before: now }); return { ...now, ...patch }; });
    if (text) setSelected(null);
  }, []);
  const undo = () => { if (note?.before) { const { before } = note; setAnswers(before); setNote({ text: 'Put back as it was.', before: null }); } };
  const chooseWeek = (n: number) => { setNote(null); setSelected(n); if (screen === 'notice') setLocal((l) => ({ ...l, stretch: STRETCHES.findIndex((s) => n >= s.weeks[0] && n <= s.weeks[1]) })); };

  const short_ = shortOf(answers);
  const size = closing ? 'mid' : screen === 'save' && tall < K.veryShort ? 'none' : spec.path;
  const pathHeight = size === 'none' ? 0 : size === 'slim' ? K.path.slim : large || (short && size === 'low') ? K.path.least
    : !short ? K.path[size] + (tall > 800 ? K.path.roomy[size] : 0) : K.path[size === 'low' || tall < K.veryShort || closing ? 'low' : 'mid'];
  const view: PathView = closing ? 'plan' : screen === 'missed' && local.missedTab === 'habit' ? 'habit' : large && (size === 'low' || spec.view === 'spread') ? 'plain' : spec.view;
  const stretch = screen === 'notice' && selected === null ? STRETCHES[local.stretch].weeks : screen === 'plan' && local.tab === 'weeks' && selected === null ? local.stage : screen === 'ready' || closing ? WEEK_ONE : null;

  const words = selected && screen !== 'session' ? describeWeek(answers, weeks, selected) : screen === 'notice' ? (local.stretch === 0 && answers.experience === 'regular' ? FINDING : STRETCH_WORDS[local.stretch]) : null;
  const caption = note ? { text: note.text } : words ?? { text: large ? '' : closing || (finished && screen === 'ready') ? 'The gold mark is the session you just did.' : screen === 'missed' && local.missedTab === 'habit' ? 'Where a habit settled for people in studies.' : restingCaption(screen, answers, totalSessions(weeks)) };
  const captionBlock = caption.text || words ? (
    <View style={[st.page, st.caption, size === 'low' && !words && st.captionLow]}>
      <View style={st.fill} accessibilityLiveRegion="polite">
        {words && !note ? <Txt role="small" strong testID="on12-week-title">{words.title}</Txt> : null}
        <Txt role="small" tone={note ? 'ink' : 'soft'} testID="on12-caption">{caption.text}</Txt>
      </View>
      {note?.before ? (
        <Pressable testID="on12-undo" accessibilityRole="button" accessibilityLabel="Undo the last change" onPress={undo} style={({ pressed }) => [st.undo, { backgroundColor: pressed ? setting.tone.press : setting.tone.help }]}>
          <Icon name="undo-2" size="status" color={setting.tone.onHelp} /><Txt role="small" strong color={setting.tone.onHelp}>Undo</Txt>
        </Pressable>
      ) : screen === 'missed' && selected && local.missedTab === 'week' ? (
        <Pressable testID="on12-miss" accessibilityRole="button" onPress={() => toggleMissed(selected)} style={({ pressed }) => [st.undo, { backgroundColor: pressed ? setting.tone.actionPressed : setting.tone.action }]}>
          <Txt role="small" strong color={setting.tone.onAction}>{answers.missed.includes(selected) ? 'Put it back' : 'Miss this week'}</Txt>
        </Pressable>
      ) : <Help testID="on12-help-path" label="What this drawing shows" onPress={() => setDrawer('path')} />}
    </View>
  ) : null;
  function toggleMissed(n: number) {
    const gone = answers.missed.includes(n);
    if (!gone && answers.missed.length >= WEEKS - 1) { setNote({ text: 'Keep at least one week, so there is a plan to show.', before: null }); return; }
    const missed = gone ? answers.missed.filter((m) => m !== n) : [...answers.missed, n].sort((a, b) => a - b);
    change({ missed }, gone ? `Week ${n} is back in your plan.` : missNote(missed, n));
    setSelected(gone ? null : n);
  }

  const path = pathHeight ? (
    <>
      <TwelveWeeks weeks={weeks} height={pathHeight} view={view} selected={selected} onSelect={chooseWeek} stretch={stretch} end={screen === 'welcome' || size === 'slim' ? null : short_ ? `Toward ${short_}` : null} ends={screen === 'welcome' || (screen === 'notice' && local.stretch === 2)} done={finished ? 1 : 0}
        label={`Your next twelve weeks: ${totalSessions(weeks)} sessions${answers.missed.length ? `, ${answers.missed.length} missed` : ''}. Drag to choose a week.`} />
      {captionBlock}
    </>
  ) : null;
  const props = { answers, change, local, setLocal, open: setDrawer, go, next, weeks, selected, setSelected, toggleMissed, setNote, mark, reach, workout, setWorkout, finished };
  const below = short || large;

  return (
    <SettingContext.Provider value={setting}>
      <View testID="onboarding-on12" style={[st.fill, st.clip, { backgroundColor: setting.tone.bottom }]}>
        <Ground ground={spec.ground} clear={clear} still={still} at={selected ? selected / 12 : (asking + 1) / Math.max(1, questions.length)} width={Math.min(width, K.phone)} />
        <View style={{ paddingTop: insets.top }}>
          <View style={st.header}>
            <View style={st.headerSide}>{index > 0 ? <Pressable testID="on12-back" accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={st.iconHit}><Icon name="chevron-left" color={setting.tone.ink} /></Pressable> : null}</View>
            <View style={[st.fill, st.center]}>
              {asking >= 0 ? <Txt role="small" tone="soft">{`${asking + 1} of ${questions.length}`}</Txt> : <Txt role="strong" style={{ fontFamily: setting.face.mark }}>form</Txt>}
            </View>
            <View style={[st.headerSide, st.headerEnd]}>
              <Pressable testID="on12-look" accessibilityRole="switch" aria-checked={clear} accessibilityLabel="Easier to see" onPress={() => change({ look: clear ? 'standard' : 'clear' })}
                style={({ pressed }) => [st.lookButton, { backgroundColor: clear ? setting.tone.chosen : pressed ? setting.tone.press : setting.tone.help }]}>
                <Txt role="small" strong color={clear ? setting.tone.onChosen : setting.tone.onHelp}>Aa</Txt>
              </Pressable>
            </View>
          </View>
        </View>
        {large ? null : path}
        <View ref={frame} collapsable={false} style={st.fill}><ScrollView ref={scroll} testID="on12-scroll" style={st.fill} contentContainerStyle={[st.scroll, st.clip]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }}>
          {large && path ? <View style={st.pathInPage}>{path}</View> : null}
          <Arrive key={screen} still={still}><ScreenOf screen={screen} {...props} />{below ? <AsideOf screen={screen} {...props} /> : null}</Arrive>
        </ScrollView></View>
        <View style={[st.page, st.footer, { paddingBottom: insets.bottom + sp.n14 }]}>
          {screen === 'save' ? null : <Fade key={spec.ground} ground={spec.ground} still={still} />}
          <FootOf screen={screen} ready={readyFor(screen, answers)} {...props} />{below ? null : <AsideOf screen={screen} {...props} />}
        </View>
        <Drawer id={drawer} onClose={() => setDrawer(null)} answers={answers} change={change} go={go} />
      </View>
    </SettingContext.Provider>
  );
}

/** The three parts of the path in a few words: new, familiar, and where strength may show while the work stays hard. */
const STRETCH_WORDS = [
  { title: 'New, and a little awkward', text: 'The work is light here, because the movements are what you are learning.' },
  { title: 'More familiar', text: 'There is less to remember. Some weeks still feel like a step back.' },
  { title: 'Strength may begin to show', text: 'The last sets stay hard, because the work grows with you.' },
] as const;

const FINDING = { title: 'Finding your weights', text: 'The first week stays light while you settle on them.' } as const;
const WEEK_ONE = [1, 1] as const;

/** What the path says while nothing has just changed. */
function restingCaption(screen: ScreenName, a: Answers, sessions: number): string {
  switch (screen) {
    case 'welcome': return 'Each mark is one session. Drag along the weeks to look closer.';
    case 'goal': return a.goal ? 'Your sessions open with what this asks for.' : 'Your answer decides what each session opens with.';
    case 'experience': return 'Your answer sets how long the first, lighter weeks last.';
    case 'week': return a.days.length ? `${sessions} sessions in all. A few missed ones are normal.` : 'Choose at least one day.';
    case 'missed': return 'Choose a week, then see what happens if you miss it.';
    case 'place': return a.place === null ? 'Your answer decides whether you add weight or repetitions.' : hasWeights(a) ? 'The marks grow bolder as the weights go up.' : 'The marks grow longer: you add repetitions, not weight.';
    case 'care': return a.areas.length ? 'The dots are short check-ins on how it felt, for the first four weeks.' : 'Your answer can lengthen the first weeks and add check-ins.';
    case 'choices': return '';
    case 'plan': return `${sessions} sessions planned. Choose a week to read it.`;
    case 'ready': return 'It will be redrawn as you go, by what you actually do.';
    default: return '';
  }
}

/** The full-screen colour. A look ahead deepens the green a little; a soft light follows the week being talked about. */
function Ground({ ground, clear, still, at, width }: { ground: GroundId; clear: boolean; still: boolean; at: number; width: number }) {
  const [dark] = useState(() => new Animated.Value(ground === 'deep' ? 1 : 0)), [x] = useState(() => new Animated.Value(at));
  useEffect(() => { Animated.timing(dark, { toValue: ground === 'deep' ? 1 : 0, duration: still ? 0 : T.lights, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start(); }, [dark, ground, still]);
  useEffect(() => { Animated.timing(x, { toValue: at, duration: still ? 0 : T.ground, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start(); }, [x, at, still]);
  const tones = clear ? CLEAR_TONES : TONES, move = { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-K.glow / 2, width - K.glow / 2] }) }] };
  return (
    <View style={[st.abs, st.clip]} pointerEvents="none">
      {(['light', 'deep'] as const).map((g) => (
        <Animated.View key={g} style={[st.abs, g === 'deep' && { opacity: dark }]}>
          <Svg width="100%" height="100%"><Defs><LinearGradient id={`on12g-${g}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={tones[g].top} /><Stop offset="0.62" stopColor={tones[g].bottom} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#on12g-${g})`} /></Svg>
          <Animated.View style={[st.glow, move]}>
            <Svg width={K.glow} height={K.glow}><Defs><RadialGradient id={`on12l-${g}`} cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor={tones[g].glow} stopOpacity={g === 'deep' ? 0.55 : 0.95} /><Stop offset="1" stopColor={tones[g].glow} stopOpacity={0} /></RadialGradient></Defs><Rect width={K.glow} height={K.glow} fill={`url(#on12l-${g})`} /></Svg>
          </Animated.View>
        </Animated.View>
      ))}
    </View>
  );
}

/** Lets the page run out softly above the button. It comes in with the new ground, so no band shows while the light changes. */
function Fade({ ground, still }: { ground: GroundId; still: boolean }) {
  const { tone } = useSetting(), [at] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => { Animated.timing(at, { toValue: 1, duration: still ? 0 : T.slide, delay: still ? 0 : T.lights, useNativeDriver: Platform.OS !== 'web' }).start(); }, [at, still]);
  return <Animated.View style={[st.fade, { opacity: at }]}><Svg width="100%" height="100%" pointerEvents="none"><Defs><LinearGradient id={`on12f-${ground}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={tone.bottom} stopOpacity={0} /><Stop offset="1" stopColor={tone.bottom} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#on12f-${ground})`} /></Svg></Animated.View>;
}

/** A new screen settles in from the side of the path's direction. It can be read and used from the first frame. */
function Arrive({ children, still }: { children: React.ReactNode; still: boolean }) {
  const [at] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => { Animated.timing(at, { toValue: 1, duration: still ? 0 : T.page, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: Platform.OS !== 'web' }).start(); }, [at, still]);
  return <Animated.View style={[st.page, { transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [sp.n24, 0] }) }] }]}>{children}</Animated.View>;
}
