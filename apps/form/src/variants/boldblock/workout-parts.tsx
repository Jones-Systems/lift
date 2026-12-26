// Pieces every workout screen shares: the field of colour, the cream ground, the top row and the track of blocks.
import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { cubicBezier } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { clock, exercise, plural } from '../session/catalog';
import { elapsedSeconds, loggedAt, type Session, type Spot, type State } from '../session/model';
import { useStage } from '../session/stage';
import { useNow } from '../session/useSession';
import { Drop, Flood, Pop } from './motion';
import { Shape } from './shapes';
import { blockFor, C, M, R, S, type BlockStyle } from './tokens';
import { RoundButton, Squash, Txt } from './ui';
import { W } from './workout.tokens';

export type From = { x: number; y: number };

/** The whole phone in the exercise's colour, up behind the status bar, with its block standing enormous in the back. */
export function Field({ block, from }: { block: BlockStyle; from: From }) {
  const { top, width, compact } = useStage();
  const size = compact ? W.giantCompact : W.giant;
  return (
    <View pointerEvents="none" style={[p.field, { top: -top }]}>
      <Flood color={block.fill} x={from.x} y={from.y} />
      <Drop key={block.fill} from={W.giantFrom} tilt={3} style={{ position: 'absolute', left: width * W.giantLeft, top: top + (compact ? W.giantTopCompact : W.giantTop) }}>
        <Shape name={block.shape} size={size} fill={block.deep} />
      </Drop>
    </View>
  );
}

/** The top edge of the ground: one long soft hill, never a straight line. */
export function GroundEdge({ fill = C.page }: { fill?: string }) {
  const { width, compact } = useStage();
  const height = compact ? W.arcCompact : W.arc;
  return <View pointerEvents="none" style={p.edge}><Svg width={width} height={height} viewBox={W.groundBox} preserveAspectRatio="none"><Path d={W.ground} fill={fill} /></Svg></View>;
}
const heave = cubicBezier(...M.overshoot);
/** The ground settling after it has moved: it comes up past its place and sinks back. */
export function Settle({ children, from }: { children: ReactNode; from: number }) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View style={!reduceMotion && { animationName: { from: { transform: [{ translateY: from }] }, to: { transform: [{ translateY: 0 }] } }, animationDuration: M.slide, animationTimingFunction: heave }}>{children}</Reanimated.View>
  );
}
export const useArc = () => (useStage().compact ? W.arcCompact : W.arc);

function Clock({ session, color }: { session: Session; color: string }) {
  const now = useNow(session.runningFrom !== null, 500);
  const seconds = elapsedSeconds(session, now);
  const [minutes, rest] = clock(seconds).split(':');
  // Minutes and seconds each keep to their own side of the colon, so nothing shifts as the digits change.
  return (
    <View accessible accessibilityRole="timer" accessibilityLabel={`Workout time, ${plural(Math.floor(seconds / 60), 'minute')}`} style={p.clock}>
      <Txt as="heading" color={color} style={p.minutes}>{minutes}</Txt><Txt as="heading" color={color}>:</Txt><Txt as="heading" color={color} style={p.seconds}>{rest}</Txt>
    </View>
  );
}

export function TopRow({ session, block, onLeave, onPause }: { session: Session; block: BlockStyle; onLeave: () => void; onPause: () => void }) {
  return (
    <View style={p.topRow}>
      <RoundButton testID="t05-workout-leave" icon="house" label="Back to Today. Your workout keeps going." onPress={onLeave} fill={block.deep} color={block.on} />
      <Clock session={session} color={block.on} />
      <RoundButton testID="t05-workout-pause" icon="pause" label="Pause or get help" onPress={onPause} fill={block.deep} color={block.on} />
    </View>
  );
}

/** The workout as a pull-along toy: a big block for every exercise, its sets as small beads behind it. */
export function Track({ state, onJump }: { state: State; onJump: (spot: Spot, x: number) => void }) {
  const { width, reduceMotion, compact } = useStage();
  const session = state.session!;
  const strip = useRef<ScrollView | null>(null);
  const places = useRef<{ x: number; width: number }[]>([]);
  const now = session.spot.move;
  const bring = () => {
    const place = places.current[now];
    if (place) strip.current?.scrollTo({ x: Math.max(0, place.x + place.width / 2 - width / 2 + S.gutter), animated: !reduceMotion });
  };
  useEffect(bring);
  return (
    <View style={[p.tray, compact && p.trayCompact]}>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={bring} contentContainerStyle={p.trayRow}>
        {state.plan.moves.map((move, index) => {
          const block = blockFor(index);
          const done = move.sets.map((_, set) => loggedAt(session, { move: index, set }) !== null);
          const count = done.filter(Boolean).length;
          const complete = count === move.sets.length;
          const current = index === now;
          const size = current ? W.markNow : complete ? W.markDone : W.markNext;
          const next = done.indexOf(false);
          return (
            <View key={`${index}-${move.exercise}`} onLayout={({ nativeEvent }) => { places.current[index] = nativeEvent.layout; if (current) bring(); }}>
              <Squash accessibilityLabel={`${exercise(move.exercise).name}, ${count} of ${plural(move.sets.length, 'set')} done${current ? ', you are here' : ''}`} accessibilityState={{ selected: current }}
                onPress={() => onJump({ move: index, set: Math.max(0, next) }, (S.gutter + (places.current[index]?.x ?? 0)) / width)} style={p.segment}>
                <Pop key={current ? 'now' : complete ? 'done' : 'next'}>
                  <Shape name={block.shape} size={size} fill={block.fill} />
                  {complete ? <View style={p.badge}><Icon name="check" size={W.badgeIcon} color={C.cream} /></View> : null}
                </Pop>
                <View style={p.dots}>
                  {done.map((isDone, set) => {
                    const here = current && set === session.spot.set;
                    return <Pop key={`${set}-${isDone}-${here}`} style={[p.dot, isDone && p.dotDone, here && p.dotNow, here && { backgroundColor: block.fill }]} />;
                  })}
                </View>
              </Squash>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const p = StyleSheet.create({
  field: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  edge: { marginBottom: W.seam },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: S.gutter },
  clock: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  minutes: { flex: 1, textAlign: 'right' },
  seconds: { flex: 1 },
  tray: { height: W.tray, marginHorizontal: S.gutter, borderRadius: R.full, backgroundColor: C.cream, overflow: 'hidden' },
  trayCompact: { height: W.trayCompact },
  trayRow: { flexGrow: 1, alignItems: 'center', justifyContent: 'space-between', paddingLeft: W.trayPad, paddingRight: S.x16 },
  segment: { minWidth: W.segmentMin, minHeight: W.segmentMin, flexDirection: 'row', alignItems: 'center', gap: S.x4 },
  badge: { position: 'absolute', right: W.badgeOut, bottom: W.badgeOut, width: W.badge, height: W.badge, borderRadius: R.full, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: W.dotGap, paddingRight: S.x4 },
  dot: { width: W.dot, height: W.dot, borderRadius: R.full, backgroundColor: C.duneDeep },
  dotDone: { backgroundColor: C.ink },
  dotNow: { width: W.dotNow },
});
