import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { webChoice } from '../../../../features/shared/webChoice';
import { useStudioFontScale } from '../../../typeScale';
import { countOf, type Ahead } from '../model';
import { Tap } from '../motion';
import { useDawn } from '../state';
import { Button, d, Txt, useGround } from '../ui';
import { dayTitle, monthDay, shortWeekday, weekdayOf } from './days';
import { MoveList, type Edits } from './edits';
import { Fold, Slab, useFold } from './fold';
import { Chevron } from './MoveRow';
import { p } from './tokens';

/** One workout still to come: its day, its name and what is in it. It opens in place to every exercise. */
export function Coming({ ahead, open, press, edits }: { ahead: Ahead; open: boolean; press(): void; edits: Edits }) {
  const { go } = useDawn();
  const ground = useGround();
  // The short day name stays on one line however large the words are.
  const day = p.day * Math.max(1, useStudioFontScale() * 0.8);
  const box = useRef<View>(null);
  const fold = useFold(open, box);
  const { date, plan, moved, slot, key } = ahead;
  const when = dayTitle(date);
  const inside = plan.moves.map(move => move.name).join(', ');
  return (
    <Slab still={open || edits.still}>
      <View ref={box} collapsable={false}>
        <Tap accessibilityLabel={`${when}. ${plan.name}. ${plan.minutes} min, ${countOf(plan.moves.length, 'exercise')}`}
          accessibilityHint={open ? 'Closes this workout' : 'Shows what is in this workout'}
          accessibilityState={{ expanded: open }} {...webChoice('button', { expanded: open })} onPress={() => { haptic('selection'); press(); }} style={s.row}>
          <View style={[s.day, { width: day }]}>
            <Txt role="strong">{shortWeekday(date)}</Txt>
            <Txt role="small" tone="muted">{monthDay(date)}</Txt>
          </View>
          <View style={s.words}>
            <Txt role="strong">{plan.name}</Txt>
            <Txt role="small" tone="muted">{`${plan.minutes} min${moved ? ', moved from today' : ''}. ${inside}`}</Txt>
          </View>
          <Chevron open={open} />
        </Tap>
        <Fold fold={fold}>
          <View style={[s.inside, { backgroundColor: ground.panel }]}>
            <MoveList edits={edits} slot={slot} place={key} />
            <Button kind="soft" label={`Edit ${weekdayOf(date)}’s workout`} onPress={() => go.edit(slot)} />
          </View>
        </Fold>
      </View>
    </Slab>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: d.gap.lg, paddingVertical: d.gap.md },
  day: { width: p.day },
  words: { flex: 1, gap: d.gap.hair },
  inside: { gap: d.gap.lg, padding: d.gap.lg, borderRadius: d.round.lg, marginBottom: d.gap.lg },
});
