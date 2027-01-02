// The frame: a floating bar that shrinks while someone reads down, Coach beside it, sheets that slide up from the foot, and the
// words about what just changed.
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

const PLACES = ['today', 'plan', 'progress', 'people'] as const; type PlaceId = (typeof PLACES)[number];
const places: Record<PlaceId, { label: string; icon: IconName }> = { today: { label: 'Today', icon: 'house' }, plan: { label: 'Plan', icon: 'calendar-days' }, progress: { label: 'Progress', icon: 'chart-no-axes-combined' }, people: { label: 'Group', icon: 'users-round' } };
const isPlace = (id: TabId): id is PlaceId => id !== 'more';
/** The page under these stays clear, because it shows what is being changed. */
const CLEAR = ['week'];

export const Frame = () => <BarProvider><Inside /></BarProvider>;
function Inside() {
  const { s } = useForm(), { nav } = s, styles = useStyles(), { scale } = useLook(), trouble = troubleRoom(s, scale), covered = nav.covers.length > 0, [made, setMade] = useState<readonly TabId[]>([nav.tab]);
  useEffect(() => { setMade((was) => (was.includes(nav.tab) ? was : [...was, nav.tab])); }, [nav.tab]);
  const room = { top: SAFE.top + trouble, bottom: SAFE.bottom + k.bar + space.s24 };
  return <View style={styles.app}>
    <Behind hidden={!!nav.sheet || covered}>{[...new Set([...made, nav.tab])].map((id) => <Layers key={id} routes={nav.stacks[id]} showing={id === nav.tab && !covered} spot={{ place: 'page', ...room }} />)}</Behind>
    {covered ? <Behind hidden={!!nav.sheet}><Layers routes={nav.covers} showing cover spot={{ place: 'cover', top: SAFE.top + trouble, bottom: SAFE.bottom }} /></Behind> : null}
    {covered || nav.sheet ? null : <Foot />}
    {trouble ? <View style={styles.trouble}><TroubleLine height={trouble} /></View> : null}
    {nav.sheet ? <Sheet key={nav.sheet.key} title={screens[nav.sheet.name].title} clear={CLEAR.includes(nav.sheet.name)}><Screen route={nav.sheet} /></Sheet> : null}
    {nav.coach ? <Coach /> : null}
    {s.notice && !nav.coach && !nav.sheet ? <Changed key={s.notice.id} /> : null}
  </View>;
}

/* ---------------- the bar ---------------- */

function Foot() {
  const { s, home, go, coach } = useForm(), { small, hand, grow } = useBar(), styles = useStyles(), { calm, narrow } = useLook(), { width } = useWindowDimensions(), tab = s.nav.tab, here: PlaceId | null = isPlace(tab) ? tab : null, [at] = useState(() => new Animated.Value(0));
  const key = `${tab}-${s.nav.stacks[tab].length}`; useEffect(() => { grow(); }, [key, grow]);
  useEffect(() => { const run = Animated.timing(at, { toValue: small ? 1 : 0, duration: calm ? 1 : k.move, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, small, calm]);
  const edge = narrow ? space.s8 : space.s12, whole = width - edge * 2 - k.bar - sizes.barGap * 2, folded = narrow ? 104 : 118, going = s.live && !allDone(s.live) ? s.live : null, button = going ? null : hand;
  const between = (a: number, b: number) => at.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  return <View pointerEvents="box-none" style={[styles.foot, { left: edge, right: edge }]}>
    {going && !(tab === 'today' && s.nav.stacks.today.length === 1) ? <Going onPress={() => go('workout')} /> : null}
    <View pointerEvents="box-none" style={styles.row}>
      <Animated.View style={[styles.bar, { width: between(whole, folded) }]}>
        <Animated.View pointerEvents={small ? 'none' : 'auto'} accessibilityRole="tablist" aria-hidden={small} style={[styles.items, { width: whole, opacity: at.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>{PLACES.map((id) => { const on = id === here; return <Tap key={id} role="tab" testID={`tab-${id}`} chosen={on} label={places[id].label} onPress={() => home(id)} style={[styles.item, on && styles.itemOn]}><Icon name={places[id].icon} tone={on ? 'action' : 'ink'} /><Txt role="caption" tone={on ? 'action' : 'ink'} maxFontSizeMultiplier={1.15} numberOfLines={1} style={styles.itemWords}>{places[id].label}</Txt></Tap>; })}</Animated.View>
        <Animated.View pointerEvents={small ? 'auto' : 'none'} aria-hidden={!small} style={[StyleSheet.absoluteFill, { opacity: at.interpolate({ inputRange: [0.5, 1], outputRange: [0, 1], extrapolate: 'clamp' }) }]}><Tap testID="bar-grow" label={`${here ? places[here].label : 'Menu'}. Show every page`} onPress={grow} style={styles.now}><Icon name={here ? places[here].icon : 'ellipsis'} tone="action" /><Txt role="bodyStrong" tone="action" maxFontSizeMultiplier={1.15} numberOfLines={1}>{here ? places[here].label : 'Menu'}</Txt></Tap></Animated.View>
      </Animated.View>
      {button && small ? <Arrive rise={k.bar} fast style={styles.hand}><Tap testID="hand" label={button.say ?? button.label} onPress={button.onPress} down={styles.handDown} style={styles.handTap}><Icon name="play" tone="onAction" /><Txt role="sectionTitle" tone="onAction" maxFontSizeMultiplier={1.2} numberOfLines={1}>{button.label}</Txt></Tap></Arrive> : <View pointerEvents="none" style={styles.gap} />}
      <Tap testID="coach-button" label="Coach. Talk or type" onPress={() => coach(true)} style={styles.coach}><Icon name="message-circle" /><Txt role="caption" maxFontSizeMultiplier={1.1} style={styles.itemWords}>Coach</Txt></Tap>
    </View>
  </View>;
}
/** The workout under way, one tap from every other page. */
function Going({ onPress }: { onPress: () => void }) {
  const { s } = useForm(), styles = useStyles(), live = s.live!, [now, setNow] = useState(() => Date.now()), still = live.pausedAt;
  useEffect(() => { if (still !== null) return undefined; const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, [still]);
  const time = clock((still ?? now) - live.startedAt), done = setsDone(live), of = setsPlanned(live);
  return <Tap testID="live-strip" label={`Keep going. ${nameOf(live.moves[live.at].id)}, ${done} of ${of} sets done, ${time}`} onPress={onPress} down={styles.handDown} style={styles.going}><View style={[styles.goingDone, { width: `${(done / of) * 100}%` }]} /><View><Icon name="play" tone="onAction" box={size.iconSmall} /></View><Txt role="bodyStrong" tone="onAction" numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.grow}>{nameOf(live.moves[live.at].id)}</Txt><Txt role="bodyStrong" tone="onAction" digits maxFontSizeMultiplier={1.3}>{time}</Txt></Tap>;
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
  const { s, undo, hush } = useForm(), { foot } = useBar(), styles = useStyles(), { notice } = s, covered = s.nav.covers.length > 0, going = !!s.live && !covered && s.nav.tab !== 'today';
  useEffect(() => { const timer = setTimeout(hush, notice?.before ? 8000 : 4500); return () => clearTimeout(timer); }, [hush, notice]);
  if (!notice) return null;
  const line = <View testID="notice" accessibilityLiveRegion="polite" style={[styles.notice, inside && styles.noticeIn]}><Txt role="bodyStrong" tone={inside ? 'ink' : 'onAction'} style={styles.grow}>{notice.text}</Txt>{notice.before ? <Word testID="undo" icon="undo-2" label="Undo" tone={inside ? 'action' : 'onAction'} onPress={undo} /> : null}</View>;
  return inside ? <Arrive fast style={styles.inside}>{line}</Arrive> : <View pointerEvents="box-none" style={[styles.changed, { bottom: (covered ? foot || SAFE.bottom : SAFE.bottom - space.s12 + k.bar + (going ? size.target + space.s8 : 0)) + space.s12 }]}><Arrive fast rise={24}>{line}</Arrive></View>;
}
const useStyles = makeStyles(({ c }) => ({
  app: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, trouble: { position: 'absolute', top: SAFE.top - space.s8, left: 0, right: 0, backgroundColor: c.panel },
  foot: { position: 'absolute', bottom: SAFE.bottom - space.s12, gap: space.s8 }, row: { flexDirection: 'row', alignItems: 'center', gap: sizes.barGap }, bar: { ...sizes.bar, ...lift.mid, backgroundColor: c.panel, overflow: 'hidden' },
  items: { ...sizes.bar, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s4 }, item: { flex: 1, ...sizes.barItem, alignItems: 'center', justifyContent: 'center', gap: space.s2 }, itemOn: { backgroundColor: wash.leaf }, itemWords: sizes.barWords, now: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8 },
  hand: { flex: 1 }, gap: { flex: 1 }, handTap: { ...sizes.bar, ...lift.mid, backgroundColor: c.action, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8, paddingHorizontal: space.s16 }, handDown: { backgroundColor: c.actionDown }, coach: { ...sizes.coach, ...lift.mid, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', gap: space.s2 },
  going: { minHeight: size.target, ...sizes.barItem, height: size.target, backgroundColor: c.action, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s20, overflow: 'hidden' }, goingDone: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: c.actionDown },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrimTap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, scrim: { backgroundColor: c.actionDown }, sheet: { ...sizes.sheet, backgroundColor: c.panel, overflow: 'hidden' }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: space.s20, paddingRight: space.s12, paddingVertical: space.s12 },
  changed: { position: 'absolute', left: space.s12, right: space.s12 }, notice: { ...sizes.notice, ...lift.mid, flexDirection: 'row', alignItems: 'center', gap: space.s16, backgroundColor: c.ink, paddingHorizontal: space.s20, paddingVertical: space.s4 }, inside: { paddingBottom: SAFE.bottom }, noticeIn: { backgroundColor: wash.leaf, borderRadius: 0, shadowOpacity: 0 },
}));
