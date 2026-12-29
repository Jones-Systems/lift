// 10. The stack, in one colour. The arrangement of version 4 as sheets with soft shoulders that lie over one another, all in the
// app's own green. Depth tells the state instead of hue: the deepest sheet is now, a lighter one is done, the palest are to come.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Person } from './figure/Person';
import { Btn, clock, ease, Look, Said, SetControls, Stepper, T, TopLine, useMain, Word } from './kit';
import { moveOf, MOVES, PLAN, reps, SESSION, setsDone, summary, upper, words } from './model';
import { DAY, FULL, mix, type Palette, type Tone } from './palette';
import { useX } from './session';

/** One green, from nearly paper to a middling tone. The words on it are always dark. */
const shade = (p: Palette, k: number): Tone => ({ ...p.work, bg: mix(p.today.bg, p.work.bg, k) });
const single = (p: Palette): Palette => ({ today: p.today, ready: shade(p, 0.72), work: shade(p, 1), rest: { ...shade(p, 0.3), bg: mix(p.today.bg, p.rest.bg, 0.6) }, done: shade(p, 0.72), held: p.held });
const ONE = single(FULL), ONE_PALE = single(DAY);
const LAP = 26, WHEN = ['First', 'Second', 'Third'];

export function V10() { return <Look full={ONE} day={ONE_PALE}><Sheets /></Look>; }

function Sheets() {
  const x = useX(), { s, go, tone, palette } = x, main = useMain(), [fix, setFix] = useState<number | null>(null), [cue, setCue] = useState(0);
  const resting = s.phase === 'rest' && !s.held, working = s.phase === 'work' && !s.held, live = s.phase !== 'today' && s.phase !== 'done';
  const quiet = (i: number) => shade(palette, 0.04 + 0.05 * i), past = shade(palette, 0.5);
  const flow = ease('height,background-color', 1200, x.calm), head = live ? 58 : x.tight ? 168 : 214, shut = x.tight ? 46 : 54, fixH = 74, foot = live ? 0 : s.phase === 'done' || s.said ? 150 : 104;
  const restH = resting ? Math.round((x.tight ? 92 : 112) + (x.tight ? 44 : 150) * (s.left / s.whole)) : 0, extra = fix !== null && s.sets[fix] ? fixH : 0;
  const openH = x.h - head - shut * 4 - restH - extra, each = (x.h - head - foot - extra) / 5;
  const roomy = x.scale > 1, tall = (h: number) => (roomy ? { minHeight: h } : { height: h });
  const sheet = (i: number) => {
    const step = PLAN[i], m = MOVES[step.move], d = s.sets[i], open = live && i === s.at, c = d ? past : open ? (resting ? palette.ready : tone) : quiet(i), fixing = fix === i && !!d;
    const line = `${reps(d ? d.reps : m.reps, m)}${m.weight ? `, ${d ? d.weight : m.weight} lb` : ''}`, h = open ? openH : (live ? shut : each) + (fixing ? fixH : 0);
    return (
      <View key={i} style={[p.sheet, tall(h + LAP), { marginBottom: -LAP, backgroundColor: c.bg, zIndex: i + 1 + (i >= s.at ? 1 : 0) }, flow]}>
        {open ? (
          <View style={[p.open, tall(h)]}>
            <View style={p.line}><T size={x.tight ? 32 : 42} face="lightItalic" color={c.ink} header style={p.name}>{m.name}</T><T size={17} color={c.soft}>{`${WHEN[step.set - 1]} of ${words(m.sets)}`}</T></View>
            <Pressable testID="cue" accessibilityRole="button" accessibilityLabel={`${m.cues[cue]} Tap for the next cue.`} onPress={() => setCue((cue + 1) % 3)} style={p.cue}><T size={20} face="book" color={c.soft}>{s.held ? 'Your place is kept here.' : s.phase === 'ready' && step.set === 1 ? m.setup : m.cues[cue]}</T></Pressable>
            <View style={p.figure}>{resting || x.scale > 1 || x.h < 640 ? null : <Person move={m.figure} mode={working ? 'show' : 'stand'} yaw={1.2} zoom={1.08} calm={x.calm} label={`A person doing a ${m.name.toLowerCase()}`} />}</View>
            <SetControls tone={c} size={34} plain />
            <Btn id="main" label={resting ? 'Start sooner' : main.label} tone={c} style={p.main} onPress={() => { setFix(null); setCue(0); main.act(); }} />
            <View style={p.under}>
              {resting ? <><Word id="more" color={c.ink} label="Rest longer" onPress={() => go({ type: 'more' })} /><Word id="finish" color={c.ink} label="Finish here" onPress={() => go({ type: 'finish' })} /></>
                : <Word id="hold" color={c.ink} label={s.held ? 'Finish here' : 'Something came up'} onPress={() => go({ type: s.held ? 'finish' : 'hold' })} />}
            </View>
          </View>
        ) : (
          <Pressable testID={`band-${i}`} disabled={!d} onPress={() => setFix(fixing ? null : i)} accessibilityRole="button" accessibilityLabel={`${m.name}, set ${step.set}. ${line}.${d ? ' Saved. Tap to correct it.' : ''}`} style={[p.shut, tall(h)]}>
            <View style={p.line}><T size={live ? 20 : 25} face="italic" color={c.ink} style={p.name}>{step.set === 1 || !live || i === s.at + 1 ? m.name : `${WHEN[step.set - 1]} set`}</T><T size={17} color={c.soft}>{line}</T></View>
            {fixing ? <View style={p.fix}><Stepper id="fix" plain name="repetitions" value={String(d.reps)} tone={c} size={30} less={() => go({ type: 'fix', index: i, by: -1 })} more={() => go({ type: 'fix', index: i, by: 1 })} /></View> : null}
          </Pressable>
        )}
      </View>
    );
  };
  const rest = (
    <View key="rest" pointerEvents={resting ? 'auto' : 'none'} style={[p.sheet, resting ? tall(restH + LAP) : { height: 0 }, { marginBottom: resting ? -LAP : 0, backgroundColor: palette.rest.bg, zIndex: s.at + 1 }, ease('height', resting && s.left < s.whole - 1 ? 1000 : 1200, x.calm)]}>
      {resting ? <View style={[p.shut, tall(restH)]}><View style={p.line}><T size={x.tight ? 46 : 64} face="lightItalic" lh={1} color={palette.rest.ink} testID="clock">{clock(s.left)}</T><T size={18} color={palette.rest.soft}>Resting</T></View><Said color={palette.rest.ink} /></View> : null}
    </View>
  );
  const top = live ? (s.sets[0] ? past : palette.today) : s.phase === 'done' ? palette.done : palette.today;
  return (
    <ScrollView scrollEnabled={roomy} showsVerticalScrollIndicator={false} style={[StyleSheet.absoluteFill, { backgroundColor: top.bg }, ease('background-color', 1200, x.calm)]}>
      <View style={[p.head, tall(head)]}>
        <TopLine color={top.ink} left={live ? `${s.held ? 'On hold' : resting ? 'Resting' : working ? 'Working' : 'Getting ready'}` : s.phase === 'done' ? 'Finished' : SESSION.day} />
        {live ? null : <T size={x.tight ? 40 : 54} face="lightItalic" color={top.ink} header>{s.phase === 'done' ? `${upper(words(setsDone(s)))} sets, done` : s.saved ? 'Saved for today' : SESSION.name}</T>}
        {live ? null : <T size={20} face="book" color={top.soft}>{s.phase === 'done' ? summary(s) : s.saved ? 'Thursday is next, with your back and arms.' : 'Five sheets, five sets, about sixteen minutes.'}</T>}
      </View>
      {PLAN.map((_, i) => (i === s.at && live ? [rest, sheet(i)] : sheet(i)))}
      {live ? null : <View style={[p.last, tall(foot), { backgroundColor: palette.done.bg, zIndex: 9 }]}>{s.said ? <Said color={palette.done.ink} /> : null}<Btn id="main" tone={palette.done} style={p.main} label={main.label} onPress={() => { setFix(null); main.act(); }} /></View>}
    </ScrollView>
  );
}
const p = StyleSheet.create({
  head: { paddingHorizontal: 26, paddingTop: 6 }, sheet: { borderTopLeftRadius: LAP, borderTopRightRadius: LAP, overflow: 'hidden', shadowColor: '#193D38', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: -3 } },
  shut: { paddingHorizontal: 26, justifyContent: 'center' }, line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }, name: { flexShrink: 1 }, fix: { height: 58, justifyContent: 'center' },
  open: { paddingHorizontal: 26, paddingTop: 18, paddingBottom: 6, gap: 6 }, cue: { minHeight: 44, justifyContent: 'center' }, figure: { flex: 1, minHeight: 0 }, under: { flexDirection: 'row', justifyContent: 'space-between' }, main: { borderRadius: 16 },
  last: { paddingHorizontal: 26, paddingBottom: 22, justifyContent: 'flex-end', borderTopLeftRadius: LAP, borderTopRightRadius: LAP },
});
