// 2. The room. The person stands at full height and the colour is the room around them, from edge to edge. While you rest the
// room itself changes, a little every second, until it has the colour of getting ready. One rail at the bottom never moves.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Layers, useSpan } from './field';
import { Person } from './figure/Person';
import { Btn, clock, Said, SetControls, setLine, T, TopLine, useMain, Word } from './kit';
import { MOVES, moveOf, SESSION, setsDone, stepOf, summary } from './model';
import { mix } from './palette';
import { useX } from './session';
import { U } from './tokens';

export function V2() {
  const x = useX(), { s, go, tone, palette } = x, m = moveOf(s), main = useMain();
  const [cue, setCue] = useState(0), [again, setAgain] = useState(0);
  const span = useSpan(110);
  const resting = s.phase === 'rest' && !s.held, working = s.phase === 'work' && !s.held, passed = resting ? 1 - s.left / s.whole : 0;
  const bg = resting ? mix(palette.rest.bg, palette.ready.bg, passed * passed) : tone.bg;
  const bare = s.phase === 'today' || s.phase === 'done', short = x.h < 740;
  const top = bare ? (short ? 104 : 124) : short ? 132 : 160, bottom = span.roomy ? span.foot + 30 : bare ? (short ? 190 : 220) : short ? 212 : 232;
  const title = s.phase === 'done' ? (setsDone(s) < 5 ? 'Finished for today' : 'All five sets') : s.saved ? 'Done for today' : bare ? SESSION.name : m.name;
  return (
    <Layers bg={bg} ms={1000} H={span.H}>
      {span.roomy ? null : <Person move={m.figure} mode={working ? 'show' : 'stand'} again={again} yaw={working ? 1.05 : resting ? 0.35 : 0.6} pitch={0.08} zoom={1.04} top={top} bottom={bottom} calm={x.calm}
        label={`A person doing a ${m.name.toLowerCase()}`} />}
      <View onLayout={span.onHead} style={p.head}>
        <TopLine left={bare || resting ? undefined : s.held ? 'On hold' : `${working ? 'Working' : 'Getting ready'}, ${setLine(x).toLowerCase()}`} />
        {resting
          ? <View style={p.time}><T size={short ? 60 : 76} face="serif" lh={1} testID="clock">{clock(s.left)}</T><T size={18} color={tone.soft} style={p.till}>{`before set ${stepOf(s).set} of the ${m.many}`}</T></View>
          : <T size={short ? 34 : 40} face="serif" header>{title}</T>}
        {bare || resting ? null : <T size={19} color={tone.soft}>{s.held ? 'Your place is kept.' : working ? m.cues[cue] : m.weight === null ? 'No weight for this one. Stand near a wall.' : m.cues[0]}</T>}
      </View>
      <View style={[p.side, { bottom: span.roomy ? span.foot + 26 : bottom - (short ? 34 : 40) }]}>
        {working ? <><Word id="cue" label="Next cue" onPress={() => setCue((cue + 1) % 3)} /><Word id="hold" label="Pause" onPress={() => go({ type: 'hold' })} /><Word id="again" label="Show again" onPress={() => setAgain(again + 1)} /></> : null}
        {resting ? <>{s.said ? <Word id="undo" label="Undo last set" onPress={() => go({ type: 'undo' })} /> : null}<Word id="more" label="Rest longer" onPress={() => go({ type: 'more' })} /><Word id="finish" label="Finish here" onPress={() => go({ type: 'finish' })} /></> : null}
        {s.held ? <Word id="finish" label="Finish here" onPress={() => go({ type: 'finish' })} /> : null}
      </View>
      <View onLayout={span.onFoot} style={p.rail}>
        {bare ? (
          <View>
            <T size={20} face="book">{s.phase === 'done' ? `${summary(s)} Well kept, from the first set to the last.`.replace(setsDone(s) < 5 ? ' Well kept, from the first set to the last.' : '', '')
              : s.saved ? 'Thursday is next, with your back and arms.'
              : `Three sets of eight ${MOVES.lunge.many} on each leg with 15 lb, then two sets of twelve ${MOVES.calf.many}. About ${SESSION.minutes} minutes.`}</T>
            {s.said ? <Said /> : null}
          </View>
        ) : <SetControls size={30} />}
        <Btn id="main" label={main.label} onPress={() => { setCue(0); setAgain(0); main.act(); }} />
      </View>
    </Layers>
  );
}
const p = StyleSheet.create({
  head: { position: 'absolute', top: U.u12, left: U.u26, right: U.u26, gap: U.u2 },
  time: { flexDirection: 'row', alignItems: 'flex-end', gap: U.u14 }, till: { flex: 1, paddingBottom: U.u8 },
  side: { position: 'absolute', left: U.u26, right: U.u26, flexWrap: 'wrap', columnGap: U.u14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  rail: { position: 'absolute', left: U.u22, right: U.u22, bottom: U.u22, gap: U.u18 },
});
