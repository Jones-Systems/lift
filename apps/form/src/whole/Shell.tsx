// The frame around every screen: tabs, full-screen moments, sheets, Coach, the workout strip, and what just changed.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, View, useWindowDimensions } from 'react-native';
import { SimulatedChrome } from '../variants/a/frame';
import { L, TextScaleOverride, useAccessibilityPrefs, useTextScale } from '../variants/a/theme';
import { screens } from './areas';
import { Catch, TroubleLine, troubleRoom } from './areas/account/Trouble';
import { isStandIn } from './core/standIns';
import { Coach } from './areas/people/Coach';
import { noOneYet } from './areas/people/groups';
import { stepsOn } from './areas/steps/on';
import { allDone, nameOf } from './core/facts';
import { FormProvider, TAB_IDS, useForm } from './core/store';
import type { Route, State, TabId } from './core/types';
import { firstLaunches } from './first';
import { fromFirst } from './core/facts';
import { Arrive, Button, Icon, IconButton, Tap, Txt, type IconName } from './kit';
import { LookProvider, makeStyles, motion, size, space, textScale, useLook } from './look';
import { Pic } from './person';
import { SpotContext, type Spot } from './place';
import { part } from './tokens';

const tabs: Record<TabId, { label: string; icon: IconName }> = {
  today: { label: 'Today', icon: 'house' }, plan: { label: 'Plan', icon: 'calendar-days' }, progress: { label: 'Progress', icon: 'chart-no-axes-combined' }, people: { label: 'People', icon: 'users-round' }, more: { label: 'More', icon: 'ellipsis' },
};
/** One step at a time keeps three tabs, with Coach by name beside them instead of floating over the page. Plan and People open from More, so More stays lit there. */
const FEW: readonly TabId[] = ['today', 'progress', 'more'];
const SAFE_TOP = L.viewport.safeTop, SAFE_BOTTOM = L.viewport.safeBottom;

export function WholeApp({ start, first, onScreen }: { start: () => State; /** Which first launch to show. */ first?: string; /** Told the name of the screen in view. */ onScreen?: (name: string) => void }) {
  return <FormProvider start={start}><Frame first={first} onScreen={onScreen} /></FormProvider>;
}

function Frame({ first, onScreen }: { first?: string; onScreen?: (name: string) => void }) {
  const { s } = useForm(), asked = useTextScale().fontScale, system = useAccessibilityPrefs();
  return <LookProvider palette={system.increaseContrast ? 'clear' : s.prefs.palette} scale={Math.max(asked, textScale[s.prefs.text])} calm={s.prefs.calm || system.reduceMotion}>
    <Inside first={first} onScreen={onScreen} />
  </LookProvider>;
}

function Inside({ first, onScreen }: { first?: string; onScreen?: (name: string) => void }) {
  const { s, endFirst } = useForm(), { nav } = s, styles = useStyles(), { roomy, scale } = useLook(), [visited, setVisited] = useState<TabId[]>([nav.tab]), [pins, setPins] = useState<Record<string, number>>({}), pin = useCallback((key: string, height: number) => setPins((was) => (was[key] === height ? was : { ...was, [key]: height })), []), page = nav.stacks[nav.tab].at(-1);
  const top = nav.sheet ?? nav.covers.at(-1) ?? nav.stacks[nav.tab].at(-1), name = s.first ? 'first' : nav.coach ? 'coach' : top?.name ?? 'today';
  useEffect(() => { onScreen?.(name); }, [name, onScreen]);
  useEffect(() => { setVisited((was) => (was.includes(nav.tab) ? was : [...was, nav.tab])); }, [nav.tab]);
  if (s.first) {
    const First = (first && firstLaunches[first]) || firstLaunches.simple;
    return <View testID="first" style={styles.app}><First onDone={(result) => endFirst((facts) => { const next = fromFirst(facts, result); return { ...next, areas: { ...next.areas, coach: { notes: [], ...next.areas.coach }, people: { ...noOneYet, ...next.areas.people } } }; })} />{First === firstLaunches.simple ? <Placeholder /> : null}<SimulatedChrome /></View>;
  }
  const covered = nav.covers.length > 0, over = !!nav.sheet || nav.coach, strip = !!s.live && !covered, trouble = troubleRoom(s, scale);
  const dock = size.tabs + SAFE_BOTTOM + trouble + (strip ? size.strip + (roomy ? size.strip / 2 : 0) + space.s8 : 0), bottom = dock + size.coach + space.s24;
  return <View testID="form-app" style={styles.app}>
    <Behind hidden={covered || over}>
      {TAB_IDS.filter((id) => id === nav.tab || visited.includes(id)).map((id) => <Stack key={id} routes={nav.stacks[id]} showing={id === nav.tab && !covered} pin={pin} spot={{ place: 'page', top: SAFE_TOP + space.s8, bottom }} />)}
      {strip ? <Strip up={trouble} /> : null}
      {trouble && !covered ? <View style={[styles.trouble, { bottom: size.tabs + SAFE_BOTTOM }]}><TroubleLine height={trouble} /></View> : null}
      <Tabs />
      {stepsOn(s) ? null : <View style={[styles.coachSpot, { bottom: Math.max(dock, pins[page?.key ?? ''] ?? 0) + space.s12 }]}><CoachButton /></View>}
    </Behind>
    {covered ? <Behind hidden={over} cover><Stack routes={nav.covers} showing cover spot={{ place: 'cover', top: SAFE_TOP + space.s4, bottom: SAFE_BOTTOM + space.s12 + trouble }} />{trouble ? <View style={[styles.trouble, styles.troubleFoot]}><TroubleLine height={trouble} /></View> : null}</Behind> : null}
    {s.notice && !over ? <NoticeBar key={s.notice.id} bottom={dock + space.s12} high={covered} /> : null}
    {nav.sheet ? <Sheet key={nav.sheet.key} title={screens[nav.sheet.name].title}><Screen route={nav.sheet} /></Sheet> : null}
    {nav.coach ? <Coach /> : null}
    <SimulatedChrome />
  </View>;
}

const Screen = ({ route }: { route: Route }) => { const { Component } = screens[route.name]; return <Catch><Component p={route.p} />{isStandIn(route.name) ? <Placeholder /> : null}</Catch>; };
/** Draws nothing. The review page looks for it and marks the screen as one that only holds a place. */
const Placeholder = () => <View testID="placeholder-screen" pointerEvents="none" />;

/** Every screen stays as it was left, so going back finds the same scroll and the same open rows. */
function Stack({ routes, showing, spot, cover, pin }: { routes: Route[]; showing: boolean; cover?: boolean; pin?: (key: string, height: number) => void; spot: Omit<Spot, 'showing' | 'canBack' | 'pin'> }) {
  const styles = useStyles(), { s } = useForm(), clear = !s.nav.sheet && !s.nav.coach, first = useRef(routes[0]?.key);
  return <View style={[styles.fill, !showing && styles.gone]}>{routes.map((route, i) => {
    const last = i === routes.length - 1, body = <SpotContext.Provider value={{ ...spot, showing: showing && last && (clear || !!cover), canBack: i > 0 || !!cover, ...(pin && { pin: (height: number) => pin(route.key, height) }) }}><Screen route={route} /></SpotContext.Provider>;
    return <View key={route.key} style={[styles.fill, !last && styles.gone]}>{route.key === first.current && !cover ? body : <Arrive side={cover ? 0 : 28} rise={cover ? 28 : 0} style={styles.fill}>{body}</Arrive>}</View>;
  })}</View>;
}
function Behind({ hidden, cover, children }: { hidden: boolean; cover?: boolean; children: ReactNode }) {
  return <View style={useStyles().fill} aria-hidden={hidden} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} testID={cover ? 'covers' : undefined}>{children}</View>;
}

function Tabs() {
  const { s, home, go, coach } = useForm(), styles = useStyles(), { scale } = useLook(), few = stepsOn(s);
  const ask = <Tap key="coach" testID="coach-button" label="Ask Coach. Talk or type" onPress={() => coach(true)} style={styles.tab}><View style={styles.tabMark}><Icon name="message-circle" tone="soft" /></View><TextScaleOverride fontScale={Math.min(scale, 1.3)}><Txt role="tab" tone="soft" numberOfLines={1}>Ask Coach</Txt></TextScaleOverride></Tap>;
  return <View accessibilityRole="tablist" style={styles.tabs}>{(few ? FEW : TAB_IDS).flatMap((id) => {
    const on = s.nav.tab === id || (few && id === 'more' && !FEW.includes(s.nav.tab));
    const tab = <Tap key={id} role="tab" testID={`tab-${id}`} label={tabs[id].label} chosen={on} onPress={() => (s.nav.tab === id ? go(id) : home(id))} style={styles.tab}>
      <View style={[styles.tabMark, on && styles.tabOn]}><Icon name={tabs[id].icon} tone={on ? 'action' : 'soft'} /></View>
      <TextScaleOverride fontScale={Math.min(scale, 1.3)}><Txt role="tab" tone={on ? 'action' : 'soft'} numberOfLines={1}>{tabs[id].label}</Txt></TextScaleOverride>
    </Tap>;
    return few && id === 'progress' ? [tab, ask] : [tab];
  })}</View>;
}
/** The workout under way, on every screen with tabs. */
function Strip({ up }: { up: number }) {
  const { s, go } = useForm(), styles = useStyles(), live = s.live; if (!live) return null;
  const done = allDone(live), m = live.moves[Math.min(live.at, live.moves.length - 1)];
  return <Tap testID="live-strip" label={`Back to your workout, ${done ? 'every set is done' : `${nameOf(m.id)}, set ${live.set + 1} of ${m.sets.length}`}`} onPress={() => go('workout')} style={[styles.strip, { bottom: size.tabs + SAFE_BOTTOM + space.s8 + up }]}>
    <Pic id={m.id} box={size.step - space.s4} plain playing={false} />
    <View style={styles.grow}><Txt role="bodyStrong" numberOfLines={1}>{done ? 'Every set is done' : nameOf(m.id)}</Txt><Txt role="caption" tone="soft" numberOfLines={1}>{done ? live.name : `Set ${live.set + 1} of ${m.sets.length}`}</Txt></View>
    <View style={styles.stripGo}><Icon name="play" tone="onAction" box={size.iconSmall} /></View>
  </Tap>;
}
/** Opens Coach over whatever is on screen. Full-screen moments put it in their own top row. */
export function CoachButton({ small }: { small?: boolean }) {
  const { coach } = useForm(), styles = useStyles();
  return <Tap testID="coach-button" label="Coach. Talk or type" onPress={() => coach(true)} style={[styles.coach, small && styles.coachSmall]}><Icon name="message-circle" tone={small ? 'ink' : 'onAction'} box={small ? size.icon : 26} /></Tap>;
}

function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const { s, back } = useForm(), styles = useStyles(), { calm } = useLook(), { height } = useWindowDimensions(), [at] = useState(() => new Animated.Value(0));
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, duration: motion.settle, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at]);
  return <View style={styles.over} accessibilityViewIsModal role="dialog" aria-modal aria-label={title}>
    <Animated.View style={[styles.fill, { opacity: at }]}><Tap label="Close" testID="scrim" onPress={back} style={styles.scrim} down={null}><View /></Tap></Animated.View>
    <Animated.View testID="sheet" style={[styles.sheet, { maxHeight: height - SAFE_TOP - size.sheetTop }, { opacity: calm ? at : 1, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : 320, 0] }) }] }]}>
      <View style={styles.sheetHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt><IconButton icon="x" label="Close" testID="sheet-close" onPress={back} /></View>
      <SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, top: 0, bottom: SAFE_BOTTOM }}>{children}</SpotContext.Provider>
    </Animated.View>
    {s.notice ? <NoticeBar key={s.notice.id} bottom={0} high /> : null}
  </View>;
}

/** Says what just changed, with the way to put it back. Stays long enough to read and reach. */
function NoticeBar({ bottom, high }: { bottom: number; high: boolean }) {
  const { s, undo, hush } = useForm(), styles = useStyles(), notice = s.notice;
  useEffect(() => { const timer = setTimeout(hush, notice?.before ? 8000 : 4500); return () => clearTimeout(timer); }, [hush, notice]);
  if (!notice) return null;
  return <View pointerEvents="box-none" style={[styles.noticeSpot, high ? { top: SAFE_TOP + space.s8 } : { bottom, right: size.gutter + size.coach + space.s8 }]}><Arrive fast><View accessibilityLiveRegion="polite" testID="notice" style={styles.notice}>
    <Txt role="meta" tone="onAction" style={styles.grow}>{notice.text}</Txt>{notice.before ? <Button small kind="quiet" label="Undo" testID="undo" onPress={undo} /> : null}</View></Arrive></View>;
}

const useStyles = makeStyles(({ c, roomy }) => ({
  app: { flex: 1, backgroundColor: c.page, overflow: 'hidden' }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, gone: { display: 'none' }, grow: { flex: 1, minWidth: 0 },
  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, height: size.tabs + SAFE_BOTTOM, paddingBottom: SAFE_BOTTOM - space.s8, flexDirection: 'row', backgroundColor: c.page, borderTopWidth: size.line, borderTopColor: c.line },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', ...part.tab }, tabMark: { ...part.tabMark, alignItems: 'center', justifyContent: 'center' }, tabOn: { backgroundColor: c.chosen },
  strip: { position: 'absolute', left: space.s12, right: space.s12, minHeight: size.strip + (roomy ? size.strip / 2 : 0), borderRadius: size.radius, backgroundColor: c.stage, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: space.s8, paddingRight: space.s8, borderWidth: size.line, borderColor: c.stageDeep }, stripGo: { ...part.round, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  /** The one line that says something is wrong, under everything else. */ trouble: { position: 'absolute', left: 0, right: 0 }, troubleFoot: { bottom: 0, paddingBottom: SAFE_BOTTOM, backgroundColor: c.quiet },
  coachSpot: { position: 'absolute', right: size.gutter }, coach: { width: size.coach, height: size.coach, borderRadius: size.coach / 2, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center', shadowColor: c.ink, ...part.lifted }, coachSmall: { width: size.target, height: size.target, backgroundColor: c.panel, ...part.flat },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim },
  sheet: { backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, overflow: 'hidden' }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: size.gutter, paddingRight: space.s12, paddingTop: space.s12, paddingBottom: space.s12 },
  noticeSpot: { position: 'absolute', left: size.gutter, right: size.gutter }, notice: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12, minHeight: size.coach, backgroundColor: c.ink, borderRadius: size.radius, paddingLeft: space.s20, paddingRight: space.s8, paddingVertical: space.s8 },
}));
