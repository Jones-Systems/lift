// The first two pages: how large the words are and which light is easiest, both chosen by looking at real pieces of the app.
import { Pressable, StyleSheet, View } from 'react-native';
import { Sizer } from '../controls/Sizer';
import { LookIn, Say, useLook } from '../look';
import { Glyph, Question, Settle, Tick } from '../parts';
import { Credit, Person } from '../Person';
import { questionOf } from '../questions';
import { LIGHT_IDS, LIGHT_NAMES, M, mini as P, person, SIZE_NAMES, type LightId } from '../tokens';
import type { StepProps } from '../types';

export function HelloStep({ a, set }: StepProps) {
  const look = useLook();
  const { c } = look;
  return (
    <View style={s.page}>
      <View style={s.intro}>
        <Say role="strong" color={c.action}>Welcome to Form</Say>
        <Say>Strength workouts made for your body, with someone to show you every move.</Say>
      </View>
      <Question title={questionOf('hello', a)}><Sizer size={a.size} onChange={(size) => set({ size })} /></Question>
      <View testID="ets-sample" style={[s.sample, look.roomy && s.sampleTall, { backgroundColor: c.tile, borderColor: c.line, borderWidth: c.lineWidth }]}>
        <Person pose="bodyweight-squat" size={person.hello} play label="A person doing a small squat" />
        <View style={look.roomy ? null : s.fill}>
          <Say role="head">Small squat</Say>
          <Say>Sit down as far as feels easy, then stand tall.</Say>
          <Say role="small" soft>{`${SIZE_NAMES[a.size]} words. Every page will look like this.`}</Say>
        </View>
      </View>
      <View style={s.mic}>
        <View style={[s.micDot, { backgroundColor: c.quiet }]}><Glyph name="mic" color={c.action} /></View>
        <Say style={s.fill}>Tap the microphone on any page to say your answer, or to type it.</Say>
      </View>
      <Credit />
    </View>
  );
}

/** A real little page in a light of its own. */
function MiniPage() {
  const { c } = useLook();
  return (
    <View style={[s.mini, { backgroundColor: c.page, borderColor: c.line, borderWidth: c.lineWidth }]}>
      <View style={[s.miniTile, { backgroundColor: c.tile, borderColor: c.line, borderWidth: c.lineWidth }]}><Person pose="goblet-squat" size={P.art} /></View>
      <Say role="head" style={{ fontSize: P.title, lineHeight: P.title * 1.2 }}>Goblet squat</Say>
      <Say role="small" soft style={{ fontSize: P.text, lineHeight: P.text * 1.3 }}>3 sets of 10</Say>
      <View style={[s.miniButton, { backgroundColor: c.action, borderColor: c.lip }]}><Say role="strong" color={c.onAction} style={{ fontSize: P.text, lineHeight: P.text * 1.3 }}>Start</Say></View>
    </View>
  );
}

export function LightPicker({ value, onChange }: { value: LightId; onChange: (light: LightId) => void }) {
  const look = useLook();
  const { c } = look;
  return (
    <View accessibilityRole="radiogroup" style={look.roomy ? s.stack : s.row}>
      {LIGHT_IDS.map((id) => {
        const on = id === value, { title, detail } = LIGHT_NAMES[id];
        return (
          <Pressable key={id} testID={`ets-light-${id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${title}. ${detail}`} onPress={() => onChange(id)}
            style={({ pressed }) => [look.roomy ? s.wideCard : s.card, { backgroundColor: on ? c.chosen : c.tile, borderColor: on ? c.chosenEdge : c.line }, pressed && s.pressed]}>
            <View style={look.roomy ? s.miniWide : null}><LookIn light={id}><MiniPage /></LookIn></View>
            <View style={look.roomy ? s.wideWords : s.cardWords}>
              <Say role="strong" align={look.roomy ? 'left' : 'center'}>{title}</Say>
              {look.roomy ? <Say role="small" soft>{detail}</Say> : null}
              <Tick on={on} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function LightStep({ a, set }: StepProps) {
  return (
    <View style={s.page}>
      <Question title={questionOf('light', a)}>{'Tap one and this page changes with it. So will the rest of the app.'}</Question>
      <Settle key={a.light}><LightPicker value={a.light} onChange={(light) => set({ light })} /></Settle>
      <Say soft>{`${LIGHT_NAMES[a.light].title}: ${LIGHT_NAMES[a.light].detail.toLowerCase()}. You can change words and light on any page with the Aa button.`}</Say>
      <Credit />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, page: { gap: M.gap }, intro: { gap: M.hair }, pressed: { opacity: M.faded },
  sample: { borderRadius: M.tile, flexDirection: 'row', alignItems: 'center', paddingRight: M.gap, paddingVertical: M.tight }, sampleTall: { flexDirection: 'column', paddingHorizontal: M.gap, paddingBottom: M.gap },
  mic: { flexDirection: 'row', alignItems: 'center', gap: M.tight + M.hair }, micDot: { width: M.target, height: M.target, borderRadius: M.target, alignItems: 'center', justifyContent: 'center' },
  mini: { borderRadius: P.radius, padding: P.pad, gap: M.hair, minHeight: P.tall }, miniTile: { borderRadius: P.pad, alignItems: 'center' }, miniButton: { borderRadius: P.button, height: P.button, borderBottomWidth: M.ring, alignItems: 'center', justifyContent: 'center', marginTop: 'auto' },
  row: { flexDirection: 'row', gap: M.tight }, stack: { gap: M.gap - M.hair }, card: { flex: 1, borderRadius: M.tile, borderWidth: M.chosenRing, padding: M.hair, gap: M.tight }, cardWords: { alignItems: 'center', justifyContent: 'space-between', flexGrow: 1, gap: M.tight, paddingBottom: M.tight },
  wideCard: { flexDirection: 'row', borderRadius: M.tile, borderWidth: M.chosenRing, padding: M.hair, gap: M.gap, alignItems: 'center' }, miniWide: { width: person.hello }, wideWords: { flex: 1, gap: M.tight, paddingRight: M.tight },
});
