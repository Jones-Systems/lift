// The frame. One solid bar of plain words, all level, with Workout in its own color. Everything else is behind one button at the top.
import { useEffect, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { screens } from '../../whole/areas';
import { TroubleLine, troubleRoom } from '../../whole/areas/account/Trouble';
import { TAB_IDS, useForm } from '../../whole/core/store';
import { Arrive, Button, Icon, IconButton, OpenLists, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { SpotContext } from '../../whole/place';
import { Behind, Layers, Screen } from '../shared/Layers';
import { lift } from '../shared/tokens';
import { Coach } from './Coach';
import { Big, Steady } from './parts';
import { useSeam } from './Stand';
import { k, SAFE, sizes, tone } from './tokens';

const PAGES: readonly { id: 'today' | 'plan' | 'ready' | 'coach' | 'progress'; word: string; icon: IconName }[] = [{ id: 'today', word: 'Today', icon: 'person-standing' }, { id: 'plan', word: 'Plan', icon: 'calendar-days' }, { id: 'ready', word: 'Workout', icon: 'dumbbell' }, { id: 'coach', word: 'Coach', icon: 'message-circle' }, { id: 'progress', word: 'Progress', icon: 'trending-up' }];
/** Pages with something pinned above the menu. */
const PINNED = new Set(['today', 'ready', 'snacks']);
/** Screens that set their own top row. Every other one starts under it. */
export function makeFrame(own: ReadonlySet<string>) { return function Side() { return <Frame own={own} />; }; }

function Frame({ own }: { own: ReadonlySet<string> }) {
  const { s, back, coach, home } = useForm(), { nav } = s, styles = useStyles(), { scale, roomy, narrow } = useLook(), { edge } = useSeam(), covered = nav.covers.length > 0, trouble = troubleRoom(s, scale), bar = (roomy ? k.barRoomy : k.bar) + SAFE.bottom, stack = nav.stacks[nav.tab], deep = covered ? nav.covers.length > 1 && nav.covers.at(-1)!.name !== 'finish' : stack.length > 1, at = covered ? nav.covers.at(-1)! : stack.at(-1)!, mine = own.has(at.name), top = SAFE.top + trouble;
  // A borrowed page brings its own way back. It stands in the same row as on every other page.
  // Its own button, if it has one, stands just above the menu.
  const lent = !mine && !covered, room = (name: string) => (own.has(name) ? top : covered ? top + k.row : top);
  return <OpenLists.Provider value><View style={styles.app}>
    <Behind hidden={!!nav.sheet || covered}>{TAB_IDS.filter((id) => id === nav.tab).map((id) => <Layers key={id} routes={nav.stacks[id]} showing={!covered} spot={{ place: 'page', top: room(at.name), bottom: bar + (lent ? size.coach + space.s12 : space.s24) }} />)}</Behind>
    {covered ? <Behind hidden={!!nav.sheet}><View style={[styles.fill, styles.app]}><Layers cover routes={nav.covers} showing spot={{ place: 'cover', top: room(at.name), bottom: SAFE.bottom + space.s8 }} /></View></Behind> : null}
    <View pointerEvents="box-none" style={[styles.top, { paddingTop: top, height: lent ? top : top + k.row }, !mine && styles.solid]}>{deep && mine && !covered && at.name !== 'ready' ? <Tap testID="back" label="Back" onPress={back} style={[styles.back, { paddingLeft: edge - space.s4 }]}><Icon name="chevron-left" /><Steady><Txt role="bodyStrong">Back</Txt></Steady></Tap> : <View pointerEvents="none" />}
      {covered ? <Tap testID={nav.sheet ? undefined : 'coach-button'} label="Coach. Talk or type" open={nav.coach} onPress={() => coach(!nav.coach)} style={[styles.coach, narrow && styles.coachRound, { marginRight: edge }]}><Icon name="message-circle" box={size.iconSmall + space.s2} />{narrow ? null : <Steady to={1.1}><Txt role="bodyStrong">Coach</Txt></Steady>}</Tap> : nav.tab === 'more' || lent ? null : <Tap testID="tab-more" label="You, settings and everything else" onPress={() => home('more')} style={[styles.coach, styles.coachRound, { marginRight: edge }]}><Icon name="user-round" /></Tap>}</View>
    {trouble ? <View style={[styles.trouble, { top: SAFE.top }]}><TroubleLine height={trouble} /></View> : null}
    {covered ? null : <Bar height={bar} />}
    {nav.sheet ? <Sheet key={nav.sheet.key} title={screens[nav.sheet.name].title}><Screen route={nav.sheet} /></Sheet> : null}
    {nav.coach ? <Coach above={covered || nav.sheet ? SAFE.bottom : bar} /> : null}
    {s.notice && !nav.coach ? <Changed key={s.notice.id} above={nav.sheet ? SAFE.bottom + size.button + space.s20 : covered ? SAFE.bottom + space.s8 : bar + space.s8 + (PINNED.has(at.name) ? k.foot : 0)} high={covered && at.name === 'workout'} /> : null}
  </View></OpenLists.Provider>;
}
function Bar({ height }: { height: number }) {
  const { s, go, home, coach } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), { edge } = useSeam(), { nav, live } = s, here = nav.tab === 'today' && nav.stacks.today.some((x) => x.name === 'ready') ? 'ready' : nav.tab;
  // Workout only opens. With one under way it goes back to it; otherwise its own page has Start.
  const open = (id: (typeof PAGES)[number]['id']) => { if (id === 'coach') { coach(!nav.coach); return; } if (id === 'ready') { if (live) { go('workout'); return; } home('today'); go('today'); go('ready'); return; } home(id); if (id === 'today' || nav.tab === id) go(id); };
  return <View accessibilityRole="tablist" style={[styles.bar, nav.coach && !nav.sheet && styles.barOver, { height, paddingHorizontal: edge - space.s4 }]}>{PAGES.map((p) => { const work = p.id === 'ready', on = p.id === 'coach' ? nav.coach : here === p.id && !nav.coach, ink = work ? 'onAction' : on ? 'ink' : 'soft';
    return <Tap key={p.id} role="tab" testID={p.id === 'coach' ? (nav.sheet ? undefined : 'coach-button') : `tab-${p.id}`} chosen={on} label={p.id === 'coach' ? 'Coach. Talk or type' : work && live ? 'Back to your workout' : p.word} onPress={() => open(p.id)} style={styles.tab}><View style={[styles.tabIn, work && styles.work, work && on && styles.workOn]}><Icon name={p.icon} tone={work ? 'onAction' : on ? 'action' : 'soft'} box={size.iconSmall} /><Big as={narrow || roomy ? sizes.tabNarrow : sizes.tabWord} cap={roomy ? 1.1 : 1.15} tone={ink} numberOfLines={1} style={on || work ? styles.onWord : styles.offWord}>{p.word}</Big>{work && live ? <View style={styles.liveDot} /> : null}</View></Tap>; })}</View>;
}
function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const { back, coach } = useForm(), styles = useStyles(), { height } = useWindowDimensions(), { edge } = useSeam();
  return <View role="dialog" aria-modal aria-label={title} accessibilityViewIsModal style={styles.over}><Tap testID="scrim" label="Close" onPress={back} style={styles.scrim}><View /></Tap><Arrive rise={k.sheetRise} fast><View testID="sheet" style={[styles.sheet, { maxHeight: height - SAFE.top - space.s8 }]}>
    <View style={[styles.sheetHead, { paddingLeft: edge }]}><Steady to={k.big}><Txt role="pageTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt></Steady><IconButton bare icon="message-circle" label="Coach. Talk or type" testID="coach-button" onPress={() => coach(true)} /><IconButton bare icon="x" label="Close" testID="sheet-close" onPress={back} /></View><SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, top: 0, bottom: SAFE.bottom }}>{children}</SpotContext.Provider></View></Arrive></View>;
}
/** What just changed, and the way to put it back. */
function Changed({ above, high }: { above: number; /** In a workout the buttons at the foot stay free. */ high: boolean }) {
  const { s, undo, hush } = useForm(), styles = useStyles(), { notice } = s;
  useEffect(() => { const timer = setTimeout(hush, notice?.before ? k.notice : k.said); return () => clearTimeout(timer); }, [hush, notice]);
  if (!notice) return null;
  return <View pointerEvents="box-none" style={[styles.changed, high ? { top: SAFE.top + k.row } : { bottom: above }]}><Arrive fast><View testID="notice" accessibilityLiveRegion="polite" style={[styles.notice, lift.mid]}><Steady to={1.4}><Txt tone="onAction" style={styles.grow}>{notice.text}</Txt></Steady>{notice.before ? <Button small kind="quiet" testID="undo" label="Undo" onPress={undo} /> : null}</View></Arrive></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  app: { flex: 1, backgroundColor: c.page }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, grow: { flex: 1, minWidth: 0 }, solid: { backgroundColor: c.page },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, back: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.target, paddingRight: space.s16 }, coach: { ...sizes.coach, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: space.s12, marginLeft: 'auto' }, coachRound: { width: size.buttonSmall, paddingLeft: 0, justifyContent: 'flex-end' }, trouble: { position: 'absolute', left: 0, right: 0 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: SAFE.bottom, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.page, ...sizes.bar, borderTopColor: tone.hair }, barOver: { zIndex: 1 }, tab: { minHeight: size.target, alignItems: 'center', justifyContent: 'center' }, tabIn: { alignItems: 'center', justifyContent: 'center', gap: 0, paddingHorizontal: space.s4 }, onWord: sizes.bold, offWord: sizes.half,
  work: { ...(roomy ? sizes.workTall : sizes.workTab), paddingHorizontal: space.s12, backgroundColor: c.action }, workOn: { backgroundColor: c.ink }, liveDot: { position: 'absolute', ...sizes.liveDot, backgroundColor: tone.todo },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim }, sheet: { backgroundColor: c.page, ...sizes.sheet, overflow: 'hidden' }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingRight: space.s8, paddingTop: space.s12, paddingBottom: space.s4 },
  changed: { position: 'absolute', left: space.s12, right: space.s12 }, notice: { ...sizes.notice, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.ink, paddingLeft: space.s20, paddingRight: space.s8, paddingVertical: space.s4 },
}));
