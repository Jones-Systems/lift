// 6. Talk it through: Coach asks, you answer with a tap or in your own words, and every step stays above as a record. There
// are always two or three replies and a text box. The person appears in the conversation only where seeing helps.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { announce, VERSION_TITLE } from './flow';
import { CARE, cap, changeLine, checkOf, CHECKS, COMMON, compare, describe, describeMove, figureSide, findings, focusIn, HURTS, minutes, mirrored, MOVES, optionOf, picksIn, PLACES, postureOf, reduce, UNSURE, weekOf, type Action, type CheckId, type State } from './model';
import { Person } from './person/Person';
import type { MoveId } from './person/poses';
import { VIEW, type Camera } from './person/props';
import { Arrive, Choice, Link, s, T, Tint, TONES, useRoom, useType } from './ui';
import { cameraFor } from './V1';

type Stage = CheckId | 'heard' | 'plan' | 'doing' | 'saved';
type Line = { who: 'coach' | 'me'; text: string; /** What this line shows. */ show?: CheckId | 'heard' | 'plan' | MoveId; /** The answer it gave, so it can be changed. */ gave?: CheckId };
type Reply = { id: string; label: string; words: readonly string[] };
type Talk = { lines: readonly Line[]; stage: Stage };

const question = (id: CheckId, first = false): Line => ({ who: 'coach', show: id, text: `${first ? '' : ''}${checkOf(id).how} ${checkOf(id).ask}` });
const CAMERA: Record<CheckId, Camera> = { shoulders: { ...VIEW.chest, tall: 0.86 }, weight: { yaw: 0, y: 0.5, tall: 1.15 }, knees: { yaw: 0, y: 0.52, tall: 1.05 }, head: { ...VIEW.chestSide, yaw: Math.PI / 2, tall: 0.86 } };
function heard(s: State): Line[] {
  const f = findings(s.answers), focus = focusIn(s);
  if (s.before) return [{ who: 'coach', show: 'heard', text: changeLine(s) }, { who: 'coach', text: compare(s).filter((x) => !x.same).map((x) => `${x.now}.`).join(' ') || 'Keep the same three, or change them.' }];
  return [{ who: 'coach', text: f.length ? `So: ${f.map((x) => x.option.found.toLowerCase()).join(', ')}. ${COMMON}` : 'So nothing stood out today. That is good to know.' }, { who: 'coach', show: 'heard', text: `One place to start is ${focus.title[0].toLowerCase()}${focus.title.slice(1)}. ${focus.why}` }];
}
const plan = (s: State): Line => ({ who: 'coach', show: 'plan', text: `These three take about ${minutes(picksIn(s))} minutes. No equipment.` });
const doing = (m: MoveId): Line => ({ who: 'coach', show: m, text: `${MOVES[m].name}, ${MOVES[m].dose}. ${MOVES[m].cue}` });
const saved = (s: State): Line => ({ who: 'coach', text: `${s.place === 'snack' ? 'That is all three.' : `They are in ${PLACES[s.place ?? 'warmup'].name}.`} I’ll ask you again on ${weekOf(s.weeks).day}.` });

function begin(from: string, s: State): Talk {
  const lines: Line[] = [{ who: 'coach', text: 'Let’s see how you line up today. It takes a minute, and it isn’t a test.' }];
  if (from === 'check') return { lines: [...lines, question('shoulders', true)], stage: 'shoulders' };
  for (const c of CHECKS) lines.push(question(c.id), { who: 'me', text: optionOf(c.id, s.answers)!.label, gave: c.id });
  lines.push(...heard(s)); if (from === 'noticed' || from === 'why' || from === 'again') return { lines, stage: 'heard' };
  lines.push({ who: 'me', text: 'What can I do?' }, plan(s)); if (from === 'small') return { lines, stage: 'plan' };
  if (from === 'saved') return { lines: [...lines, { who: 'me', text: 'Add to Thursday' }, saved(s)], stage: 'saved' };
  return { lines: [...lines, { who: 'me', text: 'Let’s do them now' }, doing(picksIn(s)[0])], stage: 'doing' };
}

export function V6() {
  const { s: state, act, from, still, top, bottom, short } = useRoom(), [talk, setTalk] = useState<Talk>(() => begin(from, state)), [text, setText] = useState(''), [plays, setPlays] = useState(1), [passed, setPassed] = useState<readonly MoveId[]>([]);
  const list = useRef<ScrollView | null>(null), focus = focusIn(state), picks = picksIn(state), { stage } = talk, left = picks.filter((m) => !state.done.includes(m) && !passed.includes(m) && !state.sore.includes(m)), field = useType('body');
  useEffect(() => { const id = setTimeout(() => { list.current?.scrollToEnd({ animated: !still }); announce(VERSION_TITLE.now); }, 60); return () => clearTimeout(id); }, [talk, still]);
  const say = (mine: Line | null, more: Line[], next: Stage) => { setTalk((t) => ({ lines: [...t.lines, ...(mine ? [mine] : []), ...more], stage: next })); setText(''); };
  const then = (a: Action): State => { act(a); return reduce(state, a); };

  const check = CHECKS.find((c) => c.id === stage);
  const replies: readonly Reply[] = check ? [...check.options.map((o) => ({ id: o.id, label: o.label, words: o.side ? [o.side] : o.id === 'more' ? ['further', 'far', 'lot'] : o.id === 'little' ? ['little', 'forward', 'bit'] : ['level', 'even', 'both', 'same', 'over', 'no'] })), { id: UNSURE, label: 'I can’t tell', words: ['tell', 'sure', 'know'] }]
    : stage === 'heard' ? [{ id: 'what', label: state.before ? 'Keep the same three' : 'What can I do?', words: ['do', 'yes', 'ok', 'keep', 'exercise'] }, { id: 'care', label: 'Should I see someone?', words: ['doctor', 'someone', 'pain', 'hurt', 'numb'] }]
    : stage === 'plan' ? [{ id: 'now', label: 'Let’s do them now', words: ['now', 'yes', 'ok', 'start'] }, { id: 'thursday', label: 'Add to Thursday', words: ['thursday', 'later', 'plan', 'add'] }, { id: 'swap', label: 'Swap one', words: ['swap', 'other', 'different', 'change'] }]
    : stage === 'doing' ? [{ id: 'done', label: 'Done', words: ['done', 'yes', 'finished', 'next'] }, { id: 'skip', label: 'Skip it', words: ['skip', 'no'] }, { id: 'hurts', label: 'It hurts', words: ['hurt', 'pain', 'ow'] }]
    : [{ id: 'again', label: 'Check again now', words: ['again', 'check', 'now'] }, { id: 'sooner', label: state.weeks === 2 ? 'Make it 4 weeks' : 'Make it 2 weeks', words: ['week', 'sooner', 'later'] }];

  const reply = (id: string, words?: string) => {
    const mine: Line = { who: 'me', text: words ?? replies.find((r) => r.id === id)?.label ?? id };
    if (check) { const s2 = then({ type: 'answer', id: check.id, value: id }), next = CHECKS.find((c) => !s2.answers[c.id]); return say({ ...mine, gave: check.id }, next ? [question(next.id)] : heard(s2), next ? next.id : 'heard'); }
    if (id === 'care') return say(mine, [{ who: 'coach', text: CARE.now }, { who: 'coach', text: `${CARE.soon} ${CARE.limit}` }], 'heard');
    if (id === 'what') return say(mine, [plan(state)], 'plan');
    if (id === 'swap') { const s2 = then({ type: 'swap', move: picks[0] }); return say(mine, [{ who: 'coach', text: `${MOVES[picksIn(s2)[0]].name} instead of ${MOVES[picks[0]].name.toLowerCase()}.` }, plan(s2)], 'plan'); }
    if (id === 'now') { act({ type: 'place', place: 'snack' }); setPlays((n) => n + 1); return say(mine, [doing(left[0] ?? picks[0])], 'doing'); }
    if (id === 'thursday') { const s2 = then({ type: 'place', place: 'warmup' }); return say(mine, [saved(s2)], 'saved'); }
    if (id === 'done' || id === 'skip' || id === 'hurts') { const m = left[0] ?? picks[0]; if (id === 'done') act({ type: 'done', move: m }); else if (id === 'hurts') act({ type: 'sore', move: m }); else setPassed((p) => [...p, m]); setPlays((n) => n + 1); const rest = left.slice(1); return say(mine, [...(id === 'hurts' ? [{ who: 'coach' as const, text: HURTS }] : []), rest.length ? doing(rest[0]) : saved({ ...state, place: 'snack' })], rest.length ? 'doing' : 'saved'); }
    if (id === 'sooner') { const s2 = then({ type: 'weeks', weeks: state.weeks === 2 ? 4 : 2 }); return say(mine, [{ who: 'coach', text: `Then it’s ${weekOf(s2.weeks).day}.` }], 'saved'); }
    if (id === 'again') { act({ type: 'again' }); setPassed([]); return say(mine, [question('shoulders')], 'shoulders'); }
    return undefined;
  };
  const send = () => {
    const said = text.trim(); if (!said) return; const low = said.toLowerCase();
    if (/hurt|pain|numb|dizz|weak/.test(low) && stage !== 'doing') return say({ who: 'me', text: said }, [{ who: 'coach', text: CARE.now }, { who: 'coach', text: CARE.soon }], stage);
    const hit = replies.find((r) => r.words.some((w) => low.includes(w))); if (hit) return reply(hit.id, said);
    say({ who: 'me', text: said }, [{ who: 'coach', text: 'I can help with how you stand and with these small exercises. Which of these is closest?' }], stage);
  };
  /** Goes back to one answer. Everything said stays, so nothing seems to vanish. */
  const change = (id: CheckId) => { act({ type: 'answer', id, value: null }); say({ who: 'me', text: `Let me change ${checkOf(id).name.toLowerCase()}.` }, [question(id)], id); };
  const newest = talk.lines.reduce((n, l, i) => (l.show && l.show !== 'plan' ? i : n), -1), lastGave = talk.lines.reduce((n, l, i) => (l.gave ? i : n), -1);

  return (
    <View style={[s.fill, { backgroundColor: TONES.paper.bg }]} testID={`v6-${stage}`}>
      <View style={[v.head, { paddingTop: top }]}><T as="small" heading>Coach</T></View>
      <ScrollView ref={list} style={s.fill} contentContainerStyle={v.list} showsVerticalScrollIndicator={false}>
        {talk.lines.map((l, i) => l.who === 'me' ? (
          <View key={i} style={v.mine}><View style={v.bubble}><T color={TONES.paper.onMain}>{l.text}</T></View>{l.gave && i === lastGave && (stage === 'heard' || !!check) ? <Link testID="v6-change" label="Change" onPress={() => change(l.gave!)} end /> : null}</View>
        ) : (
          <Arrive key={i} on={0} style={v.coach}>
            {l.show && i === newest ? <View style={[v.picture, short && v.pictureShort]}>{l.show in MOVES ? <Person scene={{ move: l.show as MoveId, side: figureSide(focus) }} camera={{ ...cameraFor(l.show as MoveId), tall: 2.05 }} look="mist" play={plays} label={describeMove(l.show as MoveId)} still={still} style={s.fill} />
              : l.show === 'heard' ? <Person scene={state.before ? { posture: mirrored(postureOf(state.answers)) } : { posture: { marks: focus.marks, markSide: focus.side ? figureSide(focus) : null } }} camera={state.before ? VIEW.front : focus.id === 'back' ? VIEW.upperBack : focus.id === 'hip' ? { ...VIEW.hips, tall: 0.92 } : { ...VIEW.legs, yaw: 2.6 }} look="mist" guide={state.before ? 'level' : 'none'} label={describe(state.answers)} still={still} style={s.fill} />
              : <Person scene={{ posture: l.show === 'head' ? postureOf(state.answers, 'head') : { ...mirrored(postureOf(state.answers, l.show as CheckId)), bend: l.show === 'knees' ? 0.8 : 0 } }} camera={CAMERA[l.show as CheckId]} look="mist" guide={l.show === 'head' ? 'stack' : 'level'} label={checkOf(l.show as CheckId).ask} still={still} style={s.fill} />}</View> : null}
            <T>{l.text}</T>
            {l.show === 'plan' ? <View style={v.plan}>{(i === talk.lines.reduce((n, x, j) => (x.show === 'plan' ? j : n), -1) ? picks : []).map((m) => <View key={m} style={s.between}><T as="strong" style={s.shrink}>{MOVES[m].name}</T><T as="note" soft>{MOVES[m].short}</T></View>)}</View> : null}
          </Arrive>))}
      </ScrollView>
      <Tint tone="mist"><View style={[v.foot, { paddingBottom: bottom }]}>
        <View style={s.wrap}>{replies.map((r) => <Choice key={r.id} testID={`v6-reply-${r.id}`} label={cap(r.label)} onPress={() => reply(r.id)} style={v.reply} />)}</View>
        <View style={v.write}><TextInput testID="v6-text" value={text} onChangeText={setText} onSubmitEditing={send} placeholder="Or say it your way" placeholderTextColor={TONES.mist.soft} accessibilityLabel="Your message to Coach" style={[field, v.field, { color: TONES.mist.ink }]} /><Pressable testID="v6-send" accessibilityRole="button" accessibilityLabel="Send" onPress={send} style={({ pressed }) => [v.send, (pressed || !text.trim()) && s.dim]}><Icon name="send" size={22} color={TONES.mist.onMain} /></Pressable></View>
      </View></Tint>
    </View>);
}
const v = StyleSheet.create({
  head: { paddingHorizontal: 22, paddingBottom: 6 }, list: { paddingHorizontal: 22, paddingBottom: 18, gap: 16, flexGrow: 1, justifyContent: 'flex-end' }, coach: { gap: 10, maxWidth: 340 }, mine: { alignItems: 'flex-end' }, bubble: { backgroundColor: TONES.paper.main, borderRadius: 22, borderBottomRightRadius: 6, paddingHorizontal: 18, paddingVertical: 11, maxWidth: '82%' },
  picture: { height: 218, width: 340, maxWidth: '100%', borderRadius: 26, overflow: 'hidden', backgroundColor: TONES.mist.bg }, pictureShort: { height: 150 }, plan: { gap: 8, paddingLeft: 14, borderLeftWidth: 3, borderLeftColor: '#0b695733' },
  foot: { backgroundColor: TONES.mist.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 18, paddingTop: 16, gap: 12 }, reply: { minHeight: 48 }, write: { flexDirection: 'row', gap: 10, alignItems: 'center' }, field: { flex: 1, minWidth: 0, minHeight: 52, borderRadius: 26, paddingHorizontal: 20, backgroundColor: '#ffffff' }, send: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: TONES.mist.main },
});
