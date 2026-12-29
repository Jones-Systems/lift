// 2. The screen is a piece of writing. The workout is one sentence, and every green word in it can be tapped to change it:
// another day, another kind, an exercise left out, less time. The set is a sentence too, and one stepper at the foot
// changes whichever number you tapped.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import { Arrive, Big, C, fit, k, Step, T, useBox, useRoom, Watch, web, Words, type VersionProps } from './kit';
import { FAR } from './person/look';
import { agoWords, clock, cueOf, loadWords, minutes, nextOf, nowOf, repWords, restLeft, setNow, setsDone, setsLeft, weightWords } from './plan';

const NUMBER = ['one', 'two', 'three', 'four'] as const;

/** A word in the sentence that does something. It is as tall as its line, so it is easy to hit. */
function Tap({ children, onPress, testID, a11y, on, out, number }: { children: string; onPress: () => void; testID: string; a11y: string; /** This is the number the stepper changes. */ on?: boolean; out?: boolean; number?: boolean }) {
  const look: TextStyle = { color: out ? '#566d68' : C.green, textDecorationLine: out ? 'line-through' : 'none', backgroundColor: on ? '#cfe3dc' : out ? 'transparent' : C.quiet, borderRadius: 10, ...(web ? ({ whiteSpace: 'nowrap' } as object) : null) };
  return <Text accessibilityRole="button" accessibilityLabel={a11y} testID={testID} onPress={onPress} suppressHighlighting style={[look, s.tap, number && s.number, number && useRoom().small && s.taller]}>{children.replace(/ /g, '\u00a0')}</Text>;
}

export function V2Sentence({ state, act }: VersionProps) {
  const room = useRoom(), on = state.phase === 'on', half = state.phase === 'half', x = nowOf(state), set = setNow(x), [field, setField] = useState<'reps' | 'weight'>('reps');
  useEffect(() => setField('reps'), [x.id, set]);
  const d = x.draft, value = field === 'reps' ? `${d.reps} ${x.eachSide ? 'each side' : 'reps'}` : weightWords(x, d.weight).replace(/^b/, 'B'), step = (by: 1 | -1) => act({ type: 'step', field, by });
  return (
    <View style={[k.fill, s.page, { paddingTop: room.top, paddingBottom: room.bottom }]}>
      {on ? <SetText key={`${x.id}-${set}`} state={state} act={act} field={field} onField={setField} /> : half ? <HalfText state={state} act={act} /> : <PlanText state={state} act={act} />}
      {on ? <View style={[k.between, s.stepper]}><Step by={-1} name={field} onStep={step} testID="lq3-step" size={52} /><View accessible accessibilityLiveRegion="polite" testID="lq3-value"><T size={22} weight="700" most={1.25}>{value}</T></View><Step by={1} name={field} onStep={step} testID="lq3-step" size={52} /></View> : <View style={s.stepper} />}
      <Big label={on ? `Log set ${set + 1}` : half ? 'Carry on' : 'Start workout'} onPress={() => act(on ? { type: 'log', now: Date.now() } : { type: half ? 'carry-on' : 'start' })} testID={on ? 'lq3-log' : half ? 'lq3-carry' : 'lq3-start'} />
    </View>
  );
}

/** The plan as one sentence. */
function PlanText({ state, act }: VersionProps) {
  const room = useRoom(), size = room.small ? 28 : Math.min(39, room.w / 10.4), last = state.exs.length - 1, upper = state.plan === 'upper';
  return (
    <View style={[k.fill, s.middle]}>
      <T title size={size} most={room.small ? 1.12 : 1} tight={room.small ? 1.5 : 1.42} accessibilityRole="header">
        <Tap testID="lq3-pick-tomorrow" a11y="Today. Tap to do it tomorrow" onPress={() => act({ type: 'pick', pick: 'tomorrow' })}>Today</Tap>{' it’s '}
        <Tap testID={upper ? 'lq3-pick-full' : 'lq3-pick-upper'} a11y={upper ? 'Upper-body strength. Tap for full body' : 'Full-body strength. Tap for upper body'} onPress={() => act({ type: 'pick', pick: upper ? 'full' : 'upper' })}>{upper ? 'upper-body' : 'full-body'}</Tap>{' strength: '}
        {state.exs.map((e, i) => (
          <Text key={e.id}><Tap testID={`lq3-skip-${e.id}`} out={e.out} a11y={e.out ? `${e.name}, left out. Tap to put it back` : `${e.name}. Tap to leave it out`} onPress={() => act({ type: 'skip', id: e.id })}>{`${e.name.toLowerCase()}s`}</Tap>{i < last - 1 ? ', ' : i === last - 1 ? ' and ' : ''}</Text>
        ))}
        {', in about '}
        <Tap testID={state.plan === 'full' ? 'lq3-pick-short' : 'lq3-pick-full-time'} a11y={`About ${minutes(setsLeft(state))} minutes. Tap to change`} onPress={() => act({ type: 'pick', pick: state.plan === 'full' ? 'short' : 'full' })}>{`${minutes(setsLeft(state))} minutes`}</Tap>{'\u2060.'}
      </T>
      <View style={[k.row, s.note]}>
        {state.undo ? <><T size={17} color={C.soft} style={k.shrink}>{`${state.undo.words}.`}</T><Words label="Undo" onPress={() => act({ type: 'undo' })} testID="lq3-undo" /></> : <T size={17} color={C.soft}>Tap a green word to change it.</T>}
      </View>
    </View>
  );
}

function HalfText({ state, act }: VersionProps) {
  const room = useRoom(), x = nowOf(state), size = room.small ? 27 : 38;
  return (
    <View style={[k.fill, s.middle]}>
      <T title size={size} most={1.05} tight={room.small ? 1.25 : 1.35} accessibilityRole="header">{`You’re ${setsDone(state)} sets in, with ${setsLeft(state)} to go. Next is ${x.name.toLowerCase()}, set ${NUMBER[setNow(x)]} of ${NUMBER[x.sets - 1]}: ${cueOf(x).say.replace(/^./, (c) => c.toLowerCase())}.`}</T>
      <T size={18} color={C.soft} style={s.ways}>{`You stopped ${agoWords(state.leftAt, room.now)}.`}</T>
      <View style={[k.row, s.ways]}><Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /><Words label="Start again" onPress={() => act({ type: 'again' })} testID="lq3-again" /></View>
    </View>
  );
}

/** What you did, what to do, what comes next, read from top to bottom. */
function SetText({ state, act, field, onField }: VersionProps & { field: 'reps' | 'weight'; onField: (f: 'reps' | 'weight') => void }) {
  const room = useRoom(), x = nowOf(state), set = setNow(x), cue = cueOf(x), next = nextOf(state), rest = restLeft(state, room.now), [box, onBox] = useBox(), size = fit(cue.say, room.w - 48, room.small ? 104 : 170, 58, 30, 1.05), body = room.small ? 19 : 23;
  return (
    <View style={k.fill}>
      <View style={[k.between, s.top]}>
        {state.undo?.about === 'set' ? <View style={[k.row, s.done, k.shrink]}><T size={17} color={C.soft} numberOfLines={1} most={1.35} style={k.shrink}>{`You did ${state.undo.words.replace(/^Set \d+: /, '')}.`}</T><Words label="Undo" onPress={() => act({ type: 'undo' })} testID="lq3-undo" a11y={`Undo: ${state.undo.words}`} /></View> : <T size={17} color={C.soft} most={1.35}>{`Set ${NUMBER[set]} of ${NUMBER[x.sets - 1]}`}</T>}
        <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" />
      </View>
      <Arrive y={34} ms={460}>
        <T title size={size} most={1.05} tight={1.05} accessibilityRole="header" testID="lq3-cue">{`${cue.say}.`}</T>
        <T size={body} most={1.3} tight={1.7} style={s.set}>
          {state.undo ? `Set ${NUMBER[set]}: ` : ''}<Tap number testID="lq3-word-reps" on={field === 'reps'} a11y={`${x.draft.reps} reps. Tap to change`} onPress={() => onField('reps')}>{repWords(x, x.draft.reps)}</Tap>{` ${x.name.toLowerCase()}s, `}
          <Tap number testID="lq3-word-weight" on={field === 'weight'} a11y={`${weightWords(x, x.draft.weight)}. Tap to change`} onPress={() => onField('weight')}>{weightWords(x, x.draft.weight)}</Tap>.
        </T>
      </Arrive>
      <View style={k.fill} onLayout={onBox}>
        {box.h > 90 ? <Watch move={x.id} rest={FAR[x.id]} greet={!rest} style={s.person} words={s.words} /> : null}
        <View style={s.aside} pointerEvents="box-none">
          {rest ? <><T size={18} most={1.3}>{'Rest for '}<T size={18} weight="700" most={1.3} style={k.figures}>{clock(rest)}</T>, or</T><Words label="go now" onPress={() => act({ type: 'rest-over' })} testID="lq3-skip" a11y="Skip the rest" style={s.go} /></> : room.small ? null : <T size={17} color={C.soft} most={1.3}>{`${loadWords(x, x.draft.weight)}.`}</T>}
          {next && !room.small ? <T size={17} color={C.soft} most={1.3} style={s.next}>{next.fresh ? `After this, ${next.ex.name.toLowerCase()}s.` : `Next set, ${next.ex.cues[next.set % 3].say.replace(/^./, (c) => c.toLowerCase())}.`}</T> : null}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { backgroundColor: C.paper, paddingHorizontal: 24 }, middle: { justifyContent: 'center' }, tap: { paddingHorizontal: 5, paddingVertical: 2 }, number: { paddingHorizontal: 16, paddingVertical: 5 }, taller: { paddingVertical: 8 }, ways: { gap: 26, marginTop: 4 }, note: { marginTop: 18, minHeight: 44, gap: 14 }, stepper: { height: 62, marginBottom: 12 },
  top: { minHeight: 44, gap: 12 }, done: { gap: 12 }, set: { marginTop: 12 }, person: { position: 'absolute', top: 0, bottom: 0, right: -24, width: '66%' }, words: { right: 24 }, aside: { width: '42%', paddingTop: 12 }, next: { marginTop: 12 }, go: { alignSelf: 'flex-start' },
});
