// The frame: five places along the bottom that never move, sheets that slide up from the foot, and the words about what just changed.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { screens } from '../../whole/areas';
import { TroubleLine, troubleRoom } from '../../whole/areas/account/Trouble';
import { allDone, nameOf, setsDone, setsPlanned } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { TabId } from '../../whole/core/types';
import { Arrive, Icon, IconButton, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { SpotContext } from '../../whole/place';
import { Behind, Layers, Screen } from '../shared/Layers';
import { lift, wash } from '../shared/tokens';
import { clock } from '../shared/useTraining';
import { BarProvider, useBar } from './bar';
import { Coach } from './Coach';
import { k, SAFE, sizes } from './tokens';
import { Word } from './words';

type PlaceId = 'today' | 'plan' | 'ready' | 'coach' | 'progress';
const PLACES: readonly { id: PlaceId; label: string; icon: IconName }[] = [{ id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'ready', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' }];
/** More and the group are reached from a page, so they have a way back. */
const isPlace = (id: TabId) => id === 'today' || id === 'plan' || id === 'progress';
/** The page under these stays clear, because it shows what is being changed. */
const CLEAR = ['week'];

export const Frame = () => <BarProvider><Inside /></BarProvider>;
function Inside() {
  const { s } = useForm(), { nav } = s, styles = useStyles(), { scale } = useLook(), stack = nav.stacks[nav.tab], ready = nav.tab === 'today' && stack[stack.length - 1].name === 'ready', strip = !!s.live && !allDone(s.live) && !(nav.tab === 'today' && stack.length === 1), trouble = troubleRoom(s, scale), covered = nav.covers.length > 0, [made, setMade] = useState<readonly TabId[]>([nav.tab]);
  useEffect(() => { setMade((was) => (was.includes(nav.tab) ? was : [...was, nav.tab])); }, [nav.tab]);
  // A shared page sets its pinned buttons this far up, less the height of the round Coach button it expects.
  const room = { top: SAFE.top + trouble, bottom: k.tabs + k.tabsLow + (strip ? k.strip : 0) + size.coach + space.s24 };
  return <View style={styles.app}>
    <Behind hidden={!!nav.sheet || covered}>{[...new Set([...made, nav.tab])].map((id) => <Layers key={id} routes={nav.stacks[id]} showing={id === nav.tab && !covered} rootBack={!isPlace(id)} spot={{ place: 'page', ...room }} />)}</Behind>
    {covered ? <Behind hidden={!!nav.sheet}><Layers routes={nav.covers} showing cover spot={{ place: 'cover', top: SAFE.top + trouble, bottom: SAFE.bottom }} /></Behind> : null}
    {covered ? null : <Behind hidden={!!nav.sheet}><View pointerEvents="box-none" style={styles.foot}>{strip ? <Going /> : null}<Tabs on={ready ? 'ready' : nav.tab} /></View></Behind>}
    {trouble ? <View style={styles.trouble}><TroubleLine height={trouble} /></View> : null}
    {nav.sheet ? <Sheet key={nav.sheet.key} title={screens[nav.sheet.name].title} clear={CLEAR.includes(nav.sheet.name)}><Screen route={nav.sheet} /></Sheet> : null}
    {nav.coach ? <Coach /> : null}
    {s.notice && !nav.coach && !nav.sheet ? <Changed key={s.notice.id} /> : null}
  </View>;
}

/* ---------------- the bar ---------------- */

function Tabs({ on }: { on: TabId | 'ready' }) {
  const { s, home, go, coach } = useForm(), styles = useStyles(), { live } = s;
  // Workout only opens the page to choose from. With one under way it goes back to it.
  const open = (id: PlaceId) => { if (id === 'coach') coach(true); else if (id === 'ready') { if (live) go('workout'); else if (on !== 'ready') { home('today'); go('ready'); } } else if (on === id || s.nav.tab === id) go(id); else home(id); };
  return <View accessibilityRole="tablist" testID="tabs" style={styles.tabs}>{PLACES.map((x) => { const here = x.id === on, main = x.id === 'ready'; return <Tap key={x.id} role="tab" testID={x.id === 'coach' ? 'coach-button' : `tab-${x.id}`} chosen={here} label={x.id === 'coach' ? 'Coach. Talk or type' : main && live ? 'Back to your workout' : x.label} onPress={() => open(x.id)} style={styles.tab}>
    <View style={[styles.tabMark, here && styles.tabHere, main && styles.tabMain]}><Icon name={main && live ? 'play' : x.icon} tone={main ? 'onAction' : here ? 'action' : 'ink'} /></View><Txt role="caption" tone={here || main ? 'action' : 'ink'} maxFontSizeMultiplier={1.15} numberOfLines={1} style={styles.tabWords}>{x.label}</Txt></Tap>; })}</View>;
}
/** The workout under way, one tap from every other page. */
function Going() {
  const { s, go } = useForm(), styles = useStyles(), live = s.live!, [now, setNow] = useState(() => Date.now()), still = live.pausedAt;
  useEffect(() => { if (still !== null) return undefined; const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, [still]);
  const time = clock((still ?? now) - live.startedAt), done = setsDone(live), of = setsPlanned(live);
  return <Tap testID="live-strip" label={`Keep going. ${nameOf(live.moves[live.at].id)}, ${done} of ${of} sets done, ${time}`} onPress={() => go('workout')} down={styles.down} style={styles.going}><View style={[styles.goingDone, { width: `${(done / of) * 100}%` }]} /><View><Icon name="play" tone="onAction" box={size.iconSmall} /></View><Txt role="bodyStrong" tone="onAction" numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.grow}>{nameOf(live.moves[live.at].id)}</Txt><Txt role="bodyStrong" tone="onAction" digits maxFontSizeMultiplier={1.3}>{time}</Txt></Tap>;
}

/* ---------------- over the page ---------------- */

function Sheet({ title, clear, children }: { title: string; clear?: boolean; children: ReactNode }) {
  const { s, back } = useForm(), styles = useStyles(), { calm, short } = useLook(), { height } = useWindowDimensions(), [at] = useState(() => new Animated.Value(0));
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, duration: calm ? 1 : k.move, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm]);
  return <View role="dialog" aria-modal aria-label={title} accessibilityViewIsModal style={styles.over}>
    <Tap testID="scrim" label="Close" onPress={back} style={styles.scrimTap}><Animated.View style={[StyleSheet.absoluteFill, !clear && styles.scrim, { opacity: at.interpolate({ inputRange: [0, 1], outputRange: [0, sizes.veil.opacity] }) }]} /></Tap>
    <Animated.View testID="sheet" style={[styles.sheet, lift.high, { maxHeight: clear ? height * (short ? 0.64 : 0.6) : height - SAFE.top - space.s16, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [height * 0.5, 0] }) }] }]}>
      <View style={styles.sheetHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt><IconButton icon="x" label="Close" testID="sheet-close" onPress={back} /></View>
      <SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, top: 0, bottom: SAFE.bottom }}>{children}</SpotContext.Provider>
      {s.notice ? <Changed key={s.notice.id} inside /> : null}
    </Animated.View></View>;
}
/** What just changed, and the way to put it back. */
function Changed({ inside }: { inside?: boolean }) {
  const { s, undo, hush } = useForm(), { foot } = useBar(), styles = useStyles(), { notice } = s, covered = s.nav.covers.length > 0, going = !!s.live && !covered && !(s.nav.tab === 'today' && s.nav.stacks.today.length === 1);
  useEffect(() => { const timer = setTimeout(hush, notice?.before ? 8000 : 4500); return () => clearTimeout(timer); }, [hush, notice]);
  if (!notice) return null;
  const line = <View testID="notice" accessibilityLiveRegion="polite" style={[styles.notice, inside && styles.noticeIn]}><Txt role="bodyStrong" tone={inside ? 'ink' : 'onAction'} style={styles.grow}>{notice.text}</Txt>{notice.before ? <Word testID="undo" icon="undo-2" label="Undo" tone={inside ? 'action' : 'onAction'} onPress={undo} /> : null}</View>;
  return inside ? <Arrive fast style={styles.inside}>{line}</Arrive> : <View pointerEvents="box-none" style={[styles.changed, { bottom: (covered ? foot || SAFE.bottom : k.tabs + k.tabsLow + (going ? k.strip : 0)) + space.s12 }]}><Arrive fast rise={24}>{line}</Arrive></View>;
}
const useStyles = makeStyles(({ c }) => ({
  app: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, trouble: { position: 'absolute', top: SAFE.top - space.s8, left: 0, right: 0, backgroundColor: c.panel },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0 }, tabs: { flexDirection: 'row', alignItems: 'flex-start', height: k.tabs + k.tabsLow, paddingHorizontal: space.s4, paddingTop: space.s4, backgroundColor: c.panel, borderTopWidth: sizes.hair, borderTopColor: c.line }, tab: { flex: 1, ...sizes.tab, alignItems: 'center', justifyContent: 'center', gap: space.s2 }, tabMark: { ...sizes.tabMark, alignItems: 'center', justifyContent: 'center' }, tabHere: { backgroundColor: wash.leaf }, tabMain: { backgroundColor: c.action }, tabWords: { ...sizes.barWords, fontWeight: '600' }, down: { backgroundColor: c.actionDown },
  going: { height: k.strip, backgroundColor: c.action, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s20, overflow: 'hidden' }, goingDone: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: c.actionDown },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrimTap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, scrim: { backgroundColor: c.actionDown }, sheet: { ...sizes.sheet, backgroundColor: c.panel, overflow: 'hidden' }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: space.s20, paddingRight: space.s12, paddingVertical: space.s12 },
  changed: { position: 'absolute', left: space.s12, right: space.s12 }, notice: { ...sizes.notice, ...lift.mid, flexDirection: 'row', alignItems: 'center', gap: space.s16, backgroundColor: c.ink, paddingHorizontal: space.s20, paddingVertical: space.s4 }, inside: { paddingBottom: SAFE.bottom }, noticeIn: { backgroundColor: wash.leaf, borderRadius: 0, shadowOpacity: 0 },
}));
