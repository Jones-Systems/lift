// The first workout. It opens with what changed because of someone's own answers, then every move with its sets, each of
// which opens to the person doing it, what to do, and a way to swap it.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { turnOf } from '../../../whole/core/facts';
import { Either } from '../controls/Switch';
import { PLACES, type Place } from '../gear';
import { Say, useLook } from '../look';
import { buildPlan, DAY_KEYS, DAY_NAMES, listed, loadLabel, setsLabel, soreWords, type Answers, type Change, type PlanMove } from '../model';
import { Glyph, Panel, Push, Question, RoundButton, TextButton } from '../parts';
import { Person } from '../Person';
import { partNames, questionOf } from '../questions';
import { M, person as P, sets as S } from '../tokens';
import type { StepProps } from '../types';
import { URGENT } from '../urgent';

const LIMIT = { times: [1, 30, 1], seconds: [10, 120, 5] } as const;

export function PlanStep({ a, set, ask, go, open, view }: StepProps) {
  const { c } = useLook();
  const [place, setPlace] = useState<Place>(a.places[0] ?? 'home');
  const plan = buildPlan(a, place);
  const [opened, setOpened] = useState<string | null>(open === 'plan-open' ? plan.moves[1]?.name ?? null : null);
  const toggle = (name: string) => { const next = opened === name ? null : name; setOpened(next); view(next ? 'plan-open' : null); };
  if (!plan.moves.length) return <Waiting sore={soreWords(a.areas)} ask={ask} onChange={() => go('care-check')} title={a.name.trim() ? `${a.name.trim()}, let’s wait until you’ve been seen.` : 'Let’s wait until you’ve been seen.'} />;
  return (
    <View style={s.page}>
      <Question title={questionOf('plan', a)}>{`About ${plan.minutes} minutes, ${plan.moves.length} ${plan.moves.length === 1 ? 'move' : 'moves'}. Change anything you like.`}</Question>
      {a.places.length > 1 ? <Either label="Where" testID="ets-plan-place" value={place} options={PLACES.filter((item) => a.places.includes(item.id)).map((item) => ({ id: item.id, label: item.title }))} onChange={(next) => { setPlace(next); setOpened(null); }} /> : null}
      {a.places.length > 1 ? <Say testID="ets-turns">{turnWords(a)}</Say> : null}
      {plan.changes.length ? (
        <View style={s.group} testID="ets-changes">
          <Say role="head" accessibilityRole="header">Changed to suit you</Say>
          {plan.changes.map((change) => <Changed key={change.slot} change={change} />)}
        </View>
      ) : null}
      {plan.resting.length ? <Panel tone="care" testID="ets-resting"><Say role="strong" color={c.onCare}>{`Resting until you’ve been seen: ${partNames(plan.resting).join(', ')}.`}</Say></Panel> : null}
      <View style={s.group}>
        <Say role="head" accessibilityRole="header">Your moves</Say>
        {plan.moves.map((move) => (
          <Move key={move.slot} move={move} open={opened === move.name} onToggle={() => toggle(move.name)}
            onSwap={() => { const swaps = { ...a.swaps, [move.slot]: (a.swaps[move.slot] ?? 0) + 1 }; const next = buildPlan({ ...a, swaps }, place).moves.find((item) => item.slot === move.slot); set({ swaps }); setOpened(next?.name ?? null); }}
            onSets={(next) => set({ edits: { ...a.edits, [move.name]: next } })}
            onSuggested={a.edits[move.name] ? () => { const { [move.name]: _mine, ...edits } = a.edits; set({ edits }); } : undefined} />
        ))}
      </View>
      <View style={s.group} testID="ets-because">
        <Say role="head" accessibilityRole="header">Why these moves</Say>
        {plan.because.map((item) => <View key={item.id} style={[s.because, { borderColor: c.line }]}><Say role="small" soft>{item.said}</Say><Say>{item.so}</Say></View>)}
      </View>
    </View>
  );
}

/** Someone who trains in more than one place gets them in turn through the week. */
function turnWords(a: Answers): string {
  const days = a.days.length ? a.days : DAY_KEYS.filter((day) => day === 'wed' || day === 'fri');
  const each = a.places.map((place, i) => ({ place, on: days.filter((day) => turnOf(days, day, a.places.length) === i).map((day) => DAY_NAMES[day]) })).filter((item) => item.on.length);
  const said = each.map((item) => `${AT[item.place]} on ${listed(item.on)}`).join(', ');
  return `${said.charAt(0).toUpperCase()}${said.slice(1)}. You can move any day later.`;
}
const AT: Readonly<Record<Place, string>> = { home: 'at home', gym: 'at the gym', outdoors: 'outdoors' };

function Changed({ change }: { change: Change }) {
  const look = useLook();
  const { c } = look;
  return (
    <View testID={`ets-change-${change.slot}`} style={[s.change, { backgroundColor: c.quiet }]}>
      {change.toPose ? (
        <View style={s.swap}>
          <View style={s.old}><Person pose={change.fromPose} size={P.changeThumb} /></View>
          <Glyph name="arrow" color={c.action} />
          <Person pose={change.toPose} size={P.changeThumb} play />
        </View>
      ) : null}
      <Say role="strong">{change.to ? `${change.to} instead of ${change.from.toLowerCase()}` : `No ${change.from.toLowerCase()}`}</Say>
      <Say>{change.why}</Say>
    </View>
  );
}

function Move({ move, open, onToggle, onSwap, onSets, onSuggested }: { move: PlanMove; open: boolean; onToggle: () => void; onSwap: () => void; onSets: (sets: readonly number[]) => void; onSuggested?: () => void }) {
  const look = useLook();
  const { c } = look;
  return (
    <View style={[s.move, { backgroundColor: c.tile, borderColor: open ? c.chosenEdge : c.line, borderWidth: open ? M.chosenRing : c.lineWidth }]}>
      <Pressable testID={`ets-move-${move.slot}`} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={`${move.name}. ${setsLabel(move)}. ${loadLabel(move.tool)}`} onPress={onToggle} style={({ pressed }) => [s.row, pressed && s.pressed]}>
        {!open && !look.roomy ? <Person pose={move.pose} size={P.planThumb} /> : null}
        <View style={s.fill}>
          <Say role="strong">{move.name}</Say>
          <Say role="small">{setsLabel(move)}</Say>
          <Say role="small" soft>{loadLabel(move.tool)}</Say>
        </View>
        <Glyph name={open ? 'up' : 'down'} color={c.ink} />
      </Pressable>
      {open ? (
        <View style={s.inside} testID={`ets-open-${move.slot}`}>
          <View style={s.middle}><Person pose={move.pose} size={P.planOpen} play label={`${move.name}, shown by a person`} /></View>
          {move.cues.map((cue, i) => <View key={cue} style={s.cue}><View style={[s.number, { backgroundColor: c.quiet }]}><Say role="strong">{String(i + 1)}</Say></View><Say style={s.fill}>{cue}</Say></View>)}
          <Say soft>{`You’ll feel it in: ${move.feel.toLowerCase()}.`}</Say>
          {move.care ? <Panel tone="care"><Say role="strong" color={c.onCare}>{move.care}</Say></Panel> : null}
          {move.help ? <Panel><Say role="strong">What helps</Say><Say>{move.help}</Say></Panel> : null}
          {move.fit ? <Panel><Say>{move.fit}</Say></Panel> : null}
          <SetEditor key={move.name} move={move} onChange={onSets} onSuggested={onSuggested} />
          {move.swapCount > 1 ? <Push quiet glyph="swap" label="Swap for another" onPress={onSwap} testID="ets-swap" /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** Every set is its own; tap one, then change just that one. */
function SetEditor({ move, onChange, onSuggested }: { move: PlanMove; onChange: (sets: readonly number[]) => void; onSuggested?: () => void }) {
  const { c } = useLook();
  const [picked, setPicked] = useState(0);
  const at = Math.min(picked, move.sets.length - 1), count = move.sets[at], [least, most, by] = LIMIT[move.unit], what = move.unit === 'seconds' ? 'seconds' : 'times';
  const step = (d: number) => onChange(move.sets.map((was, i) => (i === at ? Math.min(most, Math.max(least, was + d * by)) : was)));
  return (
    <View style={s.group}>
      <Say role="strong">{`Your sets, in ${what === 'times' ? 'number of times' : 'seconds'}`}</Say>
      <View accessibilityRole="radiogroup" style={s.sets}>
        {move.sets.map((n, i) => {
          const on = i === at;
          return (
            <Pressable key={i} testID={`ets-set-${i + 1}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`Set ${i + 1}, ${n} ${what}`} onPress={() => setPicked(i)} style={({ pressed }) => [s.set, { backgroundColor: on ? c.chosen : c.tile, borderColor: on ? c.chosenEdge : c.line, borderWidth: on ? M.chosenRing : c.lineWidth }, pressed && s.pressed]}>
              <Say role="small" soft>{`Set ${i + 1}`}</Say><Say role="head">{String(n)}</Say>
            </Pressable>
          );
        })}
      </View>
      <View style={s.stepper}>
        <RoundButton glyph="minus" label={`Fewer in set ${at + 1}`} onPress={() => step(-1)} testID="ets-reps-less" />
        <Say role="strong" align="center" style={s.fill} accessibilityLiveRegion="polite">{`Set ${at + 1}: ${count} ${count === 1 ? what.slice(0, -1) : what}`}</Say>
        <RoundButton glyph="plus" label={`More in set ${at + 1}`} onPress={() => step(1)} testID="ets-reps-more" />
      </View>
      {onSuggested ? <TextButton label="Back to the suggested sets" onPress={onSuggested} testID="ets-suggested" /> : null}
    </View>
  );
}

/** Nothing left to do safely yet: every move rests until the sore area has been checked. */
function Waiting({ title, sore, ask, onChange }: { title: string; sore: string; onChange: () => void } & Pick<StepProps, 'ask'>) {
  const { c } = useLook();
  return (
    <View style={s.page} testID="ets-waiting">
      <Question title={title}>Your answers are saved, and your plan is waiting for you.</Question>
      {[`See a clinician about your ${sore}.`, 'Come back and tell us what they said.', 'We’ll build your plan around it.'].map((step, i) => <View key={step} style={s.cue}><View style={[s.number, { backgroundColor: c.quiet }]}><Say role="strong">{String(i + 1)}</Say></View><Say style={s.fill}>{step}</Say></View>)}
      <Push quiet label="When to get urgent care" onPress={() => ask(URGENT)} testID="ets-waiting-urgent" />
      <TextButton label="Change my answer" onPress={onChange} testID="ets-waiting-change" />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, page: { gap: M.gap }, group: { gap: M.gap - M.hair }, pressed: { opacity: M.faded }, middle: { alignItems: 'center' }, old: { opacity: M.faded },
  change: { borderRadius: M.tile, padding: M.gap, gap: M.hair }, swap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: M.gap, paddingBottom: M.tight },
  move: { borderRadius: M.tile, overflow: 'hidden' }, row: { flexDirection: 'row', alignItems: 'center', gap: M.tight, paddingHorizontal: M.gap, paddingVertical: M.tight, minHeight: M.row }, inside: { gap: M.gap, paddingHorizontal: M.gap, paddingBottom: M.gap },
  cue: { flexDirection: 'row', alignItems: 'center', gap: M.gap - M.hair }, number: { minWidth: M.markTall, minHeight: M.markTall, borderRadius: M.markTall, alignItems: 'center', justifyContent: 'center' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: M.tight }, set: { minWidth: S.width, minHeight: S.tall, borderRadius: S.radius, alignItems: 'center', justifyContent: 'center', padding: M.hair }, stepper: { flexDirection: 'row', alignItems: 'center', gap: M.tight },
  because: { borderTopWidth: M.ring / 2, paddingTop: M.tight, gap: M.hair / 2 },
});
