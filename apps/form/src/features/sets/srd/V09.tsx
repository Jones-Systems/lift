// 9. Clinical. Tap a number in the plan and read why it is that number. The numbers in the text are yours and can be changed:
// the sentences, and what the plan would do, change with them. It counts only when you say so.
// From explorable explanations: a text you understand by moving its numbers.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { amount, piece, planMove, TODAY, type MoveId, type PlanMove, type VersionProps } from './model';
import { BOLD, k, sp } from './tokens';
import { Arrive, Ask, Button, Offline, Page, Round, Sample, T, Tap, Title, Undo, useLook, useRoom, Words } from './ui';

type Key = 'weight' | 'reps' | 'spare' | 'aim';
type Numbers = Record<Key, number>;
/** What was logged last time. The calf raise is new and has nothing yet. */
const LAST: Record<MoveId, Numbers | null> = {
  squat: { weight: 85, reps: 8, spare: 4, aim: 2 }, hinge: { weight: 65, reps: 10, spare: 2, aim: 2 }, row: { weight: 55, reps: 10, spare: 0, aim: 2 }, calf: null,
};
const EXAMPLE: Numbers = { weight: 20, reps: 12, spare: 3, aim: 2 }, STEP = 5;
const LIMITS: Record<Key, readonly [number, number, number]> = { weight: [5, 300, 5], reps: [1, 20, 1], spare: [0, 10, 1], aim: [0, 5, 1] };
const NAMES: Record<Key, string> = { weight: 'Weight', reps: 'Reps', spare: 'Left in the tank', aim: 'Left, as planned' };
/** One step at a time, up or down. The plan never jumps further, whatever the number. */
export function nextWeight(n: Numbers): number { const room = n.spare - n.aim; return n.weight + (room >= 2 ? STEP : room <= -2 ? -STEP : 0); }
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

type Start = { move?: MoveId; numbers?: Partial<Numbers>; on?: Key; used?: boolean; offline?: boolean; hidden?: boolean };
const STARTS: Record<string, Start> = {
  why: { move: 'squat' }, changed: { move: 'squat', numbers: { spare: 2 }, on: 'spare' }, used: { used: true }, 'too-far': { move: 'squat', numbers: { spare: 9 }, on: 'spare' }, empty: { move: 'calf' }, later: { numbers: { spare: 3 }, used: false }, offline: { move: 'squat', offline: true }, 'not-for-me': { hidden: true },
};

export function V09({ initial = '', onScreen }: VersionProps) {
  const start: Start = STARTS[initial] ?? {}, [move, setMove] = useState<MoveId | null>(start.move ?? null), [tried, setTried] = useState<Partial<Record<MoveId, Numbers>>>(start.numbers ? { squat: { ...LAST.squat!, ...start.numbers } } : {}), [plan, setPlan] = useState<Partial<Record<MoveId, number>>>(start.used ? { squat: 90 } : {}), [quiet, setQuiet] = useState(!!start.hidden), { color } = useLook();
  useEffect(() => onScreen?.(move ? `why ${move}` : 'plan'), [move, onScreen]);
  if (move) return <Why key={move} move={planMove(move)} mine={LAST[move]} now={tried[move] ?? LAST[move] ?? EXAMPLE} on={start.on ?? null} offline={!!start.offline} planned={plan[move]} onNow={(n) => setTried((t) => ({ ...t, [move]: n }))} onUse={(w) => setPlan((p) => ({ ...p, [move]: w }))} onUndo={() => setPlan((p) => ({ ...p, [move]: undefined }))} onBack={() => setMove(null)} />;
  return (
    <Page testID="srd-v9" tab="plan">
      <T as="note" c="soft">Next Wednesday</T><Title>Legs and back</Title>
      <T as="body" c="soft" style={s.small}>{quiet ? 'Numbers without explanations.' : 'Tap a weight to see why it is that weight.'}</T>
      <View style={s.list}>
        {TODAY.map((m) => {
          const last = LAST[m.id], used = plan[m.id], left = tried[m.id];
          return (
            <View key={m.id} style={s.item}>
              <View style={s.move}>
                <View style={s.name}><T as="head">{m.name}</T><T as="body" c="soft" style={s.tabular}>{`${amount(m)}${last ? ` · last time ${last.spare} left` : ' · new'}`}</T></View>
                <Tap onPress={() => setMove(m.id)} disabled={quiet} fill={used ? 'tint' : 'clear'} style={[s.weight, s.solid]} testID={`srd-why-${m.id}`} label={`${used ?? m.weight} pounds. Why this weight?`}><T as="number" c={quiet ? 'ink' : 'accent'} style={[s.tabular, !quiet && s.underlined]}>{String(used ?? m.weight)}</T><T as="note" c="soft">{m.each ? 'lb each' : 'lb'}</T></Tap>
              </View>
              {used ? <Undo onUndo={() => setPlan((p) => ({ ...p, [m.id]: undefined }))}>{`Was ${m.weight} lb`}</Undo> : left && !quiet ? <Words onPress={() => setMove(m.id)} testID="srd-go-on" style={s.flush}>{`Go on where you were, with ${left.spare} left`}</Words> : null}
            </View>
          );
        })}
      </View>
      <View style={[s.about, { backgroundColor: color.quiet }]}>
        <T as="body">{quiet ? 'Explanations are off for this plan.' : 'Four or more left moves a weight up one step. None left moves it down one.'}</T>
        <Words onPress={() => setQuiet((q) => !q)} testID="srd-hide" style={s.flush}>{quiet ? 'Turn them on again' : 'I don’t need explanations'}</Words>
      </View>
    </Page>
  );
}

type WhyProps = { move: PlanMove; mine: Numbers | null; now: Numbers; on: Key | null; offline: boolean; planned?: number; onNow: (n: Numbers) => void; onUse: (weight: number) => void; onUndo: () => void; onBack: () => void };
function Why({ move, mine, now, on: first, offline, planned, onNow, onUse, onUndo, onBack }: WhyProps) {
  const [on, setOn] = useState<Key | null>(first), [asking, setAsking] = useState(false), room = useRoom(), { color } = useLook(), next = nextWeight(now), way = next - now.weight, own = mine ?? EXAMPLE, moved = (Object.keys(own) as Key[]).some((x) => own[x] !== now[x]), unit = move.each ? ' lb each' : ' lb';
  const step = (key: Key, by: 1 | -1) => { const [least, most, size] = LIMITS[key]; onNow({ ...now, [key]: Math.min(most, Math.max(least, now[key] + by * size)) }); };
  const n = (key: Key, words: string) => <T inside c="accent" onPress={() => setOn(on === key ? null : key)} accessibilityRole="button" accessibilityLabel={`${words}, change it`} testID={`srd-number-${key}`} style={[s.number, { backgroundColor: on === key ? color.tint : color.clear, textDecorationColor: color.accent }]}>{words}</T>;
  const because = way > 0 ? 'That is room to spare, so the next weight is one step up.' : way < 0 ? 'That was too much, so the next weight is one step down.' : 'That is close enough, so the weight stays.';
  return (
    <Page onBack={onBack} back="Plan" testID="srd-v9-why" right={moved ? <Words icon="rotate-ccw" onPress={() => onNow(own)} testID="srd-reset">{mine ? 'My numbers' : 'Start over'}</Words> : undefined}
      foot={<View style={[s.control, room.large && s.column]}>
        {on ? <Arrive key={on} style={[s.stepper, { backgroundColor: color.quiet }]}><Round icon="minus" label={`Less: ${NAMES[on]}`} onPress={() => step(on, -1)} fill="clear" testID="srd-less" /><View style={s.value}><T as="number" style={s.tabular}>{String(now[on])}</T><T as="note" c="soft">{NAMES[on]}</T></View><Round icon="plus" label={`More: ${NAMES[on]}`} onPress={() => step(on, 1)} fill="clear" testID="srd-more" /></Arrive>
          : <View style={s.hint}><T as="body" c="soft" style={s.centre}>Tap an underlined number to change it</T></View>}
      </View>}>
      <T as="note" c="soft">{move.name}</T>
      <View style={s.result} accessible accessibilityLiveRegion="polite" accessibilityLabel={`Next time ${next}${unit}, ${way > 0 ? 'one step up' : way < 0 ? 'one step down' : 'the same'}`}>
        {[-STEP, 0, STEP].map((d) => { const here = d === way; return <View key={d} style={[s.rung, { backgroundColor: here ? color.tint : color.clear }]}><T as={here ? 'number' : 'head'} c={here ? 'accent' : 'faint'} style={s.tabular}>{String(now.weight + d)}</T><T as="note" c={here ? 'ink' : 'faint'} style={s.centre}>{here ? 'next time' : d < 0 ? 'step down' : d > 0 ? 'step up' : 'the same'}</T></View>; })}
      </View>
      {mine ? null : <T as="body" c="soft" style={s.small}>You haven’t logged this one yet, so these are example numbers. Yours replace them after the first set.</T>}
      {offline ? <View style={s.small}><Offline>Offline. This works without a connection.</Offline></View> : null}
      <View style={s.text}>
        <T as="lead">{mine ? 'Last time you lifted ' : 'Say you lift '}{n('weight', `${now.weight}${unit}`)} for {n('reps', plural(now.reps, 'rep'))} and {mine ? 'had' : 'have'} {n('spare', plural(now.spare, 'good rep'))} left. The plan asks for {n('aim', String(now.aim))}. {because}</T>
        <T as="read">{now.spare - now.aim >= 6 ? `With ${now.spare} left the weight was far too light. The plan still goes up only one step, and asks again after the next set.` : now.spare === 0 ? 'None left means there was no room for a rep that goes wrong. A lighter weight done well is worth more.' : `Two or more away from the plan moves the weight. One away doesn’t, because a guess can easily be off by one.`}</T>
        <T as="read">{`The step is ${STEP} lb, ${move.each ? 'one size up in most sets of dumbbells' : 'the smallest change on a bar with ordinary plates'}. ${piece('weight').full[0].split('. ')[1]}.`}</T>
      </View>
      <Sample topic="Choosing weights" />
      <View style={s.end}>
        {planned ? <Undo onUndo={onUndo}>{`Next Wednesday: ${planned}${unit}, was ${move.weight}`}</Undo> : mine && next !== move.weight ? <Button onPress={() => onUse(next)} testID="srd-use">{`Use ${next}${unit} next Wednesday`}</Button> : <T as="body" c="soft">{mine ? `Next Wednesday already has ${move.weight}${unit}. Nothing to change.` : 'Nothing changes until you have logged a set.'}</T>}
        {asking ? <Ask first={['How do I know when to stop?', 'What if it hurts?']} offline={offline} /> : <Words onPress={() => setAsking(true)} testID="srd-ask-open" style={s.flush}>Ask about it</Words>}
      </View>
    </Page>
  );
}
const s = StyleSheet.create({
  underlined: { textDecorationLine: 'underline', textDecorationStyle: 'dotted' },
  small: { marginTop: sp[6] }, flush: { marginLeft: -sp[12] }, tabular: { fontVariant: ['tabular-nums'] }, solid: { opacity: sp[1] }, list: { marginTop: sp[20], gap: sp[14] }, item: { gap: sp[6] }, move: { flexDirection: 'row', alignItems: 'center', gap: sp[12] }, name: { flex: 1 }, weight: { minWidth: sp[80], alignItems: 'flex-end', paddingVertical: sp[6], paddingHorizontal: sp[10], marginRight: -sp[10] },
  about: { marginTop: sp[28], borderRadius: k.radius, paddingHorizontal: sp[16], paddingTop: sp[14], paddingBottom: sp[4] },
  result: { flexDirection: 'row', alignItems: 'stretch', marginTop: sp[4], marginHorizontal: -sp[6] }, rung: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', borderRadius: k.radius, paddingVertical: sp[10] },
  text: { gap: sp[14], marginTop: sp[16], marginBottom: sp[12] }, number: { textDecorationLine: 'underline', textDecorationStyle: 'dotted', fontFamily: BOLD }, end: { marginTop: sp[16], gap: sp[8] },
  control: { minHeight: k.stepper }, column: { minHeight: k.stepper }, stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: k.radius, minHeight: k.stepper }, value: { flex: 1, alignItems: 'center' }, hint: { minHeight: k.stepper, justifyContent: 'center' }, centre: { textAlign: 'center' },
});
