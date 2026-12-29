// 4. The stack. The whole session lies on one screen as bands of colour, first at the top and last at the bottom. The one you
// are in stands open and the others stay shut. A rest is a band that closes by itself as its time runs out.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Person } from './figure/Person';
import { Btn, clock, ease, Said, SetControls, SLOW, Stepper, T, TopLine, useMain, Word } from './kit';
import { moveOf, MOVES, PLAN, reps, SESSION, summary } from './model';
import { mix, type Tone } from './palette';
import { useX } from './session';

export function V4() {
  const x = useX(), { s, go, tone, palette } = x, main = useMain(), [fix, setFix] = useState<number | null>(null), [cue, setCue] = useState(0);
  const resting = s.phase === 'rest' && !s.held, working = s.phase === 'work' && !s.held, live = s.phase !== 'today' && s.phase !== 'done';
  const flow = ease('height,background-color', SLOW, x.calm), roomy = x.scale > 1;
  const quiet = (i: number): Tone => ({ ...palette.ready, bg: mix(palette.today.bg, palette.ready.bg, live ? 0.15 + 0.13 * i : 0.2 + 0.18 * i) });
  const past: Tone = { ...palette.work, bg: mix(palette.today.bg, palette.work.bg, 0.55) };
  // Every band has a height of its own, so opening one and closing another is one movement.
  const shut = x.tight ? 44 : 50, fixH = 72, extra = fix !== null && s.sets[fix] ? fixH : 0, restH = resting ? Math.round((x.tight ? 96 : 116) + (x.tight ? 30 : 150) * (s.left / s.whole)) : 0;
  const top = live ? 52 : x.tight ? 168 : 196, last = live ? 0 : s.said ? 142 : 98, openH = x.h - top - shut * 4 - restH - extra, each = (x.h - top - last - extra) / 5;
  const tall = (h: number) => (roomy ? { minHeight: h } : { height: h });
  const band = (i: number) => {
    const step = PLAN[i], m = MOVES[step.move], d = s.sets[i], open = live && i === s.at, c = d ? past : open ? (resting ? palette.ready : tone) : quiet(i), fixing = fix === i && !!d;
    const weight = d ? d.weight : m.weight, line = `${reps(d ? d.reps : m.reps, m)}${weight ? `, ${weight} lb` : ''}`;
    if (!open) return (
      <Pressable key={i} testID={`band-${i}`} disabled={!d} onPress={() => setFix(fixing ? null : i)} accessibilityRole="button" accessibilityLabel={`${m.name}, set ${step.set}. ${line}.${d ? ' Saved. Tap to correct it.' : ''}`}
        style={[p.shut, tall((live ? shut : each) + (fixing ? fixH : 0)), { backgroundColor: c.bg }, flow]}>
        <View style={p.line}><T size={19} face="book" color={c.ink} style={p.name}>{!live ? `${m.name}, set ${step.set}` : i === s.at + 1 || step.set === 1 ? `${m.name}, set ${step.set}` : `Set ${step.set}`}</T><T size={16} color={c.soft}>{line}</T></View>
        {fixing ? <View style={p.fix}><Stepper id="fix" name="repetitions" value={String(d.reps)} unit={m.each || 'repetitions'} tone={c} size={28} less={() => go({ type: 'fix', index: i, by: -1 })} more={() => go({ type: 'fix', index: i, by: 1 })} /></View> : null}
      </Pressable>
    );
    return (
      <View key={i} style={[p.open, tall(openH), { backgroundColor: c.bg }, flow]}>
        <View style={p.line}>
          <T size={x.tight ? 28 : 36} face="serif" color={c.ink} header style={p.name}>{m.name}</T>
          <T size={17} color={c.soft}>{`Set ${step.set} of ${m.sets}`}</T>
        </View>
        <Pressable testID="cue" accessibilityRole="button" accessibilityLabel={`${m.cues[cue]} Tap for the next cue.`} onPress={() => setCue((cue + 1) % 3)}>
          <T size={20} face="book" color={c.soft}>{s.held ? 'Your place is kept here.' : s.phase === 'ready' && step.set === 1 ? m.setup : m.cues[cue]}</T>
        </Pressable>
        <View style={p.figure}>{resting || x.scale > 1 || x.h < 640 ? null : <Person move={m.figure} mode={working ? 'show' : 'stand'} yaw={1.1} zoom={1.06} calm={x.calm} label={`A person doing a ${m.name.toLowerCase()}`} />}</View>
        <SetControls tone={c} size={28} />
        <Btn id="main" label={resting ? 'Start sooner' : main.label} tone={c} onPress={() => { setFix(null); setCue(0); main.act(); }} />
        <View style={p.under}>
          {resting ? <><Word id="more" color={c.ink} label="Rest longer" onPress={() => go({ type: 'more' })} /><Word id="finish" color={c.ink} label="Finish here" onPress={() => go({ type: 'finish' })} /></>
            : <Word id="hold" color={c.ink} label={s.held ? 'Finish here' : 'Something came up'} onPress={() => go({ type: s.held ? 'finish' : 'hold' })} />}
        </View>
      </View>
    );
  };
  const rest = resting ? (
    <View key="rest" style={[p.rest, tall(restH), { backgroundColor: palette.rest.bg }, ease('height', 1000, x.calm)]}>
      <View style={p.line}><T size={x.tight ? 44 : 60} face="serif" lh={1} color={palette.rest.ink} testID="clock">{clock(s.left)}</T><T size={18} color={palette.rest.soft}>Resting</T></View>
      <Said color={palette.rest.ink} />
    </View>
  ) : null;
  const crown = live ? (s.sets[0] ? past : quiet(0)) : tone;
  return (
    <ScrollView style={[StyleSheet.absoluteFill, { backgroundColor: live ? quiet(4).bg : palette.today.bg }]} scrollEnabled={roomy} showsVerticalScrollIndicator={false}>
      <View style={[p.head, tall(top), { backgroundColor: crown.bg }, ease('background-color', SLOW, x.calm)]}>
        <TopLine color={crown.ink} left={live ? `${s.held ? 'On hold' : resting ? 'Resting' : working ? 'Working' : 'Getting ready'}` : s.phase === 'done' ? 'Finished' : SESSION.day} />
        {live ? null : <T size={x.tight ? 36 : 46} face="serif" color={tone.ink} header>{s.phase === 'done' ? 'Every set is in its place' : s.saved ? 'Saved for today' : SESSION.name}</T>}
        {live ? null : <T size={20} face="book" color={tone.soft} style={p.sub}>{s.phase === 'done' ? `${summary(s)} Tap a band to correct it.` : s.saved ? 'Thursday is next, with your back and arms.' : `Five sets, from top to bottom, in about ${SESSION.minutes} minutes.`}</T>}
      </View>
      {PLAN.map((_, i) => (rest && i === s.at ? [rest, band(i)] : band(i)))}
      {live ? null : <View style={[p.last, tall(last), { backgroundColor: s.phase === 'done' ? tone.bg : quiet(4).bg }]}>{s.said ? <Said color={s.phase === 'done' ? tone.ink : palette.ready.ink} /> : null}<Btn id="main" label={main.label} onPress={() => { setFix(null); main.act(); }} /></View>}
    </ScrollView>
  );
}
const p = StyleSheet.create({
  head: { paddingHorizontal: 24, paddingTop: 8 }, sub: { marginTop: 6, marginBottom: 14 },
  shut: { paddingHorizontal: 24, justifyContent: 'center', overflow: 'hidden' }, line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }, name: { flexShrink: 1 },
  fix: { paddingBottom: 12, paddingTop: 4 }, open: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 6, gap: 8, overflow: 'hidden' },
  figure: { flex: 1, minHeight: 0 }, under: { flexDirection: 'row', justifyContent: 'space-between' }, rest: { paddingHorizontal: 24, justifyContent: 'center', overflow: 'hidden' }, last: { paddingHorizontal: 24, paddingBottom: 20, justifyContent: 'flex-end' },
});
