import { StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import type { Profile } from '../contract';
import { p, Sheet, Txt } from './kit';
import { areaNames, buildMove, swapsFor, weightWord, type Area, type PacePlan } from './model';
import { Tap } from './motion';
import { g } from './plan.tokens';
import { Group, Pose } from './planMove';
import { FigureCredit } from './TurnFigure';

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
    : parts.map(area => [works[area], all.filter(drill => drill.area === area)]);
  return (
    <Sheet testID="swap-sheet" title={here ? `Swap ${here.name.toLowerCase()}` : 'Add an exercise'} onClose={onClose}
      detail={note ?? (here ? 'The one you choose takes over its sets. You can undo it.' : 'It starts with two sets. Change them as you like.')}>
      {groups.map(([title, drills]) => !!drills.length && (
        <View key={title} style={s.group}>
          <Txt role="strong" header>{title}</Txt>
          <Group>
            {drills.map(drill => <Drill key={drill.id} id={drill.id} area={drill.area} profile={profile} pick={pick} swapping={here?.name} known={drills !== rest} />)}
          </Group>
        </View>
      ))}
      {!all.length && <Txt>Everything that suits you is already in this workout.</Txt>}
      {all.length > 0 && <FigureCredit />}
    </Sheet>
  );
}

function Drill({ id, area, profile, pick, swapping, known }: { id: string; /** The heading already says what it works. */ known: boolean; area: Area; profile: Profile; pick(id: string): void; swapping?: string }) {
  const move = buildMove(id, 2, 8, profile.unit);
  return (
    <Tap testID={`swap-to-${id}`} label={`${swapping ? `Swap ${swapping} for ${move.name}` : `Add ${move.name}`}. ${works[area]}. ${weightWord(move.kg, profile.unit)}`}
      feel="selection" onPress={() => pick(id)} give={0.985} style={s.drill}>
      <Pose move={move} size={g.pick.thumb} />
      <View style={s.words}>
        <Txt role="strong">{move.name}</Txt>
        <Txt role="detail" color={p.theme.muted}>{known ? weightWord(move.kg, profile.unit) : `${areaNames[area]} · ${weightWord(move.kg, profile.unit)}`}</Txt>
      </View>
      <Icon name={swapping ? 'repeat' : 'plus'} size={p.size.iconS} color={p.theme.accent} />
    </Tap>
  );
}

const s = StyleSheet.create({
  group: { gap: p.space.s, paddingBottom: p.space.s },
  drill: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: g.pick.row, paddingRight: p.space.s },
  words: { flex: 1 },
});
