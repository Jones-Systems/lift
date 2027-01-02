// How people get around: five tabs with the workout in the middle, pages that slide in, full-screen moments, and sheets that rise from below.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, useWindowDimensions, View } from 'react-native';
import { screens } from '../../whole/areas';
import { TroubleLine, troubleRoom } from '../../whole/areas/account/Trouble';
import { Coach } from '../../whole/areas/people/Coach';
import { allDone, nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, Icon, IconButton, OpenLists, PageTop, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { SpotContext } from '../../whole/place';
import { Behind, Layers, Screen } from '../shared/Layers';
import { lift } from '../shared/tokens';
import { clock } from '../shared/useTraining';
import { Fade } from './Mat';
import { k, SAFE, sizes } from './tokens';

type Tab = { id: 'today' | 'plan' | 'ready' | 'coach' | 'progress'; label: string; icon: IconName };
const TABS: readonly Tab[] = [{ id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'ready', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' }];

export function Frame() {
  const { s } = useForm(), { nav } = s, styles = useStyles(), { scale } = useLook(), trouble = troubleRoom(s, scale), covered = nav.covers.length > 0, over = !!nav.sheet || nav.coach, stack = nav.stacks[nav.tab], top = stack[stack.length - 1].name;
  // The open workout waits above the tabs, except where the page already says so.
  const strip = !!s.live && !covered && !(nav.tab === 'today' && stack.length === 1), dock = k.tabs + SAFE.bottom + (strip ? k.strip + space.s8 : 0), full = stack.length === 1 && (top === 'today' || top === 'plan' || top === 'progress');
  return <OpenLists.Provider value><PageTop.Provider value={<Fade />}><View style={styles.app}>
    <Behind hidden={over || covered}>
      <Layers key={nav.tab} routes={stack} showing={!covered} rootBack={nav.tab === 'people' || nav.tab === 'more'} spot={{ place: full ? 'tab' : 'page', top: SAFE.top + trouble + (full ? 0 : space.s4), bottom: dock + space.s24 }} />
      {trouble ? <View style={styles.trouble}><TroubleLine height={trouble} /></View> : null}
      {strip ? <Strip /> : null}<Tabs on={nav.tab === 'today' && top === 'ready' ? 'ready' : nav.tab} coach={nav.coach} />
    </Behind>
    {covered ? <Behind hidden={over}><View style={styles.cover}><Layers routes={nav.covers} showing cover spot={{ place: 'cover', top: SAFE.top, bottom: SAFE.bottom + space.s8 }} /></View></Behind> : null}
    {nav.sheet ? <Sheet key={nav.sheet.key} title={screens[nav.sheet.name].title} clear={nav.sheet.name === 'edit-week'}><Screen route={nav.sheet} /></Sheet> : null}
    {nav.coach ? <Coach /> : null}
    {s.notice && !nav.coach ? <Changed key={s.notice.id} spot={nav.sheet ? 'sheet' : covered ? 'cover' : 'page'} dock={dock} /> : null}
  </View></PageTop.Provider></OpenLists.Provider>;
}

/* ---------------- along the bottom ---------------- */

function Tabs({ on, coach: talking }: { on: string; coach: boolean }) {
  const { s, go, home, coach } = useForm(), styles = useStyles(), { roomy } = useLook();
  const open = (id: Tab['id']) => { if (id === 'coach') coach(true); else if (id !== 'ready') { if (on === id || s.nav.tab === id) go(id); else home(id); } else if (s.live) go('workout'); else if (on !== 'ready') { home('today'); go('ready'); } };
  return <View accessibilityRole="tablist" style={styles.tabs}>{TABS.map((t) => { const here = t.id === 'coach' ? talking : t.id === on, big = t.id === 'ready'; return <Tap key={t.id} role="tab" testID={t.id === 'coach' ? 'coach-button' : `tab-${t.id}`} chosen={here} label={t.id === 'coach' ? 'Coach. Talk or type' : big && s.live ? 'Back to your workout' : t.label} onPress={() => open(t.id)} style={styles.tab}>
    <View style={[styles.tabMark, here && styles.tabHere, big && styles.tabBig, big && here && styles.tabBigHere]}><Icon name={big && s.live ? 'play' : t.icon} tone={big ? 'onAction' : here ? 'action' : 'soft'} box={big ? size.icon + space.s2 : size.icon} /></View>{roomy ? null : <Txt role="caption" tone={here ? 'action' : 'soft'} numberOfLines={1} maxFontSizeMultiplier={1.2}>{t.label}</Txt>}</Tap>; })}</View>;
}
/** The workout under way, from any other page. */
function Strip() {
  const { s, go } = useForm(), styles = useStyles(), live = s.live!, [now, setNow] = useState(() => Date.now()), done = allDone(live), m = live.moves[Math.min(live.at, live.moves.length - 1)], where = done ? 'Every set is done' : `${nameOf(m.id)}, set ${Math.min(live.set + 1, m.sets.length)} of ${m.sets.length}`, time = clock((live.pausedAt ?? now) - live.startedAt);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  return <Tap testID="live-strip" label={`Back to your workout. ${where}`} onPress={() => go('workout')} style={[styles.strip, lift.mid]}>
    <Pic id={m.id} box={sizes.stripPic.width} plain playing={false} /><View style={styles.grow}><Txt role="bodyStrong" tone="onAction" numberOfLines={1}>{where}</Txt><Txt role="caption" tone="onAction" digits numberOfLines={1}>{time}</Txt></View><Icon name="play" tone="onAction" box={size.iconSmall} /></Tap>;
}

/* ---------------- over the pages ---------------- */

/** Rises from below. Pull its top down, tap outside or close it. `clear` leaves what it changes in plain view behind it. */
function Sheet({ title, clear, children }: { title: string; clear?: boolean; children: ReactNode }) {
  const { back } = useForm(), styles = useStyles(), { calm } = useLook(), { height } = useWindowDimensions(), [at] = useState(() => new Animated.Value(calm ? 0 : k.sheetRise)), [dim] = useState(() => new Animated.Value(0)), leave = useRef(back); leave.current = back;
  useEffect(() => { const run = Animated.parallel([Animated.timing(at, { toValue: 0, duration: calm ? 1 : motion.move, easing: Easing.out(Easing.cubic), useNativeDriver: false }), Animated.timing(dim, { toValue: 1, duration: motion.settle, useNativeDriver: false })]); run.start(); return () => run.stop(); }, [at, calm, dim]);
  const pull = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && g.dy > Math.abs(g.dx), onPanResponderMove: (_, g) => at.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => { if (g.dy > k.swipe || g.vy > 0.9) leave.current(); else Animated.timing(at, { toValue: 0, duration: motion.quick, useNativeDriver: false }).start(); },
  })).current;
  return <View role="dialog" aria-modal aria-label={title} accessibilityViewIsModal style={styles.over}>
    <Animated.View style={[styles.fill, { opacity: dim }]}><Tap testID="scrim" label="Close" onPress={back} down={null} style={[styles.scrim, clear && styles.scrimClear]}><View /></Tap></Animated.View>
    <Animated.View testID="sheet" style={[styles.sheet, lift.high, { maxHeight: height - SAFE.top - space.s16, transform: [{ translateY: at }] }]}>
      <View {...pull.panHandlers} style={styles.sheetTop}><View style={styles.handle} /><View style={styles.sheetHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt><IconButton icon="x" label="Close" testID="sheet-close" onPress={back} /></View></View>
      <SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, top: 0, bottom: SAFE.bottom }}>{children}</SpotContext.Provider>
    </Animated.View>
  </View>;
}
/** What just changed, and the way to put it back. It never covers the button someone is about to press. */
function Changed({ spot, dock }: { spot: 'page' | 'cover' | 'sheet'; dock: number }) {
  const { s, undo, hush } = useForm(), styles = useStyles(), { notice } = s;
  useEffect(() => { const timer = setTimeout(hush, notice?.before ? 8000 : 4500); return () => clearTimeout(timer); }, [hush, notice]);
  if (!notice) return null;
  return <View pointerEvents="box-none" style={[styles.changed, spot === 'page' ? { bottom: dock + space.s8 } : { top: SAFE.top - space.s4 }]}><Arrive fast rise={spot === 'page' ? 10 : -10}><View testID="notice" accessibilityLiveRegion="polite" style={[styles.notice, lift.mid]}><Txt tone="onAction" style={styles.grow}>{notice.text}</Txt>{notice.before ? <Button small kind="quiet" testID="undo" label="Undo" onPress={undo} /> : null}</View></Arrive></View>;
}
const useStyles = makeStyles(({ c }) => ({
  app: { flex: 1, backgroundColor: c.page }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, grow: { flex: 1, minWidth: 0 }, cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.page }, trouble: { position: 'absolute', top: SAFE.top, left: 0, right: 0 },
  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, height: k.tabs + SAFE.bottom, paddingBottom: SAFE.bottom, paddingHorizontal: space.s8, flexDirection: 'row', alignItems: 'flex-end', backgroundColor: c.panel, borderTopWidth: size.line, borderTopColor: c.line },
  tab: { flex: 1, height: k.tabs, alignItems: 'center', justifyContent: 'flex-end', ...sizes.tab, paddingBottom: space.s4 }, tabMark: { ...sizes.tabMark, alignItems: 'center', justifyContent: 'center' }, tabHere: {}, tabBig: { ...sizes.tabNow, backgroundColor: c.action }, tabBigHere: { backgroundColor: c.actionDown },
  strip: { position: 'absolute', left: space.s12, right: space.s12, bottom: k.tabs + SAFE.bottom + space.s8, ...sizes.strip, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: space.s8, paddingRight: space.s20 },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim }, scrimClear: sizes.seeThrough, sheet: { backgroundColor: c.panel, ...sizes.sheet }, sheetTop: { paddingTop: space.s8 }, handle: { ...sizes.handle, backgroundColor: c.line, alignSelf: 'center' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: size.gutter, paddingRight: space.s12, paddingBottom: space.s8 },
  changed: { position: 'absolute', left: space.s12, right: space.s12 }, notice: { ...sizes.notice, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.ink, paddingLeft: space.s20, paddingRight: space.s8, paddingVertical: space.s8 },
}));
