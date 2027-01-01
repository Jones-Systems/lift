// One line from the gentlest step to the hardest. Between two steps it says what changes and when to take it, in both directions.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Txt } from '../features/shared/ui';
import type { LibraryHost, MovementItem } from './contract';
import { movementById } from './data/movements';
import { difference } from './data/muscles';
import { alone, pathOf } from './data/paths';
import { Moving } from './figure/Moving';
import { k, space } from './library.tokens';
import { useLook } from './look';
import { AreaShape, LevelTag, Tap } from './parts';

/** "Easiest", "Easier", "This one", "Harder", "Hardest". */
export const stepName = (at: number, here: number, last: number) =>
  at === here ? 'This one' : at < here ? at === 0 && here > 1 ? 'Easiest' : 'Easier' : at === last && last - here > 1 ? 'Hardest' : 'Harder';

export function PathLine({ item, host }: { item: MovementItem; host: LibraryHost }) {
  const look = useLook(), full = pathOf(item.id).map(id => movementById[id]);
  // Someone with movement limits is not led toward an Extreme step.
  const steps = full.filter(step => step === item || !host.keep.limits || step.level < 4), here = steps.indexOf(item), last = steps.length - 1;
  if (steps.length < 2) {
    const own = alone[item.id];
    return <View style={s.alone}>
      <Txt role="body" style={{ color: look.soft }}>No other movement here is a true easier or harder step for this one. Change the movement itself:</Txt>
      {own ? <><Say head="To make it easier" text={own.easier} /><Say head="To make it harder" text={own.harder} /></> : null}
    </View>;
  }
  return <View testID="path">
    {steps.map((step, i) => { const now = i === here, near = i === here - 1 ? item.easier : i === here + 1 ? item.harder : undefined, name = stepName(i, here, last), muscles = near ? difference(item, step) : ''; return (
      <View key={step.id} style={s.step}>
        <View style={s.rail}>
          <View style={[s.line, { backgroundColor: i ? look.line : look.page }, s.short]} />
          <View style={[s.dot, { borderColor: look.ink, backgroundColor: now ? look.ink : look.page }]} />
          <View style={[s.line, s.rest, { backgroundColor: i < last ? look.line : look.page }]} />
        </View>
        <Tap label={`${name}: ${step.name}`} selected={now} onPress={() => { if (!now) host.openMovement(step.id); }} testID={`step-${step.id}`} style={[s.card, now && { backgroundColor: look.quiet }]}>
          <View style={s.top}>
            <View style={s.art}><AreaShape area={step.family} size={k.stepArt} style={s.behind} /><Moving id={step.id} size={k.stepArt} playing={!host.calm && host.showing !== false} /></View>
            <View style={s.fill}>
              <Txt role="caption" style={{ color: now ? look.ink : look.soft }}>{name}</Txt>
              <Txt role="bodyStrong" style={{ color: now ? look.ink : look.action }}>{step.name}</Txt>
              <LevelTag level={step.level} />
            </View>
          </View>
          {near ? <View style={s.says}>
            <Say head="What changes" text={near.how} />
            <Say head={i < here ? 'Go back to it if' : 'Move up when'} text={near.when} />
            {muscles ? <Say head="Muscles" text={muscles} /> : null}
          </View> : null}
        </Tap>
      </View>); })}
    {here === last ? <Txt role="meta" style={{ color: look.soft }} testID="path-top">{full.length > steps.length ? 'The harder step is Extreme, and you asked to leave those out.' : 'This is the hardest step this library has for it.'}</Txt> : null}
    {here === 0 ? <Txt role="meta" style={{ color: look.soft }}>This is the easiest step this library has for it.</Txt> : null}
  </View>;
}
function Say({ head, text }: { head: string; text: string }) {
  const look = useLook();
  return <Txt role="meta" style={{ color: look.ink }}><Txt role="caption" style={{ color: look.soft }}>{`${head}: `}</Txt>{text}</Txt>;
}

const s = StyleSheet.create({
  alone: { gap: space.s8 }, step: { flexDirection: 'row', gap: space.s12 }, rail: { width: k.dot, alignItems: 'center' }, line: { width: k.lineWide }, short: { height: k.stepArt / 2 }, rest: { flex: 1 }, dot: { width: k.dot, height: k.dot, borderRadius: k.dot, borderWidth: k.stroke },
  card: { flex: 1, borderRadius: k.field, paddingHorizontal: space.s8, paddingVertical: space.s8, marginBottom: space.s8, gap: space.s4 }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, art: { width: k.stepArt, height: k.stepArt, alignItems: 'center', justifyContent: 'center' }, behind: { position: 'absolute' }, fill: { flex: 1, gap: space.s2 }, says: { gap: space.s4, paddingTop: space.s4 },
});
