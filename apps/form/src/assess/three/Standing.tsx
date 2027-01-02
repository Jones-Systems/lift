// The one tall person of this version. They can be turned, seven places on them are marked, and thin lines join each place to a few words.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { lift } from '../../daylight/shared/tokens';
import { makeTurn, type Turn } from '../../movements/figure/figure';
import { IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import type { CheckId, Side } from '../checks';
import { spotsAt, spread, STANDS, still, turnedAway } from './body';
import { unsure } from '../tokens';
import { k, sizes } from './tokens';
import { downward, mapName, NOT_YET } from './words';

export type Mark = { id: CheckId; /** Filled in, half filled, or open. */ is: 'open' | 'half' | 'full' | 'rest'; left?: string; right?: string; /** One answer for the whole place. */ one?: string; spoken: string };
const UNSURE = 'Not sure';
/** Which side of the screen carries the name. They take turns, so the words stay light on both sides. */
const HOME: Record<CheckId, 'a' | 'b'> = { shoulders: 'a', pushup: 'b', side: 'a', hips: 'b', chair: 'a', ankles: 'b', balance: 'a' };
/** Turns with a finger, or a half turn with a button. */
export function useTurn(start: number = k.front) {
  const { calm } = useLook(), [turn] = useState(() => makeTurn(start)), run = useRef<Animated.CompositeAnimation | null>(null), quiet = useRef(calm); quiet.current = calm;
  const [api] = useState(() => {
    const to = (angle: number) => { run.current?.stop(); if (quiet.current) { turn.set(angle); return; } const v = new Animated.Value(turn.value); v.addListener(({ value }) => turn.set(value)); run.current = Animated.timing(v, { toValue: angle, duration: k.pop, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.current.start(); };
    let from = start;
    const pan = PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4, onPanResponderGrant: () => { run.current?.stop(); from = turn.value; }, onPanResponderMove: (_, g) => turn.set(from + g.dx * k.drag), onPanResponderTerminationRequest: () => true });
    return { to, pan };
  });
  useEffect(() => () => run.current?.stop(), []);
  return { turn, to: api.to, around: () => api.to(turnedAway(turn.value) ? k.front : k.back), pan: api.pan.panHandlers };
}
export type UseTurn = ReturnType<typeof useTurn>;
export function useAngle(turn: Turn) { const [angle, setAngle] = useState(turn.value); useEffect(() => { const moved = () => setAngle(turn.value); moved(); turn.watch.add(moved); return () => { turn.watch.delete(moved); }; }, [turn]); return angle; }

export function Standing({ w, h, hand, marks, zoom, near, aim, fresh, onPick, words = true, heads = true, figure = STANDS, children }: {
  /** Another way of standing. */ figure?: string;
  w: number; h: number; hand: UseTurn; marks: readonly Mark[]; /** 0 for the whole person, 1 close to `near`. */ zoom?: Animated.Value; near?: CheckId | null; /** How far down the picture the place comes to rest when close. */ aim?: number;
  /** Just filled in. */ fresh?: CheckId | null; onPick?: (id: CheckId) => void; /** Names and answers at the sides. */ words?: boolean; heads?: boolean; children?: ReactNode;
}) {
  const styles = useStyles(), { c, narrow, short, calm } = useLook(), angle = useAngle(hand.turn), away = turnedAway(angle), at = useMemo(() => spotsAt(w, h, angle), [w, h, angle]), [wide, setWide] = useState<Record<string, number>>({}), [pop] = useState(() => new Animated.Value(1)), [none] = useState(() => new Animated.Value(0)), z = zoom ?? none;
  useEffect(() => { if (!fresh || calm) return; pop.setValue(0); Animated.timing(pop, { toValue: 1, duration: k.pop, easing: Easing.out(Easing.back(2)), useNativeDriver: false }).start(); }, [fresh, calm, pop]);
  // Their own right is on the left of the screen while they face us.
  const sideOf = (col: 'a' | 'b'): Side => ((col === 'a') === away ? 'left' : 'right'), shown = downward.filter((id) => marks.some((m) => m.id === id)), least = short ? k.pitchShort : k.pitch, top = heads ? space.s32 + space.s16 : space.s24;
  const rows = spread(shown.map((id) => (at[id].left[1] + at[id].right[1]) / 2 - k.lift), least, top, h - space.s24);
  const spot = near ? { x: (at[near].left[0] + at[near].right[0]) / 2, y: (at[near].left[1] + at[near].right[1]) / 2 } : { x: w / 2, y: h / 2 }, goal = { x: w / 2, y: aim ?? h * k.nearAt }, grow = near ? k.near : 1;
  const move = (from: number, to: number) => z.interpolate({ inputRange: [0, 1], outputRange: [from, to] }), fade = z.interpolate({ inputRange: [0, 0.55], outputRange: [1, 0], extrapolate: 'clamp' });
  const measure = (key: string) => (e: { nativeEvent: { layout: { width: number } } }) => { const long = Math.round(e.nativeEvent.layout.width); setWide((was) => (was[key] === long ? was : { ...was, [key]: long })); };
  const column = narrow ? k.columnNarrow : k.column, line = (key: string, col: 'a' | 'b', y: number, to: [number, number], soft: boolean) => {
    const from = col === 'a' ? k.edge + (wide[key] ?? column) + space.s8 : w - k.edge - (wide[key] ?? column) - space.s8, bend = (to[0] - from) * 0.55;
    return <Path key={key} d={`M${from} ${y}C${from + bend} ${y} ${to[0] - bend * 0.5} ${to[1]} ${to[0]} ${to[1]}`} stroke={soft ? c.stageDeep : c.action} strokeOpacity={soft ? 1 : 0.55} strokeWidth={k.line} strokeLinecap="round" fill="none" />;
  };
  return <View style={{ width: w, height: h }} {...hand.pan} testID="standing">
    <Animated.View style={[styles.fill, { transform: [{ translateX: move(0, (goal.x - w / 2) - (spot.x - w / 2) * grow) }, { translateY: move(0, (goal.y - h / 2) - (spot.y - h / 2) * grow) }, { scale: move(1, grow) }] }]}>
      <Person id={figure} playing={false} phase={still} turn={hand.turn} label={`A person standing, seen from the ${away ? 'back' : 'front'}`} />
    </Animated.View>
    {words ? <Animated.View pointerEvents={near ? 'none' : 'box-none'} style={[styles.fill, { opacity: fade }]}>
      <Svg pointerEvents="none" width={w} height={h} style={styles.fill}>{shown.map((id, i) => { const m = marks.find((x) => x.id === id)!, home = HOME[id], other = home === 'a' ? 'b' : 'a'; return [line(`${id}-${home}`, home, rows[i], at[id][sideOf(home)], m.is === 'open' || m.is === 'rest'), m.left !== undefined && m.is !== 'open' ? line(`${id}-${other}`, other, rows[i], at[id][sideOf(other)], m.is === 'rest') : null]; })}
        {shown.flatMap((id) => { const m = marks.find((x) => x.id === id)!, home = sideOf(HOME[id]), ends: Side[] = m.left !== undefined ? ['left', 'right'] : [home]; return ends.filter((s) => s === home || m.is !== 'open').map((s) => { const [x, y] = at[id][s], dashed = (m.one ?? m[s]) === UNSURE, full = !dashed && (m.is === 'full' || (m.is === 'half' && m[s] !== NOT_YET)); return full ? [<Circle key={`${id}${s}h`} cx={x} cy={y} r={k.ring} fill={c.panel} fillOpacity={0.9} />, <Circle key={`${id}${s}`} cx={x} cy={y} r={k.dot} fill={c.action} />] : dashed ? [<Circle key={`${id}${s}h`} cx={x} cy={y} r={k.ring} fill={c.panel} />, <Circle key={`${id}${s}`} cx={x} cy={y} r={k.ring - 3} fill="none" stroke={c.action} strokeDasharray={k.dash} strokeWidth={k.line} />] : [<Circle key={`${id}${s}`} cx={x} cy={y} r={k.ring - 2} fill={c.panel} fillOpacity={0.94} stroke={m.is === 'rest' ? c.stageDeep : c.action} strokeOpacity={0.7} strokeWidth={k.line} />]; }); })}</Svg>
      {fresh ? (['left', 'right'] as const).map((s) => <Animated.View key={s} pointerEvents="none" style={[styles.halo, { left: at[fresh][s][0] - k.halo, top: at[fresh][s][1] - k.halo, opacity: pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.7, 0] }), transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.5] }) }] }]} />) : null}
      {heads ? <><Txt role="meta" tone="soft" maxFontSizeMultiplier={k.labelMost} style={[styles.head, { left: k.edge }]}>{`Your ${sideOf('a')}`}</Txt><Txt role="meta" tone="soft" maxFontSizeMultiplier={k.labelMost} style={[styles.head, { right: k.edge }]}>{`Your ${sideOf('b')}`}</Txt></> : null}
      {shown.map((id, i) => {
        const m = marks.find((x) => x.id === id)!, home = HOME[id], other = home === 'a' ? 'b' : 'a', value = m.one ?? m[sideOf(home)], beside = m.one === undefined && m.is !== 'open' ? m[sideOf(other)] : undefined, high = ((id === 'pushup' ? 2 : 1) + (m.is === 'open' ? 0 : 1)) * 20;
        return [<View key={id} onLayout={measure(`${id}-${home}`)} style={[styles.word, home === 'a' ? { left: k.edge } : [styles.end, { right: k.edge }], { maxWidth: column, top: rows[i] - high / 2 }]}>
          <Txt role="bodyStrong" maxFontSizeMultiplier={k.labelMost} style={[narrow ? sizes.labelNarrow : sizes.label, home === 'b' && styles.right]}>{mapName[id]}</Txt>
          {m.is !== 'open' && value ? <Txt role="bodyStrong" tone={m.is === 'rest' || value === NOT_YET ? 'soft' : 'action'} maxFontSizeMultiplier={k.labelMost} style={[sizes.value, home === 'b' && styles.right]}>{value}</Txt> : null}</View>,
        beside ? <View key={`${id}-other`} onLayout={measure(`${id}-${other}`)} style={[styles.word, other === 'a' ? { left: k.edge } : [styles.end, { right: k.edge }], { maxWidth: column, top: rows[i] - 10 }]}><Txt role="bodyStrong" tone={m.is === 'rest' || beside === NOT_YET ? 'soft' : 'action'} maxFontSizeMultiplier={k.labelMost} style={[sizes.value, other === 'b' && styles.right]}>{beside}</Txt></View> : null];
      })}
      {/* One large target for each place, across its whole row. */}
      {onPick ? shown.map((id, i) => { const m = marks.find((x) => x.id === id)!; return <Tap key={id} testID={`place-${id}`} label={m.spoken} onPress={() => onPick(id)} down={styles.pressed} style={[styles.target, { top: rows[i] - Math.min(least, size.buttonSmall + 4) / 2, height: Math.min(least, size.buttonSmall + 4) }, HOME[id] === 'a' ? { left: 0, right: w / 2 - 34 } : { right: 0, left: w / 2 - 34 }]}><View /></Tap>; }) : null}
    </Animated.View> : null}
    {near && words ? <CloseUp w={w} mark={marks.find((m) => m.id === near)} at={{ left: [goal.x + (at[near].left[0] - spot.x) * grow, goal.y + (at[near].left[1] - spot.y) * grow], right: [goal.x + (at[near].right[0] - spot.x) * grow, goal.y + (at[near].right[1] - spot.y) * grow] }} away={away} zoom={z} /> : null}
    {children}
  </View>;
}
/** The same place from closer by, with each side's word beside it. */
function CloseUp({ w, mark, at, away, zoom }: { w: number; mark?: Mark; at: Record<Side, [number, number]>; away: boolean; zoom: Animated.Value }) {
  const styles = useStyles(), { c, narrow } = useLook(), column = narrow ? k.columnNarrow : k.column; if (!mark || mark.is === 'open' || mark.left === undefined) return null;
  const side = (s: Side) => { const onLeft = (s === 'right') !== away, [x, y] = at[s], word = mark[s]; return { s, onLeft, x, y, word }; }, both = [side('right'), side('left')];
  return <Animated.View pointerEvents="none" style={[styles.fill, { opacity: zoom.interpolate({ inputRange: [0.6, 1], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>
    <Svg style={styles.fill} width={w} height="100%">{both.map(({ s, onLeft, x, y }) => [<Path key={`${s}l`} d={`M${onLeft ? k.edge + column * 0.5 : w - k.edge - column * 0.5} ${y}L${x} ${y}`} stroke={c.action} strokeOpacity={0.55} strokeWidth={k.line} />, <Circle key={`${s}h`} cx={x} cy={y} r={k.ring + 3} fill={c.panel} />, <Circle key={s} cx={x} cy={y} r={k.dot + 2} fill={c.action} />])}</Svg>
    {both.map(({ s, onLeft, y, word }) => <View key={s} style={[styles.word, onLeft ? { left: k.edge } : [styles.end, { right: k.edge }], { top: y - k.closeUp }]}><View style={[styles.tag, word === UNSURE && unsure, !onLeft && styles.end, lift.low]}><Txt role="caption" tone="soft" maxFontSizeMultiplier={k.labelMost}>{`Your ${s}`}</Txt><Txt role="bodyStrong" tone="action" maxFontSizeMultiplier={k.labelMost} style={sizes.label}>{word}</Txt></View></View>)}
  </Animated.View>;
}
export function TurnButton({ hand, style }: { hand: UseTurn; style?: object }) { const away = turnedAway(useAngle(hand.turn)); return <View style={style}><IconButton icon="refresh-cw" testID="turn" label={away ? 'Turn to face you' : 'Turn to see the back'} onPress={hand.around} bare /></View>; }
const useStyles = makeStyles(({ c }) => ({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, word: { position: 'absolute' }, tag: { backgroundColor: c.panel, borderRadius: size.small, paddingHorizontal: space.s12, paddingVertical: space.s4 + space.s2 }, end: { alignItems: 'flex-end' }, right: { textAlign: 'right' }, head: { position: 'absolute', top: 0 },
  halo: { position: 'absolute', width: k.halo * 2, height: k.halo * 2, borderRadius: k.halo, backgroundColor: c.chosen }, target: { position: 'absolute', borderRadius: size.chip }, pressed: { backgroundColor: c.stageDeep },
}));
