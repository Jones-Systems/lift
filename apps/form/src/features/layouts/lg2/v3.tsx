// 3. The level. The colour has an edge, and the edge is the information. While you rest it rises like water in a glass, and
// when it reaches the top you are ready. While you work it can keep pace: it sinks as you lower and lifts as you rise.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Layers, useSpan } from './field';
import { Big, Btn, ease, Said, SetControls, setLine, T, TopLine, useMain, Word } from './kit';
import { load, moveOf, MOVES, PLAN, SESSION, setsDone, stepOf, summary, upper, words } from './model';
import { DOWN, UP, usePace } from './pace';
import { mix, type Tone } from './palette';
import { useX } from './session';
import { U } from './tokens';

export function V3() {
  const x = useX(), { s, go, tone, palette, light } = x, m = moveOf(s), main = useMain();
  const [paced, setPaced] = useState(false), [was, setWas] = useState(false);
  const span = useSpan(90), H = span.H;
  const working = s.phase === 'work' && !s.held, on = paced && working;
  const pace = usePace(s.reps, m.each ? 2 : 1, on, () => { setPaced(false); setWas(true); });
  useEffect(() => { setPaced(false); setWas(false); }, [s.phase, s.at, s.held]);
  const resting = s.phase === 'rest' && !s.held, share = resting ? 1 - s.left / s.whole : 0, today = s.phase === 'today';
  // Above the edge and below it. Resting fills with the colour of getting ready, so a full rest is already the next state.
  const above: Tone = resting ? palette.rest : working ? { ...tone, bg: mix(palette.today.bg, tone.bg, light === 'day' ? 0.2 : 0.34) } : tone;
  const below: Tone = resting ? palette.ready : today ? { ...palette.ready, bg: mix(palette.today.bg, palette.ready.bg, 0.8) } : tone;
  const level = Math.round(H * (today ? 0.4 : resting ? 0.04 + 0.96 * share : on ? (pace.low ? 0.36 : 0.84) : 1));
  const move = on ? ease('height', pace.low ? DOWN : UP, x.calm) : ease('height,background-color', resting ? 1000 : 1400, x.calm);
  const foot = resting && H * 0.17 > level ? palette.rest : below;

  const face = (c: Tone, live: boolean) => (
    <View style={[p.page, { height: H }]} pointerEvents={live ? 'box-none' : 'none'} aria-hidden={!live}>
      <TopLine color={c.ink} />
      <View onLayout={live ? span.onHead : undefined} style={[p.middle, { paddingTop: x.tight ? 6 : 40 }]}>
        {today ? (
          <>
            <T size={x.tight ? 42 : 54} face="serif" color={c.ink} header={live}>{s.saved ? 'Done for today' : SESSION.name}</T>
            <T size={22} face="book" color={c.soft} style={p.gap}>{s.saved ? 'Thursday is next, with your back and arms.' : `Three sets of lunges and two of calf raises, in about ${words(SESSION.minutes)} minutes.`}</T>
          </>
        ) : s.phase === 'done' ? (
          <>
            <Big size={x.tight ? 200 : 320} color={c.ink}>{setsDone(s)}</Big>
            <T size={26} face="book" color={c.ink}>{`of ${words(PLAN.length)} sets`}</T>
            <T size={22} face="book" color={c.soft} style={p.gap}>{summary(s)}</T>
          </>
        ) : (
          <>
            <T size={22} face="book" color={c.soft}>{resting ? `Rest before set ${words(stepOf(s).set)}` : s.held ? 'Your place is kept' : `${m.name}, ${setLine(x).toLowerCase()}`}</T>
            <Big size={x.tight ? 210 : 320} color={c.ink} id={live ? 'number' : undefined}>{resting ? s.left : on ? pace.count : s.reps}</Big>
            <T size={22} face="book" color={c.ink}>{resting ? `seconds, then ${words(s.reps)} ${m.many}` : on ? `${pace.low ? 'Lower' : 'Rise'}${m.each ? `, ${pace.left ? 'left' : 'right'} leg back` : ''}` : was ? `That was ${words(s.reps)}.` : `${m.each || 'repetitions'}, ${load(s.weight).toLowerCase()}`}</T>
            {resting || (x.tight && s.phase === 'ready') ? null : <T size={19} color={c.soft} style={p.gap}>{s.phase === 'ready' ? (stepOf(s).set === 1 ? m.setup : m.cues[2]) : m.cues[0]}</T>}
          </>
        )}
      </View>
      {today && !s.saved && !x.tight ? (
        <View style={[p.plan, { top: Math.round(H * 0.6) + 26 }]}>
          {[MOVES.lunge, MOVES.calf].map((q) => <View key={q.key}><T size={25} face="book" color={c.ink}>{q.name}</T><T size={17} color={c.soft}>{`${upper(words(q.sets))} sets of ${words(q.reps)}${q.each ? ` ${q.each}, with ${q.weight} lb` : ', bodyweight'}`}</T></View>)}
        </View>
      ) : null}
    </View>
  );
  return (
    <Layers bg={above.bg} ms={1400} H={span.H}>
      {face(above, true)}
      <View style={[p.fill, { height: level, backgroundColor: below.bg }, move]} pointerEvents="none">{face(below, false)}</View>
      <View onLayout={span.onFoot} style={p.foot}>
        {s.phase === 'ready' || s.phase === 'work' ? <SetControls tone={below} size={30} /> : null}
        {s.said && (s.phase === 'rest' || s.phase === 'done') ? <Said color={foot.ink} /> : null}
        <Btn id="main" label={main.label} tone={below} onPress={main.act} />
        <View style={p.under}>
          {working ? <><Word id="pace" color={below.ink} label={on ? 'Stop the pace' : 'Keep pace with me'} onPress={() => { setWas(false); setPaced(!on); }} /><Word id="hold" color={below.ink} label="Pause" onPress={() => go({ type: 'hold' })} /></> : null}
          {resting ? <><Word id="more" label="Rest longer" color={foot.ink} onPress={() => go({ type: 'more' })} /><Word id="finish" label="Finish here" color={foot.ink} onPress={() => go({ type: 'finish' })} /></> : null}
          {s.held ? <Word id="finish" label="Finish here" onPress={() => go({ type: 'finish' })} /> : null}
          {today ? (s.said ? <Said color={below.ink} /> : s.saved ? null : <Word id="later" color={below.ink} label="Move it to tomorrow" onPress={() => go({ type: 'later' })} />) : null}
          {s.phase === 'ready' && !s.held ? (s.said ? <Said color={below.ink} /> : <T size={17} color={below.soft}>{m.last}</T>) : null}
        </View>
      </View>
    </Layers>
  );
}
const p = StyleSheet.create({
  page: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: U.u28, paddingTop: U.u12 }, middle: {}, plan: { position: 'absolute', left: U.u28, right: U.u28, gap: U.u14 }, gap: { marginTop: U.u10 },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  foot: { position: 'absolute', left: U.u26, right: U.u26, bottom: U.u16, gap: U.u12 },
  under: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: U.u44, flexWrap: 'wrap', columnGap: U.u18 },
});
