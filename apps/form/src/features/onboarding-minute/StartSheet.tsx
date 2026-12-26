// The gentle way in. Names the workout, shows everything in it and what to fetch, and waits. Nothing starts by itself.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { MoveFigure } from './figure/MoveFigure';
import { doseLabel, KIT, onFloor, toolFor, type Answers, type LoadUnit, type Plan } from './model';
import { color, layout, radius, space, stroke, target } from './tokens';
import { MainButton, QuietButton, Rise, Sheet, T, Tap, useLook } from './ui';

/** Only what these moves use, not everything the person owns. */
export function fetchList(plan: Plan, answers: Answers): string {
  const used = KIT.filter((k) => answers.kit.includes(k.id) && plan.moves.some((m) => m.move.needs.includes(k.id)));
  const words = used.map((k) => k.word);
  if (plan.moves.some((m) => m.move.id === 'towel-pull')) words.push('a towel');
  return words.length ? `Have ${words.length < 2 ? words[0] : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`} nearby.` : 'You don’t need to fetch anything.';
}

export function StartSheet({ plan, answers, unit, onClose, onStart, onLater }: { plan: Plan; answers: Answers; unit: LoadUnit; onClose: () => void; onStart: () => void; onLater: () => void }) {
  const look = useLook();
  const [adult, setAdult] = useState(false);
  return (
    <Sheet title={`Workout one: ${plan.name}`} onClose={onClose} testID="minute-start-sheet" footer={(
      <>
        <MainButton label="Start workout" icon="play" disabled={!adult} hint={adult ? undefined : 'Confirm you’re 18 or over first'} onPress={onStart} testID="minute-start" />
        <QuietButton label="Not now, save it for me" onPress={onLater} testID="minute-later-start" />
      </>
    )}>
      <T>{`${plan.moves.length} moves, about ${plan.minutes} minutes. ${fetchList(plan, answers)}`}</T>
      <View style={s.list}>
        {plan.moves.map((p, i) => (
          <Rise key={p.move.id} order={i} from={space.s8} style={s.row}>
            <MoveFigure art={p.move.art} size={layout.sheetArt} playing={false} still={look.still} ground={onFloor(p.move)} tool={toolFor(p.move, answers.kit)} />
            <View style={s.fill}><T role="option">{p.move.name}</T><T role="small" soft>{doseLabel(p, unit)}</T></View>
          </Rise>
        ))}
      </View>
      <Tap testID="minute-adult" accessibilityRole="checkbox" accessibilityState={{ checked: adult }} accessibilityLabel="I’m 18 or over"
        accessibilityHint="Form’s starter plans are written for adults" onPress={() => setAdult((v) => !v)} style={[s.adult, { backgroundColor: look.creamDeep }]}>
        <View style={[s.tick, { borderColor: look.ink }, adult && { backgroundColor: look.ink }]}>{adult ? <Icon name="check" size="inline" color={color.onInk} /> : null}</View>
        <View style={s.fill}><T role="option">I’m 18 or over</T><T role="small" soft>We ask because starter plans are written for adults.</T></View>
      </Tap>
    </Sheet>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  list: { gap: space.s4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  adult: { flexDirection: 'row', alignItems: 'center', gap: space.s14, borderRadius: radius.tile, padding: space.s14, minHeight: target.comfy },
  tick: { width: space.s28, height: space.s28, borderRadius: space.s8, borderWidth: stroke.bold, alignItems: 'center', justifyContent: 'center' },
});
