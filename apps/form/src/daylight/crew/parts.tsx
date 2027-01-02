// What this version's pages are made of: paper that scrolls under the row of faces, sets side by side, lines without boxes, and numbers you slide.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { PanResponder, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { nameOf, perSide, sayAmount, sayLoad, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { DoneMove, SetGoal, TabId } from '../../whole/core/types';
import { Icon, IconButton, SheetBody, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useShowing, useSpot } from '../../whole/place';
import { part } from '../../whole/tokens';
import { box, drag, face, part as share, fade, round, text, wash } from './tokens';

/* ---------------- pages ---------------- */

/** Tells the row of faces to step back while someone reads down a page. */
export const Reading = createContext<(down: boolean) => void>(() => undefined);

/** A page under the row of faces: my part on white, the others' part on warm sand below it. */
export function Paper({ children, under, footer, later, testID, back, trailing, scroller }: {
  children: ReactNode; /** The part that belongs to everyone. */ under?: ReactNode; /** Stays in reach at the bottom. */ footer?: ReactNode; /** Nothing to press yet, so on a small phone or with large text it waits at the end of the page. */ later?: boolean; testID?: string; /** Shows a way back. */ back?: boolean; trailing?: ReactNode; scroller?: Ref<ScrollView>;
}) {
  const styles = useStyles(), spot = useSpot(), { short, roomy } = useLook(), pinned = footer && !(later && (short || roomy)), go = useForm(), tell = useContext(Reading), showing = useShowing(), y = useRef(0), was = useRef(false);
  const read = useCallback((now: number) => { const down = was.current ? now > box.scrollEdge / 2 : now > box.scrollEdge * 2; if (down !== was.current) { was.current = down; tell(down); } }, [tell]);
  useEffect(() => { if (showing) { was.current = false; tell(false); read(y.current); } }, [showing, tell, read]);
  return <View testID={testID} style={[styles.page, under ? styles.sand : null]}>
    <ScrollView ref={scroller} testID={testID ? `${testID}-scroll` : undefined} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={(e) => { y.current = e.nativeEvent.contentOffset.y; if (showing) read(y.current); }} contentContainerStyle={{ flexGrow: 1, paddingBottom: pinned ? space.s24 : spot.bottom }}>
      <View style={[styles.mine, { paddingTop: spot.top }, under ? styles.mineOver : null]}>
        {back || trailing ? <View style={styles.bar}>{back ? <IconButton bare icon="chevron-left" label="Back" testID="back" onPress={go.back} /> : <View />}<View style={styles.barEnd}>{trailing}</View></View> : null}
        {children}{footer && !pinned ? footer : null}
      </View>
      {under ? <View style={styles.under}>{under}</View> : null}
    </ScrollView>
    {pinned ? <View style={[styles.footer, { paddingBottom: spot.bottom }]}>{footer}</View> : null}
  </View>;
}
const own: readonly { id: TabId; label: string }[] = [{ id: 'today', label: 'Today' }, { id: 'plan', label: 'Plan' }, { id: 'progress', label: 'Progress' }, { id: 'more', label: 'More' }];
/** Your own four pages, in big words at the top. They are the title and the way between them, so nobody has to guess where the plan is. */
export function Own({ on }: { on: TabId }) {
  const { home } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), scroll = useRef<ScrollView>(null);
  const words = own.map((x) => <Tap key={x.id} role="tab" testID={`own-${x.id}`} label={x.label} chosen={x.id === on} onPress={() => home(x.id)} style={styles.ownTap}><Txt role={roomy ? (narrow ? 'caption' : 'meta') : narrow ? 'bodyStrong' : 'sectionTitle'} tone={x.id === on ? 'ink' : 'soft'} accessibilityRole={x.id === on && on !== 'today' ? 'header' : undefined}>{x.label}</Txt><View style={[styles.underline, x.id === on && styles.underlineOn]} /></Tap>);
  // Large words run off the side and slide, with the page you are on in view.
  return roomy ? <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" onContentSizeChange={() => { if (on === 'progress' || on === 'more') scroll.current?.scrollToEnd({ animated: false }); }} style={styles.ownSlide} contentContainerStyle={styles.ownIn}>{words}</ScrollView> : <View accessibilityRole="tablist" style={styles.own}>{words}</View>;
}
export function Part({ title, children, trailing, testID }: { title?: string; children: ReactNode; trailing?: ReactNode; testID?: string }) {
  const styles = useStyles();
  return <View testID={testID} style={styles.part}>{title ? <View style={styles.partHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt>{trailing}</View> : null}{children}</View>;
}
/** Words that do something. No box around them. */
export function Link({ label, onPress, icon, testID, tone = 'action', spoken, disabled }: { label: string; onPress: () => void; icon?: IconName; testID?: string; tone?: 'action' | 'stop' | 'soft'; spoken?: string; disabled?: boolean }) {
  const styles = useStyles();
  return <Tap testID={testID} label={spoken ?? label} onPress={onPress} disabled={disabled} style={[styles.link, disabled && styles.off]}>{icon ? <View style={styles.keep}><Icon name={icon} tone={tone} box={size.iconSmall} /></View> : null}<Txt role="bodyStrong" tone={tone} style={styles.shrink}>{label}</Txt></Tap>;
}
export const Links = ({ children }: { children: ReactNode }) => <View style={useStyles().links}>{children}</View>;
/** One line of a list: no box, only a hair of space and a thin line between. */
export function Line({ title, sub, left, right, onPress, testID, tone, spoken, last, chosen, role }: { title: string; sub?: string; left?: ReactNode; right?: ReactNode; onPress?: () => void; testID?: string; tone?: 'stop'; spoken?: string; last?: boolean; chosen?: boolean; role?: 'radio' | 'checkbox' }) {
  const styles = useStyles(), inside = <>{left}<View style={styles.grow}><Txt role="bodyStrong" tone={tone}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>{typeof right === 'string' ? <Txt role="meta" tone="soft" digits>{right}</Txt> : right}</>;
  return onPress ? <Tap testID={testID} role={role} chosen={chosen} label={spoken ?? [title, sub, typeof right === 'string' ? right : ''].filter(Boolean).join(', ')} onPress={onPress} style={[styles.line, last && styles.lineLast]}>{inside}</Tap> : <View testID={testID} style={[styles.line, last && styles.lineLast]}>{inside}</View>;
}
/** A switch with its words beside it. It says On or Off as well as showing it. */
export function Switch({ title, sub, on, onChange, left, testID }: { title: string; sub?: string; on: boolean; onChange: (on: boolean) => void; left?: ReactNode; testID?: string }) {
  const styles = useStyles();
  return <Tap role="switch" testID={testID} chosen={on} label={[title, sub].filter(Boolean).join('. ')} onPress={() => onChange(!on)} style={styles.switch}>{left}<View style={styles.grow}><Txt role="bodyStrong">{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View><Txt role="meta" tone="soft">{on ? 'On' : 'Off'}</Txt><View style={[styles.track, on && styles.trackOn]}><View style={[styles.knob, on ? styles.knobOn : styles.knobOff]} /></View></Tap>;
}
/** A few words where one is chosen. */
export function Words<T extends string>({ options, value, onChange, label, testID }: { options: readonly { id: T; label: string }[]; value: T | null; onChange: (id: T) => void; label: string; testID: string }) {
  const styles = useStyles();
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.words}>{options.map((o) => <Tap key={o.id} role="radio" testID={`${testID}-${o.id}`} label={o.label} chosen={o.id === value} onPress={() => onChange(o.id)} style={[styles.word, o.id === value && styles.wordOn]}><Txt role={o.id === value ? 'bodyStrong' : 'body'} tone={o.id === value ? 'ink' : 'soft'}>{o.label}</Txt></Tap>)}</View>;
}
/** What opens from below. The frame draws the sheet, its title and the way out. */
export const Below = SheetBody;

/** Words fade out at the bottom of a part that scrolls, so a line is never cut in half. */
export function Edge() {
  const { c } = useLook();
  return <View pointerEvents="none" aria-hidden style={useStyles().edge}><Svg width="100%" height="100%"><Defs><LinearGradient id="crew-edge" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.panel} stopOpacity={0} /><Stop offset="1" stopColor={c.panel} stopOpacity={1} /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#crew-edge)" /></Svg></View>;
}

/* ---------------- cheering ---------------- */

export function Cheer({ name, sent, onPress, testID, wide }: { name: string; sent: boolean; onPress: () => void; testID?: string; /** With its word. */ wide?: boolean }) {
  const styles = useStyles();
  return <Tap testID={testID} disabled={sent} label={sent ? `${name} has your cheer` : `Cheer ${name}`} onPress={onPress} style={[styles.cheer, wide && styles.cheerWide, sent && styles.cheered]}><Icon name={sent ? 'check' : 'heart'} tone="action" box={box.heart} />{wide ? <Txt role="bodyStrong" tone="action">{sent ? 'Cheered' : 'Cheer'}</Txt> : null}</Tap>;
}

/* ---------------- sets, always as they were done ---------------- */

/** Sets side by side: reps above, weight under. They wrap rather than run off the page. */
export function Sets({ id, sets, weights = true, plain }: { id: string; sets: readonly SetGoal[]; /** False leaves the weights out. */ weights?: boolean; /** No "Set 1" in front. */ plain?: boolean }) {
  const styles = useStyles(), { s } = useForm(), { roomy } = useLook(), units = s.profile.units;
  return <View style={[styles.sets, roomy && styles.setsTall]}>{sets.map((x, i) => { const load = weights ? sayLoad(x, id, units).replace(' each', '') : ''; return <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${weights ? saySet(x, id, units) : sayAmount(x)}`} style={styles.set}>{plain ? null : <Txt role="caption" tone="soft">{`Set ${i + 1}`}</Txt>}<Txt role="meta" digits style={styles.strong}>{sayAmount(x)}</Txt>{load ? <Txt role="meta" tone="soft" digits>{load}</Txt> : null}</View>; })}</View>;
}
/** One movement as it was done: a small moving picture, its name, and every set. */
export function Did({ m, weights, onPress, testID, pic = true }: { m: DoneMove; weights?: boolean; onPress?: () => void; testID?: string; pic?: boolean }) {
  const styles = useStyles(), { roomy } = useLook(), inside = <>{pic ? <Pic id={m.id} box={box.pic} plain /> : null}<View style={styles.grow}><Txt role="bodyStrong">{`${nameOf(m.id)}${perSide(m.id) ? ', each side' : ''}`}</Txt><Sets plain={!roomy} id={m.id} sets={m.sets} weights={weights} /></View></>;
  return onPress ? <Tap testID={testID} label={nameOf(m.id)} hint="Opens this movement over time" onPress={onPress} style={styles.did}>{inside}</Tap> : <View testID={testID} style={styles.did}>{inside}</View>;
}

/* ---------------- a number you slide ---------------- */

/** Minus, the number over a small ruler, plus. Slide the ruler, or tap either end. */
export function Dial({ label, value, unit, onStep, onOpen, downOff, testID, low }: { /** Opens an exact number. */ onOpen?: () => void; label: string; value: string; unit: string; onStep: (by: number) => void; downOff?: boolean; testID: string; /** Little height. */ low?: boolean }) {
  const styles = useStyles(), { c, short, roomy } = useLook(), flat = low ?? (short || roomy), now = useRef(onStep), sent = useRef(0), [off, setOff] = useState(0); now.current = onStep;
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false, onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 5 && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { sent.current = 0; },
    onPanResponderMove: (_, g) => { const steps = Math.round(g.dx / drag); if (steps !== sent.current) { now.current(steps - sent.current); sent.current = steps; } setOff(g.dx - steps * drag); },
    onPanResponderRelease: () => setOff(0), onPanResponderTerminate: () => setOff(0),
  })).current;
  return <View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: `${value} ${unit}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onStep(e.nativeEvent.actionName === 'increment' ? 1 : -1)} style={styles.dial}>
    <Tap testID={`${testID}-down`} label={`Less, ${label}`} disabled={downOff} onPress={() => onStep(-1)} style={[styles.end, downOff && styles.off]}><Icon name="minus" /></Tap>
    <View {...pan.panHandlers} style={styles.dialMid}><Tap testID={`${testID}-open`} disabled={!onOpen} label={`${value} ${unit}${onOpen ? '. Set it exactly' : ''}`} onPress={() => onOpen?.()} style={[styles.dialWords, unit.length > 4 && !roomy && styles.dialUnder]}><Txt role="value" digits testID={testID} numberOfLines={1}>{value}</Txt><Txt role="meta" tone="soft" numberOfLines={1}>{unit}</Txt></Tap>
      {flat ? null : <View aria-hidden style={styles.ticks}>{Array.from({ length: box.ticks }, (_, i) => <View key={i} style={[styles.tick, { backgroundColor: i === box.ticks / 2 ? c.action : c.quietDown, height: i % 3 === 0 ? box.tickTall : box.tickLow, transform: [{ translateX: i === box.ticks / 2 ? 0 : off }] }]} />)}</View>}</View>
    <Tap testID={`${testID}-up`} label={`More, ${label}`} onPress={() => onStep(1)} style={styles.end}><Icon name="plus" /></Tap>
  </View>;
}
/** The dials for one set. Pounds go by five, or what five pounds is in kilograms. */
export function SetDials({ id, set, find, onChange, onOpen, low, name = '' }: { /** Opens an exact number. */ onOpen?: (what: 'weight' | 'reps' | 'seconds') => void; id: string; set: SetGoal; /** The weight is still to be found. */ find?: boolean; onChange: (d: Partial<SetGoal>) => void; low?: boolean; name?: string }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), units = s.profile.units, said = sayLoad(set, id, units).split(' ');
  return <View style={[styles.dials, roomy && styles.dialsTall]}>
    {set.secs !== undefined ? <Dial testID={`${name}secs`} label="seconds" onOpen={onOpen && (() => onOpen('seconds'))} value={`${set.secs}`} unit="sec" low={low} downOff={set.secs <= 5} onStep={(by) => onChange({ secs: Math.max(5, set.secs! + by * 5) })} />
      : <Dial testID={`${name}reps`} label="reps" onOpen={onOpen && (() => onOpen('reps'))} value={`${set.reps ?? 0}`} unit={set.reps === 1 ? 'rep' : 'reps'} low={low} downOff={(set.reps ?? 1) <= 1} onStep={(by) => onChange({ reps: Math.max(1, (set.reps ?? 0) + by) })} />}
    {set.load !== null || find ? <Dial testID={`${name}load`} label="weight" onOpen={onOpen && (() => onOpen('weight'))} value={set.load ? said[0] : 'Pick'} unit={set.load ? said.slice(1).join(' ') : ''} low={low} downOff={!set.load || set.load <= 5} onStep={(by) => onChange({ load: Math.max(5, (set.load ?? 0) + by * 5) })} /> : null}
  </View>;
}
export const Indent = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[useStyles().indent, style]}>{children}</View>;

const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, off: { opacity: fade.out }, strong: { fontWeight: '700' as const },
  page: { flex: 1, backgroundColor: c.panel }, sand: { backgroundColor: wash.sand }, mine: { backgroundColor: c.panel, paddingHorizontal: size.gutter, gap: space.s24, paddingBottom: space.s24 }, mineOver: { borderBottomLeftRadius: round.stage, borderBottomRightRadius: round.stage },
  under: { paddingHorizontal: size.gutter, paddingTop: space.s24, gap: space.s32 }, bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginLeft: -space.s12, marginBottom: -space.s16, minHeight: size.target }, barEnd: { flexDirection: 'row', alignItems: 'center', gap: space.s4 },
  footer: { backgroundColor: c.panel, paddingHorizontal: size.gutter, paddingTop: space.s12, borderTopWidth: box.hair, borderTopColor: c.line },
  own: { flexDirection: 'row', gap: narrow ? space.s16 : space.s20, alignItems: 'flex-end', marginTop: -space.s8, marginBottom: -space.s8 }, ownSlide: { marginHorizontal: -size.gutter, marginTop: -space.s8, marginBottom: -space.s8, flexGrow: 0 }, ownIn: { flexDirection: 'row', gap: narrow ? space.s8 : space.s16, paddingHorizontal: size.gutter }, ownTap: { minHeight: size.target, justifyContent: 'flex-end', gap: space.s4 }, underline: { height: box.underline, borderRadius: box.underline }, underlineOn: { backgroundColor: c.action },
  part: { gap: space.s8 }, partHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.buttonSmall, flexWrap: roomy ? 'wrap' : 'nowrap' },
  link: { minHeight: size.buttonSmall, maxWidth: share.whole, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24 },
  line: { minHeight: box.day, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8, borderBottomWidth: box.hair, borderBottomColor: c.line }, lineLast: { borderBottomWidth: 0 },
  switch: { minHeight: box.day, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, keep: { flexShrink: 0 }, track: { ...part.track, backgroundColor: c.panel, borderWidth: box.thin, borderColor: c.soft, justifyContent: 'center' }, knobOff: { backgroundColor: c.soft, transform: [{ scale: box.knobOff }] }, trackOn: { backgroundColor: c.action, borderColor: c.action }, knob: { ...part.knob, backgroundColor: c.onAction }, knobOn: { alignSelf: 'flex-end' },
  words: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s4, marginLeft: -space.s4 }, word: { minHeight: size.buttonSmall, justifyContent: 'center', paddingHorizontal: space.s14, borderRadius: size.buttonSmall / 2 }, wordOn: { backgroundColor: c.chosen },
  cheer: { minWidth: size.target, height: size.target, borderRadius: size.target / 2, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8 }, cheerWide: { backgroundColor: c.chosen, paddingHorizontal: space.s20 }, cheered: { backgroundColor: c.chosen },
  sets: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s4 }, setsTall: { flexDirection: 'column' }, set: roomy ? { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' as const, columnGap: space.s12 } : { marginRight: narrow ? space.s14 : space.s24 },
  did: { flexDirection: 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12 },
  dials: { flexDirection: 'row', gap: narrow ? space.s8 : space.s20 }, dialsTall: { flexDirection: 'column' }, dial: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  end: { width: size.buttonSmall, height: size.buttonSmall, borderRadius: size.buttonSmall / 2, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, dialMid: { flex: 1, minWidth: 0, alignItems: 'center', gap: space.s2 }, dialUnder: { flexDirection: 'column', alignItems: 'center', gap: 0 }, dialWords: narrow && !roomy ? { alignItems: 'center' } : { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s4 },
  ticks: { flexDirection: 'row', alignItems: 'flex-end', gap: box.tickSpace, height: box.tickTall, overflow: 'hidden' }, tick: { width: box.dialTick, borderRadius: box.tickRound },
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: box.fade },
  indent: { marginLeft: roomy ? 0 : face.entry + space.s12, gap: space.s12 },
}));
export const bigTitle = (roomy: boolean) => (roomy ? undefined : text.big);
