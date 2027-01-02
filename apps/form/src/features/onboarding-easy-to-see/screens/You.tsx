// About you, one question a page: a name, then weight, height and age, which Apple Health can fill in first.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Either } from '../controls/Switch';
import { Ruler } from '../controls/Ruler';
import { Say, useLook } from '../look';
import { heightLabel, seatWords, weightIn, weightKgOf, type Answers, type PoseId, type StepId, type Unit } from '../model';
import { Choice, Glyph, Panel, Question, TextButton, Wonder } from '../parts';
import { Person } from '../Person';
import { questionOf, ratherNot, SIGN_IN_GETS } from '../questions';
import { accountName, SignIn, type SignedIn } from '../signIn';
import { drop, heightFrom, keep, weightFrom, numbersIn } from '../talk/hear';
import { M, person as P } from '../tokens';
import type { StepProps } from '../types';

export function NameStep({ a, set, ask, next, view }: StepProps) {
  const look = useLook();
  const { c } = look;
  const [email, setEmail] = useState(false);
  const lead = !a.signedIn ? 'Your coach will use it, and your plan will carry it.' : a.nameGiven ? `${accountName(a.signedIn)} gave us this name. Tap it to change it.` : 'You’re signed in. Your coach will use this name, and your plan will carry it.';
  const signedIn = (who: SignedIn) => { const own = a.name.trim(); setEmail(false); view(null); set({ signedIn: who.by, name: own || (who.name ?? ''), nameGiven: !own && !!who.name }); };
  return (
    <View style={s.page}>
      {email ? null : (
        <View>
          <Question title={questionOf('name', a)}>{lead}</Question>
          <View style={[s.field, { backgroundColor: c.tile, borderColor: a.name ? c.action : c.soft }]}>
            <TextInput testID="ets-name" accessibilityLabel={questionOf('name', a)} value={a.name} onChangeText={(name) => set({ name: name.slice(0, 60) })} placeholder="Your first name" placeholderTextColor={c.soft} autoComplete="given-name" autoCapitalize="words" returnKeyType="done" allowFontScaling={false}
              style={[look.type('head'), s.input, { color: c.ink }]} />
            <Glyph name="pen" color={c.soft} />
          </View>
        </View>
      )}
      {a.signedIn ? null : (
        <View style={s.group}>
          {email ? null : <Say role="strong">Or start with an account</Say>}
          <SignIn fresh onDone={signedIn} onEmail={(on) => { setEmail(on); view(on ? 'name-email' : null); }} />
          {email ? null : <Wonder label="What do they share with us?" onPress={() => ask(SIGN_IN_GETS)} testID="ets-ask-share" />}
        </View>
      )}
      {a.name.trim() || email ? null : <TextButton plain label="Go on without a name" onPress={() => ask(ratherNot('name', () => next({ name: '' })))} testID="ets-no-name" />}
    </View>
  );
}

/** What the sample Apple Health has. Height is missing on purpose, so the page after asks for it. */
export const SAMPLE_HEALTH: Partial<Answers> = { weightKg: 168 / 2.2046226, age: 58, fromHealth: ['weight', 'age'] };

export function HealthStep({ a, set }: StepProps) {
  return (
    <View style={s.page}>
      <Question title={questionOf('health', a)}>It saves you typing. You check the numbers before we use them, and we ask only for what’s missing.</Question>
      <View accessibilityRole="radiogroup" style={s.list}>
        <Choice title="Yes, use Apple Health" detail="Apple asks you what to share. You choose." on={a.health === 'yes'} onPress={() => set({ health: 'yes', ...SAMPLE_HEALTH })} testID="ets-health-yes" />
        <Choice title="No, I’ll enter them myself" detail="Three short questions" on={a.health === 'no'} onPress={() => set({ health: 'no', fromHealth: [], ...(a.health === 'yes' ? { weightKg: null, age: null } : null) })} testID="ets-health-no" />
      </View>
      {a.health === 'yes' ? <Panel><Say>On an iPhone, Apple’s own permission page opens when you tap Next. This preview can’t open it, so it uses sample numbers.</Say></Panel> : null}
      <Say soft>We only read these three. We never use them for ads, and you can stop sharing any time in the Health app.</Say>
    </View>
  );
}

const UNITS: readonly { id: Unit; label: string; spoken: string }[] = [{ id: 'lb', label: 'lb', spoken: 'Pounds' }, { id: 'kg', label: 'kg', spoken: 'Kilograms' }];
const Rather = ({ item, a, ask, next, noun }: Pick<StepProps, 'a' | 'ask' | 'next'> & { item: 'weight' | 'height' | 'age'; noun: string }) => (
  <TextButton plain label="I’d rather not say" onPress={() => ask(ratherNot(item, () => next({ kept: keep(a, item), ...(item === 'weight' ? { weightKg: null } : item === 'height' ? { heightCm: null } : { age: null }) })))} testID={`ets-rather-${noun}`} />
);

/** What this very number does in the app, beside someone doing the move it is used for. */
function ForYou({ pose, children }: { pose: PoseId; children: string }) {
  const look = useLook();
  return (
    <Panel testID="ets-for-you"><View style={look.roomy ? s.tallFor : s.for}><Person pose={pose} size={P.show} play /><Say style={look.roomy ? null : s.fill}>{children}</Say></View></Panel>
  );
}
/** With hands on a bench, a push-up lifts roughly half of someone's weight. */
const pushUpWords = (kg: number, unit: Unit) => `A push-up on a bench lifts about half of you. At ${weightIn(kg, unit)} ${unit}, that’s around ${Math.round(weightIn(kg, unit) / 10) * 5} ${unit} every time.`;
const ageWords = (age: number) => age >= 65 ? `At ${age}, calf raises are in every workout. They steady you on stairs and uneven ground.` : `At ${age}, two workouts a week help you keep the muscle and bone that the years would otherwise take.`;

export function WeightStep({ a, set, ask, next }: StepProps) {
  const kg = a.unit === 'kg', shown = a.weightKg === null ? null : weightIn(a.weightKg, a.unit);
  return (
    <View style={s.page}>
      <View>
        <Question title={questionOf('weight', a)}>In squats, push-ups and other moves without weights, what you lift is you. Knowing this lets us count it.</Question>
        <Ruler label="Body weight" testID="ets-weight" value={shown} start={kg ? 75 : 165} min={kg ? 30 : 66} max={kg ? 300 : 660} major={10} markLabel={String} format={String} spoken={(n) => `${n} ${kg ? 'kilograms' : 'pounds'}`} keyboard="number-pad" placeholder="Your weight"
          parse={(text) => { const found = weightFrom(text, a.unit); return found && weightIn(found.kg, a.unit); }} expects={kg ? 'Type a weight from 30 to 300 kilograms.' : 'Type a weight from 66 to 660 pounds.'}
          onChange={(n) => set({ weightKg: weightKgOf(n, a.unit), kept: drop(a, 'weight') })}
          beside={<Either label="Pounds or kilograms" testID="ets-unit" value={a.unit} options={UNITS} onChange={(unit) => set({ unit })} />} />
      </View>
      <Rather item="weight" noun="weight" a={a} ask={ask} next={next} />
      {a.weightKg === null ? null : <ForYou pose="incline-push-up">{pushUpWords(a.weightKg, a.unit)}</ForYou>}
    </View>
  );
}

export function HeightStep({ a, set, ask, next }: StepProps) {
  const metric = a.unit === 'kg', shown = a.heightCm === null ? null : Math.round(metric ? a.heightCm : a.heightCm / 2.54);
  return (
    <View style={s.page}>
      <View>
        <Question title={questionOf('tall', a)}>It tells us how high a seat to suggest when you practice standing up, one of the most useful moves there is.</Question>
        <Ruler label="Height" testID="ets-height" value={shown} start={metric ? 168 : 66} min={metric ? 110 : 44} max={metric ? 230 : 90} major={metric ? 10 : 12} markLabel={(n) => (metric ? String(n) : `${n / 12} ft`)} placeholder="Your height"
          format={(n) => (metric ? `${n} cm` : `${Math.floor(n / 12)} ft ${n % 12}`)} spoken={(n) => heightLabel(metric ? n : n * 2.54, a.unit)} parse={(text) => { const cm = heightFrom(text, a.unit); return cm === null ? null : Math.round(metric ? cm : cm / 2.54); }}
          expects={metric ? 'Type a height such as 170.' : 'Type a height such as 5 ft 7.'} onChange={(n) => set({ heightCm: metric ? n : n * 2.54, kept: drop(a, 'height') })} />
      </View>
      <Rather item="height" noun="height" a={a} ask={ask} next={next} />
      {a.heightCm === null ? null : <ForYou pose="sit-to-stand">{seatWords(a.heightCm, a.unit) ?? ''}</ForYou>}
    </View>
  );
}

export function AgeStep({ a, set, ask, next }: StepProps) {
  return (
    <View style={s.page}>
      <View>
        <Question title={questionOf('age', a)}>From 65, every workout includes work for balance, because that is when it helps most to prevent falls.</Question>
        <Ruler label="Age" testID="ets-age" value={a.age} start={50} min={18} max={110} major={10} markLabel={String} format={String} spoken={(n) => `${n} years`} keyboard="number-pad" placeholder="Your age" parse={(text) => numbersIn(text)[0] ?? null} expects="Type an age from 18 to 110."
          onChange={(age) => set({ age, kept: drop(a, 'age') })} />
      </View>
      <Rather item="age" noun="age" a={a} ask={ask} next={next} />
      {a.age === null ? null : <ForYou pose={a.age >= 65 ? 'calf-raise' : 'goblet-squat'}>{ageWords(a.age)}</ForYou>}
    </View>
  );
}

export function DetailsStep({ a, go }: StepProps) {
  const { c } = useLook();
  const [rows] = useState<readonly { step: StepId; id: 'weight' | 'height' | 'age'; label: string }[]>([{ step: 'weight', id: 'weight', label: 'Weight' }, { step: 'tall', id: 'height', label: 'Height' }, { step: 'age', id: 'age', label: 'Age' }]);
  const valueOf = (id: 'weight' | 'height' | 'age') => id === 'weight' ? (a.weightKg === null ? null : `${weightIn(a.weightKg, a.unit)} ${a.unit}`) : id === 'height' ? (a.heightCm === null ? null : heightLabel(a.heightCm, a.unit)) : a.age === null ? null : String(a.age);
  return (
    <View style={s.page}>
      <Question title={questionOf('details', a)}>Tap one to change it. Your plan uses only what you see here.</Question>
      <View style={s.list}>
        {rows.map((row) => (
          <Pressable key={row.id} testID={`ets-detail-${row.id}`} accessibilityRole="button" accessibilityLabel={`${row.label}, ${valueOf(row.id) ?? 'not given'}. Change`} onPress={() => go(row.step)} style={({ pressed }) => [s.row, { backgroundColor: c.tile, borderColor: c.line, borderWidth: c.lineWidth }, pressed && s.pressed]}>
            <View style={s.fill}>
              <Say role="small" soft>{`${row.label}, ${a.fromHealth.includes(row.id) ? 'from Apple Health' : 'from you'}`}</Say>
              <Say role="head">{valueOf(row.id) ?? 'Not given'}</Say>
            </View>
            <Glyph name="pen" color={c.action} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  for: { flexDirection: 'row', alignItems: 'center', gap: M.tight }, tallFor: { alignItems: 'center', gap: M.tight },
  fill: { flex: 1 }, page: { gap: M.gap }, group: { gap: M.gap - M.hair, paddingTop: M.tight }, list: { gap: M.gap - M.hair }, pressed: { opacity: M.faded },
  field: { flexDirection: 'row', alignItems: 'center', borderRadius: M.tile, borderWidth: M.chosenRing, paddingHorizontal: M.gap, gap: M.tight }, input: { flex: 1, minHeight: M.row, minWidth: 0, outlineStyle: 'solid', outlineWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: M.gap, borderRadius: M.tile, padding: M.gap },
});
