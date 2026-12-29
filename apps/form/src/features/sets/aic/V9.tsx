// 9. Clinical: a yes that ends. There is no "always". Each kind of thing gets a no, once, 7 days or 30 days, drawn on one line of
// time, and when it runs out Form simply stops sending. Borrowed from visitor passes, which expire without anyone asking for
// them back.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { aiFor, ASK, ASK_WARM, count, dateOf, guideFor, hasEnded, mayLeave, NO_GUIDE, shortDate, USE, weekday, type Action, type Kind, type State } from './model';
import { App, Btn, Choice, Composer, From, Mine, Nav, Note, Pair, Screen, Show, s, T, Title, Undone, useAic, useEnv, useScreen, useSkin, Who } from './kit';
import { k, rad, sp } from './tokens';

type Len = 'no' | '1' | '7' | '30';
type Lane = Exclude<Kind, 'video'>;
const NAME: Record<Lane, string> = { typed: 'Typed questions', recording: 'Recordings', live: 'Live talks', photo: 'Photos' }, LANES: readonly Lane[] = ['typed', 'recording', 'live', 'photo'];
const LENGTHS: readonly { value: Len; label: string }[] = [{ value: 'no', label: 'No' }, { value: '1', label: 'Today' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }];
const give = (kind: Kind, days: number): Action => ({ type: 'answer', kind, answer: 'yes', days });
const lengthOf = (state: State, kind: Kind): Len | null => { const g = state.grants[kind]; if (g.answer === 'unasked') return null; if (!mayLeave(state, kind) || g.until === null) return 'no'; const d = g.until - state.day; return d < 1 ? '1' : d < 8 ? '7' : '30'; };

export function V9({ start }: { start: string }) {
  const seed: Action[] = start === 'ended' || start === 'later' ? [give('typed', 29), { type: 'days', days: 31 }] : start === 'purpose' ? [give('typed', 29), { type: 'days', days: 12 }, { type: 'new-purpose', kind: 'typed' }] : ['passes', 'edit'].includes(start) ? [give('typed', 29), give('photo', 0)] : [];
  const [state, act] = useAic(...seed), [page, setPage] = useState<'coach' | 'passes'>(['start', 'passes', 'edit'].includes(start) ? 'passes' : 'coach'), [lane, setLane] = useState<Lane | null>(start === 'edit' ? 'typed' : null);
  const [waiting, setWaiting] = useState<string | null>(['ask', 'ended'].includes(start) ? ASK_WARM : null), [text, setText] = useState(''), [turns, setTurns] = useState<readonly { q: string; ai: boolean }[]>([]), [said, setSaid] = useState<string | null>(null), skin = useSkin();
  useScreen(`${page}${lane}${waiting}`);
  const ended = hasEnded(state, 'typed'), changed = state.purposes.typed > state.grants.typed.purpose, open = mayLeave(state, 'typed') && !changed, until = state.grants.typed.until ?? 0;
  const reply = (q: string, ai: boolean) => { if (ai) act({ type: 'send', approved: true, pack: { kind: 'typed', title: q, lines: [q], use: 'one answer' } }); setTurns((t) => [...t, { q, ai }]); setWaiting(null); };
  const choose = (kind: Lane, l: Len) => { act(l === 'no' ? { type: 'answer', kind, answer: 'no' } : give(kind, Number(l) - 1)); setSaid(l === 'no' ? `${NAME[kind]} stay here.` : `${NAME[kind]} may go until the end of ${dateOf(state.day + Number(l) - 1)}.`); };
  const send = () => { const q = text; setText(''); setPage('coach'); setLane(null); setSaid(null); if (open) reply(q, true); else if (state.grants.typed.answer === 'no') reply(q, false); else setWaiting(q); };

  if (page === 'passes') {
    return (
      <App home="coach">
        <Screen testID="v9-passes" head={turns.length ? <Nav back={{ label: 'Coach', onPress: () => { setPage('coach'); setLane(null); setSaid(null); } }} /> : <Nav title="Coach" />}
          footer={turns.length || lane ? undefined : <Composer value={text} onChange={setText} onSend={send} chips={text ? [] : [ASK, ASK_WARM]} />}>
          <Title>{(() => { const n = LANES.filter((l) => mayLeave(state, l)).length; return n ? `${n} of 4 may go to AI` : 'AI is off'; })()}</Title>
          <T c="soft" style={s.m4}>{LANES.some((l) => mayLeave(state, l)) ? 'Every yes runs out by itself. Tap a line to change it.' : 'Coach answers from the written guide on this phone. Any yes you give runs out by itself.'}</T>
          <View style={v.axis}><T c="soft">{shortDate(state.day)}</T><T c="soft">{shortDate(state.day + 29)}</T></View>
          <View style={v.lanes}>
            {LANES.map((l) => { const on = mayLeave(state, l), g = state.grants[l], days = on && g.until !== null ? g.until - state.day + 1 : 0, sel = lane === l; return (
              <View key={l}>
                <Pressable testID={`lane-${l}`} accessibilityRole="button" accessibilityState={{ expanded: sel }} accessibilityLabel={`${NAME[l]}: ${on ? `until ${dateOf(g.until ?? 0)}` : 'stays here'}`} onPress={() => { setLane(sel ? null : l); setSaid(null); }} style={({ pressed }) => [v.lane, pressed && s.dim]}>
                  <View style={v.laneHead}><T r="strong">{NAME[l]}</T><T c={on ? 'accent' : 'soft'} r={on ? 'strong' : 'body'}>{on ? days === 1 ? 'Until tonight' : `${days} days left` : hasEnded(state, l) ? 'Ended' : 'Stays here'}</T></View>
                  <Bar share={days / k.passes} />
                </Pressable>
                {sel ? <Show style={v.edit}><Choice testID="len" label={`How long ${NAME[l].toLowerCase()} may go`} value={lengthOf(state, l)} options={LENGTHS} onChange={(x) => choose(l, x)} />{said ? <Undone text={said} onUndo={state.before ? () => { act({ type: 'undo' }); setSaid(null); } : undefined} /> : null}<T c="soft">To <Who kind={l} />, {USE[l]}.</T></Show> : null}
              </View>
            ); })}
          </View>
          <View style={s.m16}><Note icon="lock-keyhole">Lift videos have no line. Form can’t send them.</Note></View>
        </Screen>
      </App>
    );
  }
  return (
    <App home="coach">
      <Screen testID="v9-coach" follow={turns.length} head={<Nav title="Coach" right={<Btn kind="link" icon="clock" label={open ? `${count(until - state.day + 1, 'day')} left` : 'AI off'} onPress={() => setPage('passes')} testID="passes" />} />}
        footer={changed ? <Pair no={{ label: 'No, leave it ended', onPress: () => { act({ type: 'answer', kind: 'typed', answer: 'no' }); }, testID: 'no' }} yes={{ label: 'Yes, 30 days', onPress: () => act(give('typed', 29)), testID: 'yes' }} /> : waiting ? undefined
          : <Composer value={text} onChange={setText} onSend={send} chips={text ? [] : turns.length ? [ASK_WARM] : [ASK, ASK_WARM]} />}>
        {changed ? (
          <Show>
            <Title>Your yes has ended early.</Title>
            <T r="lead" style={s.m8}>Form now also wants to use typed questions to suggest changes to your plan. That’s new, so your old yes doesn’t cover it.</T>
            <View style={v.facts}><Fact label="You agreed to" text="Answers about your training" /><Fact label="New" text="Answers, and suggested changes to your plan" strong /><Fact label="Goes to" text={<Who kind="typed" />} /></View>
            <T style={s.m16}>Until you choose, nothing goes and Coach uses the written guide.</T>
          </Show>
        ) : waiting ? (
          <Show>
            {ended ? <><Title r="section">Your yes ran out on {dateOf(until)}.</Title><T style={s.m4}>So this question hasn’t gone anywhere.</T></> : null}
            <View style={ended && s.m16}><Mine>{waiting}</Mine></View>
            <T r="lead" style={s.m24}>How long may your typed questions go to <Who kind="typed" />?</T>
            <T style={s.m8}>Only {USE.typed}. It ends by itself.</T>
            <View style={v.lengths}>
              {LENGTHS.map(({ value, label }) => (
                <Pressable key={value} testID={`give-${value}`} accessibilityRole="button" onPress={() => { choose('typed', value); reply(waiting, value !== 'no'); }} style={({ pressed }) => [v.length, { backgroundColor: pressed ? skin.deep : skin.panel, borderColor: skin.edge }]}>
                  <T r="button">{label}</T><T c="soft" style={s.middle}>{value === 'no' ? 'Use the guide' : `Ends ${weekday(state.day + Number(value) - 1).slice(0, 3)} ${shortDate(state.day + Number(value) - 1)}`}</T>
                </Pressable>
              ))}
            </View>
          </Show>
        ) : (
          <>
            <Title>{start === 'later' && ended && !turns.length ? 'Your yes has ended.' : 'Ask about today.'}</Title>
            <T c="soft" style={s.m4}>{open ? `Typed questions may go to AI until the end of ${dateOf(until)}.` : ended ? `It ran from ${dateOf(0)} to ${dateOf(until)}. Since then Coach has used the written guide, and nothing has gone.` : 'Coach answers from the written guide on this phone.'}</T>
            {ended && !turns.length ? <View style={s.m16}><Pair no={{ label: 'Leave it ended', onPress: () => act({ type: 'answer', kind: 'typed', answer: 'no' }), testID: 'leave' }} yes={{ label: 'Another 30 days', onPress: () => choose('typed', '30'), testID: 'more' }} /></View> : null}
            {said && state.before ? <View style={s.m8}><Undone text={said} onUndo={() => { act({ type: 'undo' }); setSaid(null); }} /></View> : null}
            {turns.map((t, i) => <Show key={i} style={v.turn}><Mine>{t.q}</Mine><T>{t.ai ? aiFor(t.q) : guideFor(t.q) ?? NO_GUIDE}</T><From ai={t.ai} />{t.ai && i === turns.length - 1 && open ? <Btn kind="line" label="End my yes now" onPress={() => choose('typed', 'no')} testID="end" /> : null}</Show>)}
          </>
        )}
      </Screen>
    </App>
  );
}
/** How long a yes still runs. It shortens day by day; a no is an empty line. */
function Bar({ share }: { share: number }) {
  const skin = useSkin(), { calm } = useEnv(), a = useAnimatedStyle(() => ({ width: withTiming(`${Math.max(0, Math.min(1, share)) * 100}%`, { duration: calm ? 0 : k.tone }) }));
  return <View style={[v.track, { backgroundColor: skin.quiet }]}><Reanimated.View style={[v.fill, { backgroundColor: skin.accent }, a]} /></View>;
}
function Fact({ label, text, strong }: { label: string; text: React.ReactNode; strong?: boolean }) {
  return <View><T c="soft">{label}</T><T r={strong ? 'strong' : 'body'}>{text}</T></View>;
}

const v = StyleSheet.create({
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: sp.s20 }, lanes: { marginTop: sp.s4 }, lane: { minHeight: k.button, justifyContent: 'center', gap: sp.s8, paddingVertical: sp.s8 }, laneHead: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' }, edit: { gap: sp.s8, paddingBottom: sp.s12, paddingTop: sp.s4 },
  track: { height: k.bar, borderRadius: rad.capsule, overflow: 'hidden' }, fill: { height: k.bar, borderRadius: rad.capsule }, lengths: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s12, marginTop: sp.s16 }, length: { flexGrow: 1, flexBasis: k.twoUp, minHeight: k.big, borderRadius: rad.message, borderWidth: k.line, alignItems: 'center', justifyContent: 'center', padding: sp.s8 },
  facts: { marginTop: sp.s20, gap: sp.s12 }, turn: { marginTop: sp.s24, gap: sp.s12 },
});
