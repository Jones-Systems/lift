// 10. The stack, in one colour. The arrangement of version 4 as sheets with soft shoulders that lie over one another, all in the
// app's own green. Depth tells the state instead of hue: the deepest sheet is now, a lighter one is done, the palest are to come.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Person } from './figure/Person';
import { Btn, clock, ease, Look, Said, SetControls, Stepper, T, TopLine, useMain, Word } from './kit';
import { MOVES, PLAN, reps, SESSION, setsDone, summary, upper, words } from './model';
import { DAY, FULL, mix, type Palette, type Tone } from './palette';
import { useX } from './session';
import { SHADE, U } from './tokens';

/** One green, from nearly paper to a middling tone. The words on it are always dark. */
const shade = (p: Palette, k: number): Tone => ({ ...p.work, bg: mix(p.today.bg, p.work.bg, k) });
const single = (p: Palette): Palette => ({ today: p.today, ready: shade(p, 0.78), work: shade(p, 1), rest: shade(p, 0.24), done: shade(p, 0.78), held: p.held });
const ONE = single(FULL), ONE_PALE = single(DAY);
const LAP = 26, FIX = 74, MOVE = 1200, WHEN = ['First', 'Second', 'Third'];

export function V10() { return <Look full={ONE} day={ONE_PALE}><Sheets /></Look>; }

function Sheets() {
  const x = useX(), { s, go, tone, palette } = x, main = useMain(), [fix, setFix] = useState<number | null>(null), [cue, setCue] = useState(0);
  const resting = s.phase === 'rest' && !s.held, working = s.phase === 'work' && !s.held, live = s.phase !== 'today' && s.phase !== 'done', roomy = x.scale > 1;
  const quiet = (i: number) => shade(palette, 0.03 + 0.045 * i), past = shade(palette, 0.5), now = resting ? palette.ready : tone, foot = live ? now : palette.done;
  const flow = ease('height,background-color', MOVE, x.calm), tall = (h: number) => (roomy ? { minHeight: h } : { height: h });
  const head = live ? 56 : x.tight ? 160 : 204, shut = x.tight ? 44 : 50, rail = live ? (x.tight ? 198 : 212) : x.tight ? 138 : 150, extra = fix !== null && s.sets[fix] ? FIX : 0;
  const restH = resting ? Math.round((x.tight ? 92 : 112) + (x.tight ? 20 : 120) * (s.left / s.whole)) : 0, openH = x.h - head - shut * 4 - restH - extra - rail, each = (x.h - head - rail - extra) / 5;

  const sheet = (i: number) => {
    const step = PLAN[i], m = MOVES[step.move], d = s.sets[i], open = live && i === s.at, c = d ? past : open ? now : quiet(i), fixing = fix === i && !!d;
    const line = `${reps(d ? d.reps : m.reps, m)}${m.weight ? `, ${d ? d.weight : m.weight} lb` : ''}`, h = open ? openH : (live ? shut : each) + (fixing ? FIX : 0);
    return (
      <View key={i} style={[p.sheet, tall(h + LAP), roomy ? p.under2 : null, { backgroundColor: c.bg, zIndex: i + 1 + (i >= s.at ? 1 : 0) }, flow]}>
        {open ? (
          <View style={[p.open, tall(h)]}>
            <View style={p.line}><T size={x.tight ? 31 : 42} face="lightItalic" color={c.ink} header style={p.name}>{m.name}</T><T size={17} color={c.soft}>{`${WHEN[step.set - 1]} of ${words(m.sets)}`}</T></View>
            <Pressable testID="cue" accessibilityRole="button" accessibilityLabel={`${m.cues[cue]} Tap for the next cue.`} onPress={() => setCue((cue + 1) % 3)} style={p.cue}><T size={20} face="book" color={c.soft}>{s.held ? 'Your place is kept here.' : s.phase === 'ready' && step.set === 1 ? m.setup : m.cues[cue]}</T></Pressable>
            {resting || roomy ? null : <View style={p.figure}><Person move={m.figure} mode={working ? 'show' : 'stand'} yaw={1.3} zoom={1.1} calm={x.calm} label={`A person doing a ${m.name.toLowerCase()}`} /></View>}
          </View>
        ) : (
          <Pressable testID={`band-${i}`} disabled={!d} onPress={() => setFix(fixing ? null : i)} accessibilityRole="button" accessibilityLabel={`${m.name}, set ${step.set}. ${line}.${d ? ' Saved. Tap to correct it.' : ''}`} style={[p.shut, tall(h)]}>
            <View style={p.line}><T size={live ? 20 : 25} face="italic" color={c.ink} style={p.name}>{step.set === 1 || (live && i === s.at + 1) ? m.name : `${WHEN[step.set - 1]} set`}</T><T size={17} color={c.soft}>{line}</T></View>
            {fixing ? <View style={p.fix}><Stepper id="fix" plain name="repetitions" value={String(d.reps)} tone={c} size={30} less={() => go({ type: 'fix', index: i, by: -1 })} more={() => go({ type: 'fix', index: i, by: 1 })} /></View> : null}
          </Pressable>
        )}
      </View>
    );
  };
  const rest = (
    <View key="rest" pointerEvents={resting ? 'auto' : 'none'} style={[p.sheet, resting ? tall(restH + LAP) : { height: 0 }, { marginBottom: resting ? -LAP : 0, backgroundColor: palette.rest.bg, zIndex: s.at + 1 }, ease('height', resting && s.left < s.whole - 1 ? 1000 : MOVE, x.calm)]}>
      {resting ? <View style={[p.shut, tall(restH)]}><View style={p.line}><T size={x.tight ? 46 : 64} face="lightItalic" lh={1} color={palette.rest.ink} testID="clock">{clock(s.left)}</T><T size={18} color={palette.rest.soft}>Resting</T></View><Said color={palette.rest.ink} /></View> : null}
    </View>
  );
  const top = live ? (s.sets[0] ? past : palette.today) : s.phase === 'done' ? palette.done : palette.today;
  return (
    <ScrollView scrollEnabled={roomy} showsVerticalScrollIndicator={false} style={[StyleSheet.absoluteFill, { backgroundColor: top.bg }, ease('background-color', MOVE, x.calm)]}>
      <View style={[p.head, tall(head)]}>
        <TopLine color={top.ink} left={live ? (s.held ? 'On hold' : resting ? 'Resting' : working ? 'Working' : 'Getting ready') : s.phase === 'done' ? 'Finished' : SESSION.day} />
        {live ? null : <T size={x.tight ? 40 : 54} face="lightItalic" color={top.ink} header lh={1.1}>{s.phase === 'done' ? `${upper(words(setsDone(s)))} sets, done` : s.saved ? 'Saved for today' : SESSION.name}</T>}
        {live ? null : <T size={20} face="book" color={top.soft}>{s.phase === 'done' ? summary(s) : s.saved ? 'Thursday is next, with your back and arms.' : 'Five sheets for five sets, in about sixteen minutes.'}</T>}
      </View>
      {PLAN.map((_, i) => (i === s.at && live ? [rest, sheet(i)] : sheet(i)))}
      <View style={[p.sheet, p.rail, tall(rail), { backgroundColor: foot.bg }, ease('background-color', MOVE, x.calm)]}>
        {live ? <SetControls tone={foot} size={30} plain /> : null}
        <Btn id="main" label={resting ? 'Start sooner' : main.label} tone={foot} style={p.main} onPress={() => { setFix(null); setCue(0); main.act(); }} />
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
  under2: { paddingBottom: LAP }, head: { paddingHorizontal: U.u26, paddingTop: U.u6 }, sheet: { borderTopLeftRadius: LAP, borderTopRightRadius: LAP, marginBottom: -LAP, overflow: 'hidden', shadowColor: SHADE, shadowOpacity: U.faint, shadowRadius: U.u14, shadowOffset: { width: 0, height: -U.u3 } },
  shut: { paddingHorizontal: U.u26, justifyContent: 'center' }, line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: U.u12 }, name: { flexShrink: 1 }, fix: { height: U.u58, justifyContent: 'center' },
  open: { paddingHorizontal: U.u26, paddingTop: U.u16, paddingBottom: U.u4 }, cue: { minHeight: U.u44, justifyContent: 'center' }, figure: { flex: 1, minHeight: 0 }, under: { flexDirection: 'row', justifyContent: 'space-between', minHeight: U.u44 }, main: { borderRadius: U.u16 },
  rail: { marginBottom: 0, zIndex: 9, paddingHorizontal: U.u26, paddingBottom: U.u8, justifyContent: 'flex-end', gap: U.u10 },
});
