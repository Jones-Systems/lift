import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import type { Entry, Move, Profile } from '../../../contract';
import { countOf, loadText, setLabel } from '../model';
import { Rise } from '../motion';
import { Txt, useGround, useLarge } from '../ui';
import { setsOf, type SetState } from './change';
import { d, w } from './tokens';

/** One exercise's sets, side by side: what was lifted, the one waiting now, and what comes after. */
export function SetTiles({ move, entries, unit, draft }: {
  move: Move; entries: readonly Entry[]; unit: Profile['unit'];
  /** The numbers in hand. They mark one set as now when they are for this exercise. */
  draft?: Entry;
}) {
  const large = useLarge();
  const sets = setsOf(move, entries, draft);
  const list = useRef<ScrollView>(null);
  const sideways = sets.length > 3 || large;
  const at = sets.filter(set => set.state === 'done').length;
  useEffect(() => { if (sideways) list.current?.scrollTo({ x: Math.max(0, at - 1) * (w.tile.width + d.gap.sm), animated: false }); }, [at, sideways]);
  const tiles = sets.map((set, i) => (
    <Rise key={i} index={i} from="side" style={sideways ? { minWidth: w.tile.width } : s.fill}>
      <Tile index={i} state={set.state} label={setLabel(set, unit)} numbers={brief(set, unit)} />
    </Rise>
  ));
  if (!sideways) return <View style={s.row}>{tiles}</View>;
  return <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} style={s.scroll} contentContainerStyle={s.row}>{tiles}</ScrollView>;
}

/** `8 × 15 lb`, or `8 reps` when there is no weight. The spoken label always says bodyweight. */
export const brief = ({ reps, kg }: Pick<Entry, 'reps' | 'kg'>, unit: Profile['unit']) => kg ? `${reps} × ${loadText(kg, unit)}` : countOf(reps, 'rep');

function Tile({ index, state, numbers, label }: { index: number; state: SetState; numbers: string; label: string }) {
  const ground = useGround();
  const now = state === 'now';
  const tone = state === 'next' ? 'muted' : 'ink';
  return (
    <View accessible accessibilityLabel={`Set ${index + 1}, ${state === 'done' ? 'done' : now ? 'now' : 'to come'}, ${label}`}
      style={[s.tile, { backgroundColor: now ? ground.panelOn : ground.panel }]}>
      <View style={s.head}>
        <Txt role="small" tone={tone}>{`Set ${index + 1}`}</Txt>
        {state === 'done' && <Icon name="check" size={16} color={ground.accent} />}
      </View>
      <Txt role={state === 'next' ? 'body' : 'strong'} tone={tone}>{numbers}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: d.gap.xs },
  fill: { flex: 1 },
  tile: { borderRadius: d.round.md, minHeight: w.tile.height, justifyContent: 'center', paddingHorizontal: d.gap.md, paddingVertical: d.gap.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
});
