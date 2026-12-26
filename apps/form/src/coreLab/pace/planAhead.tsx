import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import type { Profile } from '../contract';
import { laneOf, p, Sheet, Txt, useLarge, useTextScale } from './kit';
import { moveWords, plural, shortDate, whenWord, type Upcoming } from './model';
import { settle, Stride, Tap, useSeen, useStill } from './motion';
import { g } from './plan.tokens';
import { LaneShell, unbroken } from './planMove';

const a = g.ahead;

/** A point on a lap of track, `share` of the way round from the start line at the bottom middle, running to the right. */
function lap(share: number, width: number, height: number) {
  'worklet';
  const inset = a.ring / 2 + 3;
  const r = Math.min(width, height) / 2 - inset;
  const flat = width - inset * 2 - r * 2;
  const side = height - inset * 2 - r * 2;
  const bend = Math.PI * r / 2;
  const right = width - inset - r; const left = inset + r; const low = height - inset - r; const high = inset + r;
  let go = (share % 1) * (flat * 2 + side * 2 + bend * 4);
  if (go < flat / 2) return { x: width / 2 + go, y: low + r };
  go -= flat / 2;
  const corner = (x: number, y: number, from: number) => ({ x: x + r * Math.cos(from - go / r), y: y + r * Math.sin(from - go / r) });
  if (go < bend) return corner(right, low, Math.PI / 2);
  go -= bend;
  if (go < side) return { x: right + r, y: low - go };
  go -= side;
  if (go < bend) return corner(right, high, 0);
  go -= bend;
  if (go < flat) return { x: right - go, y: high - r };
  go -= flat;
  if (go < bend) return corner(left, high, -Math.PI / 2);
  go -= bend;
  if (go < side) return { x: left - r, y: high + go };
  go -= side;
  if (go < bend) return corner(left, low, Math.PI);
  return { x: left + go - bend, y: low + r };
}

/** One exercise, waiting on the track. It jogs from the start line to its place the first time it is seen. */
function Bead({ index, seen, width, height }: { index: number; seen: boolean; width: number; height: number }) {
  const still = useStill();
  const place = 0.075 + index * (0.1 + 14 / (width + height));
  const at = useSharedValue(still ? place : 0);
  useEffect(() => {
    if (still) at.value = place;
    else if (seen) at.value = withDelay(120, withSpring(place, { ...settle, stiffness: 60, damping: 13 }));
    return () => cancelAnimation(at);
  }, [at, place, seen, still]);
  const motion = useAnimatedStyle(() => {
    const spot = lap(Math.max(0, at.value), width, height);
    return { transform: [{ translateX: spot.x - a.bead / 2 }, { translateY: spot.y - a.bead / 2 }] };
  });
  return <Animated.View style={[s.bead, { backgroundColor: laneOf(index).fill }, motion]} />;
}

function Lap({ item, index, now, open }: { item: Upcoming; index: number; now: number; open(): void }) {
  const { ref, seen } = useSeen();
  const scale = Math.max(1, useTextScale());
  const large = useLarge();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const inset = a.ring / 2 + 3;
  const { width, height } = size;
  const round = Math.min(width, height) / 2 - inset;
  const { plan } = item;
  return (
    <Tap label={`${whenWord(item.at, now)}, ${shortDate(item.at)}. ${plan.name}. ${plan.minutes} minutes, ${plural(plan.moves.length, 'exercise')}`}
      hint="Shows what is in it" onPress={open} give={0.97} testID="plan-ahead">
      <View ref={ref} collapsable={false} style={[s.lap, { width: Math.min(300, a.wide * scale), minHeight: a.high * scale }, large && s.tall]}
        onLayout={event => { const { width: x, height: y } = event.nativeEvent.layout; if (x !== width || y !== height) setSize({ width: x, height: y }); }}>
        {round > 0 && <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={width} height={height}>
            <Rect x={inset} y={inset} width={width - inset * 2} height={height - inset * 2} rx={round} fill="none" stroke={laneOf(index + 1).bed} strokeWidth={a.ring} />
            <Path d={`M${width / 2} ${height - inset - a.ring / 2}v${a.ring}`} stroke={p.theme.paper} strokeWidth={a.line} />
          </Svg>
          {plan.moves.map((move, i) => <Bead key={move.id} index={i} seen={seen} width={width} height={height} />)}
        </View>}
        <Txt role="strong" color={p.theme.accent} center>{whenWord(item.at, now)}</Txt>
        <Txt role="lead" center>{plan.name}</Txt>
        <Txt role="small" color={p.theme.muted} center>{`${plan.minutes} min · ${plural(plan.moves.length, 'exercise')}`}</Txt>
      </View>
    </Tap>
  );
}

/** The next workouts, as laps to swipe through. */
export function Ahead({ items, now, open }: { items: Upcoming[]; now: number; open(at: number): void }) {
  return (
    <View style={s.block}>
      <Txt role="title">Coming up</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.row}>
        {items.map((item, i) => (
          <Stride key={item.at} index={i} from="right" far={60}><Lap item={item} index={i} now={now} open={() => open(item.at)} /></Stride>
        ))}
      </ScrollView>
    </View>
  );
}

export function AheadSheet({ item, now, unit, onClose }: { item: Upcoming; now: number; unit: Profile['unit']; onClose(): void }) {
  const { plan } = item;
  return (
    <Sheet title={plan.name} detail={`${whenWord(item.at, now)}, ${shortDate(item.at)} · ${plan.minutes} min · ${plural(plan.total, 'set')}`} onClose={onClose} testID="plan-ahead-sheet">
      <View style={s.list}>
        {plan.moves.map((move, i) => (
          <Stride key={move.id} index={i} from="right" far={50}>
            <LaneShell index={i} whole>
              <View style={s.item}>
                <View style={s.figure}><PlannedGrip move={move}><PaperFigure movement={move.movement} size={a.figure} decorative /></PlannedGrip></View>
                <View style={s.words}>
                  <Txt role="strong">{move.name}</Txt>
                  <Txt role="detail" color={laneOf(i).deep}>{unbroken(moveWords(move, unit))}</Txt>
                </View>
              </View>
            </LaneShell>
          </Stride>
        ))}
      </View>
      <Txt role="detail" color={p.theme.muted}>Nothing to do yet. You can change it on the day.</Txt>
    </Sheet>
  );
}

const s = StyleSheet.create({
  block: { gap: p.space.s },
  bleed: { marginHorizontal: -p.space.l, flexGrow: 0 },
  row: { paddingHorizontal: p.space.l, gap: p.space.s, alignItems: 'stretch' },
  lap: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: p.space.xxl, paddingVertical: p.space.xxl },
  tall: { paddingVertical: p.space.huge },
  bead: { position: 'absolute', top: 0, left: 0, width: a.bead, height: a.bead, borderRadius: a.bead / 2, borderWidth: p.size.ring + 1, borderColor: p.theme.paper },
  list: { gap: g.lane.gap },
  item: { minHeight: g.lane.high, flexDirection: 'row', alignItems: 'center', gap: p.space.s, paddingLeft: p.space.l, paddingVertical: p.space.s },
  figure: { marginVertical: -p.space.xs },
  words: { flex: 1 },
});
