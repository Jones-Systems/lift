// The answering side: one set of controls per question. The same controls open again over the finished plan to change a line.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AGES, AREAS, askFor, GOALS, HEALTHS, KITS, MINUTE_CHOICES, PLACES, STARTS } from './copy';
import { css, useReading, Words } from './look';
import { DAYS, DAY_NAME, pickArea, pickChange, pickHealth, pickNoArea, pickDay, pickGoal, pickKit, pickPlace, weightUsed, type Answers, type Question } from './model';
import { Choice, Help, IconTap, Quiet } from './parts';
import { rememberTap } from './Sentence';
import { dim, size, sp, time } from './tokens';

export type Change = (patch: Partial<Answers>) => void;

export function Ask({ q, a, onHelp }: { q: Question; a: Answers; onHelp: () => void }) {
  const { c } = useReading(), ask = askFor(q, a);
  return (
    <View style={s.ask}>
      <View style={s.grow}>
        <Words as="heading" header color={c.deepInk} style={s.askText}>{ask.ask}</Words>
        {ask.hint ? <Words as="label" color={c.deepSoft}>{ask.hint}</Words> : null}
      </View>
      {ask.why ? <Help dark label="Why we ask" onPress={onHelp} testID="written-why" /> : null}
    </View>
  );
}

export function Controls({ q, a, change }: { q: Question; a: Answers; change: Change }) {
  const { c, large, compact } = useReading(), flow = [s.flow, compact && s.flowTight], stack = [s.stack, compact && s.flowTight];
  switch (q) {
    case 'want': return <View style={flow}>{GOALS.map((g) => <Choice key={g.id} many label={g.label} on={a.goals.includes(g.id)} onPress={() => change(pickGoal(a, g.id))} testID={`written-goal-${g.id}`} />)}</View>;
    case 'look':
      return (
        <View accessibilityRole="radiogroup" style={s.pair}>
          <Specimen name="Standard" big={27} on={a.look === 'standard'} onPress={() => change({ look: 'standard' })} testID="written-look-standard" />
          <Specimen name="Easier to see" big={38} bold on={a.look === 'clear'} onPress={() => change({ look: 'clear' })} testID="written-look-clear" />
        </View>
      );
    case 'start': return <View accessibilityRole="radiogroup" style={stack}>{STARTS.map((x) => <Choice key={x.id} wide label={x.label} detail={x.detail} on={a.start === x.id} onPress={() => change({ start: x.id })} testID={`written-start-${x.id}`} />)}</View>;
    case 'week':
      return (
        <View style={stack}>
          <View style={[s.days, large && s.daysLarge]}>
            {DAYS.map((d) => {
              const on = a.days.includes(d);
              return (
                <Pressable key={d} testID={`written-day-${d}`} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={DAY_NAME[d]} onPress={(e) => { rememberTap(e); change(pickDay(a, d)); }} style={[s.dayHit, large && s.dayHitLarge]}>
                  <View style={[s.day, large && s.dayLarge, css({ transitionProperty: 'background-color', transitionDuration: `${time.quick}ms` }), { backgroundColor: on ? c.choiceOn : c.choice, borderColor: on ? c.choiceOn : c.deepHair }]}>
                    <Words as="label" strong color={on ? c.choiceOnInk : c.deepInk}>{DAY_NAME[d].slice(0, large ? 3 : 2)}</Words>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Minutes" style={flow}>
            {MINUTE_CHOICES.map((x) => <Choice even key={x} label={`${x} min`} on={a.minutes === x} onPress={() => change({ minutes: x })} testID={`written-minutes-${x}`} />)}
          </View>
        </View>
      );
    case 'place':
      return (
        <View style={stack}>
          <View accessibilityRole="radiogroup" style={flow}>{PLACES.map((x) => <Choice key={x.id} label={x.label} on={a.place === x.id} onPress={() => change(pickPlace(a, x.id))} testID={`written-place-${x.id}`} />)}</View>
          {a.place ? (
            <>
              <Words as="label" color={c.deepSoft}>What do you have there?</Words>
              <View style={flow}>{KITS.map((x) => <Choice key={x.id} many label={x.label} on={a.kit.includes(x.id)} onPress={() => change(pickKit(a, x.id))} testID={`written-kit-${x.id}`} />)}</View>
            </>
          ) : null}
        </View>
      );
    case 'careful':
      return (
        <View style={flow}>
          {AREAS.map((x) => <Choice key={x.id} many label={x.label} on={a.areas.includes(x.id)} onPress={() => change(pickArea(a, x.id))} testID={`written-area-${x.id}`} />)}
          <Choice many label="Nothing today" on={a.areasSaid && !a.areas.length} onPress={() => change(pickNoArea(a))} testID="written-area-none" />
        </View>
      );
    case 'change':
      return (
        <View accessibilityRole="radiogroup" style={stack}>
          <Choice wide label="No, it’s been like this a while" on={a.change === 'no'} onPress={() => change(pickChange(a, 'no'))} testID="written-change-no" />
          <Choice wide label="Yes" on={a.change === 'yes'} onPress={() => change(pickChange(a, 'yes'))} testID="written-change-yes" />
          <Choice wide label="Not sure" on={a.change === 'unsure'} onPress={() => change(pickChange(a, 'unsure'))} testID="written-change-unsure" />
        </View>
      );
    case 'health': return <View accessibilityRole="radiogroup" style={stack}>{HEALTHS.map((x) => <Choice key={x.id} wide label={x.label} detail={x.detail} on={a.health === x.id} onPress={() => change(pickHealth(a, x.id))} testID={`written-health-${x.id}`} />)}</View>;
    case 'body': return <Body a={a} change={change} />;
  }
}

function Specimen({ name, big, bold, on, onPress, testID }: { name: string; big: number; bold?: boolean; on: boolean; onPress: () => void; testID: string }) {
  const { c, face } = useReading(), ink = on ? c.choiceOnInk : c.deepInk;
  return (
    <Pressable testID={testID} accessibilityRole="radio" aria-checked={on} accessibilityLabel={name} onPress={(e) => { rememberTap(e); onPress(); }}
      style={({ pressed }) => [s.specimen, { backgroundColor: on ? c.choiceOn : c.choice, borderColor: on ? c.choiceOn : c.deepHair }, pressed && s.pressed]}>
      <View style={s.sample}><Words as="figure" color={ink} style={{ fontSize: big, lineHeight: size.target, fontFamily: bold ? face.strong : face.text }}>Aa</Words></View>
      <Words as="ui" strong color={ink} style={s.center}>{name}</Words>
    </Pressable>
  );
}

const LB = 0.4536, START_LB = 160, LEAST = 70, MOST = 450;
function Body({ a, change }: { a: Answers; change: Change }) {
  const { c, face, large } = useReading(), [adding, setAdding] = useState(false), [draft, setDraft] = useState<string | null>(null);
  const kg = a.unit === 'kg', shown = a.weight === null ? '' : `${Math.round(kg ? a.weight * LB : a.weight)}`, age = a.age === 'private' ? null : a.age;
  const move = (d: number) => { setDraft(null); const now = kg ? Math.round((a.weight ?? START_LB) * LB) / LB : a.weight ?? START_LB; change({ weight: a.weight === null ? now : Math.min(MOST, Math.max(LEAST, now + d * (kg ? 2 / LB : 5))), age }); };
  const type = (text: string) => { const clean = text.replace(/[^0-9]/g, '').slice(0, 3), lb = Number(clean) / (kg ? LB : 1); setDraft(clean); if (lb >= LEAST && lb <= MOST) change({ weight: lb, age }); };
  return (
    <View style={s.stack}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Age" style={s.flow}>{AGES.map((x) => <Choice even key={x.id} label={x.label} on={a.age === x.id} onPress={() => change({ age: x.id })} testID={`written-age-${x.id}`} />)}</View>
      {!weightUsed(a) ? null : a.weight === null && !adding ? <Quiet label="Add my weight" icon="plus" color={c.deepInk} onPress={() => setAdding(true)} testID="written-weight-add" style={[s.addWeight, { borderColor: c.deepHair }]} /> : (
        <View style={s.weight}>
          <View style={[s.stepper, { backgroundColor: c.choice, borderColor: c.deepHair }]}>
            <IconTap icon="minus" label="Less" color={c.deepInk} onPress={() => move(-1)} testID="written-weight-less" />
            <TextInput value={draft ?? shown} onChangeText={type} onBlur={() => setDraft(null)} inputMode="numeric" keyboardType="number-pad" maxLength={3} placeholder={a.unit} placeholderTextColor={c.deepSoft} accessibilityLabel={`Your weight in ${kg ? 'kilograms' : 'pounds'}`} testID="written-weight"
              style={[s.value, large && s.valueLarge, { color: c.deepInk, fontFamily: face.display }, css({ outlineStyle: 'none' })]} />
            <IconTap icon="plus" label="More" color={c.deepInk} onPress={() => move(1)} testID="written-weight-more" />
          </View>
          <View style={s.flow} accessibilityRole="radiogroup" accessibilityLabel="Unit">{(['lb', 'kg'] as const).map((x) => (
            <Pressable key={x} accessibilityRole="radio" aria-checked={a.unit === x} onPress={() => { setDraft(null); if (x !== a.unit) change({ unit: x, loads: {} }); }} testID={`written-unit-${x}`} style={[s.unit, { backgroundColor: a.unit === x ? c.choiceOn : c.choice, borderColor: a.unit === x ? c.choiceOn : c.deepHair }]}><Words as="ui" strong color={a.unit === x ? c.choiceOnInk : c.deepInk}>{x}</Words></Pressable>))}</View>
          <IconTap icon="x" label="Leave my weight out" color={c.deepSoft} onPress={() => { setDraft(null); setAdding(false); change({ weight: null }); }} testID="written-weight-remove" />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  grow: { flex: 1 }, center: { textAlign: 'center' }, pressed: { opacity: dim.pressed },
  ask: { flexDirection: 'row', alignItems: 'flex-start', gap: sp.s4 }, askText: { paddingTop: sp.s2 },
  flowTight: { gap: sp.s6 }, flow: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 }, stack: { gap: sp.s10 }, pair: { flexDirection: 'row', gap: sp.s12 },
  days: { flexDirection: 'row', justifyContent: 'space-between' }, daysLarge: { flexWrap: 'wrap', justifyContent: 'flex-start', gap: sp.s8 }, dayHitLarge: { flexGrow: 0, minWidth: sp.s64 + sp.s8 }, dayLarge: { maxWidth: sp.s96 },
  dayHit: { minHeight: size.target, flexGrow: 1, flexShrink: 1, maxWidth: sp.s96, paddingHorizontal: sp.s2, alignItems: 'center', justifyContent: 'center' }, day: { width: '100%', maxWidth: size.target, height: size.target, paddingHorizontal: sp.s4, borderRadius: size.pill, borderWidth: size.hair, alignItems: 'center', justifyContent: 'center' },
  specimen: { flex: 1, borderRadius: size.sheet, borderWidth: size.hair, paddingVertical: sp.s16, paddingHorizontal: sp.s8, alignItems: 'center', gap: sp.s4 }, sample: { height: size.target, justifyContent: 'center' },
  addWeight: { alignSelf: 'flex-start', borderWidth: size.hair, borderRadius: size.pill, paddingHorizontal: sp.s16 },
  weight: { flexDirection: 'row', alignItems: 'center', gap: sp.s4, flexWrap: 'wrap' }, stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: size.pill, borderWidth: size.hair }, value: { width: sp.s64, height: size.target, textAlign: 'center', fontSize: sp.s20 }, valueLarge: { width: sp.s96, height: sp.s64, fontSize: sp.s32 }, unit: { paddingHorizontal: sp.s12, minWidth: size.target, minHeight: size.target, borderRadius: size.pill, borderWidth: size.hair, alignItems: 'center', justifyContent: 'center' },
});
