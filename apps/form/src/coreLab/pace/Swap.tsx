import { StyleSheet, View } from 'react-native';
import type { Profile } from '../contract';
import { p, Sheet, Txt, useLarge } from './kit';
import { areaNames, buildMove, swapsFor, weightWord, type Area, type PacePlan } from './model';
import { Stride, Tap } from './motion';
import { g } from './plan.tokens';
import { Pose } from './planMove';

const works: Record<Area, string> = { legs: 'Works your legs', push: 'Works your arms and chest', pull: 'Works your back and arms', middle: 'Works your core' };

/** Exercises to trade for `id`, or to add when there is no `id`. The same part of the body comes first. */
export function SwapSheet({ plan, id, profile, pick, onClose, note }: {
  plan: PacePlan; id?: string; profile: Profile; pick(next: string): void; onClose(): void; note?: string;
}) {
  const here = plan.moves.find(move => move.id === id);
  const all = swapsFor(plan, id ?? '', profile);
  const same = all.filter(drill => drill.area === here?.area);
  const rest = all.filter(drill => drill.area !== here?.area);
  const parts = Object.keys(areaNames) as Area[];
  const groups: [string, typeof all][] = here ? [[works[here.area].replace('Works', 'Also works'), same], ['Something different', rest]]
    : parts.map(area => [areaNames[area], all.filter(drill => drill.area === area)]);
  return (
    <Sheet testID="swap-sheet" title={here ? `Swap ${here.name}` : 'Add an exercise'} onClose={onClose}
      detail={note ?? (here ? 'Tap one and it takes over these sets.' : 'It starts with two easy sets. Change them as you like.')}>
      {groups.map(([title, drills]) => !!drills.length && (
        <View key={title} style={s.group}>
          <Txt role="strong" header>{title}</Txt>
          <View style={s.grid}>
            {drills.map((drill, i) => <Drill key={drill.id} id={drill.id} area={drill.area} index={i} profile={profile} pick={pick} swapping={here?.name} known={drills !== rest} />)}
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
  return (
    <Stride index={index} from="below" far={16} style={[s.cell, large && s.wide]}>
      <Tap testID={`swap-to-${id}`} label={`${swapping ? `Swap ${swapping} for ${move.name}` : `Add ${move.name}`}. ${works[area]}. ${weightWord(move.kg, profile.unit)}`}
        feel="selection" onPress={() => pick(id)} style={[s.drill, large && s.line]}>
        {/* An exercise takes its own colour when it joins the workout. Here they all wait on the same quiet disc. */}
        <View style={s.disc}><Pose move={move} size={g.pick.figure} /></View>
        <View style={large && s.words}>
          <Txt role={large ? 'strong' : 'detail'} center={!large} style={s.name}>{move.name}</Txt>
          <Txt role="small" color={p.theme.muted} center={!large}>{known ? weightWord(move.kg, profile.unit) : areaNames[area]}</Txt>
        </View>
      </Tap>
    </Stride>
  );
}

const s = StyleSheet.create({
  group: { gap: p.space.s },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: g.pick.least, maxWidth: `${g.pick.share}%` as const },
  wide: { flexBasis: '100%', maxWidth: '100%' },
  drill: { alignItems: 'center', gap: p.space.xs, paddingVertical: p.space.xs },
  line: { flexDirection: 'row', gap: p.space.m },
  words: { flex: 1 },
  name: { fontFamily: p.theme.bold },
  disc: { width: g.pick.disc, height: g.pick.disc, borderRadius: g.pick.disc / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: p.theme.soft },
});
