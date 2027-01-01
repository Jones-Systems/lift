// One line from the gentlest step to the hardest. Between two steps it says what changes and when to take it, in both directions.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Txt } from '../features/shared/ui';
import type { LibraryHost, MovementItem } from './contract';
import { movementById } from './data/movements';
import { difference } from './data/muscles';
import { alone, pathOf } from './data/paths';
import { Moving } from './figure/Moving';
import { saidLine } from './find';
import { k, space } from './library.tokens';
import { useLook } from './look';
import { AreaShape, LevelTag, Tap } from './parts';

/** "Easiest", "Easier", "This one", "Harder", "Hardest". Counts every step, so leaving one out never makes another "hardest". */
const stepName = (at: number, here: number, last: number) =>
  at === here ? 'This one' : at < here ? at === 0 && here > 1 ? 'Easiest' : 'Easier' : at === last && last - here > 1 ? 'Hardest' : 'Harder';

export function PathLine({ item, host }: { item: MovementItem; host: LibraryHost }) {
  const look = useLook(), full = pathOf(item.id).map(id => movementById[id]);
  // Nobody is led toward a step that is not for them now, and someone with movement limits not toward an Extreme one.
  const never = (step: MovementItem) => !!host.said?.(step.id)?.never, extreme = (step: MovementItem) => host.keep.limits && step.level === 4;
  const steps = full.filter(step => step === item || !(never(step) || extreme(step))), here = steps.indexOf(item), last = steps.length - 1;
  const easierOut = full.slice(0, full.indexOf(item)).some(step => !steps.includes(step)), harder = full.slice(full.indexOf(item) + 1), harderOut = harder.filter(step => !steps.includes(step));
  const said = [easierOut || harderOut.some(never) ? 'Some steps are left out for now, because of what you said is hard or sore.' : '', harderOut.some(step => extreme(step) && !never(step)) ? 'The hardest step is Extreme, and you asked to leave those out.' : ''].filter(Boolean).join(' ');
  if (full.length < 2) {
    const own = alone[item.id];
    return <View style={s.alone}>
      <Txt role="body" style={{ color: look.soft }}>No other movement here is a true easier or harder step for this one. Change the movement itself:</Txt>
      {own ? <><Say head="To make it easier" text={own.easier} /><Say head="To make it harder" text={own.harder} /></> : null}
    </View>;
  }
  return <View testID="path">
    {steps.map((step, i) => { const now = i === here, near = step.id === item.easier?.id ? item.easier : step.id === item.harder?.id ? item.harder : undefined, name = stepName(full.indexOf(step), full.indexOf(item), full.length - 1), note = saidLine(host.said?.(step.id)), muscles = near ? difference(item, step) : ''; return (
      <View key={step.id} style={s.step}>
        <View style={s.rail}>
          <View style={[s.line, { backgroundColor: i ? look.line : look.page }, s.short]} />
          <View style={[s.dot, { borderColor: look.ink, backgroundColor: now ? look.ink : look.page }]} />
          <View style={[s.line, s.rest, { backgroundColor: i < last ? look.line : look.page }]} />
        </View>
        <Tap label={`${name}: ${step.name}${note ? `. ${note}` : ''}`} selected={now} onPress={() => { if (!now) host.openMovement(step.id); }} testID={`step-${step.id}`} style={[s.card, now && { backgroundColor: look.quiet }]}>
          <View style={s.top}>
            <View style={s.art}><AreaShape area={step.family} size={k.stepArt} style={s.behind} /><Moving id={step.id} size={k.stepArt} playing={!host.calm && host.showing !== false} /></View>
            <View style={s.fill}>
              <Txt role="caption" style={{ color: now ? look.ink : look.soft }}>{name}</Txt>
              <Txt role="bodyStrong" style={{ color: now ? look.ink : look.action }}>{step.name}</Txt>
              <LevelTag level={step.level} />
              {note ? <Txt role="caption" style={{ color: look.ink }}>{note}</Txt> : null}
            </View>
          </View>
          {near ? <View style={s.says}>
            <Say head="What changes" text={near.how} />
            <Say head={i < here ? 'Go back to it if' : 'Move up when'} text={near.when} />
            {muscles ? <Say head="Muscles" text={muscles} /> : null}
          </View> : null}
        </Tap>
      </View>); })}
    {said ? <Txt role="meta" style={{ color: look.soft }} testID="steps-out">{said}</Txt> : null}
    {!harder.length ? <Txt role="meta" style={{ color: look.soft }} testID="path-top">This is the hardest step this library has for it.</Txt> : null}
    {item === full[0] ? <Txt role="meta" style={{ color: look.soft }}>This is the easiest step this library has for it.</Txt> : null}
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
