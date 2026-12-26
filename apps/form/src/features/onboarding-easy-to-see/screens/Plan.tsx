// The first plan, and why it looks the way it does: a slim strip with the reason, in the person's own words, and then
// the whole workout as figures on rounds of colour that open to show how, how much and what else would do.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Thing } from '../art/Thing';
import { Say, useLook } from '../look';
import { buildPlan, SLOTS, soreWords, type PlanMove, type SlotId } from '../model';
import { Ask, type Explain } from '../parts';
import { BecauseReel } from '../plan/Because';
import { Big, many, TextButton } from '../plan/bits';
import { Move } from '../plan/Move';
import { plan as P } from '../plan/plantokens';
import { Waiting } from '../plan/Waiting';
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

/** Which moves stand two to a row. Main moves have the page's width to themselves, and so does any left without a pair. */
function pairs(moves: readonly PlanMove[], opened: readonly SlotId[], roomy: boolean): readonly boolean[] {
  const half = moves.map(() => false);
  if (roomy) return half;
  for (let i = 0; i < moves.length - 1; i += 1) {
    if (moves[i].focus || moves[i + 1].focus || opened.includes(moves[i].slot) || opened.includes(moves[i + 1].slot)) continue;
    half[i] = true; half[i + 1] = true;
    i += 1;
  }
  return half;
}

export function PlanStep({ a, set, ask, go, view, top, open }: StepProps) {
  const look = useLook();
  const built = buildPlan(a);
  const { moves } = built;
  const [opened, setOpened] = useState<readonly SlotId[]>(open === 'plan-open' && moves[0] ? [moves[0].slot] : []);
  // A move that opens comes up under the header, so its name and figure are in view at once.
  const page = useRef<View>(null);
  const cards = useRef<Partial<Record<SlotId, View | null>>>({});
  const wants = useRef<SlotId | null>(opened[0] ?? null);
  const bring = (slot: SlotId) => {
    if (wants.current !== slot) return;
    wants.current = null;
    cards.current[slot]?.measureInWindow((_x, y) => page.current?.measureInWindow((_px, from) => top?.(y - from - M.tight)));
  };
  // A swapped move comes back under the header too: its new figure is the point.
  useEffect(() => { if (wants.current) bring(wants.current); });
  const name = a.name.trim();
  const sore = soreWords(a.areas) || 'sore area';
  const half = pairs(moves, opened, look.roomy);
  const setOpen = (slot: SlotId, on: boolean) => {
    const next = on ? [...opened, slot] : opened.filter((item) => item !== slot);
    setOpened(next);
    if (on) wants.current = slot;
    view(next.length ? 'plan-open' : null);
  };
  if (!moves.length) return <Waiting sore={sore} ask={ask} onChange={() => go('care')} />;
  return (
    <View ref={page} style={s.page}>
      <View>
        <Big header>{`Here’s ${built.title.charAt(0).toLowerCase()}${built.title.slice(1)}${name ? `, ${name}` : ''}.`}</Big>
        <Say role="lead">{`${built.minutes} minutes, ${many(moves.length, 'moves')}`}</Say>
      </View>
      <BecauseReel reasons={built.because} a={a} />
      <View style={s.moves}>
        {moves.map((move, i) => (
          <View key={move.slot} ref={(card) => { cards.current[move.slot] = card; }} style={half[i] ? s.half : s.whole} onLayout={() => bring(move.slot)}>
            <Move move={move} index={i} tone={TONES[i % TONES.length]} unit={a.unit} half={half[i]} open={opened.includes(move.slot)} onOpen={(on) => setOpen(move.slot, on)}
              onSwap={() => { wants.current = move.slot; set({ swaps: { ...a.swaps, [move.slot]: (a.swaps[move.slot] ?? 0) + 1 } }); }} onSets={(sets) => set({ edits: { ...a.edits, [move.name]: sets } })}
              onSuggested={a.edits[move.name] ? () => set({ edits: Object.fromEntries(Object.entries(a.edits).filter(([key]) => key !== move.name)) }) : undefined} />
          </View>
        ))}
      </View>
      {built.resting.length ? (
        <View style={s.resting} testID="ets-resting">
          <Thing name="cushion" size={look.small ? P.thingSmall : P.spotFigure} />
          <View style={s.fill}>
            <Big k={P.name}>Resting for now</Big>
            <Say role="strong">{list(built.resting.map((slot) => SLOTS[slot].plain))}</Say>
            <Say role="body">{`${built.resting.length > 1 ? 'These lean' : 'This leans'} on your ${sore}. ${built.resting.length > 1 ? 'They’ll' : 'It’ll'} be here once a clinician has checked it.`}</Say>
            <TextButton label="When to get urgent care" align="left" onPress={() => ask(URGENT)} testID="ets-plan-urgent" />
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
  page: { gap: M.gap - M.tight / 2 },
  moves: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: P.cellGap },
  half: { width: P.cellWidth },
  whole: { width: P.wholeWidth },
  resting: { flexDirection: 'row', alignItems: 'flex-start', gap: M.gap },
});
