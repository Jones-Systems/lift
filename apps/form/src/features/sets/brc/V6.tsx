// 6. Refined: weeks have names. Once a week, or in the middle of a bad one, the person gives the week a word, the way people
// name photo albums. The word shapes what comes next. A week off is a week with a name, the same size as any other.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dose, fullBody, goodWeeks, load, hm, pastWeeks, planFor, wayBack, weekOf, type Hold, type Reason, type Sign, type WeekWord } from './data';
import { Btn, CarePage, Enter, GatePage, Go, Page, Pair, Press, Row, s, Say, SignCheck, T, useLook, useRoomy, useStage, useStory } from './kit';
import { sp } from './tokens';

type After = 'easier' | 'plan' | 'wait';
type Story = { word: WeekWord | null; name: string | null; next: 'plan' | 'good'; hold: Hold | null; after: After | null };
const START: Story = { word: null, name: null, next: 'plan', hold: null, after: null };
const words: { word: WeekWord; reason: Reason; now: string; next: string }[] = [
  { word: 'Good', reason: 'fine', now: 'Today and Saturday stay as they are.', next: 'The same three workouts.' },
  { word: 'Ordinary', reason: 'fine', now: 'Today and Saturday stay as they are.', next: 'The same three workouts.' },
  { word: 'Hard', reason: 'life', now: 'No workout today. Saturday is short, and it can wait too.', next: 'Three shorter workouts.' },
  { word: 'Ill', reason: 'ill', now: 'No more workouts this week. Reminders stop too.', next: 'Nothing until you say you’re better.' },
  { word: 'Away', reason: 'life', now: 'This week is closed. Nothing is owed.', next: 'Nothing until you open it.' },
];

const weekName = (word: WeekWord) => (word === 'Ill' ? 'An ill week' : word === 'Away' ? 'A week away' : `${word === 'Ordinary' ? 'An' : 'A'} ${word.toLowerCase()} week`);

export function V6({ state }: { state: string }) {
  const story = useStory<Story>(state === 'hard' ? { ...START, word: 'Hard' } : state === 'ill' ? { ...START, word: 'Ill', name: 'The second cold' } : state === 'back' ? { ...START, word: 'Ill' } : START);
  const [view, setView] = useState<'weeks' | 'today' | 'check' | 'good' | 'sunday'>(({ good: 'good', check: 'check', back: 'sunday' } as const)[state as 'good'] ?? (state ? 'weeks' : 'today')), [naming, setNaming] = useState(state === 'name'), [open, setOpen] = useState<string | null>(null), [care, setCare] = useState<Sign[]>(state === 'care' ? ['fever'] : []);
  const look = useLook(), roomy = useRoomy(), { begin } = useStage(), { word, name, next, hold, after } = story.now, about = words.find((x) => x.word === word);
  const choose = (w: WeekWord) => { setNaming(false); if (w === 'Ill') setView('check'); else story.change({ word: w, name: null, after: null }); };

  if (care.length) return <CarePage reported={care} onMistake={() => setCare([])} onDone={(kind) => { setCare([]); story.set({ ...START, word: 'Ill', hold: kind }); setView('weeks'); }} />;
  if (view === 'check') return <Page name="Ill: a quick check" onBack={() => setView('weeks')} backLabel="Weeks"><View style={s.gap24}><T r="title" header>An ill week</T><SignCheck onDone={setCare} onNone={() => { story.change({ word: 'Ill', name: null, after: null }); setView('weeks'); }} /></View></Page>;
  if (view === 'good') return <Good used={next === 'good'} onUse={() => story.change({ next: 'good' })} onUndo={story.undo} onBack={() => setView('weeks')} />;
  if (view === 'sunday' && hold) return <GatePage hold={hold} onBack={() => setView('weeks')} backLabel="Weeks" onClear={() => story.set({ ...story.now, hold: null })} onWait={() => setView('weeks')} />;
  if (view === 'sunday') return <NextWeek word={word ?? 'Ill'} pick={after} onPick={(x) => story.change({ after: x })} onUndo={story.undo} onCare={setCare} onSerious={() => story.change({ hold: 'doctor' })} onBack={() => setView('weeks')} />;
  if (view === 'today') { const off = !!word && word !== 'Good' && word !== 'Ordinary', card = <Press onPress={() => { setNaming(!word); setView('weeks'); }} testID="to-weeks" style={[st.now, { backgroundColor: off ? look.card : look.quiet }]}><T r="small" color={look.soft}>This week, 11 to 17 January</T><T r="head">{word ? name ?? weekName(word) : 'What sort of week is it?'}</T>{word ? null : <T>One word, and the rest of the week follows it.</T>}</Press>; return (
    <Page name={off ? 'Today, after naming the week' : 'Today'} tab="today" onTab={(id) => id === 'progress' && setView('weeks')} color={off ? look.quiet : undefined} foot={off ? undefined : <Btn label="Start" onPress={() => begin({ moves: fullBody, onCare: setCare })} testID="start" />}>
      <T r="small" color={look.soft}>Thursday 14 January</T><T r="title" header>{off ? 'Nothing today' : 'Full-body strength'}</T>
      <T style={st.minutes}>{off ? 'There’s nothing to make up.' : '42 minutes'}</T>
      {roomy ? card : null}
      {off ? null : <View style={st.moves}>{fullBody.map((m) => <Pair key={m.id}><T r="strong" style={s.shrink}>{m.name}</T><T color={look.soft}>{`${dose(m)}, ${load(m)}`}</T></Pair>)}</View>}
      {roomy ? null : card}
    </Page>
  ); }

  return (
    <Page name={word ? `This week: ${word.toLowerCase()}` : naming ? 'Naming this week' : 'Your weeks'} tab="progress" onTab={(id) => id === 'today' && setView('today')}>
      <T r="title" header>Your weeks</T>
      <View style={[st.now, { backgroundColor: look.quiet }]}>
        <T r="small" color={look.soft}>This week, 11 to 17 January</T>
        {about ? (
          <Enter key={word} style={s.gap8}>
            <T r="title" live testID="week-name">{name ?? weekName(word!)}</T>
            <T>{hold ? (hold === 'doctor' ? 'No workouts until a doctor says you may exercise.' : 'No workouts until the fever has been gone for a full day.') : about.now}</T>
            {hold ? null : <T color={look.soft}>{`Next week: ${after === 'easier' ? 'an easier start on Monday.' : after === 'plan' ? 'your usual three workouts.' : after === 'wait' ? 'another quiet one.' : about.next.replace(/^./, (c) => c.toLowerCase())}`}</T>}
            <Row wrap gap={18}>{story.canUndo ? <Go label="Undo" icon="undo-2" onPress={story.undo} testID="undo" /> : null}<Go label={naming ? 'Close' : 'Give it a name'} onPress={() => setNaming(!naming)} testID="rename" />{word === 'Ill' || word === 'Away' ? <Go label="Next week" onPress={() => setView('sunday')} testID="next-week" /> : null}</Row>
            {naming ? <Say placeholder="For example, Mum’s move" onSend={(x) => { setNaming(false); story.change({ name: x.slice(0, 40) }); }} testID="name-field" /> : null}
          </Enter>
        ) : (
          <View style={s.gap8}>
            <T r="title">{naming ? 'What sort of week is it?' : 'No name yet'}</T>
            {naming ? <Enter style={st.words}>{words.map((x) => <Press key={x.word} onPress={() => choose(x.word)} testID={`word-${x.word.toLowerCase()}`} style={[st.word, { backgroundColor: look.card }]}><T r="head">{x.word}</T></Press>)}</Enter>
              : <><T>{`Monday’s workout is done. Today is ${weekOf(planFor('fine'))[3].title!.toLowerCase()}.`}</T><Btn label="Give the week a word" onPress={() => setNaming(true)} testID="name-week" /><T r="small" color={look.soft}>One word on Sunday is enough. On a bad day, do it sooner and the rest of the week changes.</T></>}
          </View>
        )}
      </View>
      <View style={st.list}>
        {pastWeeks.map((w) => {
          const on = open === w.name;
          return (
            <Press key={w.name} expanded={on} onPress={() => setOpen(on ? null : w.name)} testID={`past-${w.word.toLowerCase()}`} style={st.past}>
              <T r="small" color={look.soft}>{`${w.dates}, ${w.word.toLowerCase()}`}</T>
              <T r="head">{w.name}</T>
              {on ? <Enter from={4}><T>{`${w.word === 'Ill' ? 'Rested all week' : `${w.workouts} ${w.workouts === 1 ? 'workout' : 'workouts'}${w.workouts > 1 ? (w.freeDays ? ', a free day between them' : ', some on days in a row') : ''}`}. About ${hm(w.asleep)} asleep a night.`}</T></Enter> : null}
            </Press>
          );
        })}
      </View>
      <Btn kind="quiet" label="What your good weeks had in common" onPress={() => setView('good')} testID="good-weeks" />
    </Page>
  );
}

function Good({ used, onUse, onUndo, onBack }: { used: boolean; onUse: () => void; onUndo: () => void; onBack: () => void }) {
  const look = useLook(), good = goodWeeks(), count = ['no', 'one', 'two', 'three', 'four', 'five'][good.count] ?? String(good.count);
  const facts = [{ big: 'Three workouts', line: 'Each time. In the hard week there were four.' }, { big: 'A free day in between', line: `In all ${count}. In the hard week, some came on days in a row.` }, { big: `About ${hm(good.asleep)} asleep`, line: 'On an average night, from Apple Health. In the hard week, 6 h 11.' }];
  return (
    <Page name="What good weeks had in common" onBack={onBack} backLabel="Weeks" foot={used ? <Btn kind="quiet" label="Undo" icon="undo-2" onPress={onUndo} testID="undo-good" /> : <Btn label="Plan next week like these" onPress={onUse} testID="use-good" />}>
      <T r="title" header>{`The ${count} weeks you called good`}</T>
      <View style={st.facts}>{facts.map((f) => <View key={f.big} style={s.gap4}><T r="head">{f.big}</T><T color={look.soft}>{f.line}</T></View>)}</View>
      {used ? null : <T>{`${count.replace(/^./, (c) => c.toUpperCase())} weeks is a small number. This is what happened, not proof of what made them good.`}</T>}
      {used ? <Enter style={[st.used, { backgroundColor: look.quiet }]}><T r="strong">Next week is set</T><T>Monday, Thursday and Saturday. If you move one, Form keeps a free day between them.</T></Enter> : null}
    </Page>
  );
}
/** The week after: nothing restarts because a date came round. */
function NextWeek({ word, pick, onPick, onUndo, onCare, onSerious, onBack }: { word: WeekWord; pick: After | null; onPick: (x: After) => void; onUndo: () => void; onCare: (signs: Sign[]) => void; onSerious: () => void; onBack: () => void }) {
  const look = useLook(), { begin } = useStage(), first = wayBack(5)[0];
  const text = { easier: { title: 'An easier week', line: `Starting with ${first.minutes} minutes and lighter weights. The usual ones return over the next three workouts.` }, plan: { title: 'Your usual week', line: 'Three workouts, with the weights you left with.' }, wait: { title: 'Another quiet week', line: 'It gets its own name when you’re ready. Nothing is due.' } };
  return (
    <Page name={pick ? `Next week: ${text[pick].title.toLowerCase()}` : 'Next week'} onBack={onBack} backLabel="Weeks" foot={pick === 'easier' || pick === 'plan' ? <><Btn label="Open Monday’s workout" onPress={() => begin({ moves: pick === 'plan' ? fullBody : first.moves, onCare })} testID="start-back" /><Go center label="Undo" icon="undo-2" onPress={onUndo} testID="undo-next" /></> : undefined}>
      <T r="small" color={look.soft}>Sunday 17 January</T>
      <T r="title" header live>{pick ? text[pick].title : `After ${word === 'Ill' ? 'an ill' : 'a quiet'} week, what’s next?`}</T>
      {pick ? <Enter style={st.after}><T>{text[pick].line}</T>{pick === 'wait' ? <Go label="Undo" icon="undo-2" onPress={onUndo} testID="undo-next" /> : null}</Enter> : (
        <View style={st.after}><Btn label="I’m better, start easier" onPress={() => onPick('easier')} testID="easier" /><Btn kind="quiet" label="My usual week" onPress={() => onPick('plan')} testID="usual" /><Btn kind="quiet" label="Another quiet week" onPress={() => onPick('wait')} testID="wait" /><Go center label="It was a serious illness" onPress={onSerious} testID="serious" /></View>
      )}
    </Page>
  );
}

const st = StyleSheet.create({
  minutes: { marginTop: sp[8] }, moves: { marginTop: sp[18], marginBottom: sp[8], gap: sp[14] },
  now: { marginTop: sp[16], marginHorizontal: -sp[12], borderRadius: sp[28], padding: sp[20], gap: sp[6] }, words: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8], paddingTop: sp[4] }, word: { borderRadius: sp[26], minHeight: sp[52], paddingHorizontal: sp[20] },
  list: { marginTop: sp[24], marginBottom: sp[20], gap: sp[14] }, past: { gap: sp[1], minHeight: sp[60] }, facts: { gap: sp[22], marginTop: sp[22], marginBottom: sp[24] }, used: { borderRadius: sp[24], padding: sp[20], gap: sp[4] }, after: { marginTop: sp[18], gap: sp[10] },
});
