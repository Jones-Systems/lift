// 6. Taking turns. New here: two people share one phone and one pair of dumbbells. Each has half of the screen, and each half
// has the colour of that person's state, so a glance says whose turn it is. One person's set is the other's rest.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Person } from './figure/Person';
import { Btn, clock, ease, Said, SLOW, Stepper, T, useMain, Word } from './kit';
import { load, moveOf, PLAN, SESSION, setsDone, stepOf, words } from './model';
import type { Tone } from './palette';
import { useX } from './session';
import { U } from './tokens';

const FRIEND = 'Robin', LIGHTER = 10;
export function V6() {
  const x = useX(), { s, go, palette } = x, m = moveOf(s), st = stepOf(s), main = useMain();
  const live = s.phase !== 'today' && s.phase !== 'done';
  // How many sets the other person has finished. It is their turn whenever they are not ahead and nobody else is lifting.
  const [theirs, setTheirs] = useState(() => (s.phase === 'work' || s.phase === 'done' ? s.at + 1 : s.at)), [lifting, setLifting] = useState(false), [solo, setSolo] = useState(false), [facing, setFacing] = useState(false), [count, setCount] = useState(m.reps);
  const turn = live && !solo && !s.held && s.phase !== 'work' && theirs <= s.at;
  useEffect(() => { if (s.phase === 'today') { setTheirs(0); setLifting(false); setSolo(false); } }, [s.phase]);
  useEffect(() => { setCount(moveOf(s).reps); setLifting(false); }, [s.at]); // eslint-disable-line react-hooks/exhaustive-deps
  // Taking turns, a rest lasts as long as the other person's set, so the clock never runs out.
  useEffect(() => { if (!solo && s.phase === 'rest' && s.left < 20) go({ type: 'more' }); }, [solo, s.phase, s.left, go]);
  const friendDone = () => { setTheirs(s.at + 1); setLifting(false); if (s.phase === 'rest') go({ type: 'next' }); };

  const mine: Tone = !live ? palette[s.phase] : s.held ? palette.held : turn && s.phase === 'ready' ? palette.today : palette[s.phase], theirTone: Tone = s.phase === 'today' ? palette.ready : s.phase === 'done' ? palette.today : s.held ? palette.held : solo ? palette.held : turn ? (lifting ? palette.work : palette.ready) : palette.rest;
  const paint = ease('background-color', SLOW, x.calm), loud = x.tight ? 30 : 42, soft = x.tight ? 25 : 30, wide = { marginTop: 'auto' as const };
  const weight = m.weight === null ? null : LIGHTER, rested = clock(Math.max(0, s.whole - s.left));

  const flex = x.scale > 1 ? p.free : p.flex, half = x.scale > 1 ? p.freeHalf : p.half;
  // The person stands in the half of whoever is about to lift, or is lifting.
  const body = (busy: boolean) => (x.scale > 1 || x.h < 740 ? null : <View style={p.figure}><Person move={m.figure} mode={busy ? 'show' : 'stand'} yaw={1.05} zoom={1.05} calm={x.calm} label={`A person doing a ${m.name.toLowerCase()}`} /></View>);
  const top = solo ? (
    <View style={p.slim}><T size={19} face="book" color={theirTone.ink}>{`${FRIEND} is sitting this one out.`}</T><Word id="back" label="Ask back in" color={theirTone.ink} onPress={() => { setSolo(false); setTheirs(s.phase === 'work' ? s.at + 1 : s.at); }} /></View>
  ) : (
    <View style={[half, facing && live ? { transform: [{ rotate: '180deg' }] } : null]}>
      <View style={p.name}><T size={20} face="strong" color={theirTone.ink}>{FRIEND}</T><T size={17} color={theirTone.soft}>{!live ? '' : s.held ? 'On hold' : turn ? (lifting ? 'Working' : 'Getting ready') : 'Resting'}</T></View>
      {s.phase === 'today' ? <T size={soft} face="serif" color={theirTone.ink}>{s.saved ? 'Same time on Thursday.' : `Takes the first turn, with ${LIGHTER}\u00a0lb.`}</T>
        : s.phase === 'done' ? <T size={soft} face="serif" color={theirTone.ink}>{`${words(Math.min(5, theirs)).replace(/^./, (c) => c.toUpperCase())} sets, taking turns with you.`}</T>
        : <T size={turn ? loud : soft} face="serif" color={theirTone.ink}>{turn ? `${count} ${m.many}${m.each ? ` ${m.each}` : ''}` : 'Resting until your set is done.'}</T>}
      {live && turn ? <T size={18} color={theirTone.soft}>{lifting ? m.cues[0] : `Set ${st.set} of ${m.sets}. ${load(weight)}.`}</T> : null}
      {(live && turn) || (s.phase === 'today' && !s.saved) ? body(lifting) : null}
      {live && turn ? <View style={[p.act, wide]}><Stepper id="friend-reps" name={`${FRIEND}’s repetitions`} value={String(count)} tone={theirTone} size={30} less={() => setCount(Math.max(1, count - 1))} more={() => setCount(count + 1)} style={p.step} /><Btn id="friend" tone={theirTone} label={lifting ? `Save ${words(count)}` : 'Start'} onPress={() => (lifting ? friendDone() : setLifting(true))} style={p.go} /></View> : null}
      {live && !turn && !s.held ? <View style={[p.under, wide]}><Word id="solo" label={`Go on without ${FRIEND}`} color={theirTone.ink} onPress={() => setSolo(true)} /></View> : null}
    </View>
  );
  const title = s.phase === 'today' ? (s.saved ? 'Saved for you both.' : 'You follow with 15\u00a0lb.')
    : s.phase === 'done' ? `${words(setsDone(s)).replace(/^./, (c) => c.toUpperCase())} of ${words(PLAN.length)} sets, and you kept each other company.`
    : s.held ? 'Your place is kept.' : s.phase === 'rest' && solo ? `Rest for ${clock(s.left)}` : turn ? `You are next. ${s.phase === 'rest' ? `You have rested ${rested}.` : ''}` : `${s.reps} ${m.many}${m.each ? ` ${m.each}` : ''}`;
  return (
    <ScrollView style={StyleSheet.absoluteFill} contentContainerStyle={{ minHeight: x.h }} scrollEnabled={x.scale > 1} showsVerticalScrollIndicator={false}>
      <View style={[{ backgroundColor: theirTone.bg }, solo ? { minHeight: U.u76 } : flex, paint]}>{top}</View>
      <View style={[flex, { backgroundColor: mine.bg }, paint]}>
        <View style={half}>
          <View style={p.name}><T size={20} face="strong" color={mine.ink}>You</T><T size={17} color={mine.soft}>{!live ? SESSION.name : s.held ? 'On hold' : s.phase === 'work' ? 'Working' : s.phase === 'rest' ? 'Resting' : 'Getting ready'}</T>{s.phase === 'work' && !s.held ? <Word id="hold" color={mine.ink} label="Pause" onPress={() => go({ type: 'hold' })} /> : null}</View>
          <T size={live && turn ? soft : loud} face="serif" color={mine.ink} testID="mine" header>{title}</T>
          {live && !s.held ? <T size={18} color={mine.soft}>{s.phase === 'work' ? m.cues[0] : `Set ${st.set} of ${m.sets}. ${load(s.weight)}.`}</T> : s.phase === 'today' && !s.saved ? <T size={18} color={mine.soft}>{`Three sets of lunges and two of calf raises. About ${SESSION.minutes + 6} minutes for two people.`}</T> : null}
          {live && !turn && !s.held && s.phase !== 'rest' ? body(s.phase === 'work') : null}
          <View style={wide}>
            {s.said ? <Said color={mine.ink} /> : null}
            {live && (turn || s.held) ? (
              <View style={p.under}>{s.held ? <Btn id="main" tone={mine} label="Continue" onPress={main.act} style={p.flex} /> : null}{s.held ? <Word id="finish" color={mine.ink} label="Finish here" onPress={() => go({ type: 'finish' })} /> : <><Word id="face" color={mine.ink} label={facing ? 'Turn it back' : `Turn ${FRIEND}’s half around`} onPress={() => setFacing(!facing)} /><Word id="finish" color={mine.ink} label="Finish here" onPress={() => go({ type: 'finish' })} /></>}</View>
            ) : live ? (
              <View style={p.act}>
                {s.phase === 'rest' ? <Word id="more" color={mine.ink} label="Rest longer" onPress={() => go({ type: 'more' })} style={p.step} /> : <Stepper id="reps" name="repetitions" value={String(s.reps)} tone={mine} size={30} less={() => go({ type: 'reps', by: -1 })} more={() => go({ type: 'reps', by: 1 })} style={p.step} />}
                <Btn id="main" tone={mine} label={s.phase === 'ready' ? 'Start' : s.phase === 'rest' ? 'Ready now' : main.label} onPress={main.act} style={p.go} />
              </View>
            ) : <><Btn id="main" tone={mine} label={s.phase === 'today' ? (s.saved ? 'Do it again' : 'Begin together') : main.label} onPress={main.act} />{s.phase === 'today' && !s.saved ? <Word id="solo" color={mine.ink} label="I am on my own today" onPress={() => { go({ type: 'prepare' }); setSolo(true); }} /> : null}</>}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
const p = StyleSheet.create({
  flex: { flex: 1 }, free: { flexGrow: 1 }, freeHalf: { flexGrow: 1, paddingHorizontal: U.u26, paddingVertical: U.u18, gap: U.u8 }, half: { flex: 1, paddingHorizontal: U.u26, paddingTop: U.u18, paddingBottom: U.u18, gap: U.u8 }, name: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: U.u12 },
  act: { flexDirection: 'row', alignItems: 'center', gap: U.u16 }, step: { flex: 1 }, go: { flex: 1 }, under: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: U.u16 },
  figure: { flex: 1, minHeight: 0 }, slim: { flex: 1, paddingHorizontal: U.u26, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: U.u12 },
});
