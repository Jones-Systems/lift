import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import type { Profile } from '../contract';
import { p, Sheet, Txt, useLarge, type LaneTone } from './kit';
import { buildMove, swapsFor, weightWord, type Area, type PacePlan } from './model';
import { Stride, Tap } from './motion';
import { g } from './plan.tokens';

const works: Record<Area, string> = { legs: 'Works your legs', push: 'Works your chest and arms', pull: 'Works your back and arms', middle: 'Works your middle' };
const tints: Record<Area, LaneTone> = { legs: 'sun', push: 'coral', pull: 'sky', middle: 'mint' };

/** Exercises to trade for `id`, or to add when there is no `id`. The same part of the body comes first. */
export function SwapSheet({ plan, id, profile, pick, onClose, note }: {
  plan: PacePlan; id?: string; profile: Profile; pick(next: string): void; onClose(): void; note?: string;
}) {
  const here = plan.moves.find(move => move.id === id);
  const all = swapsFor(plan, id ?? '', profile);
  const same = all.filter(drill => drill.area === here?.area);
  const rest = all.filter(drill => drill.area !== here?.area);
  const groups: [string, typeof all][] = here ? [[works[here.area].replace('Works', 'Also works'), same], ['Something different', rest]] : [['', all]];
  return (
    <Sheet testID="swap-sheet" title={here ? `Swap ${here.name}` : 'Add an exercise'} onClose={onClose}
      detail={note ?? (here ? 'Tap one and it takes over these sets.' : 'It starts with two easy sets. Change them as you like.')}>
      {groups.map(([title, drills]) => !!drills.length && (
        <View key={title} style={s.group}>
          {!!title && <Txt role="strong" header>{title}</Txt>}
          <View style={s.grid}>
            {drills.map((drill, i) => <Drill key={drill.id} id={drill.id} area={drill.area} index={i} profile={profile} pick={pick} swapping={here?.name} known={drills === same} />)}
          </View>
        </View>
      ))}
      {!all.length && <Txt>Everything that suits you is already in this workout.</Txt>}
    </Sheet>
  );
}

function Drill({ id, area, index, profile, pick, swapping, known }: { id: string; known: boolean; area: Area; index: number; profile: Profile; pick(id: string): void; swapping?: string }) {
  const large = useLarge();
  const move = buildMove(id, 2, 8, profile.unit);
  const tint = tints[area];
  return (
    <Stride index={index} from="below" far={22} style={[s.cell, large && s.wide]}>
      <Tap testID={`swap-to-${id}`} label={`${swapping ? `Swap ${swapping} for ${move.name}` : `Add ${move.name}`}. ${works[area]}. ${weightWord(move.kg, profile.unit)}`}
        feel="selection" onPress={() => pick(id)} style={s.drill}>
        <View>
          <Svg width={g.pick.disc} height={g.pick.disc} viewBox="0 0 100 100">
            <Circle cx={50} cy={50} r={50} fill={p.color[`${tint}Bed`]} />
            <Path d="M5 72 A50 50 0 0 0 95 72Z" fill={p.color[tint]} />
          </Svg>
          <View style={StyleSheet.absoluteFill}>
            <PlannedGrip move={move}><PaperFigure movement={move.movement} size={g.pick.figure - p.space.s} decorative style={s.stand} /></PlannedGrip>
          </View>
        </View>
        <Txt role="strong" center>{move.name}</Txt>
        <Txt role="small" color={p.theme.muted} center>{known ? weightWord(move.kg, profile.unit) : works[area]}</Txt>
      </Tap>
    </Stride>
  );
}

const s = StyleSheet.create({
  group: { gap: p.space.s },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: g.pick.least, maxWidth: `${g.pick.half}%` as const },
  wide: { flexBasis: '100%', maxWidth: '100%' },
  drill: { alignItems: 'center', gap: p.space.xxs, paddingVertical: p.space.s },
  stand: { alignItems: 'center' },
});
