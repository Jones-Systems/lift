// The gentle way in. Names the workout, shows everything in it and what to fetch, and waits. Nothing starts by itself.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { MoveFigure } from './figure/MoveFigure';
import { doseLabel, fetchList, onFloor, toolFor, warmUp, type Answers, type LoadUnit, type Plan } from './model';
import { color, layout, radius, space, stroke, target } from './tokens';
import { MainButton, QuietButton, Rise, Sheet, T, Tap, useLook } from './ui';

export function StartSheet({ plan, answers, unit, onClose, onStart, onLater }: { plan: Plan; answers: Answers; unit: LoadUnit; onClose: () => void; onStart: () => void; onLater: () => void }) {
  const look = useLook();
  const warm = warmUp(answers);
  const out = answers.place === 'out';
  const [adult, setAdult] = useState(false);
  return (
    <Sheet title={`Workout one: ${plan.name}`} onClose={onClose} testID="minute-start-sheet" footer={(
      <>
        <MainButton label="Start workout" icon="play" disabled={!adult} hint={adult ? undefined : 'Confirm you’re 18 or over first'} onPress={onStart} testID="minute-start" />
        <QuietButton label="Not now, save it for me" onPress={onLater} testID="minute-later-start" />
      </>
    )}>
      <T>{`A warm-up and ${plan.moves.length} moves, about ${plan.minutes} minutes. ${fetchList(plan, answers)}`}</T>
      <View style={s.list}>
        <View style={s.row}>
          <MoveFigure art={warm.art} size={layout.sheetArt} playing={false} still={look.still} outdoors={out} />
          <View style={s.fill}><T role="option">{warm.name}</T><T role="small" soft>{`${warm.minutes} min · ${warm.how}`}</T></View>
        </View>
        {plan.moves.map((p, i) => (
          <Rise key={p.move.id} order={i} from={space.s8} style={s.row}>
            <MoveFigure art={p.move.art} size={layout.sheetArt} playing={false} still={look.still} ground={onFloor(p.move)} tool={toolFor(p.move, answers.kit)} outdoors={out} />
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
