// The person of take 5 with a name beside each part of the body. A thin line joins a name to its place, and a chosen part is
// marked at both ends. Choosing the back turns the person round; a part that cannot be seen from this side has no line.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { Box, Chip, Link, st, T, Tap, useLook, useRoom } from './kit';
import { AREAS, type Area } from './model';
import { Figure } from './person/Figure';
import type { Place } from './person/figureProps';
import { DAYLIGHT } from './person/person';

type Name = { id: Area; place: Place; side: 'l' | 'r'; y: number; /** Seen from one side only. */ from?: 'front' | 'back' };
/** Where each name stands, as a share of the height, and the point on the body it belongs to. */
const NAMES: readonly Name[] = [
  { id: 'shoulders', place: 'shoulders', side: 'l', y: 0.17 }, { id: 'arms', place: 'elbows', side: 'l', y: 0.33 }, { id: 'hips', place: 'hips', side: 'l', y: 0.49 },
  { id: 'chest', place: 'chest', side: 'r', y: 0.13, from: 'front' }, { id: 'back', place: 'spine', side: 'r', y: 0.28, from: 'back' }, { id: 'middle', place: 'middle', side: 'r', y: 0.43 }, { id: 'legs', place: 'knees', side: 'r', y: 0.66 },
];
const FRONT = 0.32, TURN = 620;

export function Body({ areas, high, onPick, says }: { areas: readonly Area[]; high: number; onPick: (a: Area) => void; says: string }) {
  const l = useLook(), room = useRoom(), w = room.w - l.side * 2, wide = room.w < 390 ? 106 : 114, tall = high < 440 ? 46 : 50;
  const [spots, setSpots] = useState<Record<Place, readonly [number, number]> | null>(null), [back, setBack] = useState(areas[areas.length - 1] === 'back'), goal = FRONT + (back ? Math.PI : 0), [yaw, setYaw] = useState(goal), now = useRef(goal);
  useEffect(() => {
    const from = now.current; if (from === goal) return undefined; if (room.still) { now.current = goal; setYaw(goal); return undefined; }
    let raf = 0; const began = performance.now(), step = (t: number) => { const k = Math.min(1, (t - began) / TURN), e = k * k * (3 - 2 * k); now.current = k < 1 ? from + (goal - from) * e : goal; setYaw(now.current); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [goal, room.still]);
  const pick = (a: Area) => { if (!areas.includes(a)) { if (a === 'back') setBack(true); else if (a === 'chest') setBack(false); } onPick(a); };
  // Very large words do not fit beside the person, so they stand below.
  if (room.big) return (
    <Box g={12}>
      <Box h={260}><Figure move="calf-raise" at={0} quiet bare person={DAYLIGHT} still camera={{ yaw, pitch: 0.05, zoom: 1.08 }} label={`A person standing, seen from the ${back ? 'back' : 'front'}`} /></Box>
      <Box row wrap g={8}>{AREAS.map((a) => <Chip key={a.id} testID={`tbw-area-${a.id}`} role="checkbox" label={a.name} on={areas.includes(a.id)} onPress={() => pick(a.id)} />)}</Box>
      <T s="small" soft live>{says}</T><Box self="flex-start"><Link testID="tbw-turn-round" s="small" label={back ? 'See the front' : 'See the back'} onPress={() => setBack(!back)} /></Box>
    </Box>
  );
  const seen = yaw === goal ? NAMES.filter((n) => !n.from || (n.from === 'back') === back) : [];
  return (
    <Box>
      <View style={{ height: high }}>
        <View style={[st.over, { left: 0, right: 0 }]}><Figure move="calf-raise" at={0} quiet bare person={DAYLIGHT} still camera={{ yaw, pitch: 0.05, zoom: high < 440 ? 1.08 : 0.98 }} onPlaces={setSpots} label={`A person standing, seen from the ${back ? 'back' : 'front'}`} /></View>
        {spots ? <Svg style={st.over} width={w} height={high} pointerEvents="none">{seen.map((n) => { const [sx, sy] = spots[n.place] ?? [0.5, 0.5], x = sx * w, y = sy * high, on = areas.includes(n.id); return [
          <Line key={`${n.id}l`} x1={n.side === 'l' ? wide + 2 : w - wide - 2} y1={n.y * high + tall / 2} x2={x} y2={y} stroke={on ? l.main : l.edge} strokeWidth={on ? 1.75 : 1.25} />, <Circle key={`${n.id}c`} cx={x} cy={y} r={on ? 6 : 4} fill={on ? l.main : l.paper} stroke={on ? l.paper : l.soft} strokeWidth={1.5} />]; })}</Svg> : null}
        {NAMES.map((n) => { const on = areas.includes(n.id), name = AREAS.find((a) => a.id === n.id)!.name; return <Tap key={n.id} testID={`tbw-area-${n.id}`} role="checkbox" on={on} label={name} onPress={() => pick(n.id)} w={wide} minH={tall} r={tall / 2} ai="center" bw={1.5} bc={on ? l.main : l.line} bg={on ? l.main : l.raised} down={l.quietDown} style={[n.side === 'l' ? st.atLeft : st.atRight, { top: n.y * high }]}><T face="title" s="name" c={on ? l.onMain : undefined}>{name}</T></Tap>; })}
      </View>
      <Box row g={12} minH={44} jc="space-between"><T s="small" soft f live>{says}</T><Link testID="tbw-turn-round" s="small" label={back ? 'See the front' : 'See the back'} onPress={() => setBack(!back)} end /></Box>
    </Box>
  );
}
