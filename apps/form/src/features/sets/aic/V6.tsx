// 6. Refined: a statement, like the one a bank sends. Coach answers from the guide straight away, and the same question waits here
// for a yes or a no, the way a payment waits to be approved. Under it stands everything that went to AI this month. Each line
// opens to its exact words, and a kind of thing is stopped or deleted from the line itself.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { aiFor, ASK, ASK_WARM, count, dateOf, DELETE_NOTE, guideFor, mayLeave, NO_GUIDE, USE, weekday, type Entry, type Kind, type Package } from './model';
import { App, Btn, Composer, From, IconBtn, Mine, Nav, Note, Pair, Screen, Show, s, T, Title, Undone, useAic, useEnv, useRoomy, useScreen, useSkin, Who } from './kit';
import { k, rad, sp } from './tokens';

const PAST: readonly { ago: number; pack: Package; time: string }[] = [
  { ago: 11, time: '07:42', pack: { kind: 'typed', title: 'A question about warming up', lines: [ASK_WARM, 'Today’s plan: back squat, 3 sets of 6 at 57.5 kg'], use: 'one answer' } },
  { ago: 5, time: '18:20', pack: { kind: 'recording', title: 'A spoken note, to become words', lines: ['8 seconds of your voice', 'It said: “The last set of rows felt easy.”'], use: 'turning it into words' } },
  { ago: 2, time: '09:10', pack: { kind: 'typed', title: 'A question about a shorter week', lines: ['I can only train twice next week. What should I keep?', 'Next week’s plan: three days, nine lifts'], use: 'one answer', status: 'unsure' } },
];
type Month = { name: string; did: string; never: string };
const NOVEMBER: Month = { name: 'November', did: 'You trained 10 times, took 1 body photo and filmed 2 lifts.', never: 'Your body photo and both lift videos were never sent.' };
const DECEMBER: Month = { name: 'December', did: 'You’ve trained 9 times, taken 2 body photos and filmed 3 lifts.', never: 'Your body photos and lift videos were never sent.' };
const JANUARY: Month = { name: 'January', did: 'You’ve trained 11 times, taken 1 body photo and filmed 2 lifts.', never: 'You stopped typed questions on 29 December. Coach has used the guide since then.' };
const NAME: Record<Kind, string> = { typed: 'typed questions', recording: 'recordings', live: 'live talks', photo: 'photos', video: 'videos' };
const words = (n: number) => ['Nothing', 'One thing', 'Two things', 'Three things', 'Four things', 'Five things'][n] ?? `${n} things`;

export function V6({ start }: { start: string }) {
  const later = start === 'later', busy = !['start', 'waiting'].includes(start);
  const [state, act] = useAic(...(busy ? PAST.flatMap(({ ago, pack, time }) => [{ type: 'days' as const, days: -ago }, { type: 'send' as const, approved: true, pack, time }, { type: 'days' as const, days: ago }]) : []), ...(busy ? [{ type: 'answer' as const, kind: 'typed' as const, answer: later ? 'no' as const : 'yes' as const }] : []), ...(later ? [{ type: 'days' as const, days: 30 }] : []));
  const months = later ? [NOVEMBER, DECEMBER, JANUARY] : [NOVEMBER, DECEMBER], last = months.length - 1;
  const [page, setPage] = useState<'recap' | 'book' | 'coach'>(['start', 'later'].includes(start) ? 'recap' : 'book'), [month, setMonth] = useState(start === 'empty' ? 0 : last), [open, setOpen] = useState<number | null>(start === 'entry' ? 1 : null), [text, setText] = useState('');
  const [held, setHeld] = useState<string | null>(busy ? null : ASK), [turns, setTurns] = useState<readonly { q: string; ai: boolean }[]>([]), [said, setSaid] = useState<string | null>(null), skin = useSkin(), low = useEnv().height < k.tall, roomy = useRoomy();
  useScreen(`${page}${month}${open}`);
  const of = (m: Month) => (m === NOVEMBER ? [] : state.log.filter((e) => (m === JANUARY ? e.day > 2 : e.day <= 2))), now = months[month], list = of(now), left = list.length, unsure = list.filter((e) => e.status === 'unsure').length;
  const book = () => { setMonth(last); setPage('book'); }, pack = (q: string): Package => ({ kind: 'typed', title: 'A question about today', lines: [q], use: 'one answer' });
  const settle = (go: boolean) => { if (!held) return; act({ type: 'answer', kind: 'typed', answer: go ? 'yes' : 'no' }, ...(go ? [{ type: 'send' as const, pack: pack(held) }] : [])); setTurns([{ q: held, ai: go }]); setHeld(null); setPage('coach'); };
  const send = () => { const ai = mayLeave(state, 'typed'); if (ai) act({ type: 'send', pack: pack(text) }); setTurns((t) => [...t, { q: text, ai }]); setText(''); };

  if (page === 'recap') {
    const n = of(months[last]).length;
    return (
      <App home="progress">
        <Screen testID="v6-recap" head={<Nav title="Progress" />}>
          <Title>{months[last].name} so far</Title>
          <T r="lead" style={s.m12}>{months[last].did}</T>
          <Pressable testID="book" accessibilityRole="button" onPress={book} style={({ pressed }) => [v.open, pressed && s.dim]}><T r="lead" c="accent" style={v.link}>{words(n)} went to AI.</T><Icon name="chevron-right" size={k.icon} color={skin.accent} /></Pressable>
          {held ? (
            <Show style={[v.wait, { backgroundColor: skin.quiet }]}>
              <T c="soft">Asked this morning, answered by the guide</T><T r={low ? 'strong' : 'lead'}>{held}</T>
              <T>{guideFor(held)}</T>
              <Btn kind="line" label="Waiting: may AI see it too?" onPress={book} testID="waiting" />
            </Show>
          ) : null}
          {later ? <T c="soft" style={s.m12}>You stopped typed questions on {dateOf(0)}. Nothing asks you again.</T> : null}
          <View style={s.m16}><Btn kind="link" icon="message-circle" label="Ask Coach something" onPress={() => setPage('coach')} testID="to-coach" /></View>
        </Screen>
      </App>
    );
  }
  if (page === 'coach') {
    return (
      <App home="progress">
        <Screen testID="v6-coach" follow={turns.length} head={<Nav back={{ label: 'What went to AI', onPress: book }} />} footer={<Composer value={text} onChange={setText} onSend={send} chips={text ? [] : [ASK_WARM, 'How do I make today shorter?']} />}>
          {turns.length ? null : <><Title>Ask about today.</Title><T c="soft" style={s.m8}>{mayLeave(state, 'typed') ? 'Your typed questions go to AI. Each one gets its own line in your statement.' : 'Coach answers from the written guide on this phone.'}</T></>}
          {turns.map((t, i) => <Show key={i} style={[v.turn, i > 0 && s.m24]}><Mine>{t.q}</Mine><T>{t.ai ? aiFor(t.q) : guideFor(t.q) ?? NO_GUIDE}</T><From ai={t.ai} note={t.ai ? 'Written by AI. It’s now a line in your statement' : undefined} /></Show>)}
          {turns.length && state.before && !mayLeave(state, 'typed') ? <Undone text="Typed questions stay on this phone." onUndo={() => { act({ type: 'undo' }); setHeld(turns[0].q); setTurns([]); book(); }} /> : null}
        </Screen>
      </App>
    );
  }
  return (
    <App home="progress">
      <Screen testID="v6-book" head={<Nav back={{ label: roomy ? 'Back' : 'Progress', onPress: () => setPage('recap') }} right={
        <View style={v.months}>
          <IconBtn icon="chevron-left" label="Month before" onPress={() => { setMonth(Math.max(0, month - 1)); setOpen(null); }} disabled={month === 0} color={month === 0 ? skin.deep : skin.ink} testID="month-less" /><T r="strong">{roomy ? now.name.slice(0, 3) : now.name}</T>
          <IconBtn icon="chevron-right" label="Month after" onPress={() => { setMonth(Math.min(last, month + 1)); setOpen(null); }} disabled={month === last} color={month === last ? skin.deep : skin.ink} testID="month-more" />
        </View>
      } />}
        footer={held ? <Pair no={{ label: 'Keep it here', onPress: () => settle(false), testID: 'no' }} yes={{ label: 'Let it go', onPress: () => settle(true), testID: 'yes' }} /> : undefined}>
        {held && month === last ? (
          <Show style={[v.held, { backgroundColor: skin.quiet }]}>
            <T c="soft">Waiting for your answer</T>
            <T r="lead">{held}</T>
            <T>It would go to <Who kind="typed" />, {USE.typed}. Letting it go also covers your next typed questions, until you stop them on this page.</T>
          </Show>
        ) : null}
        <Show key={now.name} still>
          <Title>{words(left)} went to AI</Title>
          <T c="soft" style={s.m8}>{now.never}{unsure ? ' One of these may not have arrived.' : ''}</T>
        </Show>
        {said ? <View style={s.m12}><Undone text={said} onUndo={state.before ? () => { act({ type: 'undo' }); setSaid(null); } : undefined} /></View> : null}
        <View style={v.lines}>
          {list.map((e) => <Row key={e.id} e={e} open={open === e.id} going={state.grants[e.kind].answer !== 'no'} onOpen={() => setOpen(open === e.id ? null : e.id)} onDelete={() => { act({ type: 'delete', id: e.id }); setSaid('Deleted from Form.'); setOpen(null); }} onStop={() => { act({ type: 'answer', kind: e.kind, answer: 'no' }); setSaid(`Your ${NAME[e.kind]} stay on this phone from now on.`); }} />)}
        </View>
        {list.some((e) => e.status !== 'deleted') ? <View style={s.m12}><Btn kind="link" label={left > 1 ? `Delete all ${count(left, 'line')}` : 'Delete this line'} icon="trash-2" testID="delete-all" onPress={() => { act({ type: 'delete-all' }); setSaid(`All of ${now.name} is deleted from Form.`); setOpen(null); }} /></View> : null}
      </Screen>
    </App>
  );
}

function Row({ e, open, going, onOpen, onDelete, onStop }: { e: Entry; open: boolean; going: boolean; onOpen: () => void; onDelete: () => void; onStop: () => void }) {
  const skin = useSkin(), gone = e.status === 'deleted';
  return (
    <View>
      <Pressable testID={`entry-${e.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onOpen} style={({ pressed }) => [v.row, pressed && s.dim]}>
        <View style={s.fill}><T c="soft">{weekday(e.day)} {dateOf(e.day)}</T><T r="strong" c={gone ? 'soft' : 'ink'} style={gone && s.struck}>{e.title}</T>{e.status === 'unsure' ? <T c="soft">The connection dropped, so count it as sent.</T> : null}</View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={k.iconSmall} color={skin.soft} />
      </Pressable>
      {open ? (
        <Show style={v.inside}>
          {gone ? <T>The words are gone. The line stays, so this page is still complete. {DELETE_NOTE}</T> : e.lines.map((l) => <T key={l}>{l}</T>)}
          <T c="soft">Went to <Who kind={e.kind} /> at {e.time}, for {e.use}.</T>
          <View style={v.acts}>{gone ? null : <Btn kind="line" label="Delete this" onPress={onDelete} testID="delete" />}{going ? <Btn kind="line" label={`Stop ${NAME[e.kind]}`} onPress={onStop} testID="stop" /> : <Note icon="check">{`You’ve stopped ${NAME[e.kind]}.`}</Note>}</View>
        </Show>
      ) : null}
    </View>
  );
}

const v = StyleSheet.create({
  open: { flexDirection: 'row', alignItems: 'center', gap: sp.s4, minHeight: k.target, marginTop: sp.s8 }, link: { textDecorationLine: 'underline', flexShrink: 1 }, wait: { marginTop: sp.s16, marginHorizontal: -sp.s12, borderRadius: rad.message, padding: sp.s16, gap: sp.s8 }, turn: { gap: sp.s12 },
  held: { gap: sp.s8, marginHorizontal: -sp.s12, borderRadius: rad.message, padding: sp.s16, marginBottom: sp.s20 }, months: { flexDirection: 'row', alignItems: 'center', marginRight: -sp.s12 },
  lines: { marginTop: sp.s16, gap: sp.s4 }, row: { minHeight: k.button, flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingVertical: sp.s8 }, inside: { gap: sp.s8, paddingBottom: sp.s16 }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8, marginTop: sp.s4 },
});
