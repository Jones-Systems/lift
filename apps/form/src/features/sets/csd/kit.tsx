// "Simple or detailed" (CSD): the small set of pieces every version is built from, in the app's own type and controls.
// Sizes are passed as props, colours come from `tokens.ts`, and text grows with the reader's text size.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, ScrollView, Switch, Text, TextInput, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../../shared/icons';
import { SimulatedChrome } from '../../../variants/a/frame';
import { corner, face, looks, phone, shadow, type Look, type LookId } from './tokens';
import { factsOf, kg, logSet, movesOf, piecesOf, SETS, startWorkout, undoSet, WORKOUT, type Account, type Move, type Piece, type Screen, type StateName, type Workout } from './model';

/* ---------------- what every part needs to know ---------------- */

type UI = { look: Look; scale: number; calm: boolean; width: number; height: number; short: boolean };
const UIContext = createContext<UI>({ look: looks.standard, scale: 1, calm: false, width: phone.width, height: phone.height, short: false });
export const useUI = (): UI => useContext(UIContext);
export type Ink = 'ink' | 'soft' | 'accent' | 'onAccent' | 'mark';
type Fill = 'paper' | 'panel' | 'quiet' | 'wash' | 'accent' | 'care' | 'ink' | 'mark' | 'line';
const web = Platform.OS === 'web';
/** Lets a finger drag a handle without the page scrolling (web). */
export const noPan = web ? ({ touchAction: 'none', cursor: 'grab', userSelect: 'none' } as unknown as ViewStyle) : undefined;

export function UIProvider({ look, scale, calm, children }: { look: LookId; scale: number; calm: boolean; children: ReactNode }) {
  const win = useWindowDimensions(), width = Math.min(win.width, phone.widest), height = Math.min(win.height, phone.tallest);
  const value = useMemo(() => ({ look: looks[look], scale, calm, width, height, short: height < 760 }), [look, scale, calm, width, height]);
  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

/* ---------------- box and text ---------------- */

export type BoxProps = {
  children?: ReactNode; row?: boolean; wrap?: boolean; flex?: number; gap?: number; p?: number; px?: number; py?: number; pt?: number; pb?: number; pl?: number; pr?: number; mt?: number; mb?: number; mx?: number;
  bg?: Fill | string; r?: number; align?: ViewStyle['alignItems']; just?: ViewStyle['justifyContent']; self?: ViewStyle['alignSelf']; w?: ViewStyle['width']; h?: ViewStyle['height']; minH?: number; minW?: number; maxW?: ViewStyle['maxWidth'];
  abs?: boolean; top?: number; left?: number; right?: number; bottom?: number; line?: 'top' | 'bottom' | 'all'; lineInk?: Ink; lineW?: number; up?: keyof typeof shadow; clip?: boolean; shrink?: number; o?: number; z?: number; style?: StyleProp<ViewStyle>;
  onPress?: () => void; onHold?: () => void; label?: string; hint?: string; id?: string; on?: boolean; role?: 'button' | 'radio' | 'checkbox' | 'tab' | 'header' | 'image'; off?: boolean; hide?: boolean; live?: boolean; expanded?: boolean;
};
export function Box(b: BoxProps) {
  const { look } = useUI(), fill = b.bg ? ((look as unknown as Record<string, string>)[b.bg] ?? b.bg) : undefined, edge = b.lineInk ? (look[b.lineInk] as string) : look.line, width = b.lineW ?? 1;
  const style: ViewStyle = {
    flexDirection: b.row ? 'row' : 'column', flexWrap: b.wrap ? 'wrap' : undefined, flex: b.flex, gap: b.gap, padding: b.p, paddingHorizontal: b.px, paddingVertical: b.py, paddingTop: b.pt, paddingBottom: b.pb, paddingLeft: b.pl, paddingRight: b.pr,
    marginTop: b.mt, marginBottom: b.mb, marginHorizontal: b.mx, backgroundColor: fill, borderRadius: b.r, alignItems: b.align, justifyContent: b.just, alignSelf: b.self, width: b.w, height: b.h, minHeight: b.minH, minWidth: b.minW, maxWidth: b.maxW,
    position: b.abs ? 'absolute' : undefined, top: b.top, left: b.left, right: b.right, bottom: b.bottom, overflow: b.clip ? 'hidden' : undefined, flexShrink: b.shrink, opacity: b.off ? 0.4 : b.o, zIndex: b.z, boxShadow: b.up ? shadow[b.up] : undefined,
    ...(b.line === 'all' ? { borderWidth: width, borderColor: edge } : b.line === 'top' ? { borderTopWidth: width, borderTopColor: edge } : b.line === 'bottom' ? { borderBottomWidth: width, borderBottomColor: edge } : {}),
  };
  const hidden = b.hide ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true } : {};
  if (!b.onPress && !b.onHold) return <View testID={b.id} accessibilityRole={b.role === 'header' ? 'header' : b.role === 'image' ? 'image' : undefined} accessibilityLabel={b.label} accessibilityLiveRegion={b.live ? 'polite' : undefined} {...hidden} style={[style, b.style]}>{b.children}</View>;
  return (
    <Pressable testID={b.id} accessibilityRole={(b.role ?? 'button') as 'button'} accessibilityLabel={b.label} accessibilityHint={b.hint} disabled={b.off} onPress={b.onPress} onLongPress={b.onHold}
      accessibilityState={{ disabled: b.off, ...(b.role === 'radio' || b.role === 'checkbox' ? { checked: !!b.on } : b.on !== undefined ? { selected: b.on } : {}), ...(b.expanded !== undefined ? { expanded: b.expanded } : {}) }}
      style={({ pressed }) => [style, pressed && { opacity: style.opacity ? Number(style.opacity) * 0.75 : 0.75 }, b.style]}>{b.children}</Pressable>
  );
}

export type TProps = { children: ReactNode; s?: number; w?: 4 | 6 | 7; c?: Ink; f?: 'title' | 'serif' | 'body'; lh?: number; center?: boolean; right?: boolean; lines?: number; id?: string; head?: boolean; under?: boolean; onPress?: () => void; label?: string; flex?: number; live?: boolean; cap?: number; strike?: boolean; bg?: Fill };
/** Text. 16 points is the floor for anything to read; big text grows less than small text. */
export function T({ children, s, w = 4, c = 'ink', f = 'body', lh, center, right, lines, id, head, under, onPress, label, flex, live, cap, strike, bg }: TProps) {
  const { look, scale } = useUI(), size = s ?? look.body, grow = Math.min(cap ?? 9, size >= 26 ? 1 + (scale - 1) * 0.35 : scale), px = Math.round(size * grow * 10) / 10;
  const family = f === 'title' ? look.title : f === 'serif' ? face.serif : w === 7 ? face.bold : w === 6 ? face.strong : face.body;
  const line = Math.round(px * (lh ?? (f === 'title' ? look.titleLine : size >= 26 ? 1.12 : size >= 20 ? 1.3 : 1.42)));
  return (
    <Text testID={id} onPress={onPress} accessibilityRole={head ? 'header' : onPress ? 'button' : undefined} accessibilityLabel={label} numberOfLines={lines} allowFontScaling={false} accessibilityLiveRegion={live ? 'polite' : undefined}
      style={{ fontFamily: family, fontSize: px, lineHeight: line, color: look[c], textAlign: center ? 'center' : right ? 'right' : undefined, flex, flexShrink: 1, letterSpacing: f === 'title' && look.id !== 'refined' && size > 24 ? size * -0.012 : undefined, textDecorationLine: strike ? 'line-through' : under ? 'underline' : undefined, backgroundColor: bg ? look[bg as 'wash'] : undefined }}>{children}</Text>
  );
}
export function Glyph({ n, s = 22, c = 'ink' }: { n: IconName; s?: number; c?: Ink }) { return <Icon name={n} size={s} color={useUI().look[c]} />; }

/* ---------------- controls ---------------- */

export function Btn({ children, onPress, id, icon, off, small, kind = 'main', label, flex }: { children: string; onPress: () => void; id?: string; icon?: IconName; off?: boolean; small?: boolean; kind?: 'main' | 'quiet' | 'line'; label?: string; flex?: number }) {
  const { look } = useUI(), main = kind === 'main';
  return (
    <Box onPress={onPress} id={id} label={label ?? children} off={off} flex={flex} row gap={10} align="center" just="center" px={small ? 18 : 24} py={small ? 8 : 12} minH={small ? 46 : 56} r={look.button} bg={main ? 'accent' : kind === 'quiet' ? 'quiet' : 'panel'}
      line={kind === 'line' ? 'all' : undefined} style={main && look.lip && !small ? { borderBottomWidth: look.lip, borderBottomColor: look.accentLip } : undefined}>
      {icon ? <Glyph n={icon} s={20} c={main ? 'onAccent' : 'ink'} /> : null}
      <T s={small ? 16 : 18} w={7} c={main ? 'onAccent' : 'ink'} center cap={1.5}>{children}</T>
    </Box>
  );
}
/** A word you can tap. Always 44 points tall. */
export function Link({ children, onPress, id, icon, after, c = 'accent', s = 16, label, center, pad = 0 }: { children: string; onPress: () => void; id?: string; icon?: IconName; after?: IconName; c?: Ink; s?: number; label?: string; center?: boolean; pad?: number }) {
  return (
    <Box onPress={onPress} id={id} label={label ?? children} row gap={7} align="center" just={center ? 'center' : undefined} self={center ? 'center' : 'flex-start'} minH={44} minW={44} px={pad}>
      {icon ? <Glyph n={icon} s={18} c={c} /> : null}<T s={s} w={6} c={c}>{children}</T>{after ? <Glyph n={after} s={18} c={c} /> : null}
    </Box>
  );
}
/** On or off, in the look's own colour (the browser would otherwise tint the knob). */
export function Toggle({ on, onFlip, id, label }: { on: boolean; onFlip: (on: boolean) => void; id: string; label: string }) {
  const { look } = useUI();
  return <Switch testID={id} accessibilityLabel={label} value={on} onValueChange={onFlip} trackColor={{ true: look.accent, false: look.mark }} thumbColor={look.panel} {...(web ? ({ activeThumbColor: look.panel } as object) : null)} />;
}
export function IconBtn({ n, onPress, id, label, bg, c = 'ink', size = 46 }: { n: IconName; onPress: () => void; id?: string; label: string; bg?: Fill; c?: Ink; size?: number }) {
  return <Box onPress={onPress} id={id} label={label} w={size} h={size} r={size / 2} bg={bg} align="center" just="center"><Glyph n={n} s={22} c={c} /></Box>;
}

/** Where something changed: what happened, and Undo beside it. */
export function Changed({ text, onUndo, id = 'undo', more, plain }: { text: string; onUndo?: () => void; id?: string; more?: ReactNode; plain?: boolean }) {
  return (
    <Rise>
      <Box live row wrap gap={4} align="center" just="space-between" bg={plain ? undefined : 'wash'} r={18} pl={plain ? 0 : 16} pr={plain ? 0 : 8} py={3}>
        <Box flex={1} minW={150} py={7}><T s={16}>{text}</T></Box>
        <Box row align="center">{more}{onUndo ? <Link onPress={onUndo} id={id} icon="undo-2" pad={8}>Undo</Link> : null}</Box>
      </Box>
    </Rise>
  );
}

/** Comes in once, from where it belongs, then stays still. With reduced motion it is simply there. */
export function Rise({ children, from = 10, style, delay = 0 }: { children: ReactNode; from?: number; style?: StyleProp<ViewStyle>; delay?: number }) {
  const { calm } = useUI(), at = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (!calm) Animated.timing(at, { toValue: 1, duration: 260, delay, useNativeDriver: !web }).start(); }, [at, calm, delay]);
  return <Animated.View style={[{ opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }, style]}>{children}</Animated.View>;
}

/** Brings what just opened into view when a tap opened it past the edge of the screen (web preview). */
export function Reveal({ children }: { children: ReactNode }) {
  const { calm } = useUI(), ref = useRef<View>(null);
  useEffect(() => {
    const go = () => (ref.current as unknown as { scrollIntoView?: (o: object) => void } | null)?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    const timer = setTimeout(go, 60);
    return () => clearTimeout(timer);
  }, [calm]);
  return <View ref={ref} style={{ scrollMarginBottom: corner.tray, scrollMarginTop: corner.tray } as unknown as ViewStyle}>{children}</View>;
}

/** Care notes show at every level, on every version. There is no control for them. */
export function Care({ account, short }: { account: Account; short?: boolean }) {
  return (
    <Box id="care" row gap={11} align="flex-start" bg="care" r={18} px={14} py={short ? 9 : 12}>
      <Box pt={2}><Glyph n="shield-alert" s={20} /></Box>
      <T s={16} flex={1} lh={1.34}>{factsOf(account).care}</T>
    </Box>
  );
}
export function Field({ value, onChange, onSend, placeholder, id }: { value: string; onChange: (x: string) => void; onSend: () => void; placeholder: string; id: string }) {
  const { look, scale } = useUI();
  return (
    <Box row align="center" bg="panel" line="all" r={26} pl={18} pr={5} minH={54}>
      <TextInput testID={id} value={value} onChangeText={onChange} onSubmitEditing={onSend} placeholder={placeholder} placeholderTextColor={look.soft} accessibilityLabel={placeholder} returnKeyType="send"
        style={[{ flex: 1, minWidth: 0, fontFamily: face.body, fontSize: 17 * Math.min(scale, 1.5), color: look.ink, paddingVertical: look.body / 2 }, web ? ({ outlineStyle: 'none' } as unknown as object) : null]} />
      <IconBtn n="send" id={`${id}-send`} label="Send" onPress={onSend} bg={value.trim() ? 'wash' : undefined} c={value.trim() ? 'accent' : 'soft'} size={44} />
    </Box>
  );
}

/* ---------------- eight weeks ---------------- */

/** Weeks as bars or a line. Tap a week to read it. A week with nothing logged says so; it is never drawn as zero. */
export function Weeks({ piece, account, h = 96, id }: { piece: Piece; account: Account; h?: number; id?: string }) {
  const { look } = useUI(), f = factsOf(account), series = piece.series, points = series?.points ?? [];
  const lastFull = points.reduce<number>((n, x, i) => (x === null ? n : i), 0), [at, setAt] = useState(lastFull);
  if (!series) return null;
  const seen = points.filter((x): x is number => x !== null), top = Math.max(...seen), low = series.kind === 'line' ? Math.min(...seen) - (top - Math.min(...seen) || 1) * 0.35 : 0;
  const yOf = (x: number) => ((x - low) / (top - low || 1)) * (h - 26), value = points[at], word = (x: number) => `${x} ${x === 1 ? series.one : series.unit}`;
  const n = points.length, xOf = (i: number) => ((i + 0.5) / n) * 100, runs: string[] = [];
  let run = '';
  points.forEach((x, i) => { if (x === null) { if (run) runs.push(run); run = ''; } else run += `${run ? 'L' : 'M'}${xOf(i)} ${100 - (yOf(x) / h) * 100}`; });
  if (run) runs.push(run);
  return (
    <Box id={id} gap={6}>
      <Box h={h} row>
        {series.kind === 'line' ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}><Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">{runs.map((d) => <Path key={d} d={d} stroke={look.accent} strokeWidth={2} fill="none" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />)}</Svg></View> : null}
        {points.map((x, i) => (
          <Box key={f.weeks[i]} flex={1} h={h} onPress={() => setAt(i)} label={`Week of ${f.weeks[i]}: ${x === null ? 'nothing logged' : word(x)}`} on={i === at} align="center" just="flex-end">
            {x === null ? <Box w="46%" h={2} bg="mark" r={1} /> : series.kind === 'bars'
              ? <><T s={16} w={i === at ? 7 : 4} c={i === at ? 'ink' : 'soft'} cap={1.2}>{x}</T><Box w="58%" h={Math.max(4, yOf(x))} bg={i === at ? 'accent' : 'mark'} style={{ borderTopLeftRadius: corner.bar, borderTopRightRadius: corner.bar }} /></>
              : <Box abs bottom={yOf(x) - 6} w={12} h={12} r={6} bg={i === at ? 'accent' : 'paper'} style={{ borderWidth: corner.ring, borderColor: look.accent }} />}
          </Box>
        ))}
      </Box>
      <Box live><T s={16} c="soft">{value === null || value === undefined ? `Week of ${f.weeks[at]}: nothing logged.` : `Week of ${f.weeks[at]}: ${word(value)}.`}</T></Box>
    </Box>
  );
}

/* ---------------- the app around it ---------------- */

export type Tab = 'today' | 'workout' | 'progress';
export type App = {
  account: Account; tab: Tab; go: (tab: Tab) => void; screen: Screen; workout: Workout; setWorkout: (w: Workout) => void; begin: () => void; log: () => void; undoLog: () => void; finish: () => void; move: Move;
  piecesFor: (screen: Screen) => Piece[]; jump: (account: Account) => void; state: StateName; /** Counts sets logged, so borrowed detail can go back. */ ticks: number;
};
/** `usual` is the account the everyday states open with. */
export function useApp(state: StateName, usual: Account = 'usual'): App {
  const from: Account = state === 'new' || state === 'back' ? state : usual;
  const [account, setAccount] = useState<Account>(from), [tab, setTab] = useState<Tab>(state === 'set' ? 'workout' : state === 'progress' ? 'progress' : 'today');
  const [workout, setWorkout] = useState<Workout>(() => startWorkout(from, state === 'set' ? 'on' : 'waiting')), [ticks, setTicks] = useState(0), [now, setNow] = useState(state);
  return {
    account, tab, go: setTab, screen: tab === 'workout' ? 'set' : tab, workout, setWorkout, state: now, ticks, move: movesOf(account)[workout.move],
    begin: () => { setWorkout(startWorkout(account, 'on')); setTab('workout'); },
    log: () => { setWorkout(logSet(account, workout)); setTicks(ticks + 1); }, undoLog: () => setWorkout(undoSet(workout)), finish: () => setWorkout({ ...workout, status: 'done' }),
    piecesFor: (screen) => piecesOf(account, screen, workout.move, workout.logged),
    jump: (next) => { const to = next === 'usual' ? usual : next; setAccount(to); setWorkout(startWorkout(to)); setTab('today'); setNow(next === 'new' || next === 'back' ? next : 'today'); },
  };
}

const TABS: readonly { tab: Tab; name: string; icon: IconName }[] = [{ tab: 'today', name: 'Today', icon: 'house' }, { tab: 'workout', name: 'Workout', icon: 'dumbbell' }, { tab: 'progress', name: 'Progress', icon: 'chart-no-axes-combined' }];
/** The whole phone screen: status bar, content, tab bar. `over` sits above everything (trays and choosers). */
export function Phone({ app, children, over, tabs = true, bg = 'paper' }: { app: App; children: ReactNode; over?: ReactNode; tabs?: boolean; bg?: Fill }) {
  const { look, short } = useUI();
  return (
    <Box flex={1} bg={bg} clip>
      <Box h={short ? 14 : 62} />
      <Box flex={1} minH={0}>{children}</Box>
      {tabs ? (
        <Box row px={look.gutter} pt={6} pb={short ? 8 : 26} just="space-around" bg={bg}>
          {TABS.map((x) => { const on = app.tab === x.tab; return (
            <Box key={x.tab} onPress={() => app.go(x.tab)} id={`tab-${x.tab}`} role="tab" on={on} label={x.name} align="center" minW={84} minH={50} gap={1}>
              <Box px={17} py={5} r={18} bg={on ? 'quiet' : undefined}><Glyph n={x.icon} s={23} c={on ? 'ink' : 'soft'} /></Box><T s={14} w={on ? 7 : 4} c={on ? 'ink' : 'soft'} cap={1.25}>{x.name}</T>
            </Box>); })}
        </Box>
      ) : <Box h={short ? 6 : 24} bg={app.tab === 'workout' && app.workout.status === 'on' ? 'panel' : undefined} />}
      {over}
      {short ? null : <SimulatedChrome />}
    </Box>
  );
}
export function Page({ children, id, gap = 18, foot, grow, pt }: { children: ReactNode; id?: string; gap?: number; foot?: ReactNode; grow?: boolean; pt?: number }) {
  const { look } = useUI();
  return (
    <Box flex={1} minH={0}>
      <ScrollView testID={id} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: look.gutter, paddingTop: pt ?? look.gutter / 2, paddingBottom: look.gutter, gap, flexGrow: grow ? 1 : undefined }}>{children}</ScrollView>
      {foot ? <Box px={look.gutter} pt={8} pb={8}>{foot}</Box> : null}
    </Box>
  );
}
/** A tray over the lower part of the screen. */
export function Tray({ children, onClose, id, scrim = true, max = '82%' }: { children: ReactNode; onClose?: () => void; id?: string; scrim?: boolean; max?: ViewStyle['maxHeight'] }) {
  const { look, short } = useUI();
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end', pointerEvents: scrim ? 'auto' : 'box-none' }}>
      {scrim ? <Pressable testID="tray-scrim" accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: look.ink, opacity: corner.scrim }} /> : null}
      <Rise from={40} style={{ maxHeight: max }}>
        <Box id={id} bg="panel" up="up" pt={16} pb={short ? 14 : 34} style={{ borderTopLeftRadius: corner.tray, borderTopRightRadius: corner.tray, maxHeight: '100%' }}>{children}</Box>
      </Rise>
    </View>
  );
}

/* ---------------- the workout ---------------- */

function Stepper({ value, unit, onChange, by, id, lowest }: { value: number; unit: string; onChange: (n: number) => void; by: number; id: string; lowest: number }) {
  const { look } = useUI(), size = 46;
  const side = (n: 'minus' | 'plus') => <Box onPress={() => onChange(Math.max(lowest, value + (n === 'plus' ? by : -by)))} id={`${id}-${n}`} label={`${n === 'plus' ? 'More' : 'Less'} ${unit}`} w={size} h={size} r={size / 2} bg="quiet" align="center" just="center"><Glyph n={n} s={20} /></Box>;
  return (
    <Box flex={1} row align="center" just="space-between">
      {side('minus')}<Box align="center" minW={54}><T s={28} w={7} cap={1.1}>{value}</T><T s={16} c="soft" cap={1.1} lh={look.id === 'clinical' ? 1.1 : 1.2}>{unit}</T></Box>{side('plus')}
    </Box>
  );
}
/** Reps, weight and Log. They sit at the foot of the set screen in every version and never move, whatever else is open. */
export function Controls({ app }: { app: App }) {
  const { look, short } = useUI(), w = app.workout, set = (patch: Partial<Workout>) => app.setWorkout({ ...w, ...patch });
  return (
    <Box id="controls" bg="panel" px={look.gutter} pt={short ? 10 : 14} pb={short ? 4 : 10} gap={short ? 9 : 13} up="up" style={{ borderTopLeftRadius: corner.controls, borderTopRightRadius: corner.controls }}>
      <Box row gap={20}><Stepper value={w.reps} unit="reps" by={1} lowest={1} onChange={(reps) => set({ reps })} id="reps" /><Stepper value={w.kg} unit="kg" by={2.5} lowest={0} onChange={(x) => set({ kg: x })} id="kg" /></Box>
      <Btn onPress={app.log} id="log" icon="check">{`Log set ${w.set + 1}`}</Btn>
    </Box>
  );
}
/** Sets go sideways: what was logged stays in view at every level, then the one you are on, then what is left. */
export function Sets({ app }: { app: App }) {
  const w = app.workout;
  return (
    <Box id="sets" row gap={8}>
      {Array.from({ length: SETS }, (_, i) => {
        const done = w.logged.find((x) => x.move === w.move && x.set === i), now = i === w.set;
        return (
          <Box key={i} flex={now ? 1.15 : 1} minH={50} r={18} px={5} py={4} align="center" just="center" bg={done ? 'wash' : now ? 'panel' : 'quiet'} line={now ? 'all' : undefined} lineInk="accent" lineW={2} label={done ? `Set ${i + 1}, logged: ${done.reps} reps with ${kg(done.kg)}` : now ? `Set ${i + 1}, now` : `Set ${i + 1}, to come`}>
            <T s={16} w={now ? 7 : 6} center cap={1.25} lh={1.2}>{done ? `${done.reps} × ${kg(done.kg).replace(' ', '\u00a0')}` : `Set ${i + 1}`}</T>
          </Box>
        );
      })}
    </Box>
  );
}
/** The set screen every version shares: name and sets on top, the version's own middle, the fixed controls below. */
export function SetScreen({ app, corner, children, cue = true, under, title }: { app: App; corner?: ReactNode; children?: ReactNode; /** false for none, or a shorter one. */ cue?: boolean | string; under?: ReactNode; title?: ReactNode }) {
  const { look, short } = useUI(), m = app.move, w = app.workout, last = w.logged[w.logged.length - 1], clinical = look.id === 'clinical';
  if (w.status === 'waiting') return <Ready app={app} />;
  if (w.status === 'done') return <Finished app={app} />;
  return (
    <Box flex={1} minH={0}>
      <Box px={look.gutter} gap={short ? 8 : 12} pt={2} pb={8}>
        <Box row align="center" just="space-between" gap={8}>
          {title ?? <Box flex={1}><T f="title" s={short ? 25 : clinical ? 28 : 31} head lines={2}>{m.name}</T></Box>}{corner}
        </Box>
        <Sets app={app} />{under}
      </Box>
      <ScrollView testID="set-middle" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: look.gutter, paddingBottom: look.gutter, paddingTop: short ? 2 : 6, gap: short ? 12 : 16 }}>
        {cue ? <T s={look.id === 'refined' ? 21 : 20} w={look.id === 'refined' ? 4 : 6} f={look.id === 'refined' ? 'serif' : 'body'} id="cue">{typeof cue === 'string' ? cue : `${m.cue} ${m.cue2}`}</T> : null}
        <Care account={app.account} />
        {children}
        <Box row wrap just="space-between" gap={4}>{last ? <Link onPress={app.undoLog} id="undo-set" icon="undo-2" c="soft">{`Undo ${last.reps} × ${kg(last.kg)}`}</Link> : <Box />}<Link onPress={app.finish} id="finish" c="soft">Finish here</Link></Box>
      </ScrollView>
      <Controls app={app} />
    </Box>
  );
}
/** Opening the Workout tab never starts a workout. */
export function Ready({ app }: { app: App }) {
  return (
    <Page grow foot={<Btn onPress={app.begin} id="begin">Start workout</Btn>}>
      <Box flex={1} just="center" gap={14}><T f="title" s={34} head>{WORKOUT.name}</T><T s={19}>{`About ${WORKOUT.minutes} minutes. ${movesOf(app.account).map((m) => m.name).join(', ')}.`}</T><T c="soft">Nothing starts until you press Start.</T></Box>
      <Care account={app.account} />
    </Page>
  );
}
/** Saved. The two links at the foot move the sample on, so the preview can show coming back later and a first day. */
export function Finished({ app }: { app: App }) {
  const w = app.workout, n = w.logged.length;
  return (
    <Page grow foot={<Btn onPress={() => app.go('progress')} id="see-progress">See Progress</Btn>}>
      <Box flex={1} just="center" gap={12}>
        <T f="title" s={36} head>{n ? 'Saved' : 'Nothing logged'}</T>
        <T s={19}>{n ? `${n} ${n === 1 ? 'set' : 'sets'} of ${WORKOUT.name.toLowerCase()}, ${factsOf(app.account).day}.` : 'You finished before logging a set, so there is nothing to save.'}</T>
        {n ? <Link onPress={app.undoLog} id="undo-finish" icon="undo-2">Go back to the last set</Link> : null}
      </Box>
      <Box gap={0}><T c="soft">This is a sample. Move it on:</T>
        {app.account !== 'back' ? <Link onPress={() => app.jump('back')} id="jump-back" after="arrow-right">Open Form five weeks later</Link> : <Link onPress={() => app.jump('usual')} id="jump-usual" after="arrow-right">Go back to November</Link>}
        {app.account !== 'new' ? <Link onPress={() => app.jump('new')} id="jump-new" after="arrow-right">Open it as someone new</Link> : null}</Box>
    </Page>
  );
}
/** The one way into a workout from Today: continue the one that is open, or start it. */
export function StartBtn({ app, flex }: { app: App; flex?: number }) {
  const w = app.workout, on = w.status === 'on';
  return <Btn flex={flex} onPress={() => (on ? app.go('workout') : w.status === 'done' ? app.go('progress') : app.begin())} id="start">{on ? `Continue: ${app.move.name.toLowerCase()}, set ${w.set + 1}` : w.status === 'done' ? 'Saved. See Progress' : 'Start workout'}</Btn>;
}
