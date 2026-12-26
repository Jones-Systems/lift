// Two quiet still lifes for the care pages: the picked cushions on a bench with a mug beside them, and the moves that
// rest for now, named in large words next to the cushions set down on folded blankets.
import { StyleSheet, View } from 'react-native';
import Svg, { G } from 'react-native-svg';
import { Cushions } from '../art/Cushions';
import { Cut, Mark, PenProvider } from '../art/pen';
import { COVERS, type Cover, Fabric } from '../art/pillow';
import { block, snip } from '../art/shapes';
import { Thing } from '../art/Thing';
import { Say, useLook } from '../look';
import { Settle } from '../parts';
import { measure as M } from '../tokens';
import { pick as P } from './choicetokens';

type Pile = Readonly<{ labels: readonly string[]; all: readonly string[] }>;

function Bench({ wide }: { wide: number }) {
  const { art } = useLook().c;
  const leg = wide * 0.09;
  return (
    <Svg width={wide} height={P.bench}>
      <PenProvider unit={1}>
        <Cut d={snip([[leg, 8], [leg + 16, 8], [leg + 9, P.bench - 2], [leg - 1, P.bench - 2]], 2)} fill={art.woodDeep} />
        <Cut d={snip([[wide - leg - 16, 8], [wide - leg, 8], [wide - leg + 1, P.bench - 2], [wide - leg - 9, P.bench - 2]], 2)} fill={art.woodDeep} />
        <Cut d={block(2, 2, wide - 4, 13, 4)} fill={art.wood}><Mark d={`M0 10 H${wide} V20 H0 Z`} color={art.woodDeep} /></Cut>
      </PenProvider>
    </Svg>
  );
}

/** Two blankets, each folded once, in the picked covers. */
function Blankets({ wide, covers }: { wide: number; covers: readonly Cover[] }) {
  const { art } = useLook().c;
  const each = P.blankets / 4;
  const under = covers[1] ?? COVERS[3];
  return (
    <Svg width={wide} height={P.blankets}>
      <PenProvider unit={1}>
        {[3, 2, 1, 0].map((row) => {
          const cover = row > 1 ? under : covers[0] ?? COVERS[0];
          const inset = row > 1 ? 2 : 9;
          return (
            <Cut key={row} d={block(inset, row * each + 1, wide - inset * 2, each, each * 0.44)} fill={art[cover.main]}>
              {row > 1 ? <G transform={`translate(0 ${row * each})`}><Fabric kind={cover.print} color={art[cover.pop]} w={wide} h={each} /></G> : <Mark d={`M${wide * 0.76} 0 V${P.blankets} M${wide * 0.83} 0 V${P.blankets}`} color={art[cover.pop]} thick={4} />}
              <Mark d={`M0 ${(row + 1) * each - 3} H${wide} v9 H0 Z`} color={art.shade} />
            </Cut>
          );
        })}
      </PenProvider>
    </Svg>
  );
}

export function StillLife({ labels, all }: Pile) {
  const look = useLook();
  // On a short page with large words the answers come first.
  if (look.small && look.roomy) return null;
  const short = look.small || look.roomy;
  const wide = Math.min(look.width - M.gutter * 2, short ? P.stillShort : P.stillWide);
  const high = short ? P.pileSmall : P.stillPile;
  return (
    <View style={s.still} pointerEvents="none">
      <View style={s.stand}>
        <Cushions labels={labels} all={all} width={high / P.pileShape} height={high} />
        <View style={s.mug}><Thing name="mug" size={high * P.mug} /></View>
      </View>
      <Bench wide={wide} />
    </View>
  );
}

export function Resting({ names, covers, labels, all }: Pile & { names: readonly string[]; covers: readonly Cover[] }) {
  const look = useLook();
  const short = look.small || look.roomy;
  const size = Math.max(look.px('title') * P.restName, look.px('lead'));
  return (
    <View testID="ets-resting" style={[s.resting, short && s.under]}>
      <View pointerEvents="none" style={s.bench}>
        <Cushions labels={labels} all={all} width={P.restPile / P.pileShape} height={P.restPile} />
        <View style={s.sink}><Blankets wide={P.restWide - M.gap} covers={covers} /></View>
        <Bench wide={P.restWide} />
      </View>
      <View style={[s.names, short ? null : s.fill]}>
        <Say role="lead" accessibilityRole="header">Resting for now:</Say>
        {names.map((name, i) => <Settle key={name} index={i} from={1.05}><Say role="title" style={{ fontSize: size, lineHeight: size * P.restLead }}>{name}</Say></Settle>)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  still: { alignSelf: 'flex-start' },
  stand: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: M.gap },
  mug: { marginBottom: P.mugFoot },
  resting: { flexDirection: 'row', alignItems: 'center', gap: M.gap },
  under: { flexDirection: 'column', alignItems: 'flex-start' },
  bench: { width: P.restWide, alignItems: 'center' },
  sink: { marginTop: P.restSink },
  names: { gap: M.tight / 2 },
});
