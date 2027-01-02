// The side by side itself: the person on the left goes through a list on the right, and the line for what they are doing lights up.
// Every name is as strong as the next; the line and the weight say which one it is. The large numbers stand wherever the person leaves room: under the list, or where they stood before lying down.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { nameOf, perSide } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { SetGoal } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useShowing } from '../../whole/place';
import { useRounds } from '../shared/person/useRounds';
import { fitIn } from './fit';
import { lifeFor } from '../shared/training/life';
import { Big, fitted, Steady, loadOf, PartNames, partsOf, sayLast, sayParts, shortSets, Word } from './parts';
import { Stand, useSeam } from './Stand';
import { k, sizes } from './tokens';

export type Item = { key: string; id: string; sets: readonly SetGoal[]; find?: boolean; done?: boolean };
export function Beside({ moves, h, all = h, head, start = 0, held, chosen, onChoose, onOpen, onSwap, testID = 'beside' }: {
  moves: readonly Item[]; /** At least this tall. */ h: number; /** Everything above the button. What comes next is either seen whole or starts below this. */ all?: number; head: ReactNode; /** The one to begin with. */ start?: number; /** Stays on that one. */ held?: boolean; /** Someone is choosing one: it stays until they pick another. */ chosen?: number; onChoose?: (i: number) => void; /** A second tap on the lit line. */ onOpen?: (item: Item) => void; /** Another movement for the same muscles, one tap from the person. */ onSwap?: (item: Item) => void; testID?: string;
}) {
  const { roomy, calm, narrow, short } = useLook(), showing = useShowing(), { seam, edge, gap, width } = useSeam(), styles = useStyles(), { s } = useForm(), [own, setOwn] = useState<number | null>(null), rounds = useRounds(moves.length, showing && !calm && !held && chosen === undefined), at = chosen ?? own ?? (held ? start : rounds.at), m = moves[at] ?? moves[0], [ys, setYs] = useState<Record<string, number>>({}), [listTop, setListTop] = useState(0), [listLow, setListLow] = useState(0), [low, setLow] = useState(0);
  const foot = roomy ? low : listLow, least = short ? k.bandShort : roomy ? k.bandLeast : Math.max(k.bandFew, Math.min(k.bandLeast, all - foot - space.s8));
  // Without anyone moving, a tap still shows the one that was asked for.
  const pick = (i: number) => { if (onChoose) { onChoose(i); return; } if (i === at && onOpen) { onOpen(moves[i]); return; } if (calm || held) setOwn(i); else { setOwn(null); rounds.pick(i); } };
  const close = short && !roomy, stands = useMemo(() => fitIn(m.id, width, h, seam, { band: least }).way === 'stand', [h, least, m.id, seam, width]), asks = Math.max(h, foot + space.s8 + (close || (roomy && stands) ? 0 : least), roomy || short ? 0 : foot + space.s16 + k.detail), tall = asks > h ? Math.max(asks, all) : asks, band = Math.round(Math.max(least, Math.min(k.bandMost, tall - foot - space.s8))), seen = close ? h : tall, fit = useMemo(() => fitIn(m.id, width, seen, seam, { band, only: close ? 'stand' : undefined }), [band, close, m.id, seen, seam, width]), lies = fit.way === 'lie', /* Where the page is longer than the phone, they stand where they can be seen. */ stage = close || (roomy && !lies) ? h : tall;
  const words = { left: roomy && lies ? edge : seam + gap, right: edge }, y = ys[m.key], room = width - words.left - edge, name = nameOf(m.id), type = fitted(name, room, sizes.name.fontSize * k.big);
  const swap = () => { pick(at); onSwap?.(m); };
  const way = useRef(fit.way), moved = way.current !== fit.way; useEffect(() => { way.current = fit.way; }, [fit.way]);
  const detail = <Late wait={moved && !calm && !roomy} testID="detail" key={m.key} style={roomy ? null : lies ? [styles.detail, { left: edge, top: listTop, width: seam - edge - space.s8 }] : [styles.detail, { left: seam + gap, right: edge, bottom: space.s4 }]}>{roomy ? null : <Txt role="bodyStrong" tone="action" style={styles.life}>{lifeFor(s, m.id).words}</Txt>}<Figures item={m} units={s.profile.units} />{onSwap && !held ? <Word testID="swap-it" icon="repeat" label="Swap it" spoken={`Swap ${name.toLowerCase()} for another one`} onPress={swap} /> : null}</Late>;
  return <><View testID={testID} style={{ height: tall }}>
    <Stand id={m.id} w={width} h={stage} band={band} upright={close} beat={rounds.beat} muscle={partsOf(m.id)[0]} to={!roomy && y !== undefined && listTop + y + space.s24 < stage ? { x: words.left, y: listTop + y + space.s4 + 10 } : null} hold playing={!s.nav.sheet} />
    {roomy || short ? null : detail}
    <View pointerEvents="box-none" style={[styles.words, words]} onLayout={(e) => setLow(e.nativeEvent.layout.height)}><Steady to={k.words}>
      {head}
      {roomy ? <><View style={styles.one}><Big as={{ fontSize: type, lineHeight: type * k.nameLead, letterSpacing: sizes.name.letterSpacing }} cap={1}>{name}</Big><PartNames id={m.id} show="all" /></View>{detail}</>
        : <View onLayout={(e) => { setListTop(e.nativeEvent.layout.y); setListLow(e.nativeEvent.layout.y + e.nativeEvent.layout.height); }}>{moves.map((x, i) => { const on = i === at, parts = sayParts(x.id); return <View key={x.key} onLayout={(e) => { const top = e.nativeEvent.layout.y; setYs((was) => (was[x.key] === top ? was : { ...was, [x.key]: top })); }}>
          <Tap testID={`line-${i}`} chosen={on} label={`${nameOf(x.id)}. Works ${parts.toLowerCase()}${x.done ? '. Done' : ''}`} onPress={() => pick(i)} style={[styles.line, !on && (narrow ? styles.lineShort : styles.lineName)]}>
            <View style={styles.name}><Txt role={on ? 'bodyStrong' : 'body'} style={[styles.shrink, on && styles.lit]}>{nameOf(x.id)}</Txt>{x.done ? <Icon name="check" tone="action" box={size.iconSmall - space.s2} /> : null}</View>
            {on ? <PartNames id={x.id} show="all" tone="ink" /> : null}{on && short ? <Txt role="meta">{sayLast(x.sets, x.id, s.profile.units)}</Txt> : null}</Tap>{on && short && onSwap && !held ? <Tap testID="swap-it" label={`Swap ${name.toLowerCase()} for another one`} onPress={swap} style={styles.swap}><Icon name="repeat" tone="action" /></Tap> : null}</View>; })}</View>}
    </Steady></View>
  </View>
    {roomy && moves.length > 1 ? <Picks moves={moves} at={at} onPick={pick} /> : null}</>;
}
/** The numbers stand where the person just was, so when someone lies down or gets up they wait until the person is out of the way. */
function Late({ wait, testID, style, children }: { wait: boolean; testID: string; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const [seen] = useState(() => new Animated.Value(wait ? 0 : 1));
  useEffect(() => { const run = Animated.timing(seen, { toValue: 1, duration: 160, delay: wait ? k.pass : 0, useNativeDriver: false }); run.start(); return () => run.stop(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Animated.View testID={testID} style={[style, { opacity: seen }]}>{children}</Animated.View>;
}
/** With the largest words the list becomes a row of small pictures under the person. */
export function Picks({ moves, at, onPick }: { moves: readonly Item[]; at: number; onPick: (i: number) => void }) {
  const styles = useStyles(), { edge } = useSeam();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.picks, { paddingHorizontal: edge }]}>{moves.map((x, i) => <Tap key={x.key} testID={`pick-${i}`} chosen={i === at} label={nameOf(x.id)} onPress={() => onPick(i)} style={styles.pick}><Pic id={x.id} box={sizes.pic} plain playing={false} /><View style={[styles.pickMark, i === at && styles.pickOn]} /></Tap>)}</ScrollView>;
}
/** "3 x 10" and the weight, large enough to read from across the room. */
export function Figures({ item, units }: { item: Item; units: 'lb' | 'kg' }) {
  const styles = useStyles(), { narrow, roomy, scale } = useLook(), { sets, each, unit } = shortSets(item.sets), long = each.length > 2, as = narrow || long ? sizes.figureNarrow : sizes.figure, by = long ? 0.86 : 1, size = { fontSize: as.fontSize * by, lineHeight: as.lineHeight * by, letterSpacing: as.letterSpacing * by };
  return <View accessible accessibilityLabel={`${sets} sets of ${each} ${unit}, ${loadOf(item.sets, item.id, units, item.find)}`}>
    <View style={styles.figures}><Big as={size} cap={1.1}>{`${sets}`}</Big><Big as={{ ...size, fontSize: size.fontSize * k.still }} cap={1.1} tone="soft" style={styles.by}>×</Big><Big as={size} cap={1.1}>{each}</Big></View>
    <Txt role="bodyStrong" style={roomy || scale > 1.2 ? undefined : styles.under}>{`${unit === 'sec' ? 'seconds' : 'reps'}${perSide(item.id) ? ' each side' : ''}, ${loadOf(item.sets, item.id, units, item.find).replace(/^[A-Z]/, (x) => x.toLowerCase())}`}</Txt></View>;
}
const useStyles = makeStyles(({ c, narrow }) => ({
  words: { position: 'absolute', top: 0 }, shrink: { flexShrink: 1 }, line: { ...sizes.lit, justifyContent: 'center', paddingVertical: space.s4 }, lineShort: sizes.litNarrow, name: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, lit: { ...sizes.heavy, color: c.ink }, one: { gap: space.s2, paddingTop: space.s8, paddingBottom: space.s8 },
  detail: { position: 'absolute' }, swap: { position: 'absolute', right: -space.s8, top: -space.s8, ...sizes.step, alignItems: 'center', justifyContent: 'center' }, lineName: sizes.name1, life: { marginTop: space.s2, marginBottom: space.s4 }, figures: { flexDirection: 'row', alignItems: 'center', gap: narrow ? space.s4 : space.s8 }, by: {}, under: { marginTop: -space.s2 }, picks: { gap: space.s4 }, pick: { alignItems: 'center' }, pickMark: { ...sizes.under, alignSelf: 'stretch', marginHorizontal: space.s8 }, pickOn: { backgroundColor: c.action },
}));
