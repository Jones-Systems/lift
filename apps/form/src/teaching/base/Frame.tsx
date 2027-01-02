// The frame all four teaching versions share: five tabs, full-screen moments, sheets, Coach, the workout under way, Undo, and the
// small lesson panel that rises over Today on a day when a lesson is due.
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Animated, Easing, View, useWindowDimensions } from 'react-native';
import { SimulatedChrome } from '../../variants/a/frame';
import { L, TextScaleOverride } from '../../variants/a/theme';
import { Behind, Layers, Screen } from '../../daylight/shared/Layers';
import { lift } from '../../daylight/shared/tokens';
import { screens } from '../../whole/areas';
import { Coach } from '../../whole/areas/people/Coach';
import { allDone, nameOf } from '../../whole/core/facts';
import { TAB_IDS, useForm } from '../../whole/core/store';
import type { TabId } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { SpotContext } from '../../whole/place';
import { useLessons } from '../core/keep';
import { k, sizes } from './tokens';

const tabs: Record<TabId, { label: string; icon: IconName }> = { today: { label: 'Today', icon: 'house' }, plan: { label: 'Plan', icon: 'calendar-days' }, progress: { label: 'Progress', icon: 'chart-no-axes-combined' }, people: { label: 'People', icon: 'users-round' }, more: { label: 'More', icon: 'ellipsis' } };
const TOP = L.viewport.safeTop, FOOT = L.viewport.safeBottom;

/** `Panel` is what rises over Today. It only draws its inside; the frame brings it in and takes it away. */
export function makeFrame(Panel: ComponentType): ComponentType { return function Frame() { return <Inside Panel={Panel} />; }; }
function Inside({ Panel }: { Panel: ComponentType }) {
  const { s } = useForm(), { nav } = s, styles = useStyles(), { roomy } = useLook(), { due } = useLessons(), [seen, setSeen] = useState<TabId[]>([nav.tab]);
  useEffect(() => { setSeen((was) => (was.includes(nav.tab) ? was : [...was, nav.tab])); }, [nav.tab]);
  const covered = nav.covers.length > 0, over = !!nav.sheet || nav.coach, strip = !!s.live && !covered, home = nav.tab === 'today' && nav.stacks.today.length === 1 && !covered, panel = home && !!due, dock = size.tabs + FOOT + (strip ? size.strip + (roomy ? size.strip / 2 : 0) + space.s8 : 0);
  return <View style={styles.fill}>
    <Behind hidden={covered || over || panel}>
      {TAB_IDS.filter((id) => id === nav.tab || seen.includes(id)).map((id) => <Layers key={id} routes={nav.stacks[id]} showing={id === nav.tab && !covered} spot={{ place: 'page', top: TOP + space.s8, bottom: dock + space.s16 }} />)}
      {strip ? <Strip /> : null}<Tabs />
      {nav.tab === 'today' ? null : <View style={[styles.coachSpot, { bottom: dock + space.s12 }]}><CoachButton /></View>}
    </Behind>
    {panel ? <Behind hidden={over}><Rise><Panel /></Rise></Behind> : null}
    {covered ? <Behind hidden={over}><Layers cover routes={nav.covers} showing spot={{ place: 'cover', top: TOP + space.s4, bottom: FOOT + space.s12 }} /></Behind> : null}
    {s.notice && !over ? <Changed key={s.notice.id} bottom={covered ? FOOT + space.s12 : dock + space.s12} high={covered} /> : null}
    {nav.sheet ? <Sheet key={nav.sheet.key} title={screens[nav.sheet.name].title}><Screen route={nav.sheet} /></Sheet> : null}
    {nav.coach ? <Coach /> : null}
    <SimulatedChrome />
  </View>;
}
/** Comes up after Today has had a moment to be seen. A tap above it puts it away for the day. */
function Rise({ children }: { children: ReactNode }) {
  const styles = useStyles(), { calm } = useLook(), { notNow } = useLessons(), { height } = useWindowDimensions(), [at] = useState(() => new Animated.Value(0));
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, delay: calm ? 0 : k.panelWait, duration: calm ? 1 : motion.settle + 80, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm]);
  return <View style={styles.over} testID="lesson-panel" role="dialog" aria-label="Today’s lesson">
    <Animated.View style={[styles.grow, { opacity: at }]}><Tap label="Not today" testID="panel-away" down={null} onPress={notNow} style={styles.scrim}><View /></Tap></Animated.View>
    <Animated.View style={[styles.panel, lift.high, { maxHeight: height - TOP - sizes.sheetTop, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [k.panelRise, 0] }) }], opacity: at.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }) }]}>
      <SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: false, top: 0, bottom: FOOT + space.s8 }}>{children}</SpotContext.Provider>
    </Animated.View>
  </View>;
}
function Tabs() {
  const { s, home, go } = useForm(), styles = useStyles(), { scale } = useLook();
  return <View accessibilityRole="tablist" style={styles.tabs}>{TAB_IDS.map((id) => { const on = s.nav.tab === id; return <Tap key={id} role="tab" testID={`tab-${id}`} label={tabs[id].label} chosen={on} onPress={() => (on ? go(id) : home(id))} style={styles.tab}>
    <View style={[styles.tabMark, on && styles.tabOn]}><Icon name={tabs[id].icon} tone={on ? 'action' : 'soft'} /></View><TextScaleOverride fontScale={Math.min(scale, 1.3)}><Txt role="tab" tone={on ? 'action' : 'soft'} numberOfLines={1}>{tabs[id].label}</Txt></TextScaleOverride></Tap>; })}</View>;
}
function Strip() {
  const { s, go } = useForm(), styles = useStyles(), live = s.live; if (!live) return null; const done = allDone(live), m = live.moves[Math.min(live.at, live.moves.length - 1)];
  return <Tap testID="live-strip" label={`Back to your workout, ${done ? 'every set is done' : nameOf(m.id)}`} onPress={() => go('workout')} style={[styles.strip, { bottom: size.tabs + FOOT + space.s8 }]}><Pic id={m.id} box={size.target} plain playing={false} />
    <View style={styles.grow}><Txt role="bodyStrong" numberOfLines={1}>{done ? 'Every set is done' : nameOf(m.id)}</Txt><Txt role="caption" tone="soft" numberOfLines={1}>{done ? live.name : `Set ${live.set + 1} of ${m.sets.length}`}</Txt></View><View style={styles.play}><Icon name="play" tone="onAction" box={size.iconSmall} /></View></Tap>;
}
/** Coach, by talking or typing. Today has it in its own top line. */
export function CoachButton({ quiet }: { quiet?: boolean }) { const { coach } = useForm(), styles = useStyles(); return <Tap testID="coach-button" label="Coach. Talk or type" onPress={() => coach(true)} style={[styles.coach, quiet && styles.coachQuiet]}><Icon name="message-circle" tone={quiet ? 'ink' : 'onAction'} /></Tap>; }
function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const { back } = useForm(), styles = useStyles(), { height } = useWindowDimensions();
  return <View role="dialog" aria-modal aria-label={title} accessibilityViewIsModal style={styles.over}><View style={styles.grow}><Tap testID="scrim" label="Close" down={null} onPress={back} style={styles.scrim}><View /></Tap></View>
    <Arrive rise={60} fast><View testID="sheet" style={[styles.panel, { maxHeight: height - TOP - sizes.sheetTop }]}><View style={styles.sheetHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt><IconButton bare icon="x" label="Close" testID="sheet-close" onPress={back} /></View>
      <SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, top: 0, bottom: FOOT }}>{children}</SpotContext.Provider></View></Arrive></View>;
}
function Changed({ bottom, high }: { bottom: number; high: boolean }) {
  const { s, undo, hush } = useForm(), styles = useStyles(), { notice } = s; useEffect(() => { const timer = setTimeout(hush, notice?.before ? 8000 : 4500); return () => clearTimeout(timer); }, [hush, notice]); if (!notice) return null;
  return <View pointerEvents="box-none" style={[styles.changed, high ? { top: TOP + space.s8 } : { bottom }]}><Arrive fast><View testID="notice" accessibilityLiveRegion="polite" style={styles.notice}><Txt tone="onAction" style={styles.grow}>{notice.text}</Txt>{notice.before ? <Button small kind="quiet" testID="undo" label="Undo" onPress={undo} /> : null}</View></Arrive></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim }, panel: { backgroundColor: c.panel, ...sizes.panel, overflow: 'hidden' },
  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, height: size.tabs + FOOT, paddingBottom: FOOT - space.s8, flexDirection: 'row', backgroundColor: c.panel, borderTopWidth: size.line, borderTopColor: c.line }, tab: { flex: 1, alignItems: 'center', justifyContent: 'center', ...sizes.tab }, tabMark: { ...sizes.tabMark, alignItems: 'center', justifyContent: 'center' }, tabOn: { backgroundColor: c.chosen },
  strip: { position: 'absolute', left: space.s12, right: space.s12, minHeight: size.strip + (roomy ? size.strip / 2 : 0), ...sizes.strip, backgroundColor: c.stage, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s12 }, play: { ...sizes.play, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  coachSpot: { position: 'absolute', right: size.gutter }, coach: { ...sizes.coach, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, coachQuiet: { backgroundColor: c.panel }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: size.gutter, paddingRight: space.s12, paddingVertical: space.s12 },
  changed: { position: 'absolute', left: space.s12, right: space.s12 }, notice: { ...sizes.notice, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.ink, paddingLeft: space.s20, paddingRight: space.s8, paddingVertical: space.s8 },
}));
