// 3. Standard: the app never brings it up. You ask, in Coach, and the answer comes from your own log with the days behind it
// one tap away. A question can be kept, like a saved search: it answers again only when the answer has changed.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { behind, gap, last, leader, looksSwapped, lunges, rows, sayGap, sudden, swapDay, tests, type Day } from './model';
import { Icon } from '../../shared/icons';
import { Btn, Chip, Enter, Go, Page, Press, Row, s, Say, Sudden, T, useLook, useStage } from './kit';
import { sp } from './tokens';

type Kind = 'lunges' | 'rows' | 'balance' | 'do' | 'wrong' | 'why' | 'sore' | 'lost';
type Turn = { id: number; ask: string; kind: Kind };
const QUESTION = 'Is my left catching up?';
const starters: [string, Kind][] = [[QUESTION, 'lunges'], ['What about rows?', 'rows'], ['How’s my balance?', 'balance'], ['One side is sore', 'sore']];
function understand(text: string): Kind {
  const t = text.toLowerCase();
  if (/\bsore|hurt|pain|\bach(e|es|ing|y)\b|swoll|\bweak\b|\bnumb|tingl|stiff|injur/.test(t)) return 'sore';
  return /\brow/.test(t) ? 'rows' : /balanc|one leg|stand/.test(t) ? 'balance' : /what (should|can|do)|fix|help|do about/.test(t) ? 'do' : /wrong|mistake|mixed|swap/.test(t) ? 'wrong' : /why/.test(t) ? 'why' : /left|right|side|lunge|leg|catch|even/.test(t) ? 'lunges' : 'lost';
}

export function V3({ state }: { state: string }) {
  const [days, setDays] = useState<readonly Day[]>(lunges), [turns, setTurns] = useState<Turn[]>(state === 'answer' || state === 'days' ? [{ id: 1, ask: QUESTION, kind: 'lunges' }] : state === 'wrong' ? [{ id: 1, ask: 'That doesn’t look right', kind: 'wrong' }] : state === 'rows' ? [{ id: 1, ask: 'What about rows?', kind: 'rows' }] : state === 'balance' ? [{ id: 1, ask: 'How’s my balance?', kind: 'balance' }] : state === 'sore' ? [{ id: 1, ask: 'One side is sore', kind: 'sore' }] : []);
  const [open, setOpen] = useState(state === 'days'), [kept, setKept] = useState(state === 'kept' || state === 'later'), [later, setLater] = useState(state === 'later'), [plan, setPlan] = useState(false), [draft, setDraft] = useState('');
  const look = useLook(), { care } = useStage(), fixed = days !== lunges;
  const ask = (text: string, kind: Kind) => { setOpen(false); setTurns([{ id: (turns[0]?.id ?? 0) + 1, ask: text, kind }]); };
  const typed = (text: string) => { setDraft(''); if (sudden(text)) { care(); return; } ask(text, understand(text)); };
  const now = turns[0], first = days.find((d) => d.month === 'Oct') as Day, end = last(days), more = days.filter((d) => leader(d) === 'right').length, small = !behind(rows);

  const answers: Record<Kind, () => { title: string; body: ReactNode; next: [string, Kind][] }> = {
    lunges: () => ({
      title: 'Yes, on lunges.',
      body: <><T>{`Your left leg has gone from ${first.left} to ${end.left} since early October. Your right went from ${first.right} to ${end.right}.`}</T><T color={look.soft}>{`The right did more on ${more} of ${days.length} days.${fixed ? ' You swapped November 24 back.' : ' November 24 is the odd one out.'}`}</T></>,
      next: [['What should I do?', 'do'], ['That doesn’t look right', 'wrong']],
    }),
    rows: () => ({ title: small ? 'Nothing to tell you there.' : 'The left does a little less.', body: <T>Your last three row days were 11 and 11, 11 and 10, then 11 and 12. One rep either way comes and goes.</T>, next: [[QUESTION, 'lunges'], ['How’s my balance?', 'balance']] }),
    balance: () => ({ title: 'Better on both, last I saw.', body: <><T>{`On December 6 you stood ${tests.stand.done[1].left} seconds on the left and ${tests.stand.done[1].right} on the right. In October it was ${tests.stand.done[0].left} and ${tests.stand.done[0].right}.`}</T><T color={look.soft}>There’s nothing from November. If you try again, stand beside a counter.</T></>, next: [[QUESTION, 'lunges'], ['Why is one side stronger?', 'why']] }),
    do: () => ({ title: 'Start lunges on the left.', body: <T>Let the left set the reps and have the right match it. It’s one small change, and you can leave things as they are.</T>, next: [['Why is one side stronger?', 'why'], ['What about rows?', 'rows']] }),
    why: () => ({ title: 'Everyone has one.', body: <T>You’re right-handed, and you told me about a left ankle sprain in 2019. Either could be part of it, or neither. I only know what you log.</T>, next: [['What should I do?', 'do'], [QUESTION, 'lunges']] }),
    wrong: () => ({ title: fixed ? 'That’s put right.' : 'Was it November 24?', body: fixed ? <T testID="fixed">November 24 now says left 8, right 11, like the days around it.</T> : <T>It says left 11, right 8. All the other days lean the other way.</T>, next: fixed ? [[QUESTION, 'lunges']] : [['It was another day', 'lost'], ['No, it’s right', 'lunges']] }),
    sore: () => ({ title: 'Leave that side out for now.', body: <><Sudden /><T>The other side can carry on, and nothing is made up later. If it feels weak or numb, or it’s swollen, very painful or still sore in a few days, see a doctor.</T></>, next: [['Why is one side stronger?', 'why']] }),
    lost: () => ({ title: 'I’m not sure what you mean.', body: <T>I can talk about lunges, rows, carries and standing on one leg, on each side.</T>, next: starters.slice(0, 2) }),
  };
  const answer = now ? answers[now.kind]() : null;

  return (
    <Page name={now ? `Coach: ${now.ask}` : later ? 'Coach, a new answer' : 'Coach'} tab="coach" foot={<Say placeholder="Ask about your two sides" value={draft} onChange={setDraft} onSend={typed} testID="say" />}>
      {!now ? (
        <View style={s.gap24}>
          <T r="title" header>{later ? 'One new answer' : 'What are you wondering?'}</T>
          {kept ? (
            <Enter style={[st.kept, { backgroundColor: look.wash, borderRadius: look.round }]}>
              <T r="small" color={look.soft}>{later ? 'You asked in December' : 'A question you kept'}</T>
              <T r="head">{QUESTION}</T>
              {later ? <T testID="new-answer">Caught up, on lunges. Both legs did 12 on each of the last three days, so there’s nothing left to watch.</T> : <T>Yes, on lunges. I’ll come back to it only if that changes.</T>}
              <Row wrap gap={18}><Go label={later ? 'Let it go' : 'Stop keeping it'} onPress={() => { setKept(false); setLater(false); }} testID="let-go" />{later ? null : <Go label="See January" onPress={() => setLater(true)} testID="see-later" />}</Row>
            </Enter>
          ) : null}
          <View style={s.gap4}>
            {starters.filter(([q]) => !(kept && q === QUESTION)).map(([q, kind]) => <Press key={q} onPress={() => ask(q, kind)} testID={`ask-${kind}`} style={st.starter}><T r="head" color={look.accent}>{q}</T></Press>)}
          </View>
          <T color={look.soft}>Form won’t bring this up by itself. Ask whenever you like.</T>
        </View>
      ) : answer ? (
        <Enter key={now.id} style={s.gap16}>
          <Press label={`You asked: ${now.ask} Back to all questions`} onPress={() => setTurns([])} testID="all" style={st.asked}><Row gap={6}><Icon name="chevron-left" size={22} color={look.ink} /><T r="strong" style={s.shrink}>{now.ask}</T></Row></Press>
          <T r="title" header live testID="answer">{answer.title}</T>
          {answer.body}
          {now.kind === 'lunges' ? (
            <>
              <Row wrap gap={18}>
                <Go label={open ? 'Hide the days' : `The ${days.length} days`} icon={open ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(!open)} testID="days" />
                <Go label={kept ? 'Kept' : 'Keep this question'} icon={kept ? 'check' : 'bookmark'} onPress={() => setKept(!kept)} testID="keep" />
              </Row>
              {open ? <Enter style={s.gap4}>{[...days].reverse().map((d) => <Row key={d.id} style={st.dayRow}><T r="strong" style={st.date}>{d.date}</T><T style={s.shrink} color={looksSwapped(days, d.id) ? look.accent : look.ink}>{`${d.left} left, ${d.right} right${gap(d) ? '' : ', the same'}`}</T></Row>)}<T r="small" color={look.soft}>{`Best set each day. Latest: ${sayGap(end)}.`}</T></Enter> : null}
              {kept && !open ? <T color={look.soft} live testID="kept-note">Kept. I’ll answer again only when there’s something new.</T> : null}
            </>
          ) : null}
          {now.kind === 'do' ? (plan
            ? <Enter><Row style={s.between}><T r="strong" style={s.shrink} live testID="planned">Lunges now start on the left, from Thursday.</T><Go label="Undo" icon="undo-2" onPress={() => setPlan(false)} testID="undo-plan" /></Row></Enter>
            : <Btn label="Start lunges on the left" onPress={() => setPlan(true)} testID="set-plan" />) : null}
          {now.kind === 'wrong' ? (fixed ? <Go label="Undo" icon="undo-2" onPress={() => setDays(lunges)} testID="undo-swap" /> : <Btn label="Yes, swap its sides" onPress={() => setDays(swapDay(days, 'Nov24'))} testID="swap" />) : null}
          <Row wrap gap={8} style={st.next}>{answer.next.map(([q, kind]) => <Chip key={q} label={q} onPress={() => ask(q, kind)} testID={`next-${kind}`} />)}</Row>
          {now.kind === 'lunges' || now.kind === 'why' || now.kind === 'balance' ? <Sudden /> : null}
        </Enter>
      ) : null}
    </Page>
  );
}

const st = StyleSheet.create({ kept: { marginHorizontal: -sp[8], paddingHorizontal: sp[18], paddingTop: sp[16], paddingBottom: sp[8], gap: sp[8] }, starter: { paddingVertical: sp[8] }, asked: { alignSelf: 'flex-start', marginLeft: -sp[8] }, dayRow: { minHeight: sp[32] }, date: { width: sp[76] }, next: { marginTop: sp[8] } });
