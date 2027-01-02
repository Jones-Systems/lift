// The frame: one line that is always there (the name, the way back or the running clock; Coach; Menu), four titles to swipe between,
// and everything that opens over them.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, ScrollView, useWindowDimensions, View } from 'react-native';
import { screens } from '../../whole/areas';
import { TroubleLine, troubleRoom } from '../../whole/areas/account/Trouble';
import { allDone, nameOf, pause } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Route, TabId } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { SpotContext } from '../../whole/place';
import { Behind, Screen } from '../shared/Layers';
import { Wordmark } from '../shared/Logo';
import { lift, wash } from '../shared/tokens';
import { clock } from '../shared/useTraining';
import { Coach } from './Coach';
import { GlanceProvider, useGlance } from './glance';
import { Big, Steady } from './parts';
import { gutter, SAFE, sizes } from './tokens';

const PLACES = ['today', 'plan', 'progress', 'people'] as const; type PlaceId = (typeof PLACES)[number];
const titles: Record<PlaceId, string> = { today: 'Today', plan: 'Plan', progress: 'Numbers', people: 'People' };
const isPlace = (id: TabId): id is PlaceId => id !== 'more';

export const Frame = () => <GlanceProvider><Inside /></GlanceProvider>;
function Inside() {
  const { s } = useForm(), { nav } = s, styles = useStyles(), { scale } = useLook(), { width } = useWindowDimensions(), stack = nav.stacks[nav.tab], menu = nav.tab === 'more', covered = nav.covers.length > 0, over = stack.length > 1 || menu || covered, live = !!s.live && nav.tab === 'today' && !over, [from, setFrom] = useState<PlaceId>('today');
  useEffect(() => { if (isPlace(nav.tab)) setFrom(nav.tab); }, [nav.tab]);
  const line = SAFE.top + sizes.line.height + troubleRoom(s, scale), whole = line + titlesTall(width, scale), opened: Route[] = covered ? nav.covers : menu ? stack : stack.slice(1);
  return <View style={styles.app}>
    <Behind hidden={!!nav.sheet || over}><Pages top={whole} liveTop={line} live={live} still={over || live} /></Behind>
    {over ? <Behind hidden={!!nav.sheet}><View style={styles.fill}>{opened.map((route, i) => { const last = i === opened.length - 1; return <View key={route.key} style={[styles.fill, !last && styles.gone]}><Arrive side={covered ? 0 : 24} rise={0} style={styles.fill}><SpotContext.Provider value={{ place: covered ? 'cover' : 'page', showing: last && !nav.sheet, canBack: false, top: line + space.s4, bottom: SAFE.bottom + space.s16 }}><Screen route={route} /></SpotContext.Provider></Arrive></View>; })}</View></Behind> : null}
    <Top live={live} over={over} menu={menu} covered={covered} from={from} height={whole - line} trouble={troubleRoom(s, scale)} />
    {nav.sheet ? <Sheet key={nav.sheet.key} title={screens[nav.sheet.name].title}><Screen route={nav.sheet} /></Sheet> : null}
    {nav.coach ? <Coach /> : null}
    {s.notice && !nav.coach ? <Changed key={s.notice.id} /> : null}
  </View>;
}

/** Four pages side by side. A page is made the first time it comes into view. */
function Pages({ top, liveTop, live, still }: { top: number; liveTop: number; live: boolean; still: boolean }) {
  const { s, home } = useForm(), { nav } = s, { width } = useWindowDimensions(), styles = useStyles(), { calm } = useLook(), strip = useRef<ScrollView>(null), settle = useRef<ReturnType<typeof setTimeout> | null>(null), first = useRef(true), at = isPlace(nav.tab) ? PLACES.indexOf(nav.tab) : -1, [made, setMade] = useState<readonly number[]>([Math.max(0, at)]), now = useRef(at), /** On its way to a page that was asked for, so stopping short of it is not someone turning back. */ going = useRef<{ to: number; until: number } | null>(null), x = useRef(at * width); now.current = at;
  const make = (i: number) => setMade((was) => (was.includes(i) || i < 0 || i >= PLACES.length ? was : [...was, i]));
  useEffect(() => { if (at < 0) return; make(at); if (Math.abs(x.current - at * width) > 1) going.current = { to: at, until: Date.now() + 1500 }; strip.current?.scrollTo({ x: at * width, animated: !first.current && !calm }); first.current = false; }, [at, width, calm]);
  useEffect(() => () => { if (settle.current) clearTimeout(settle.current); }, []);
  const moved = (to: number) => { const near = to / width, way = going.current; x.current = to; make(Math.floor(near)); make(Math.ceil(near)); if (settle.current) clearTimeout(settle.current); if (way && Date.now() < way.until) { if (Math.abs(near - way.to) < 0.04) going.current = null; return; } settle.current = setTimeout(() => { const to = Math.round(near); if (now.current >= 0 && Math.abs(near - to) < 0.04 && to !== now.current) home(PLACES[to]); }, 140); };
  return <ScrollView ref={strip} testID="pages" horizontal pagingEnabled scrollEnabled={!still} showsHorizontalScrollIndicator={false} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" onTouchStart={() => { going.current = null; }} onScroll={(e) => moved(e.nativeEvent.contentOffset.x)} style={styles.fill} contentContainerStyle={{ width: width * PLACES.length }}>
    {PLACES.map((id, i) => { const on = i === at; return <View key={id} aria-hidden={!on} accessibilityElementsHidden={!on} importantForAccessibility={on ? 'auto' : 'no-hide-descendants'} style={[styles.page, { width }]}>{made.includes(i) ? <SpotContext.Provider value={{ place: 'page', showing: on && !nav.sheet && nav.stacks[id].length < 2 && !nav.covers.length, canBack: false, top: id === 'today' && live ? liveTop : top, bottom: SAFE.bottom + space.s16 }}><Screen route={nav.stacks[id][0]} /></SpotContext.Provider> : null}</View>; })}
  </ScrollView>;
}

/* ---------------- the top ---------------- */

function Top({ live, over, menu, covered, from, height, trouble }: { /** How tall the line about sending is. None while all is well. */ trouble: number; live: boolean; over: boolean; menu: boolean; covered: boolean; from: PlaceId; height: number }) {
  const { s, home, back, coach } = useForm(), styles = useStyles(), { narrow, calm } = useLook(), deep = over && !(menu && s.nav.stacks.more.length === 1), folded = live || over, [at] = useState(() => new Animated.Value(folded ? 0 : 1));
  useEffect(() => { const run = Animated.timing(at, { toValue: folded ? 0 : 1, duration: calm ? 1 : motion.settle, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, folded, calm]);
  return <View pointerEvents="box-none" style={styles.top}>
    <View style={[styles.line, !live && !covered && styles.solid]}>
      {covered ? <Wordmark /> : deep ? <Tap testID="back" label="Back" onPress={back} style={styles.back}><Icon name="chevron-left" /><Txt role="bodyStrong">Back</Txt></Tap> : menu ? <Tap testID="back" label="Close the menu" onPress={() => home(from)} style={styles.back}><Icon name="x" /><Txt role="bodyStrong">Close</Txt></Tap> : s.live ? <Running here={live} /> : <Wordmark />}
      <View style={styles.end}><Tap testID="coach-button" label="Coach. Talk or type" open={s.nav.coach} onPress={() => coach(!s.nav.coach)} style={[styles.coach, narrow && styles.coachRound]}><Icon name="message-circle" box={20} />{narrow ? null : <Steady to={1.2}><Txt role="bodyStrong">Coach</Txt></Steady>}</Tap>
        {menu || covered ? <View style={styles.edge} /> : <Tap testID="menu" label="Menu" onPress={() => home('more')} style={styles.menu}><Steady to={1.2}><Txt role="bodyStrong">Menu</Txt></Steady></Tap>}</View>
    </View>
    {trouble ? <TroubleLine height={trouble} /> : null}
    <Animated.View pointerEvents={folded ? 'none' : 'auto'} aria-hidden={folded} style={[styles.solid, /* Clipped only while folded: a clipped box would slide its titles up when one of them is tapped. */ folded && styles.titles, { height: at.interpolate({ inputRange: [0, 1], outputRange: [0, height] }), opacity: at }]}><Titles now={from} height={height} /></Animated.View>
  </View>;
}
/** How wide each title is for its type size, so all four always fit on one line. */
const wide: Record<PlaceId, number> = { today: 2.85, plan: 2.2, progress: 4.7, people: 3.5 };
function titleSizes(now: PlaceId, width: number, scale: number, live: boolean) {
  const gap: number = width < 360 ? space.s8 : sizes.titles.gap, by = Math.min(scale, 1.3), room = width - gutter * 2 - gap * 3 - (live ? sizes.live.width + space.s4 : 0), rest = PLACES.filter((id) => id !== now).reduce((n, id) => n + wide[id], 0), top = sizes.titleOn.fontSize * by;
  let off: number = sizes.titleOff.fontSize * by, on = Math.min(top, (room - rest * off) / wide[now]); if (on < off * sizes.titleLead) { off = Math.min(off, room / (rest + wide[now] * sizes.titleLead)); on = Math.min(top, (room - rest * off) / wide[now]); }
  return { on, off, gap };
}
/** Tall enough for the largest title on any of the four pages, so nothing moves between them. */
const titlesTall = (width: number, scale: number) => Math.round(Math.max(...PLACES.map((id) => titleSizes(id, width, scale, false).on)) * 1.2 + space.s8);
function Titles({ now, height }: { now: PlaceId; height: number }) {
  const { s, home } = useForm(), styles = useStyles(), { width } = useWindowDimensions(), { scale } = useLook(), { on, off, gap } = titleSizes(now, width, scale, !!s.live);
  return <View accessibilityRole="tablist" style={[styles.titleRow, { height, gap }]}>{PLACES.map((id) => { const here = id === now, font = here ? on : off; return <Tap key={id} role="tab" testID={`title-${id}`} chosen={here} label={titles[id]} onPress={() => home(id)} style={styles.title}>
    <Big as={{ fontSize: font, lineHeight: font * 1.2 }} cap={1} numberOfLines={1} tone={here ? 'ink' : 'soft'}>{titles[id]}</Big>{id === 'today' && s.live && !here ? <View style={styles.dot} /> : null}</Tap>; })}</View>;
}
/** The clock of the workout under way. On the workout it pauses; anywhere else it leads back to it. */
function Running({ here }: { here: boolean }) {
  const { s, set, home } = useForm(), styles = useStyles(), { narrow } = useLook(), live = s.live!, [now, setNow] = useState(() => Date.now()), paused = live.pausedAt !== null;
  useEffect(() => { if (paused) return undefined; const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, [paused]);
  const time = clock((live.pausedAt ?? now) - live.startedAt), name = allDone(live) ? live.name : nameOf(live.moves[live.at].id);
  return here ? <Tap testID="pause" label={`Pause. ${time} so far`} onPress={() => set((f) => pause(f, Date.now()))} disabled={paused} style={[styles.back, styles.flush]}>{paused ? <Icon name="pause" /> : <View style={styles.pause}><View style={styles.pauseBar} /><View style={styles.pauseBar} /></View>}<Txt role="button" digits>{time}</Txt></Tap>
    : <Tap testID="live-strip" label={`Back to your workout, ${name}, ${time}`} onPress={() => home('today')} style={styles.running}><Icon name="play" tone="onAction" box={size.iconSmall} /><Steady to={1.2}><Txt role="bodyStrong" tone="onAction" digits numberOfLines={1}>{narrow ? time : `${time}  Go back`}</Txt></Steady></Tap>;
}

/* ---------------- over the pages ---------------- */

function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const { back } = useForm(), styles = useStyles(), { height } = useWindowDimensions();
  return <View role="dialog" aria-modal aria-label={title} accessibilityViewIsModal style={styles.over}><Tap testID="scrim" label="Close" onPress={back} style={styles.scrim}><View /></Tap><Arrive rise={60} fast><View testID="sheet" style={[styles.sheet, { maxHeight: height - SAFE.top - sizes.line.height }]}>
    <View style={styles.sheetHead}><Big as={sizes.menu} accessibilityRole="header" style={styles.grow}>{title}</Big><IconButton bare icon="x" label="Close" testID="sheet-close" onPress={back} /></View><SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, top: 0, bottom: SAFE.bottom }}>{children}</SpotContext.Provider></View></Arrive></View>;
}
/** What just changed, and the way to put it back. It stands clear of the bar. */
function Changed() {
  const { s, undo, hush } = useForm(), { floor } = useGlance(), styles = useStyles(), { notice } = s;
  useEffect(() => { const timer = setTimeout(hush, notice?.before ? 8000 : 4500); return () => clearTimeout(timer); }, [hush, notice]);
  if (!notice) return null;
  return <View pointerEvents="box-none" style={[styles.changed, { bottom: (floor || SAFE.bottom) + space.s8 }]}><Arrive fast><View testID="notice" accessibilityLiveRegion="polite" style={styles.notice}><Txt tone="onAction" style={styles.grow}>{notice.text}</Txt>{notice.before ? <Button small kind="quiet" testID="undo" label="Undo" onPress={undo} /> : null}</View></Arrive></View>;
}
const useStyles = makeStyles(({ c }) => ({
  app: { flex: 1, backgroundColor: c.panel }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, gone: { display: 'none' }, grow: { flex: 1, minWidth: 0 }, page: { height: '100%' }, solid: { backgroundColor: c.panel },
  top: { position: 'absolute', top: 0, left: 0, right: 0 }, line: { paddingTop: SAFE.top, height: SAFE.top + sizes.line.height, paddingLeft: gutter, paddingRight: space.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, end: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, back: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target, paddingRight: space.s16, marginLeft: -space.s4 }, flush: { marginLeft: 0 },
  coach: { flexDirection: 'row', alignItems: 'center', gap: space.s8, height: size.buttonSmall, paddingHorizontal: space.s14, ...sizes.chip, backgroundColor: wash.sun }, coachRound: { width: size.buttonSmall, paddingHorizontal: 0, justifyContent: 'center' }, edge: { width: space.s8 }, menu: { height: size.target, justifyContent: 'center', paddingHorizontal: space.s12 },
  titles: { overflow: 'hidden' }, titleRow: { paddingHorizontal: gutter, flexDirection: 'row', alignItems: 'baseline' }, title: { minHeight: size.buttonSmall, flexDirection: 'row', alignItems: 'baseline', gap: space.s4 }, dot: { ...sizes.live, backgroundColor: c.action },
  pause: { flexDirection: 'row', ...sizes.pauseMark }, pauseBar: { ...sizes.pauseBar, backgroundColor: c.ink }, running: { flexDirection: 'row', alignItems: 'center', gap: space.s8, height: size.buttonSmall, paddingHorizontal: space.s14, ...sizes.chip, backgroundColor: c.action },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim }, sheet: { backgroundColor: c.panel, ...sizes.strip, overflow: 'hidden' }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: gutter, paddingRight: space.s12, paddingVertical: space.s12 },
  changed: { position: 'absolute', left: space.s12, right: space.s12 }, notice: { ...sizes.notice, ...lift.mid, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.ink, paddingLeft: space.s20, paddingRight: space.s8, paddingVertical: space.s8 },
}));
