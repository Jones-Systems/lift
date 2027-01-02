// How people move around here: home under everything, pages that grow out of it or rise over it, a floating dock with three things, and sheets.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { L } from '../../variants/a/theme';
import { screens } from '../../whole/areas';
import { allDone, nameOf, todays } from '../../whole/core/facts';
import { longDay, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Nav, Route } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { SpotContext, type Spot } from '../../whole/place';
import { Behind, Screen } from '../shared/Layers';
import { lift } from '../shared/tokens';
import { Coach } from './Coach';
import { GrowContext, useTone } from './parts';
import { at, gutter, time } from './tokens';
import { chapterAt, nextWorkout, reasonById, type Reason } from './why';

const TOP = L.viewport.safeTop, BOTTOM = L.viewport.safeBottom;

/** The reason someone is inside right now, if any. Coach and sheets take its tone. */
export function useReasonNow(): Reason | null {
  const { s } = useForm(), { nav, live } = s, cover = nav.covers.at(-1), top = nav.stacks[nav.tab].at(-1);
  if (cover) return cover.name === 'workout' && live && !allDone(live) ? chapterAt(s, live, live.at)?.reason ?? null : cover.p.reason ? reasonById(s, cover.p.reason) ?? null : null;
  return top?.name === 'reason' ? reasonById(s, top.p.id) ?? null : null;
}
const pagesOf = (nav: Nav): Route[] => (nav.tab === 'today' ? nav.stacks.today.slice(1) : nav.stacks[nav.tab]);

export function Frame() {
  const { s } = useForm(), { nav } = s, styles = useStyles(), pages = pagesOf(nav), covered = nav.covers.length > 0, over = !!nav.sheet || nav.coach, [dockHigh, setDockHigh] = useState<number>(at.dock.minHeight), room = at.dock.bottom + dockHigh + space.s12;
  const [there] = useState(() => [...nav.stacks.today, ...nav.stacks[nav.tab], ...nav.covers].map((r) => r.key));
  const home: Spot = { place: 'tab', top: TOP, bottom: room + space.s24, canBack: false, showing: !pages.length && !covered && !over };
  return <View style={styles.all}>
    <Behind hidden={covered || over}>
      <Behind hidden={pages.length > 0}><SpotContext.Provider value={home}><Screen route={nav.stacks.today[0]} /></SpotContext.Provider></Behind>
      <Opened still={there} routes={pages} spot={{ place: 'page', top: TOP, bottom: room + space.s24 }} showing={!covered && !over} />
      <Dock onHigh={setDockHigh} />
    </Behind>
    {covered ? <Behind hidden={over}><Opened still={there} cover routes={nav.covers} spot={{ place: 'cover', top: TOP, bottom: BOTTOM + space.s4 }} showing /></Behind> : null}
    {s.notice && !over ? <Said key={s.notice.id} high={covered} bottom={room} /> : null}
    {nav.sheet ? <Sheet key={nav.sheet.key} title={nav.sheet.p.title ?? screens[nav.sheet.name].title} tone={null}><Screen route={nav.sheet} /></Sheet> : null}
    {nav.coach ? <CoachSheet /> : null}
  </View>;
}

/* ---------------- pages ---------------- */

/** Pages over home. A closed page stays until it has gone back to where it came from. */
function Opened({ routes, spot, showing, cover, still }: { /** There when the app opened, so it does not slide in. */ still: readonly string[]; routes: readonly Route[]; spot: Pick<Spot, 'top' | 'bottom' | 'place'>; showing: boolean; cover?: boolean }) {
  const before = useRef<readonly Route[]>(routes), first = useRef(new Set(still)), [, again] = useState(0);
  const top = before.current.at(-1), leaving = top && !routes.some((r) => r.key === top.key) ? top : null, fresh = routes.at(-1), swapped = !!leaving && !!fresh && !before.current.some((r) => r.key === fresh.key), shown = !leaving ? routes : swapped ? [...routes.slice(0, -1), leaving, fresh!] : [...routes, leaving];
  useLayoutEffect(() => { if (!leaving) before.current = routes; });
  return <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>{shown.map((route, i) => <Turned key={route.key} route={route} still={first.current.has(route.key)} leaving={route === leaving} under={swapped} cover={cover} onGone={() => { before.current = routes; again((n) => n + 1); }}
    spot={{ ...spot, canBack: true, showing: showing && route === fresh && (!leaving || swapped) }} hidden={route !== leaving && route !== fresh} />)}</View>;
}
function Turned({ route, still, leaving, under, spot, hidden, cover, onGone }: { route: Route; still: boolean; leaving: boolean; /** Another page comes up over this one as it goes. */ under?: boolean; spot: Spot; hidden: boolean; cover?: boolean; onGone: () => void }) {
  const styles = useStyles(), { s } = useForm(), { calm } = useLook(), { height } = useWindowDimensions(), [t] = useState(() => new Animated.Value(still ? 1 : 0)), gone = useRef(onGone); gone.current = onGone;
  const from = route.p.y && !calm ? { y: Number(route.p.y), h: Number(route.p.h) } : null, tone = useTone(route.name === 'reason' ? reasonById(s, route.p.id) : null), grows = !!from;
  useEffect(() => {
    if (still && !leaving) return undefined;
    if (leaving && under) { const timer = setTimeout(() => gone.current(), calm ? motion.quick : time.page); return () => clearTimeout(timer); }
    const run = Animated.timing(t, { toValue: leaving ? 0 : 1, duration: calm ? motion.quick : grows ? (leaving ? time.shrink : time.grow) : time.page, easing: grows ? Easing.bezier(0.22, 0.9, 0.24, 1) : Easing.out(Easing.cubic), useNativeDriver: false });
    run.start(({ finished }) => { if (finished && leaving) gone.current(); }); return () => run.stop();
  }, [calm, grows, leaving, still, t, under]);
  const to = (a: number, b: number) => t.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const box = from ? { top: to(from.y, 0), height: to(from.h, height), borderTopLeftRadius: to(at.shoulder, 0), borderTopRightRadius: to(at.shoulder, 0), backgroundColor: tone } : { top: 0, height: '100%' as const, opacity: calm ? t : 1, transform: [{ translateY: to(calm ? 0 : height, 0) }] };
  return <Animated.View pointerEvents={leaving || hidden ? 'none' : 'auto'} aria-hidden={leaving || hidden} accessibilityElementsHidden={leaving || hidden} importantForAccessibility={leaving || hidden ? 'no-hide-descendants' : 'auto'} testID={cover ? 'cover' : undefined} style={[styles.turned, box]}>
    <View style={{ height: from ? height : '100%' }}><GrowContext.Provider value={{ t, from }}><SpotContext.Provider value={spot}><Screen route={route} /></SpotContext.Provider></GrowContext.Provider></View>
  </Animated.View>;
}

/* ---------------- the dock ---------------- */

/** Home, Start, Coach. Start always says what it would start, and never starts it by surprise. */
function Dock({ onHigh }: { onHigh: (high: number) => void }) {
  const { s, go, home, coach } = useForm(), styles = useStyles(), { nav } = s, atHome = nav.tab === 'today' && nav.stacks.today.length === 1, { c } = useLook();
  return <><View pointerEvents="none" style={styles.dockFoot}><Fade color={c.panel} /></View><View onLayout={(e) => onHigh(Math.round(e.nativeEvent.layout.height))} style={styles.dock}>
    <Tap testID="home" label="Home" chosen={atHome} onPress={() => { home('today'); if (nav.stacks.today.length > 1) go('today'); }} style={[styles.round, atHome && styles.roundOn]}><Icon name="house" tone="action" /></Tap>
    <Middle />
    <Tap testID="coach-button" label="Coach. Talk or type" onPress={() => coach(true)} style={styles.round}><Icon name="message-circle" tone="action" /></Tap>
  </View></>;
}
/** Words fade out before they reach the dock, so none show beside it or under it. */
function Fade({ color }: { color: string }) { return <Svg width="100%" height="100%" preserveAspectRatio="none"><Defs><LinearGradient id="dock-fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={0} /><Stop offset="0.28" stopColor={color} stopOpacity={0.96} /><Stop offset="1" stopColor={color} stopOpacity={1} /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#dock-fade)" /></Svg>; }
function Middle() {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), { live } = s, w = todays(s), next = nextWorkout(s);
  const show = (title: string, sub: string, onPress: () => void, testID: string, quiet?: boolean, spoken?: string) => <Tap testID={testID} label={spoken ?? `${title}, ${sub}`} onPress={onPress} down={quiet ? undefined : styles.startDown} style={[styles.start, quiet && styles.startQuiet]}>
    <Txt role="button" tone={quiet ? 'action' : 'onAction'} numberOfLines={roomy ? 2 : 1} maxFontSizeMultiplier={1.4} style={styles.startWords}>{title}</Txt>{roomy ? null : <Txt role="caption" tone={quiet ? 'ink' : 'onAction'} numberOfLines={1}>{sub}</Txt>}</Tap>;
  if (live) { const m = live.moves[Math.min(live.at, live.moves.length - 1)]; return show('Keep going', allDone(live) ? 'Every set is done' : `${nameOf(m.id)}, set ${live.set + 1} of ${m.sets.length}`, () => go('workout'), 'live-strip'); }
  if (s.profile.onHold) return show('On hold', 'See someone first', () => go('body'), 'dock-hold', true);
  if (w && !w.done) return show('Start', `${w.name}, ${w.minutes} min`, () => go('ready', { id: w.id }), 'start', false, `Start ${w.name}, ${w.minutes} minutes. Shows the list first`);
  return show(w?.done ? 'Done for today' : 'A day to rest', next ? `Next on ${longDay(next.date)}` : 'See your plan', () => (next ? go('day', { id: next.id }) : go('plan')), 'dock-next', true);
}

/* ---------------- sheets ---------------- */

function Sheet({ title, tone, children }: { title: string; tone: Reason | null; children: ReactNode }) {
  const { s, back } = useForm(), styles = useStyles(), { calm } = useLook(), { height } = useWindowDimensions(), ground = useTone(tone), [t] = useState(() => new Animated.Value(0));
  useEffect(() => { const run = Animated.timing(t, { toValue: 1, duration: motion.settle, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [t]);
  return <View style={styles.over} accessibilityViewIsModal role="dialog" aria-modal aria-label={title}>
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: t }]}><Tap label="Close" testID="scrim" onPress={back} down={null} style={styles.scrim}><View /></Tap></Animated.View>
    <Animated.View testID="sheet" style={[styles.sheet, { maxHeight: height - TOP - at.sheetTop, backgroundColor: ground, opacity: calm ? t : 1, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : height / 2, 0] }) }] }]}>
      <View style={styles.sheetHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt><IconButton icon="x" bare label="Close" testID="sheet-close" onPress={back} /></View>
      <SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, top: 0, bottom: BOTTOM }}>{children}</SpotContext.Provider>
    </Animated.View>
    {s.notice ? <Said key={s.notice.id} high bottom={0} /> : null}
  </View>;
}
/** Coach lies over the lower half, in the tone someone is in. The page above stays clear, because it changes. */
function CoachSheet() {
  const { s, coach } = useForm(), styles = useStyles(), { calm } = useLook(), { height } = useWindowDimensions(), r = useReasonNow(), ground = useTone(r), { c } = useLook(), [t] = useState(() => new Animated.Value(0));
  useEffect(() => { const run = Animated.timing(t, { toValue: 1, duration: motion.settle, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [t]);
  return <View style={styles.over} role="dialog" aria-modal aria-label="Coach" accessibilityViewIsModal>
    <Tap label="Close Coach" testID="scrim" onPress={() => coach(false)} down={null} style={styles.clear}><View /></Tap>
    <Animated.View testID="sheet" style={[styles.sheet, styles.high, { height: Math.round(Math.max(height * at.coachShare, Math.min(height - TOP - at.sheetTop, 380))), backgroundColor: r ? ground : c.panel, opacity: calm ? t : 1, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : height / 2, 0] }) }] }]}>
      <SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, top: 0, bottom: BOTTOM }}><Coach reason={r} /></SpotContext.Provider>
    </Animated.View>
    {s.notice ? <Said key={s.notice.id} high bottom={0} /> : null}
  </View>;
}

/** What just changed, and the way to put it back. */
function Said({ bottom, high }: { bottom: number; high: boolean }) {
  const { s, undo, hush } = useForm(), styles = useStyles(), n = s.notice;
  useEffect(() => { const timer = setTimeout(hush, n?.before ? time.notice : time.say); return () => clearTimeout(timer); }, [hush, n]);
  if (!n) return null;
  return <View pointerEvents="box-none" style={[styles.saidAt, high ? { top: TOP } : { bottom }]}><Arrive fast><View accessibilityLiveRegion="polite" testID="notice" style={styles.said}><Txt role="meta" tone="onAction" style={styles.grow}>{n.text}</Txt>{n.before ? <Button small kind="quiet" label="Undo" testID="undo" onPress={undo} /> : null}</View></Arrive></View>;
}
export const dayWord = (iso: string) => (iso === TODAY ? 'today' : longDay(iso));

const useStyles = makeStyles(({ c, roomy }) => ({
  all: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, turned: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  dockFoot: { position: 'absolute', left: 0, right: 0, bottom: 0, height: at.dock.bottom + at.dock.minHeight + space.s24 }, dock: { position: 'absolute', ...at.dock, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', ...lift.high }, round: { width: at.dockRound, height: at.dockRound, borderRadius: at.dockRound / 2, alignItems: 'center', justifyContent: 'center' }, roundOn: { backgroundColor: c.quiet },
  startWords: { textAlign: 'center' as const }, start: { flex: 1, minHeight: at.dockRound, borderRadius: at.dockRound / 2, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s12, paddingVertical: roomy ? space.s8 : 0 }, startDown: { backgroundColor: c.actionDown }, startQuiet: { backgroundColor: c.quiet },
  over: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim }, clear: { flex: 1 }, sheet: { borderTopLeftRadius: at.sheetRound, borderTopRightRadius: at.sheetRound, overflow: 'hidden' }, high: { overflow: 'visible', ...lift.high },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: gutter, paddingRight: space.s12, paddingTop: space.s16, paddingBottom: space.s8 },
  saidAt: { position: 'absolute', left: space.s16, right: space.s16 }, said: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12, minHeight: size.coach, backgroundColor: c.ink, borderRadius: size.radius, paddingLeft: space.s20, paddingRight: space.s8, paddingVertical: space.s8 },
}));
