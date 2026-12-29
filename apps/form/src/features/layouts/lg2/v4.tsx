// 4. The stack. The whole session lies on one screen as bands of colour, first at the top and last at the bottom. The one you
// are in stands open and the others stay shut. A rest is a band that closes by itself as its time runs out. The controls have
// a band of their own at the foot, in the colour of the open one, and never move from set to set.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Person } from './figure/Person';
import { Btn, clock, ease, Said, SetControls, SLOW, Stepper, T, TopLine, useMain, Word } from './kit';
import { MOVES, PLAN, reps, SESSION, setsDone, summary } from './model';
import { mix, type Tone } from './palette';
import { useX } from './session';
import { U } from './tokens';

const FIX = 72;
export function V4() {
  const x = useX(), { s, go, tone, palette } = x, main = useMain(), [fix, setFix] = useState<number | null>(null), [cue, setCue] = useState(0);
  const resting = s.phase === 'rest' && !s.held, working = s.phase === 'work' && !s.held, live = s.phase !== 'today' && s.phase !== 'done', roomy = x.scale > 1;
  const quiet = (i: number): Tone => ({ ...palette.ready, bg: mix(palette.today.bg, palette.ready.bg, live ? 0.1 + 0.1 * i : 0.2 + 0.18 * i) }), past = (i: number): Tone => ({ ...palette.work, bg: mix(palette.today.bg, palette.work.bg, 0.44 + 0.07 * i) });
  const now: Tone = resting ? palette.ready : tone, flow = ease('height,background-color', SLOW, x.calm), tall = (h: number) => (roomy ? { minHeight: h } : { height: h });
  // Every band has a height of its own, so opening one and closing another is one movement.
  const shut = x.tight ? 44 : 48, extra = fix !== null && s.sets[fix] ? FIX : 0, restH = resting ? Math.round((x.tight ? 92 : 116) + (x.tight ? 20 : 130) * (s.left / s.whole)) : 0;
  const top = live ? 52 : x.tight ? 168 : 196, rail = live ? (x.tight ? 184 : 200) : x.tight ? 136 : 146, openH = x.h - top - shut * 4 - restH - extra - rail, each = (x.h - top - rail - extra) / 5;

  const band = (i: number) => {
    const step = PLAN[i], m = MOVES[step.move], d = s.sets[i], open = live && i === s.at, c = d ? past(i) : open ? now : quiet(i), fixing = fix === i && !!d;
    const weight = d ? d.weight : m.weight, line = `${reps(d ? d.reps : m.reps, m)}${weight ? `, ${weight} lb` : ''}`;
    if (!open) return (
      <Pressable key={i} testID={`band-${i}`} disabled={!d} onPress={() => setFix(fixing ? null : i)} accessibilityRole="button" accessibilityLabel={`${m.name}, set ${step.set}. ${line}.${d ? ' Saved. Tap to correct it.' : ''}`}
        style={[p.shut, tall((live ? shut : each * (step.move === 'lunge' ? 1.15 : 0.775)) + (fixing ? FIX : 0)), { backgroundColor: c.bg }, flow]}>
        <View style={p.line}><T size={live ? 19 : 24} face="book" color={c.ink} style={p.name}>{(live && i === s.at + 1) || step.set === 1 ? `${m.name}, set ${step.set}` : `Set ${step.set}`}</T><T size={16} color={c.soft}>{line}</T></View>
        {fixing ? <View style={p.fix}><Stepper id="fix" name="repetitions" value={String(d.reps)} unit={m.each || 'repetitions'} tone={c} size={28} less={() => go({ type: 'fix', index: i, by: -1 })} more={() => go({ type: 'fix', index: i, by: 1 })} /></View> : null}
      </Pressable>
    );
    return (
      <View key={i} style={[p.open, tall(openH), { backgroundColor: c.bg }, flow]}>
        <View style={p.line}><T size={x.tight ? 28 : 38} face="serif" color={c.ink} header style={p.name}>{m.name}</T><T size={17} color={c.soft}>{`Set ${step.set} of ${m.sets}`}</T></View>
        <Pressable testID="cue" accessibilityRole="button" accessibilityLabel={`${m.cues[cue]} Tap for the next cue.`} onPress={() => setCue((cue + 1) % 3)} style={p.cue}>
          <T size={20} face="book" color={c.soft}>{s.held ? 'Your place is kept here.' : s.phase === 'ready' && step.set === 1 ? m.setup : m.cues[cue]}</T>
        </Pressable>
        {resting || roomy ? null : <View style={p.figure}><Person move={m.figure} mode={working ? 'show' : 'stand'} yaw={1.1} zoom={1.06} calm={x.calm} label={`A person doing a ${m.name.toLowerCase()}`} /></View>}
      </View>
    );
  };
  const rest = resting ? (
    <View key="rest" style={[p.rest, tall(restH), { backgroundColor: palette.rest.bg }, ease('height', 1000, x.calm)]}>
      <View style={p.line}><T size={x.tight ? 44 : 60} face="serif" lh={1} color={palette.rest.ink} testID="clock">{clock(s.left)}</T><T size={18} color={palette.rest.soft}>Resting</T></View>
      <Said color={palette.rest.ink} />
    </View>
  ) : null;
  const crown = live ? (s.sets[0] ? past(0) : quiet(0)) : tone, foot = live ? now : s.phase === 'done' ? tone : quiet(4);
  return (
    <ScrollView style={[StyleSheet.absoluteFill, { backgroundColor: foot.bg }]} scrollEnabled={roomy} showsVerticalScrollIndicator={false}>
      <View style={[p.head, tall(top), { backgroundColor: crown.bg }, ease('background-color', SLOW, x.calm)]}>
        <TopLine color={crown.ink} left={live ? (s.held ? 'On hold' : resting ? 'Resting' : working ? 'Working' : 'Getting ready') : s.phase === 'done' ? 'Finished' : SESSION.day} />
        {live ? null : <T size={x.tight ? 36 : 46} face="serif" color={tone.ink} header>{s.phase === 'done' ? (setsDone(s) < PLAN.length ? 'Finished for today' : 'Every set is done') : s.saved ? 'Saved for today' : SESSION.name}</T>}
        {live ? null : <T size={20} face="book" color={tone.soft} style={p.sub}>{s.phase === 'done' ? `${summary(s)}${setsDone(s) ? ' Tap a band to correct it.' : ''}` : s.saved ? 'Thursday is next, with your back and arms.' : `Five sets, from top to bottom, in about ${SESSION.minutes} minutes.`}</T>}
      </View>
      {PLAN.map((_, i) => (rest && i === s.at ? [rest, band(i)] : band(i)))}
      <View style={[p.rail, tall(rail), { backgroundColor: foot.bg }, ease('background-color', SLOW, x.calm)]}>
        {live ? <SetControls tone={foot} size={28} /> : null}
        <Btn id="main" label={resting ? 'Start sooner' : main.label} tone={foot} onPress={() => { setFix(null); setCue(0); main.act(); }} />
        <View style={p.under}>
          {resting ? <><Word id="more" color={foot.ink} label="Rest longer" onPress={() => go({ type: 'more' })} /><Word id="finish" color={foot.ink} label="Finish here" onPress={() => go({ type: 'finish' })} /></>
            : live ? <Word id="hold" color={foot.ink} label={s.held ? 'Finish here' : 'Something came up'} onPress={() => go({ type: s.held ? 'finish' : 'hold' })} />
            : s.said ? <Said color={foot.ink} /> : s.phase === 'today' && !s.saved ? <Word id="later" color={foot.ink} label="Move it to tomorrow" onPress={() => go({ type: 'later' })} /> : null}
        </View>
      </View>
    </ScrollView>
  );
}
const p = StyleSheet.create({
  head: { paddingHorizontal: U.u24, paddingTop: U.u8 }, sub: { marginTop: U.u6, marginBottom: U.u14 },
  shut: { paddingHorizontal: U.u24, justifyContent: 'center', overflow: 'hidden' }, line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: U.u12 }, name: { flexShrink: 1 },
  fix: { paddingBottom: U.u12, paddingTop: U.u4 }, open: { paddingHorizontal: U.u24, paddingTop: U.u12, paddingBottom: U.u6, overflow: 'hidden' }, cue: { minHeight: U.u44, justifyContent: 'center' }, figure: { flex: 1, minHeight: 0 },
  rest: { paddingHorizontal: U.u24, justifyContent: 'center', overflow: 'hidden' }, rail: { paddingHorizontal: U.u24, paddingBottom: U.u8, justifyContent: 'flex-end', gap: U.u10 }, under: { flexDirection: 'row', justifyContent: 'space-between', minHeight: U.u44 },
});
