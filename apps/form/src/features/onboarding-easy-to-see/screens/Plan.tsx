// The first plan, and why it looks the way it does. The reason comes first, in the person's own words; the moves follow
// as figures on rounds of colour that open to show how, how much and what else would do.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Thing } from '../art/Thing';
import { Say, useLook } from '../look';
import { areasPhrase, buildPlan, SLOTS, type SlotId } from '../model';
import { Ask, type Explain } from '../parts';
import { BecauseReel } from '../plan/Because';
import { Big, TextButton } from '../plan/bits';
import { Move } from '../plan/Move';
import { plan as P } from '../plan/plantokens';
import { measure as M, type PageTone } from '../tokens';
import type { StepProps } from '../types';
import { URGENT } from '../urgent';

const TONES: readonly PageTone[] = ['mint', 'sun', 'sky', 'peach', 'sage', 'butter'];

const WHY: Explain = {
  title: 'Why these moves?',
  body: [
    'Each one is a movement you already use: standing up, pushing, pulling, bending, staying steady and carrying.',
    'We put the one that matches your reason first, while you are fresh, and go gently wherever you asked us to.',
    'CDC describes a general adult target of 150 minutes of moderate activity weekly and muscle-strengthening activity on at least two days.',
  ],
  after: 'General information, not medical advice.',
  source: { text: 'CDC, Adult Activity: An Overview', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html' },
};

export function PlanStep({ a, set, ask, view, open }: StepProps) {
  const look = useLook();
  const built = buildPlan(a);
  const { moves } = built;
  const [opened, setOpened] = useState<readonly SlotId[]>(open === 'plan-open' && moves[0] ? [moves[0].slot] : []);
  const name = a.name.trim();
  const phrase = areasPhrase(a.areas);
  const sore = phrase === 'other area' || !phrase ? 'sore area' : phrase;
  const setOpen = (slot: SlotId, on: boolean) => {
    const next = on ? [...opened, slot] : opened.filter((item) => item !== slot);
    setOpened(next);
    view(next.length ? 'plan-open' : null);
  };
  return (
    <View style={s.page}>
      <View style={s.head}>
        <Big header>{`Here’s ${built.title.charAt(0).toLowerCase()}${built.title.slice(1)}${name ? `, ${name}` : ''}.`}</Big>
        <Say role="lead">{`${built.minutes} minutes, ${moves.length} ${moves.length === 1 ? 'move' : 'moves'}`}</Say>
      </View>
      <BecauseReel reasons={built.because} a={a} />
      <View style={s.moves}>
        {moves.map((move, i) => (
          <Move key={move.slot} move={move} index={i} tone={TONES[i % TONES.length]} unit={a.unit} open={opened.includes(move.slot)} onOpen={(on) => setOpen(move.slot, on)}
            onSwap={() => set({ swaps: { ...a.swaps, [move.slot]: (a.swaps[move.slot] ?? 0) + 1 } })} onSets={(sets) => set({ edits: { ...a.edits, [move.name]: sets } })} />
        ))}
      </View>
      {built.resting.length ? (
        <View style={s.resting} testID="ets-resting">
          <Thing name="cushion" size={look.small ? P.thingSmall : P.spotFigure} />
          <View style={s.fill}>
            <Big k={P.name}>Resting for now</Big>
            <Say role="strong">{list(built.resting.map((slot) => SLOTS[slot].plain))}</Say>
            <Say role="body">{`These lean on your ${sore}. They’ll be here once a clinician has checked it.`}</Say>
            <TextButton label="When to get help now" align="left" onPress={() => ask(URGENT)} testID="ets-plan-urgent" />
          </View>
        </View>
      ) : null}
      {moves.some((move) => move.sets.some((item) => item.kg !== null)) ? <Say role="body">The weights are first guesses. Change any of them, now or later.</Say> : null}
      <Ask label="Why these moves?" onPress={() => ask(WHY)} testID="ets-why-moves" />
    </View>
  );
}

function list(items: readonly string[]): string {
  const words = items.map((item, i) => (i ? item.toLowerCase() : item));
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { gap: M.gap },
  head: { gap: M.tight / 4 },
  moves: { gap: P.rowGap, paddingTop: M.tight },
  resting: { flexDirection: 'row', alignItems: 'flex-start', gap: M.gap },
});
