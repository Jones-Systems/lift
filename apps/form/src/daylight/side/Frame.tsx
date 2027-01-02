// The frame. One short bar of plain words with Start as its last part, and Coach at the same place at the top of every page.
import { useEffect, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { screens } from '../../whole/areas';
import { TroubleLine, troubleRoom } from '../../whole/areas/account/Trouble';
import { Coach } from '../../whole/areas/people/Coach';
import { shortFor } from '../../whole/areas/snacks/sessions';
import { keepOf } from '../../whole/areas/snacks/keep';
import { todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { TAB_IDS, useForm } from '../../whole/core/store';
import type { TabId } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, OpenLists, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { SpotContext } from '../../whole/place';
import { Behind, Layers, Screen } from '../shared/Layers';
import { lift } from '../shared/tokens';
import { Big, Steady } from './parts';
import { useShort } from './Short';
import { useSeam } from './Stand';
import { k, SAFE, sizes, tone } from './tokens';

const PAGES: readonly { id: TabId; word: string; icon: IconName }[] = [{ id: 'today', word: 'Today', icon: 'person-standing' }, { id: 'plan', word: 'Plan', icon: 'calendar-days' }, { id: 'progress', word: 'Progress', icon: 'trending-up' }, { id: 'more', word: 'More', icon: 'ellipsis' }];
/** Screens that set their own top row. Every other one starts under it. */
export function makeFrame(own: ReadonlySet<string>) { return function Side() { return <Frame own={own} />; }; }

function Frame({ own }: { own: ReadonlySet<string> }) {
  const { s, back, coach } = useForm(), { nav } = s, styles = useStyles(), { scale, roomy, narrow } = useLook(), { edge } = useSeam(), covered = nav.covers.length > 0, trouble = troubleRoom(s, scale), bar = (roomy ? k.barRoomy : k.bar) + SAFE.bottom, stack = nav.stacks[nav.tab], deep = covered ? nav.covers.length > 1 && nav.covers.at(-1)!.name !== 'finish' : stack.length > 1, at = covered ? nav.covers.at(-1)! : stack.at(-1)!, mine = own.has(at.name), top = SAFE.top + trouble;
  const room = (name: string) => (own.has(name) ? top : top + k.row);
  return <OpenLists.Provider value><View style={styles.app}>
    <Behind hidden={!!nav.sheet || covered}>{TAB_IDS.filter((id) => id === nav.tab).map((id) => <Layers key={id} routes={nav.stacks[id]} showing={!covered} spot={{ place: 'page', top: room(at.name), bottom: bar + space.s24 }} />)}</Behind>
    {covered ? <Behind hidden={!!nav.sheet}><View style={[styles.fill, styles.app]}><Layers cover routes={nav.covers} showing spot={{ place: 'cover', top: room(at.name), bottom: SAFE.bottom + space.s8 }} /></View></Behind> : null}
    <View pointerEvents="box-none" style={[styles.top, { paddingTop: top, height: top + k.row }, !mine && styles.solid]}>{/* A shared page brings its own way back. */ deep && mine && !covered ? <Tap testID="back" label="Back" onPress={back} style={[styles.back, { paddingLeft: edge - space.s4 }]}><Icon name="chevron-left" /><Steady><Txt role="bodyStrong">Back</Txt></Steady></Tap> : <View pointerEvents="none" />}
      <Tap testID={nav.sheet ? undefined : 'coach-button'} label="Coach. Talk or type" open={nav.coach} onPress={() => coach(!nav.coach)} style={[styles.coach, narrow && styles.coachRound, { marginRight: edge }]}><Icon name="message-circle" box={size.iconSmall + space.s2} />{narrow ? null : <Steady to={1.1}><Txt role="bodyStrong">Coach</Txt></Steady>}</Tap></View>
    {trouble ? <View style={[styles.trouble, { top: SAFE.top }]}><TroubleLine height={trouble} /></View> : null}
    {covered ? null : <Bar height={bar} />}
    {nav.sheet ? <Sheet key={nav.sheet.key} title={screens[nav.sheet.name].title}><Screen route={nav.sheet} /></Sheet> : null}
    {nav.coach ? <Coach /> : null}
    {s.notice && !nav.coach ? <Changed key={s.notice.id} above={nav.sheet ? SAFE.bottom + size.button + space.s20 : covered ? SAFE.bottom + space.s8 : bar + space.s8} high={covered && at.name === 'workout'} /> : null}
  </View></OpenLists.Provider>;
}
function Bar({ height }: { height: number }) {
  const { s, home } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), { edge } = useSeam(), { nav } = s, here = nav.tab === 'people' ? 'more' : nav.tab;
  return <View style={[styles.bar, { height, paddingHorizontal: edge }]}><View accessibilityRole="tablist" style={[styles.tabs, narrow && styles.tabsNarrow]}>{PAGES.map((p) => { const on = here === p.id; return <Tap key={p.id} role="tab" testID={`tab-${p.id}`} chosen={on} label={p.word} onPress={() => home(p.id)} style={styles.tab}>{roomy ? <Icon name={p.icon} tone={on ? 'action' : 'soft'} box={size.iconSmall} /> : null}<Big as={narrow || roomy ? sizes.tabNarrow : sizes.tabWord} cap={roomy ? 1.1 : 1.15} tone={on ? 'ink' : 'soft'} numberOfLines={1} style={on ? styles.onWord : styles.offWord}>{p.word}</Big>{roomy ? null : <View style={[styles.mark, on && styles.markOn]} />}</Tap>; })}</View><Go /></View>;
}
/** The last part of the bar: into today's workout, or back to the one under way. */
function Go() {
  const { s } = useForm(), chosen = useShort(), few = !s.live && s.nav.stacks[s.nav.tab].at(-1)?.name === 'snacks' ? chosen.plan : null, { start } = useWorkout(), styles = useStyles(), { narrow, roomy } = useLook(), w = todays(s), { live } = s, five = !live && !few && !s.profile.onHold && (!w || w.done) ? shortFor(s, { ...keepOf(s), minutes: 5 }) : null, tight = narrow || roomy;
  if (!live && s.profile.onHold) return null; if (!live && !few && (!w || w.done) && !five) return null;
  const [words, said, run] = live ? ['Keep going', `Keep going with ${live.name}`, () => start()] as const : few ? [`${few.minutes} min`, `Start ${few.name.toLowerCase()}`, () => start(few)] as const : five ? ['5 minutes', `Start ${five.name.toLowerCase()}`, () => start(five)] as const : ['Start', `Start ${w!.name}, ${w!.minutes} minutes`, () => start(w)] as const;
  return <Tap testID={few ? 'start-few' : five ? 'start-short' : 'start'} label={said} onPress={run} down={styles.goDown} style={[styles.go, tight && styles.goTight, five && styles.goQuiet]}>{tight && words !== 'Start' ? null : <Icon name="play" tone={five ? 'action' : 'onAction'} box={size.iconSmall} />}<Steady to={narrow ? 1 : 1.1}><Txt role={tight ? 'bodyStrong' : 'button'} tone={five ? 'action' : 'onAction'} numberOfLines={1}>{words}</Txt></Steady></Tap>;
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
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: SAFE.bottom, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.page, ...sizes.bar, borderTopColor: tone.hair }, tabs: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', justifyContent: 'space-between', marginLeft: -space.s4 }, tabsNarrow: {}, tab: { minHeight: size.target, alignItems: 'center', justifyContent: 'center', gap: roomy ? 0 : space.s4, paddingHorizontal: space.s4, paddingTop: roomy ? 0 : space.s4 }, onWord: sizes.bold, offWord: sizes.half, mark: sizes.tabMark, markOn: { backgroundColor: c.action },
  go: { ...sizes.start, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8, paddingHorizontal: space.s20, marginLeft: space.s8, backgroundColor: c.action }, goTight: { paddingHorizontal: space.s12, marginLeft: 0, gap: space.s4 }, goDown: { backgroundColor: c.actionDown }, goQuiet: { backgroundColor: tone.control },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim }, sheet: { backgroundColor: c.page, ...sizes.sheet, overflow: 'hidden' }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingRight: space.s8, paddingTop: space.s12, paddingBottom: space.s4 },
  changed: { position: 'absolute', left: space.s12, right: space.s12 }, notice: { ...sizes.notice, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.ink, paddingLeft: space.s20, paddingRight: space.s8, paddingVertical: space.s4 },
}));
