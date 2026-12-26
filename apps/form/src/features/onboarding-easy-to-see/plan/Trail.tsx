// The whole workout as one path to walk: a wide ribbon winding from the first move to the last, with the figure of each
// move standing at its stop. Each row draws its own stretch, so words can wrap and rows can grow.
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BigFigure } from '../figure/BigFigure';
import { Say, useLook } from '../look';
import type { PlanMove, Unit } from '../model';
import { Settle } from '../parts';
import { clearDisc, measure as M } from '../tokens';
import { countWords, weightWords } from './bits';
import { plan as P, ready as R } from './plantokens';

export function Trail({ moves, unit }: { moves: readonly PlanMove[]; unit: Unit }) {
  const look = useLook();
  const { c, light } = look;
  const size = look.small || moves.length > R.stopsMany ? R.stopSmall : R.stop;
  const spot = size * R.stopSpot;
  // Outlined, the ribbon runs straight, so its edges meet cleanly from stop to stop.
  const sway = look.roomy || look.small || c.outlineWidth ? 0 : R.stopStep;
  const middle = (i: number) => size / 2 + (i % 2 ? sway : 0);
  const ground = light === 'evening' ? R.trailEvening : light === 'clear' ? clearDisc.sun : c.page.cream;
  return (
    <View testID="ets-trail">
      {moves.map((move, i) => {
        const x = middle(i), from = (middle(i - 1) + x) / 2, to = (middle(i + 1) + x) / 2;
        const d = `${i ? `M${from} 0Q${x} 14 ${x} 50` : `M${x} 50`}${i < moves.length - 1 ? `Q${x} 86 ${to} 100` : ''}`;
        return (
          // An earlier stop lies over the ribbon of the next one, so nobody’s feet are covered.
          <View key={move.slot} style={[s.stop, { zIndex: moves.length - i }]}>
            <Svg width={size + sway} height="100%" viewBox={`0 0 ${size + sway} 100`} preserveAspectRatio="none" style={s.path}>
              {c.outlineWidth ? <Path d={d} stroke={c.outline} strokeWidth={R.ribbon + c.outlineWidth * 2} strokeLinecap="butt" fill="none" /> : null}
              <Path d={d} stroke={ground} strokeWidth={R.ribbon} strokeLinecap={c.outlineWidth ? 'butt' : 'round'} fill="none" />
            </Svg>
            <View style={{ width: size, height: size, marginLeft: i % 2 ? sway : 0, marginRight: i % 2 ? 0 : sway }}>
              <View style={[s.spot, { width: spot, height: spot, borderRadius: spot, left: (size - spot) * P.half, top: (size - spot) * P.half, backgroundColor: ground, borderColor: c.edge, borderWidth: c.edgeWidth }]} />
              <Settle index={i} from={1.12}><BigFigure clip={move.clip} tool={move.tool} size={size} paused decorative /></Settle>
            </View>
            <View style={s.words}>
              <Say role="strong">{move.name}</Say>
              <Say role="small">{countWords(move)}</Say>
              <Say role="small">{weightWords(move, unit).toLowerCase()}</Say>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  stop: { flexDirection: 'row', alignItems: 'center', gap: M.gap, paddingVertical: R.stopGap / 2 },
  path: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  spot: { position: 'absolute' },
  words: { flex: 1 },
});
