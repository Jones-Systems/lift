// 1. One sentence at a time. The whole screen is one colour and one large sentence, and the numbers inside the sentence are
// the controls. The colour says which state you are in. Everything else waits behind a word.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Field } from './field';
import { Person } from './figure/Person';
import { Ask, Btn, ease, Said, SLOW, Stepper, T, TopLine, useMain, Word } from './kit';
import { moveOf, PLAN, setsDone, stepOf, summary, upper, words } from './model';
import { useX } from './session';

type Part = 'reps' | 'weight';
function Say({ children }: { children: ReactNode }) { const x = useX(); return <T size={x.tight ? 33 : 46} face="serif" header lh={1.22} testID="sentence">{children}</T>; }
function Pick({ id, on, onPick, children }: { id: Part; on: boolean; onPick: (id: Part) => void; children: string }) {
  const x = useX();
  return (
    <T size={x.tight ? 33 : 46} face="serif" lh={1.22} testID={`pick-${id}`} accessibilityRole="button" accessibilityLabel={`${children}. Change it.`} onPress={() => onPick(id)}
      style={{ textDecorationLine: 'underline', textDecorationColor: on ? x.tone.ink : x.tone.hair, textDecorationThickness: 2, textUnderlineOffset: 7 } as object}>{children}</T>
  );
}

export function V1() {
  const x = useX(), { s, go, tone } = x, m = moveOf(s), st = stepOf(s), main = useMain();
  const [open, setOpen] = useState<'none' | 'ask' | 'show'>('none'), [part, setPart] = useState<Part>('reps'), [heard, setHeard] = useState<string | null>(null);
  const inSet = (s.phase === 'ready' || s.phase === 'work') && !s.held;
  const answer = (a: string) => {
    if (a.startsWith('Show')) { setOpen('show'); setHeard(null); return; }
    if (a.startsWith('Use a lighter')) { go({ type: 'weight', by: -5 }); setPart('weight'); setHeard('The weight is five pounds lighter now.'); }
    else if (a.startsWith('Do fewer')) { go({ type: 'reps', by: -2 }); setPart('reps'); setHeard('The set is two repetitions shorter now.'); }
    else setHeard(`Noted: “${a}” Go gently, and stop whenever you like.`);
    setOpen('none');
  };
  const sentence = () => {
    if (s.held) return <Say>{`Your place is kept. You were on set ${words(st.set)} of the ${m.many}.`}</Say>;
    if (s.phase === 'today') return <Say>{s.later ? 'Your steady legs session waits for you on Wednesday.' : s.saved ? 'Today’s session is saved. Thursday is next, with your back and arms.' : 'Today is for steady legs: three sets of lunges, then two of calf raises. It takes about sixteen minutes.'}</Say>;
    if (s.phase === 'rest') return <Say>{`${upper(words(setsDone(s)))} of ${words(PLAN.length)} sets done. Rest for ${s.left === 1 ? 'one more second' : `${s.left} more seconds`}.`}</Say>;
    if (s.phase === 'done') return <Say>{`${setsDone(s) === PLAN.length ? 'That was the whole session. ' : 'You can stop here. '}${summary(s)}`}</Say>;
    const count = s.phase === 'ready' ? words(s.reps) : upper(words(s.reps));
    return (
      <Say>
        {s.phase === 'work' ? '' : st.set === 1 && st.move === 'lunge' ? 'You begin with ' : 'Next come '}
        <Pick id="reps" on={part === 'reps'} onPick={setPart}>{count}</Pick>
        {` ${m.many}${m.each ? ` ${m.each}` : ''}, with `}
        {s.weight === null ? 'no weight.' : <><Pick id="weight" on={part === 'weight'} onPick={setPart}>{`${words(s.weight)} pounds`}</Pick>{' in each hand.'}</>}
      </Say>
    );
  };
  return (
    <Field>
      <TopLine />
      <View style={[p.body, { paddingTop: x.tight ? 8 : 34 }]}>
        {open === 'ask' && inSet ? <Ask question="What would help right now?" answers={[s.weight === null ? 'Do fewer repetitions' : 'Use a lighter weight', 'Show me the movement']} onAnswer={answer} />
          : open === 'show' && inSet ? (
            <View style={p.show}>
              <View style={p.figure}><Person move={m.figure} mode="show" yaw={1.05} calm={x.calm} label={`A person doing a ${m.name.toLowerCase()}`} /></View>
              <T size={22} face="book" center>{m.cues[0]}</T>
            </View>
          ) : sentence()}
        {s.phase === 'rest' && !s.held ? <T size={21} face="book" color={tone.soft} style={p.heard}>{`Then ${words(s.reps)} ${m.many}${m.each ? ` ${m.each}` : ''}, with ${s.weight === null ? 'no weight' : `${words(s.weight)} pounds in each hand`}.`}</T> : open !== 'none' || !inSet ? null : heard ? <T size={20} color={tone.soft} style={p.heard}>{heard}</T>
          : s.phase === 'work' ? <T size={23} face="italic" color={tone.soft} style={p.heard}>{m.cues[0]}</T>
          : <T size={20} color={tone.soft} style={p.heard}>{st.set === 1 ? m.setup : m.cues[1]}</T>}
      </View>
      <View style={p.foot}>
        <View style={p.row}>
          {inSet ? (
            <View style={[p.edit, { borderColor: tone.hair }, ease('border-color', SLOW, x.calm)]}>
              {part === 'weight' && s.weight !== null
                ? <Stepper id="weight" name="weight" value={String(s.weight)} unit="pounds in each hand" less={() => go({ type: 'weight', by: -5 })} more={() => go({ type: 'weight', by: 5 })} />
                : <Stepper id="reps" name="repetitions" value={String(s.reps)} unit={m.each || 'repetitions'} less={() => go({ type: 'reps', by: -1 })} more={() => go({ type: 'reps', by: 1 })} />}
            </View>
          ) : <Said />}
        </View>
        {s.later ? null : <Btn id="main" label={main.label} onPress={() => { setOpen('none'); setHeard(null); setPart('reps'); main.act(); }} />}
        <View style={p.under}>
          {s.phase === 'today' && !s.saved && !s.later ? <Word id="later" label="Not today" onPress={() => go({ type: 'later' })} /> : null}
          {inSet ? <><Word id="ask" label={open === 'none' ? 'Something is not right' : 'Back to the set'} onPress={() => setOpen(open === 'none' ? 'ask' : 'none')} /><Word id="hold" label="Pause" onPress={() => go({ type: 'hold' })} /></> : null}
          {s.held ? <Word id="finish" label="Finish here instead" onPress={() => go({ type: 'finish' })} /> : null}
          {s.phase === 'rest' && !s.held ? <><Word id="more" label="Rest longer" onPress={() => go({ type: 'more' })} /><Word id="finish" label="Finish here" onPress={() => go({ type: 'finish' })} /></> : null}
        </View>
      </View>
    </Field>
  );
}
const p = StyleSheet.create({
  body: { flex: 1 }, heard: { marginTop: 20 }, foot: { gap: 10, paddingTop: 16 }, row: { minHeight: 76, justifyContent: 'center' },
  edit: { borderTopWidth: 1, paddingTop: 14 }, under: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', minHeight: 44, columnGap: 20 },
  show: { flex: 1, gap: 12 }, figure: { flex: 1, minHeight: 240 },
});
