// 8. The room, with the colour on the floor. The arrangement of version 2 in another treatment: the wall stays paper and only
// the floor carries the state, the person stands larger and is seen from the side, the lettering is centred and italic, and
// the controls have no outlines. The view turns once when a set begins, and then holds still.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Layers, useSpan } from './field';
import { Person } from './figure/Person';
import { Btn, clock, ease, Said, SetControls, setLine, T, TopLine, useMain, Word } from './kit';
import { moveOf, SESSION, setsDone, stepOf, summary } from './model';
import { mix } from './palette';
import { useX } from './session';
import { U } from './tokens';

export function V8() {
  const x = useX(), { s, go, tone, palette } = x, m = moveOf(s), main = useMain(), [cue, setCue] = useState(0), [again, setAgain] = useState(0);
  const span = useSpan(110);
  const resting = s.phase === 'rest' && !s.held, working = s.phase === 'work' && !s.held, bare = s.phase === 'today' || s.phase === 'done', short = x.h < 740;
  const passed = resting ? 1 - s.left / s.whole : 0, floor = s.phase === 'today' ? palette.ready.bg : resting ? mix(palette.rest.bg, palette.ready.bg, passed * passed) : tone.bg;
  const top = short ? 146 : 178, bottom = span.roomy ? span.foot + 50 : short ? 214 : 250, title = s.phase === 'done' ? (setsDone(s) < 5 ? 'Finished for today' : 'All five sets') : s.saved ? 'Done for today' : bare ? SESSION.name : resting ? clock(s.left) : m.name;
  return (
    <Layers bg={palette.today.bg} ms={0} H={span.H}>
      <View pointerEvents="none" style={[p.floor, { height: bottom + (short ? 52 : 74), backgroundColor: floor }, ease('background-color', resting ? 1000 : 1600, x.calm)]} />
      {span.roomy ? null : <Person move={m.figure} mode={working ? 'show' : 'stand'} again={again} yaw={working ? 1.5 : resting ? -0.45 : 0.2} pitch={0.03} zoom={1.1} top={top} bottom={bottom} calm={x.calm} label={`A person doing a ${m.name.toLowerCase()}`} />}
      <View onLayout={span.onHead} style={p.head}>
        <TopLine left={bare || resting ? undefined : s.held ? 'On hold' : `${working ? 'Working' : 'Getting ready'}, ${setLine(x).toLowerCase()}`} />
        <T size={resting ? (short ? 64 : 88) : short ? 38 : 48} face="lightItalic" center header testID={resting ? 'clock' : undefined} lh={1.06}>{title}</T>
        {bare ? null : <T size={20} face="book" center color={tone.soft}>{s.held ? 'Your place is kept.' : resting ? `before set ${stepOf(s).set} of the ${m.many}` : working ? m.cues[cue] : m.weight === null ? 'No weight for this one. Stand near a wall.' : m.cues[0]}</T>}
      </View>
      <View style={[p.side, { bottom: span.roomy ? span.foot + 26 : bottom - (short ? 56 : 72) }]}>
        {working ? <><Word id="cue" label="Next cue" onPress={() => setCue((cue + 1) % 3)} /><Word id="hold" label="Pause" onPress={() => go({ type: 'hold' })} /><Word id="again" label="Show again" onPress={() => setAgain(again + 1)} /></> : null}
        {resting ? <><Word id="more" label="Rest longer" onPress={() => go({ type: 'more' })} />{s.said ? <Word id="undo" label="Undo last set" onPress={() => go({ type: 'undo' })} /> : null}<Word id="finish" label="Finish here" onPress={() => go({ type: 'finish' })} /></> : null}
        {s.held ? <Word id="finish" label="Finish here" onPress={() => go({ type: 'finish' })} /> : null}
      </View>
      <View onLayout={span.onFoot} style={p.rail}>
        {bare ? (
          <View>
            <T size={21} face="book" center>{s.phase === 'done' ? summary(s) : s.saved ? 'Thursday is next, with your back and arms.' : 'Three sets of lunges with 15 lb, then two of calf raises. About sixteen minutes.'}</T>
            {s.said ? <Said center /> : null}
          </View>
        ) : <SetControls size={x.tight ? 34 : 42} plain />}
        <Btn id="main" label={main.label} onPress={() => { setCue(0); setAgain(0); main.act(); }} />
      </View>
    </Layers>
  );
}
const p = StyleSheet.create({
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0 }, head: { position: 'absolute', top: U.u12, left: U.u26, right: U.u26, gap: U.u4 }, side: { position: 'absolute', left: U.u28, right: U.u28, flexWrap: 'wrap', columnGap: U.u14, flexDirection: 'row', justifyContent: 'space-between' },
  rail: { position: 'absolute', left: U.u24, right: U.u24, bottom: U.u22, gap: U.u16 },
});
