// Sore spots, injuries and surgeries. Says why it is asked, and never diagnoses. Naming an area leads to the "new,
// severe or getting worse" check; if it is, or might be, the plan rests the moves that load it.
import { StyleSheet, View } from 'react-native';
import { Say, useLook } from '../look';
import { AREAS, buildPlan, SLOTS, soreWords, toggle, type InjuryArea } from '../model';
import { Chip, Chips, Choice, Panel, Push, Question, Settle, Wonder } from '../parts';
import { Credit, Person } from '../Person';
import { checkedFirst, questionOf, WHO_SEES } from '../questions';
import { M, person as P, spotAt, spots } from '../tokens';
import type { StepProps } from '../types';
import { URGENT } from '../urgent';

const CHECKS = [{ id: 'no', title: 'No, it’s been like this a while' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' }] as const;

/** The person, standing, with a mark at every spot someone has named. */
function Marked({ areas, size }: { areas: readonly InjuryArea[]; size: number }) {
  const { c } = useLook();
  const named = AREAS.filter((area) => areas.includes(area.key)).map((area) => area.label.toLowerCase());
  return (
    <View style={{ width: size * P.bodyShare, height: size * P.ground }} accessible accessibilityRole="image" accessibilityLabel={named.length ? `A person standing, with a mark at: ${named.join(', ')}` : 'A person standing'}>
      <View style={[s.figure, { left: -size * P.bodyLeft }]}>
        <Person pose="bodyweight-squat" start size={size} />
        {areas.map((area) => {
          const at = area === 'other' ? null : spotAt[area];
          return at ? <View key={area} style={[s.spot, { left: at[0] * size - spots.size / 2, top: at[1] * size - spots.size / 2 }]}><Settle from={1.6}><View style={[s.dot, { backgroundColor: c.action, borderColor: c.tile }]} /></Settle></View> : null;
        })}
      </View>
    </View>
  );
}

export function CareStep({ a, set, ask }: StepProps) {
  const look = useLook();
  const column = !look.roomy;
  const chips = (
    <Chips>
      <Chip label="Nothing right now" on={a.careNone} testID="ets-area-none" onPress={() => set({ careNone: !a.careNone, areas: [], worsening: null })} style={column ? s.wide : null} />
      {AREAS.map((area) => <Chip key={area.key} label={area.label} on={a.areas.includes(area.key)} testID={`ets-area-${area.key}`} onPress={() => set({ areas: toggle(a.areas, area.key), careNone: false, worsening: null })} style={column ? s.wide : null} />)}
    </Chips>
  );
  return (
    <View style={s.page}>
      <Question title={questionOf('care', a)}>Old injuries and surgeries count too. We’ll choose gentler moves there, and keep them small and slow.</Question>
      {column ? <View style={s.beside}><Marked areas={a.areas} size={look.small ? P.bodySmall : P.bodyTall} /><View style={s.fill}>{chips}</View></View> : chips}
      <Wonder label="Who can see this?" onPress={() => ask(WHO_SEES)} testID="ets-ask-care" />
      {column ? <Credit /> : null}
    </View>
  );
}

export function CareCheckStep({ a, set }: StepProps) {
  const phrase = soreWords(a.areas);
  return (
    <View style={s.page}>
      <Question title={questionOf('care-check', a)}>{`${phrase ? `About your ${phrase}. ` : ''}If it is, we’ll suggest getting it checked first.`}</Question>
      <View accessibilityRole="radiogroup" style={s.list}>
        {CHECKS.map((check) => <Choice key={check.id} title={check.title} on={a.worsening === check.id} onPress={() => set({ worsening: check.id })} testID={`ets-check-${check.id}`} />)}
      </View>
    </View>
  );
}

export function CarePauseStep({ a, ask }: StepProps) {
  const built = buildPlan(a);
  return (
    <View style={s.page}>
      <Question title={questionOf('care-pause', a)} />
      <Panel tone="care"><Say role="strong">{checkedFirst(soreWords(a.areas))}</Say></Panel>
      <Push quiet label="When to get urgent care" onPress={() => ask(URGENT)} testID="ets-urgent-open" />
      {built.resting.length ? (
        <View style={s.rest}>
          <Say role="head" accessibilityRole="header">Resting until then</Say>
          <Chips>{built.resting.map((slot) => <Resting key={slot} label={SLOTS[slot].plain} />)}</Chips>
        </View>
      ) : null}
      <Say role="strong">{built.moves.length ? 'Your plan now leaves those moves out. Everything else is ready.' : 'Your plan now rests every move until you’ve been seen.'}</Say>
      <Say soft>Once you’ve been seen, change your answer and they come back.</Say>
    </View>
  );
}

function Resting({ label }: { label: string }) {
  const { c } = useLook();
  return <View style={[s.resting, { backgroundColor: c.care }]}><Say color={c.onCare}>{label}</Say></View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, page: { gap: M.gap }, list: { gap: M.gap - M.hair }, beside: { flexDirection: 'row', gap: M.tight, alignItems: 'flex-start' }, wide: { width: '100%' }, figure: { position: 'absolute', top: 0 },
  spot: { position: 'absolute' }, dot: { width: spots.size, height: spots.size, borderRadius: spots.size, borderWidth: spots.ring }, rest: { gap: M.tight }, resting: { borderRadius: M.tile, paddingHorizontal: M.chipPad, paddingVertical: M.tight },
});
