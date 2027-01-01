// The person standing, with the week painted on: the more of a goal is done, the stronger the color. Tap a part to choose it.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { Muscle } from '../../../movements/contract';
import { movementById } from '../../../movements/data/movements';
import { Mover } from '../../../movements/figure/Mover';
import { spotOf, useTurn } from '../../../movements/useTurn';
import { Arrive, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { points, sizes, turnTo } from './tokens';
import { partName, sayPart, sayState, sideOf, sides, type Part } from './week';

const standing = movementById['calf-raise'];
type Side = 'front' | 'back';
/** Three strengths of one color: just begun, half way, and the whole goal. */
function usePainted(parts: readonly Part[]) {
  const key = parts.map((p) => `${p.id}:${p.done ? (p.done >= p.goal ? 2 : p.done / p.goal >= 0.5 ? 1 : 0) : ''}`).join();
  return useMemo(() => {
    const level = (want: string) => key.split(',').flatMap((x) => { const [id, n] = x.split(':'); return n === want ? [id as Muscle] : []; }), main = level('2'), also = level('1'), steady = level('0');
    return { item: { ...standing, main, also, steady }, any: main.length + also.length + steady.length > 0 };
  }, [key]);
}
/** A grip is an arm at work, so a tap on a forearm means the front of the arm. */
const named = (m: Muscle | null | undefined) => (m === 'forearms' ? 'front-arms' : m) ?? null;

function Standing({ parts, chosen, onPick, turning, label, testID }: { parts: readonly Part[]; chosen: Muscle | null; onPick: (m: Muscle) => void; turning: ReturnType<typeof useTurn>; label: string; testID: string }) {
  const { c } = useLook(), styles = useStyles(), { item, any } = usePainted(parts), pick = useRef<((x: number, y: number) => Muscle | null) | null>(null);
  return <Pressable testID={testID} accessibilityRole="image" accessibilityLabel={label} onPressIn={turning.onPressIn} style={styles.fill}
    onPress={(event) => { if (turning.wasDrag(event)) return; const hit = named(pick.current?.(...spotOf(event))); if (hit) onPick(hit); }}>
    <Mover hero item={item} playing={false} phase={0} turn={turning.turn} warm={any || chosen ? 1 : 0} heat={c.action} focus={chosen} pick={pick} label={label} />
  </Pressable>;
}

/** Front and back side by side, small. */
export function BodyPair({ parts, chosen, onPick }: { parts: readonly Part[]; chosen: Muscle | null; onPick: (m: Muscle) => void }) {
  const styles = useStyles(), { calm, short } = useLook();
  const front = useTurn(calm, undefined, turnTo.front), back = useTurn(calm, undefined, turnTo.back);
  return <View style={styles.pair}>{([['front', front, 'Front'], ['back', back, 'Back']] as const).map(([side, turning, word]) => <View key={side} style={styles.half}>
    <View style={{ height: short ? sizes.pairShort : sizes.pair }}><Standing testID={`body-${side}`} parts={parts} chosen={chosen} onPick={onPick} turning={turning} label={`${word} of the body. ${sides[side].map((m) => parts.find((p) => p.id === m)).filter((p): p is Part => !!p?.done).map(sayPart).join('. ') || 'Nothing logged yet'}`} /></View>
    <Txt role="caption" tone="soft" style={styles.center}>{word}</Txt></View>)}</View>;
}

/** One large person who turns, with what each part has had beside it. */
export function BodyLarge({ parts, side, onSide, chosen, onPick, children }: { parts: readonly Part[]; side: Side; onSide: (side: Side) => void; chosen: Muscle | null; onPick: (m: Muscle) => void; children?: ReactNode }) {
  const styles = useStyles(), { calm, short, roomy, narrow } = useLook(), turning = useTurn(calm, undefined, turnTo[side]), [square, setSquare] = useState(true), now = useRef({ side, onSide }); now.current = { side, onSide };
  const { turn, face } = turning, height = roomy ? sizes.figure.large : short ? sizes.figure.short : sizes.figure.tall, tag = narrow ? sizes.tagNarrow : sizes.tag;
  useEffect(() => { face(turnTo[side]); }, [side, face]);
  useEffect(() => {
    let settle: ReturnType<typeof setTimeout> | undefined;
    // Turned by hand: whichever side is nearer faces front once the finger rests.
    const moved = () => {
      const off = (((turn.value - turnTo.front) % 360) + 360) % 360, near: Side = off < 90 || off > 270 ? 'front' : 'back', gap = near === 'front' ? Math.min(off, 360 - off) : Math.abs(off - 180);
      setSquare(gap < 14); clearTimeout(settle); if (gap >= 1) settle = setTimeout(() => { if (now.current.side === near) face(turnTo[near]); else now.current.onSide(near); }, 520);
    };
    turn.watch.add(moved); return () => { clearTimeout(settle); turn.watch.delete(moved); };
  }, [turn, face]);
  const facing = sides[side].map((m) => parts.find((p) => p.id === m)!);
  return <View>
    <View style={[styles.large, { height }]} {...turning.handlers}>
      <Standing testID="body" parts={parts} chosen={chosen} onPick={(m) => { if (sideOf(m) !== side && m !== 'shoulders') { onSide(sideOf(m)); } onPick(m); }} turning={turning} label={`A person standing, seen from the ${side}. The stronger the color, the closer to the goal`} />
      {roomy || !square ? null : <Arrive key={side} rise={0} fast style={styles.tags}>{facing.map((p) => <Tag key={p.id} part={p} on={chosen === p.id} height={height} width={tag} onPress={() => onPick(p.id)} />)}</Arrive>}
    </View>
    {children}
  </View>;
}
/** A part's name and count, joined to its place on the body by a thin line. */
function Tag({ part, on, height, width, onPress }: { part: Part; on: boolean; height: number; width: number; onPress: () => void }) {
  const styles = useStyles(), at = points[part.id]!, left = at.side === 'left', y = at.y * height, [room, setRoom] = useState(0), from = width + space.s4, to = room / 2 + Math.abs(at.x) * height * -1;
  return <View pointerEvents="box-none" style={styles.tags} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
    {room ? <View pointerEvents="none" style={[styles.lead, left ? { left: from, width: Math.max(0, to - from) } : { right: from, width: Math.max(0, to - from) }, { top: y }, on && styles.leadOn]}><View style={[styles.dot, left ? styles.dotRight : styles.dotLeft]} /></View> : null}
    <Tap testID={`part-${part.id}`} label={sayPart(part)} chosen={on} onPress={onPress} style={[styles.tag, left ? styles.tagLeft : styles.tagRight, { width, top: y - sizes.tagHigh / 2 }, on && styles.tagOn]}>
      <Txt role="caption" tone="soft" numberOfLines={1}>{partName(part.id)}</Txt>
      <Txt role="bodyStrong" digits numberOfLines={1}>{part.state === 'open' ? `${part.done} of ${part.goal}` : part.state === 'reached' ? `${part.done} sets` : sayState(part) || `${part.done} sets`}</Txt>
      <Meter part={part} />
    </Tap>
  </View>;
}
/** Solid for what was logged, pale for what the plan still holds. */
export function Meter({ part }: { part: Part }) {
  const styles = useStyles(), share = (n: number) => `${Math.min(100, (n / Math.max(1, part.goal)) * 100)}%` as const;
  if (part.state === 'resting' || part.state === 'out' || part.state === 'none') return <View style={[styles.meter, styles.meterOff]} />;
  return <View accessible={false} style={styles.meter}><View style={[styles.meterPart, styles.meterPlan, { width: share(part.done + part.planned) }]} /><View style={[styles.meterPart, styles.meterDone, { width: share(part.done) }]} /></View>;
}

const useStyles = makeStyles(({ c, narrow }) => ({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, center: { textAlign: 'center' as const },
  pair: { flexDirection: 'row', justifyContent: 'center' }, half: { flex: 1, gap: space.s4 }, large: { overflow: 'hidden' },
  tags: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'box-none' as const }, tag: { position: 'absolute', height: sizes.tagHigh, justifyContent: 'center', paddingHorizontal: narrow ? space.s4 : space.s8, borderRadius: size.small }, tagLeft: { left: 0 }, tagRight: { right: 0 }, tagOn: { backgroundColor: c.panel },
  lead: { position: 'absolute', height: size.line, backgroundColor: c.soft }, leadOn: { backgroundColor: c.action }, dot: { position: 'absolute', top: -sizes.dot / 2, width: sizes.dot, height: sizes.dot, borderRadius: sizes.dot / 2, backgroundColor: c.panel, borderWidth: size.line, borderColor: c.ink }, dotRight: { right: -sizes.dot / 2 }, dotLeft: { left: -sizes.dot / 2 },
  meter: { ...sizes.meter, backgroundColor: c.panel, overflow: 'hidden', alignSelf: 'stretch' }, meterOff: { opacity: 0 }, meterPart: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: sizes.meter.borderRadius }, meterPlan: { backgroundColor: c.stageDeep }, meterDone: { backgroundColor: c.action },
}));
