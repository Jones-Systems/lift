// The frame: a soft color at the top of every page, and one line of words at its foot. Full-screen moments, sheets, Coach, the workout under way
// and Undo all stand on that same line.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';
import { screens } from '../../whole/areas';
import { TroubleLine, troubleRoom } from '../../whole/areas/account/Trouble';
import { allDone, nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { TabId } from '../../whole/core/types';
import { Arrive, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { SpotContext } from '../../whole/place';
import { Behind, Layers, Screen } from '../shared/Layers';
import { clock } from '../shared/useTraining';
import { Coach } from './Coach';
import { CoachWord } from './CoachWord';
import { Ground, PaperContext, PinContext, Rule, Serif, Steady, useGutter } from './parts';
import { k, line, paper, SAFE, shape } from './tokens';

const tabs = ['today', 'plan', 'progress', 'people', 'more'] as const;

export function Frame() {
  const { s } = useForm(), { nav } = s, styles = useStyles(), { scale } = useLook(), covered = nav.covers.length > 0, going = !!s.live && !covered && !(nav.tab === 'today' && nav.stacks.today.length < 2), trouble = troubleRoom(s, scale), [pinned, setPinned] = useState(0), under = `${nav.tab}-${nav.stacks[nav.tab].at(-1)?.key}-${nav.covers.length}`;
  useEffect(() => { setPinned(0); }, [under]);
  const big = Math.min(scale, 1.4), foot = k.foot + SAFE.bottom + (going ? Math.round(k.head * big) : 0), page = useMemo(() => ({ top: SAFE.top + trouble, bottom: foot, place: 'page' as const }), [trouble, foot]), cover = useMemo(() => ({ top: SAFE.top + trouble, bottom: SAFE.bottom, place: 'cover' as const }), [trouble]);
  // While something is open over the page, only what is inside it can be reached by a screen reader, so the note goes in there too.
  const changed = s.notice ? <Changed key={s.notice.id} high={covered || !!nav.sheet || nav.coach} foot={foot + pinned} /> : null;
  const tone = covered ? (nav.covers.at(-1)!.name === 'finish' ? paper.finish : paper.workout) : paper[nav.tab];
  return <View style={styles.app}><PaperContext.Provider value={tone}><PinContext.Provider value={setPinned}>
    <Behind hidden={covered || !!nav.sheet || nav.coach}>{tabs.map((id) => (id === nav.tab || nav.stacks[id].length > 1 || id === 'today' ? <PaperContext.Provider key={id} value={paper[id]}><Layers routes={nav.stacks[id]} showing={id === nav.tab && !covered} spot={page} /></PaperContext.Provider> : null))}{covered ? null : <Foot tab={nav.tab} height={foot} going={going} />}</Behind>
    {covered ? <Behind hidden={!!nav.sheet || nav.coach}><View style={styles.cover}><Layers routes={nav.covers} showing cover spot={cover} /></View></Behind> : null}
    {trouble ? <View style={styles.trouble}><TroubleLine height={trouble} /></View> : null}
    {nav.sheet ? <Sheet key={nav.sheet.key} title={nav.sheet.name === 'change' && nav.sheet.p.part === 'swap' ? 'Swap it for' : screens[nav.sheet.name].title} note={nav.coach ? null : changed}><Screen route={nav.sheet} /></Sheet> : null}
    {nav.coach ? <Over onClose="coach" note={changed}><Coach /></Over> : null}
    {nav.sheet || nav.coach ? null : changed}</PinContext.Provider></PaperContext.Provider></View>;
}
/** The menu: a solid bar with five words on one line. The heavier piece sits over the page that is open. */
const MENU = [{ id: 'today', label: 'Today', part: 0.19 }, { id: 'plan', label: 'Plan', part: 0.155 }, { id: 'ready', label: 'Workout', part: 0.25 }, { id: 'coach', label: 'Coach', part: 0.185 }, { id: 'progress', label: 'Progress', part: 0.22 }] as const, MENU_AT = MENU.map((_, i) => MENU.slice(0, i).reduce((n, x) => n + x.part, 0));
function Foot({ tab, height, going }: { tab: TabId; height: number; going: boolean }) {
  const { s, home, go, coach } = useForm(), styles = useStyles(), { narrow, calm } = useLook(), edge = useGutter(), top = s.nav.stacks[s.nav.tab].at(-1)?.name, on = s.nav.coach ? 'coach' : tab === 'today' && top === 'ready' ? 'ready' : tab, at = MENU.findIndex((x) => x.id === on), [wide, setWide] = useState(0), [x] = useState(() => new Animated.Value(Math.max(0, at))), slots = MENU.map((_, i) => i);
  useEffect(() => { if (at < 0) return undefined; const run = Animated.timing(x, { toValue: at, duration: calm ? 1 : k.settle, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, x]);
  // Workout opens the page before it. Only Begin starts anything.
  const open = (id: (typeof MENU)[number]['id']) => { if (id === 'coach') coach(!s.nav.coach); else if (id !== 'ready') { home(id); go(id); } else if (s.live) go('workout'); else if (on !== 'ready') { home('today'); go('ready'); } };
  return <View style={[styles.foot, { height }]}>{going ? <View style={{ paddingHorizontal: edge }}><Going /></View> : null}
    <View style={[styles.menu, { marginHorizontal: narrow ? space.s12 : edge - space.s8 }]} accessibilityRole="tablist" accessibilityLabel="Menu" onLayout={(e) => setWide(e.nativeEvent.layout.width)}><Rule style={styles.menuRule} />
      {at < 0 || !wide ? null : <Animated.View pointerEvents="none" style={[styles.menuPiece, { width: x.interpolate({ inputRange: slots, outputRange: MENU.map((m) => m.part * wide - space.s12) }), left: x.interpolate({ inputRange: slots, outputRange: MENU_AT.map((n) => n * wide + space.s8 - space.s2) }) }]} />}
      {MENU.map((m) => { const here = m.id === on, work = m.id === 'ready'; return <Tap key={m.id} role="tab" chosen={here} testID={m.id === 'coach' ? 'coach-button' : `tab-${m.id}`} label={m.id === 'coach' ? 'Coach. Talk or type' : work && s.live ? 'Workout. Back to the one under way' : m.label} onPress={() => open(m.id)} style={[styles.item, { flex: m.part }]}><View style={work ? [styles.work, here && styles.workOn] : undefined}><Steady to={narrow ? 0.9 : 1.1}><Txt role="bodyStrong" tone={work ? 'onAction' : here ? 'ink' : 'soft'} numberOfLines={1}>{m.label}</Txt></Steady></View></Tap>; })}</View></View>;
}
/** The workout under way, on every other page. */
function Going() {
  const { s, go } = useForm(), styles = useStyles(), live = s.live!, [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (live.pausedAt !== null) return undefined; const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, [live.pausedAt]);
  const name = allDone(live) ? live.name : nameOf(live.moves[live.at].id), time = clock((live.pausedAt ?? now) - live.startedAt);
  return <View><Rule ink /><Tap testID="live-strip" label={`Keep going with ${name}, ${time}`} onPress={() => go('workout')} style={styles.going}><Steady to={1.3}><Txt role="bodyStrong" numberOfLines={1} style={styles.grow}>{name}</Txt><Txt role="body" digits>{time}</Txt><Txt role="bodyStrong" tone="action">Keep going</Txt></Steady></Tap></View>;
}
/** What slides up from the bottom. The page stays in view over it. */
function Over({ children, onClose, note }: { children: ReactNode; onClose: 'coach' | 'back'; note: ReactNode }) {
  const { back, coach } = useForm(), styles = useStyles(), { height } = useWindowDimensions(), { short, roomy } = useLook(), close = () => (onClose === 'coach' ? coach(false) : back());
  return <View role="dialog" aria-modal accessibilityViewIsModal style={styles.over}><Tap testID="scrim" label="Close" onPress={close} style={styles.scrim}><View /></Tap>
    <Arrive rise={48} fast><View testID="sheet" style={[styles.sheet, { maxHeight: height - SAFE.top - (short || roomy ? 0 : k.head) }]}><Ground /><SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, top: 0, bottom: SAFE.bottom }}>{children}</SpotContext.Provider></View></Arrive>{note}</View>;
}
function Sheet({ title, children, note }: { title: string; children: ReactNode; note: ReactNode }) {
  const { back } = useForm(), styles = useStyles(), edge = useGutter();
  return <Over onClose="back" note={note}><View style={[styles.sheetHead, { paddingLeft: edge }]}><Serif as="leadShort" cap={1.2} accessibilityRole="header" style={styles.grow}>{title}</Serif><CoachWord /><IconButton bare icon="x" label="Close" testID="sheet-close" onPress={back} /></View>{children}</Over>;
}
/** What just changed, and the word that puts it back. */
function Changed({ high, foot }: { high: boolean; foot: number }) {
  const { s, undo, hush } = useForm(), styles = useStyles(), { notice } = s;
  useEffect(() => { const timer = setTimeout(hush, notice?.before ? 8000 : 4500); return () => clearTimeout(timer); }, [hush, notice]);
  return notice ? <View pointerEvents="box-none" style={[styles.changed, high ? { top: SAFE.top } : { bottom: foot + space.s8 }]}><Arrive fast rise={high ? -10 : 10}><View testID="notice" accessibilityLiveRegion="polite" style={styles.notice}><Steady to={1.5}><Txt tone="onAction" style={styles.grow}>{notice.text}</Txt>{notice.before ? <Tap testID="undo" label="Undo" onPress={undo} style={styles.undo}><View style={styles.undoWord}><Txt role="bodyStrong" tone="onAction">Undo</Txt></View></Tap> : null}</Steady></View></Arrive></View> : null;
}
const useStyles = makeStyles(({ c, narrow }) => ({
  app: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.panel }, trouble: { position: 'absolute', top: SAFE.top, left: 0, right: 0 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.panel }, menu: { flexDirection: 'row' }, menuRule: { position: 'absolute', left: 0, right: 0, top: 0 }, menuPiece: { position: 'absolute', top: 0, height: line.heavy, backgroundColor: c.action }, item: { minWidth: 0, height: k.foot, alignItems: 'center', justifyContent: 'center' }, work: { height: k.work, alignSelf: 'stretch', ...shape.work, paddingHorizontal: narrow ? space.s4 : space.s8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.action }, workOn: { backgroundColor: c.actionDown },
  going: { minHeight: k.head, flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim }, sheet: { backgroundColor: c.panel, borderTopWidth: line.heavy, borderTopColor: c.ink, overflow: 'hidden' }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingRight: space.s12, paddingTop: space.s12, paddingBottom: space.s4 },
  changed: { position: 'absolute', left: space.s16, right: space.s16 }, notice: { minHeight: k.notice, ...shape.notice, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.ink, paddingLeft: space.s20, paddingRight: space.s8, paddingVertical: space.s4 }, undo: { minHeight: k.small, justifyContent: 'center', paddingHorizontal: space.s12 }, undoWord: { borderBottomWidth: line.thin, borderBottomColor: c.onAction },
}));
