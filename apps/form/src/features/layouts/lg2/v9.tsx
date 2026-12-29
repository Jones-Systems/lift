// 9. The level, as a horizon. The arrangement of version 3 in another treatment: mostly paper, with one quiet tone below a
// line. The number stands on the line and is carried up by it while you rest. While you work, the person stands there too.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Layers, useSpan } from './field';
import { Person } from './figure/Person';
import { Big, Btn, ease, Said, SetControls, setLine, T, TopLine, useMain, Word } from './kit';
import { load, moveOf, PLAN, SESSION, setsDone, stepOf, summary, words } from './model';
import { DOWN, UP, usePace } from './pace';
import { useX } from './session';
import { U } from './tokens';

export function V9() {
  const x = useX(), { s, go, tone, palette } = x, m = moveOf(s), main = useMain(), [paced, setPaced] = useState(false);
  const working = s.phase === 'work' && !s.held, resting = s.phase === 'rest' && !s.held, on = paced && working;
  const pace = usePace(s.reps, m.each ? 2 : 1, on, () => setPaced(false)), share = resting ? 1 - s.left / s.whole : 0;
  useEffect(() => { setPaced(false); }, [s.phase, s.at, s.held]);
  const span = useSpan(s.phase === 'today' ? 0 : 290), foot = span.roomy ? span.foot + 40 : x.tight ? 236 : 268, room = span.H - foot - (span.roomy ? span.head + 210 : x.tight ? 190 : 250);
  const level = foot + Math.round(resting ? room * share : on ? (pace.low ? 4 : room * 0.34) : working ? room * 0.12 : s.phase === 'ready' ? room * 0.5 : s.phase === 'done' ? room * 0.75 : room * 0.2);
  const ms = on ? (pace.low ? DOWN : UP) : resting ? 1000 : 1800, bare = s.phase === 'today' || s.phase === 'done';
  const big = x.tight ? 150 : 210, number = s.phase === 'done' ? setsDone(s) : resting ? s.left : on ? pace.count : s.reps;
  const line = s.phase === 'done' ? `of ${words(PLAN.length)} sets` : resting ? 'seconds of rest left' : on ? `${pace.low ? 'Lower' : 'Rise'}${m.each ? `, ${pace.left ? 'left' : 'right'} leg back` : ''}` : `${m.each || 'repetitions'}, ${load(s.weight).toLowerCase()}`;
  const ground = s.phase === 'today' || resting ? palette.ready.bg : tone.bg;
  return (
    <Layers bg={resting ? palette.rest.bg : palette.today.bg} ms={1800} H={span.H}>
      <View pointerEvents="none" style={[p.low, { height: level, backgroundColor: ground }, ease('height,background-color', ms, x.calm)]} />
      {(working || (s.phase === 'today' && !s.saved)) && !span.roomy ? <View style={[p.person, { bottom: level - 34, height: Math.min(x.h - level - (working ? 60 : 180), 430) }, ease('bottom', ms, x.calm)]}><Person move={m.figure} mode={on || !working ? 'stand' : 'show'} yaw={1.1} zoom={1.02} top={0} bottom={0} calm={x.calm} label={`A person doing a ${m.name.toLowerCase()}`} /></View> : null}
      <View onLayout={span.onHead} style={p.head}>
        <TopLine left={bare ? undefined : s.held ? 'On hold' : resting ? `Resting before set ${words(stepOf(s).set)}` : `${working ? 'Working' : 'Getting ready'}, ${setLine(x).toLowerCase()}`} />
        {s.phase === 'today' ? <T size={x.tight ? 48 : 62} face="serif" header>{s.saved ? 'Done for today' : SESSION.name}</T> : bare || resting ? null : <T size={x.tight ? 30 : 36} face="book" header style={working ? p.narrow : null}>{m.name}</T>}
        {s.phase === 'ready' ? <T size={20} face="book" color={tone.soft} style={p.gap}>{stepOf(s).set === 1 ? m.setup : m.cues[2]}</T> : null}
        {working ? <T size={20} face="italic" color={tone.soft} style={[p.gap, p.narrow]}>{m.cues[0]}</T> : null}
        {s.phase === 'today' ? <T size={22} face="book" color={tone.soft} style={p.gap}>{s.saved ? 'Thursday is next, with your back and arms.' : 'Three sets of lunges and two of calf raises, in about sixteen minutes.'}</T> : null}
        {s.phase === 'done' ? <T size={24} face="book" style={p.gap}>{summary(s)}</T> : null}
      </View>
      {s.phase === 'today' ? null : (
        <View pointerEvents="none" style={[p.rides, { bottom: level - (x.tight ? 32 : 36) }, ease('bottom', ms, x.calm)]}>
          <Big size={big} id="number">{number}</Big>
          <T size={21} face="book">{line}</T>
        </View>
      )}
      <View onLayout={span.onFoot} style={p.foot}>
        {s.phase === 'ready' || s.phase === 'work' ? <SetControls size={30} /> : s.said ? <Said /> : null}
        <Btn id="main" label={main.label} onPress={main.act} style={p.main} />
        <View style={p.under}>
          {working ? <><Word id="pace" label={on ? 'Stop the pace' : 'Keep pace with me'} onPress={() => setPaced(!on)} /><Word id="hold" label="Pause" onPress={() => go({ type: 'hold' })} /></> : null}
          {resting ? <><Word id="more" label="Rest longer" onPress={() => go({ type: 'more' })} /><Word id="finish" label="Finish here" onPress={() => go({ type: 'finish' })} /></> : null}
          {s.held ? <Word id="finish" label="Finish here" onPress={() => go({ type: 'finish' })} /> : null}
          {s.phase === 'today' && !s.saved && !s.later ? <Word id="later" label="Move it to tomorrow" onPress={() => go({ type: 'later' })} /> : null}
        </View>
      </View>
    </Layers>
  );
}
const p = StyleSheet.create({
  low: { position: 'absolute', left: 0, right: 0, bottom: 0 }, person: { position: 'absolute', right: -U.u14, width: U.part58 }, head: { position: 'absolute', top: U.u12, left: U.u28, right: U.u28 }, gap: { marginTop: U.u8 }, narrow: { maxWidth: U.part62 },
  rides: { position: 'absolute', left: U.u26, right: U.u26 }, foot: { position: 'absolute', left: U.u26, right: U.u26, bottom: U.u16, gap: U.u12 }, main: { borderRadius: U.u14 }, under: { flexDirection: 'row', justifyContent: 'space-between', minHeight: U.u44, flexWrap: 'wrap', columnGap: U.u18 },
});
