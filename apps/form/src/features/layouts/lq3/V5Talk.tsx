// 5. A conversation. What to think about is what Coach says; what you did is your answer. Tappable answers and a text box
// are always there, and anything Coach changes can be taken back beside the words that say so.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Arrive, Big, C, fit, In, k, Press, QUIET, RestLine, Stepper, T, UndoNote, useRoom, useTone, Watch, web, Words, type VersionProps } from './kit';
import { FAR } from './person/look';
import { agoWords, cueOf, doneWords, listWords, loadWords, minutes, NAME, nowOf, plural, reduce, setNow, setsDone, setsLeft, tomorrow, weightWords, type Action, type State } from './plan';

type Line = { id: number; me?: boolean; text: string };
type Answer = { say: string; id: string; do: () => void };

/** What Coach says now, from the state alone, so it is right however you got here. */
function says(s: State, now: number): { lead: string; more: string } {
  const x = nowOf(s), names = listWords(s.exs.map((e) => e.name.toLowerCase()));
  if (s.phase === 'ready') return { lead: `${NAME[s.plan]} today. Shall we?`, more: `${names.replace(/^./, (c) => c.toUpperCase())}. About ${minutes(setsLeft(s))} minutes. We start with ${loadWords(s.exs[0]).toLowerCase()}.` };
  if (s.phase === 'half') return { lead: 'Shall we pick it up where you left it?', more: `You stopped ${agoWords(s.leftAt, now)} with ${setsDone(s)} sets done. Next is ${x.name.toLowerCase()}, set ${setNow(x) + 1} of ${x.sets}.` };
  if (s.phase === 'moved') return { lead: `Then I’ll see you ${tomorrow(now)}.`, more: 'Nothing else in your week moves.' };
  if (s.phase === 'done') return { lead: 'That was the last set.', more: `${plural(setsDone(s), 'set')} in all. Shall I save it?` };
  if (s.phase === 'saved') return { lead: 'Saved.', more: `${plural(setsDone(s), 'set')} today.` };
  return { lead: cueOf(x).say, more: cueOf(x).more };
}

export function V5Talk({ state, act }: VersionProps) {
  const room = useRoom(), tone = useTone(), [past, setPast] = useState<Line[]>([]), [note, setNote] = useState<string | null>(null), [text, setText] = useState(''), scroll = useRef<ScrollView | null>(null), count = useRef(0), [look, setLook] = useState(0);
  const x = nowOf(state), on = state.phase === 'on', set = setNow(x), now = says(state, room.now), lead = note ?? now.lead;
  const keep = (...lines: Omit<Line, 'id'>[]) => setPast((p) => [...p, ...lines.map((l) => ({ ...l, id: (count.current += 1) }))].slice(-12));
  /** You say something, it happens, and Coach goes on from there. */
  const answer = (mine: string, does: Action[], reply?: string) => { keep({ text: lead }, { me: true, text: mine }); does.forEach(act); setNote(reply ?? null); };
  useEffect(() => { const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: !room.calm }), 60); return () => clearTimeout(id); }, [past.length, note, state.phase, room.calm]);

  const lighter = () => { const w = Math.max(0, x.draft.weight - 10); answer('That’s too heavy', [{ type: 'step', field: 'weight', by: -1 }, { type: 'step', field: 'weight', by: -1 }], x.hold === 'none' ? 'No weight on this one. Do fewer, and stop while they still look good.' : `Down to ${weightWords(x, w)}. ${loadWords(x, w)}. Same cue.`); };
  const swap = () => { const next = reduce(state, { type: 'later' }); answer('Something’s in the way', [{ type: 'later' }], next === state ? 'This is the only one left, so take your time.' : undefined); };
  const pick = (mine: string, to: 'short' | 'upper' | 'full' | 'tomorrow') => answer(mine, [{ type: 'pick', pick: to }]);
  const show = () => { setLook((n) => n + 1); answer('Show me', [], `Watch the ${x.name.toLowerCase()} twice. ${cueOf(x).more}`); };
  const hear = () => {
    const t = text.trim(), low = t.toLowerCase(); if (!t) return; setText('');
    if (on && /heav|light|too much|hard/.test(low)) return lighter();
    if (on && /taken|busy|rack|wait|swap|skip/.test(low)) return swap();
    if (on && /show|how|look|see|mean/.test(low)) return show();
    if (on && /stop|leave|enough|go now/.test(low)) return answer(t, [{ type: 'leave', now: Date.now() }]);
    if (state.phase === 'ready' && /short|time|quick|minutes|less/.test(low)) return pick(t, 'short');
    if (state.phase === 'ready' && /upper|arms|legs/.test(low)) return pick(t, 'upper');
    if (state.phase === 'ready' && /tomorrow|not today|later|tired/.test(low)) return pick(t, 'tomorrow');
    if (state.phase === 'ready' && /yes|start|go|ready|ok/.test(low)) return answer(t, [{ type: 'start' }]);
    return answer(t, [], on ? 'I can change the weight or the order, or show you the movement. Which would help?' : 'I can make it shorter, change it to upper body or move it to tomorrow. Which would help?');
  };
  const answers: Answer[] = on ? [{ say: 'Show me', id: 'show', do: show }, { say: 'Too heavy', id: 'lighter', do: lighter }, { say: 'Rack is taken', id: 'taken', do: swap }]
    : state.phase === 'half' ? [{ say: 'Save what I did', id: 'save', do: () => answer('Save what I did', [{ type: 'save' }]) }, { say: 'Start again', id: 'again', do: () => answer('Start again', [{ type: 'again' }]) }]
    : state.phase === 'ready' ? [state.plan === 'short' ? { say: 'The full one', id: 'pick-full', do: () => pick('The full one after all', 'full') } : { say: 'Shorter', id: 'pick-short', do: () => pick('Something shorter', 'short') }, { say: 'Upper body', id: 'pick-upper', do: () => pick('Upper body instead', 'upper') }, { say: 'Tomorrow', id: 'pick-tomorrow', do: () => pick('Not today', 'tomorrow') }] : [];
  const main = on ? null : state.phase === 'half' ? { say: 'Yes, carry on', id: 'carry', do: () => answer('Yes, carry on', [{ type: 'carry-on' }]) } : state.phase === 'ready' ? { say: 'Yes, start', id: 'start', do: () => answer('Yes, start', [{ type: 'start' }]) }
    : state.phase === 'done' ? { say: 'Yes, save it', id: 'save', do: () => answer('Yes, save it', [{ type: 'save' }]) } : state.phase === 'moved' ? { say: 'Today after all', id: 'today', do: () => answer('Today after all', [{ type: 'today' }]) } : null;
  const size = fit(lead, room.w - 48, room.small ? 90 : 140, note ? 27 : 44, 24);
  return (
    <View style={[k.fill, { backgroundColor: tone.bg, paddingTop: room.top }]}>
      <View style={[k.between, s.head]}><T size={18} weight="700" most={1.35}>{on ? `${x.name}, set ${set + 1} of ${x.sets}` : 'Coach'}</T>{on ? <Words label="Stop" onPress={() => answer('Stop here for now', [{ type: 'leave', now: Date.now() }])} testID="lq3-leave" a11y="Stop here for now" /> : null}</View>
      <ScrollView ref={scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })} style={k.fill} contentContainerStyle={s.talk} showsVerticalScrollIndicator={false}>
        {past.map((l) => <View key={l.id} style={l.me ? s.mine : s.theirs}><T size={17} color={l.me ? C.ink : C.soft}>{l.text}</T></View>)}
        {(on && (look > 0 || !room.small || room.scale < 1.2)) || ((state.phase === 'ready' || state.phase === 'half') && past.length < 3 && !room.small && room.scale < 1.2) ? <View style={[s.person, { height: room.small ? 130 : past.length || room.scale > 1.2 ? 210 : 300 }]}><Watch key={look} move={x.id} rest={on ? FAR[x.id] : 0} greet={on && (look > 0 || !state.restEnds)} style={k.fill} hide /></View> : null}
        <Arrive key={`${lead}-${state.phase}-${set}`} y={24} wait={past.length ? 160 : 0}>
          <T title size={size} most={1.1} accessibilityRole="header" testID={on ? 'lq3-cue' : 'lq3-lead'}>{lead}</T>
          {note ? null : <T size={18} color={C.soft} style={s.more}>{now.more}</T>}
          <View style={[k.row, s.notes]}><UndoNote state={state} act={(a) => { setNote(null); act(a); }} about={on ? 'set' : 'plan'} /></View>
        </Arrive>
      </ScrollView>
      <In tone={QUIET}>
        <View style={[s.tray, { paddingBottom: room.bottom }]}>
          {on ? <><View style={s.steppers}><Stepper state={state} act={act} field="reps" style={k.fill} /><Stepper state={state} act={act} field="weight" style={k.fill} /></View><Big label={`I did ${doneWords(x, x.draft)}`} a11y={`Log set ${set + 1}: ${doneWords(x, x.draft)}`} onPress={() => answer(`I did ${doneWords(x, x.draft)}`, [{ type: 'log', now: Date.now() }])} testID="lq3-log" /></>
            : main ? <Big label={main.say} onPress={main.do} testID={`lq3-${main.id}`} /> : null}
          <View style={[k.row, s.answers]}>{on && state.restEnds ? <RestLine state={state} act={act} style={s.rest} /> : null}{answers.slice(0, on && state.restEnds ? 2 : 3).map((a) => <Press key={a.id} onPress={a.do} testID={`lq3-${a.id}`} accessibilityLabel={a.say} style={s.answer}><T size={17} weight="600" most={1.25} numberOfLines={1}>{a.say}</T></Press>)}</View>
          <View style={[k.row, s.box]}>
            <TextInput value={text} onChangeText={setText} onSubmitEditing={hear} placeholder="Or say it your way" placeholderTextColor={C.soft} accessibilityLabel="Write to Coach" testID="lq3-write" returnKeyType="send" style={[s.input, { fontSize: 17 * Math.min(room.scale, 1.3) }, web && ({ outlineStyle: 'none' } as object)]} />
            <Press onPress={hear} testID="lq3-send" accessibilityLabel="Send" style={s.send}><T size={17} weight="600" most={1.2} color={C.green}>Send</T></Press>
          </View>
        </View>
      </In>
    </View>
  );
}

const s = StyleSheet.create({
  head: { minHeight: 48, paddingHorizontal: 22 }, talk: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 22, paddingBottom: 14, gap: 10 }, theirs: { maxWidth: '84%' }, mine: { alignSelf: 'flex-end', maxWidth: '80%', backgroundColor: C.quiet, borderRadius: 20, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 9 },
  person: { marginHorizontal: -22 }, more: { marginTop: 8 }, notes: { minHeight: 0 },
  tray: { backgroundColor: C.quiet, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 14, paddingHorizontal: 18, gap: 10 }, steppers: { flexDirection: 'row', gap: 22 }, answers: { gap: 8, minHeight: 46, flexWrap: 'wrap' }, answer: { flexGrow: 1, minHeight: 46, borderRadius: 23, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: C.deep }, rest: { gap: 10, paddingRight: 6 },
  box: { minHeight: 50, borderRadius: 25, backgroundColor: C.paper, paddingLeft: 18 }, input: { flex: 1, minHeight: 48, fontFamily: 'AtkinsonNext400', fontSize: 17, color: C.ink }, send: { minWidth: 64, height: 48, alignItems: 'center', justifyContent: 'center' },
});
