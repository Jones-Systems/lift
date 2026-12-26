// The gentle way in. Names the workout, shows everything in it and what to fetch, and waits. Nothing starts by itself.
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '../shared/icons';
import { MoveFigure } from './figure/MoveFigure';
import { doseLabel, fetchList, movesText, onFloor, toolFor, warmUp, whoFor, type Answers, type LoadUnit, type Plan } from './model';
import { color, layout, radius, space, stroke, target } from './tokens';
import { MainButton, Pop, QuietButton, Rise, Sheet, T, Tap, useLook } from './ui';

export function StartSheet({ plan, answers, unit, onClose, onStart, onLater }: { plan: Plan; answers: Answers; unit: LoadUnit; onClose: () => void; onStart: () => void; onLater: () => void }) {
  const look = useLook();
  const warm = warmUp(answers);
  // On a small phone only the tick and Start stay put, so the workout itself has room to be read.
  const short = useWindowDimensions().height < layout.shortWindow;
  const notNow = <QuietButton label="Not now, save it for me" onPress={onLater} testID="minute-later-start" />;
  const [adult, setAdult] = useState(false);
  /** How many times Start was pressed before the tick. */
  const [missed, setMissed] = useState(0);
  return (
    <Sheet title={`Workout one: ${plan.name}`} onClose={onClose} testID="minute-start-sheet" footer={(
      <>
        <Pop when={missed}>
          <Tap testID="minute-adult" accessibilityRole="checkbox" accessibilityState={{ checked: adult }} accessibilityLabel="I’m 18 or over"
            accessibilityHint="Form’s starter plans are written for adults" onPress={() => setAdult((v) => !v)} style={[s.adult, { backgroundColor: look.creamDeep, borderColor: missed && !adult ? look.ink : color.clear }]}>
            <View style={[s.tick, { borderColor: look.ink }, adult && { backgroundColor: look.ink }]}>{adult ? <Icon name="check" size="inline" color={color.onInk} /> : null}</View>
            <View style={s.fill}>
              <T role="option">I’m 18 or over</T>
              {short && !missed ? null : <T role="small" soft={!missed || adult} accessibilityLiveRegion="polite">{missed && !adult ? 'Please tick this first, then start.' : 'Starter plans are written for adults.'}</T>}
            </View>
          </Tap>
        </Pop>
        {/* Never a dead button: without the tick it says what is missing. */}
        <MainButton label="Start workout" icon="play" hint={adult ? undefined : 'Confirm you’re 18 or over first'} onPress={() => (adult ? onStart() : setMissed((n) => n + 1))} testID="minute-start" />
        {short ? null : notNow}
      </>
    )}>
      <T>{`A warm-up and ${movesText(plan.moves.length)}, about ${plan.minutes} minutes. ${fetchList(plan, answers)}`}</T>
      <View style={s.list}>
        <View style={s.row}>
          <MoveFigure art={warm.art} size={layout.sheetArt} playing={false} still={look.still} place={answers.place} />
          <View style={s.fill}><T role="option">{warm.name}</T><T role="small" soft>{`${warm.minutes} min · ${warm.how}`}</T></View>
        </View>
        {plan.moves.map((p, i) => (
          <Rise key={p.move.id} order={i} from={space.s8} style={s.row}>
            <MoveFigure who={whoFor(p.move)} art={p.move.art} size={layout.sheetArt} playing={false} still={look.still} ground={onFloor(p.move)} tool={toolFor(p.move, answers.kit)} place={answers.place} />
            <View style={s.fill}><T role="option">{p.move.name}</T><T role="small" soft>{doseLabel(p, unit)}</T></View>
          </Rise>
        ))}
      </View>
      {short ? notNow : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  list: { gap: space.s4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  adult: { flexDirection: 'row', alignItems: 'center', gap: space.s14, borderRadius: radius.tile, borderWidth: stroke.bold, paddingHorizontal: space.s14, paddingVertical: space.s6, minHeight: target.comfy },
  tick: { width: space.s28, height: space.s28, borderRadius: space.s8, borderWidth: stroke.bold, alignItems: 'center', justifyContent: 'center' },
});
