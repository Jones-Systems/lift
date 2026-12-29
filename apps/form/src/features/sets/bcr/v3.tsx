// 3. Standard: starts from a sentence. One plain sentence, typed or spoken, is the entry: the understood words can be tapped
// and changed, and a missing one is asked for inside the sentence. Learned from calendar and to-do apps that read "lunch at 1".
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { clock, mins, readSentence, TALK, TALKS, TODAY, totals, useUndo, WEEK, worth, type Heard, type Outing, type Talk } from './cardio';
import { Bar, Box, Btn, dayName, Elsewhere, Field, I, Level, Rise, Stage, st, StopLine, T, Tabs, Tap, Undone, useEnv, useWalk, type TabId, type VersionProps } from './kit';
import { sp } from './tokens';

const EXAMPLES = ['Walked to the shops and back, hilly, 35 minutes', 'Swam twenty minutes, had to stop to breathe', 'Going for a walk, half an hour'] as const;
const KIND_WORDS = { walk: 'Walk', ride: 'Ride', swim: 'Swim', stairs: 'Stairs', errand: 'Errand on foot' } as const;
type Diary = readonly (Outing & { words: string })[];
const DIARY: Diary = [
  { ...WEEK[0], words: 'Walked to the shops and back, 24 minutes, chatting all the way.' },
  { ...WEEK[1], words: 'Slow stroll in the evening, 20 minutes.' },
];
type Fix = 'minutes' | 'talk' | 'kind' | null;

/** A word inside the big sentence that can be tapped. */
function Word({ children, onPress, on, gap, label }: { children: string; onPress: () => void; on: boolean; gap?: boolean; label: string }) {
  const { look } = useEnv();
  return <Tap label={label} onPress={onPress} style={{ borderRadius: sp.s12, paddingHorizontal: sp.s10, minHeight: sp.s44, backgroundColor: on ? look.quiet2 : look.quiet, borderWidth: gap ? sp.s2 : 0, borderColor: look.accent, borderStyle: 'dashed' }}><T s={27} f="display" c={look.accent}>{children}</T></Tap>;
}
function Sentence({ heard, over, fix, setFix }: { heard: Heard; over: { minutes?: number; talk?: Talk }; fix: Fix; setFix: (f: Fix) => void }) {
  const out: ReactNode[] = [], toggle = (f: Fix) => setFix(fix === f ? null : f), minutes = over.minutes ?? heard.minutes, talk = over.talk ?? heard.talk;
  heard.parts.forEach((p, i) => {
    // A comma that follows a marked word belongs to that word, not to a line of its own.
    const tail = /^[,.;]+/.exec(heard.parts[i + 1]?.text ?? '')?.[0] ?? '', text = i > 0 ? p.text.replace(/^[,.;]+/, '') : p.text;
    if (p.is === 'minutes') out.push(<Word key={i} label="Change how long" on={fix === 'minutes'} onPress={() => toggle('minutes')}>{(over.minutes ? mins(over.minutes) : text) + tail}</Word>);
    else if (p.is === 'talk') out.push(<Word key={i} label="Change how it felt" on={fix === 'talk'} onPress={() => toggle('talk')}>{(over.talk ? TALK[over.talk].say.replace(/^I c/, 'c').toLowerCase() : text) + tail}</Word>);
    else text.split(' ').filter((w) => w.trim()).forEach((w, j, all) => out.push(<T key={`${i}-${j}`} s={27} f="display" style={{ paddingVertical: sp.s6 }}>{w + (j === all.length - 1 ? tail : '')}</T>));
  });
  if (minutes === null || !heard.parts.some((p) => p.is === 'minutes')) out.push(<Word key="m" gap={minutes === null} label="Say how long" on={fix === 'minutes'} onPress={() => toggle('minutes')}>{minutes === null ? 'about how long?' : mins(minutes)}</Word>);
  if (!heard.now && !heard.parts.some((p) => p.is === 'talk')) out.push(<Word key="t" gap={talk === null} label="Say how it felt" on={fix === 'talk'} onPress={() => toggle('talk')}>{talk === null ? 'and talking was…' : TALK[talk].say.toLowerCase().replace(/^i /, 'and I ')}</Word>);
  return <View style={[st.row, { flexWrap: 'wrap', columnGap: sp.s8, rowGap: sp.s6 }]}>{out}</View>;
}

function Moving({ onDone }: { onDone: (minutes: number) => void }) {
  const { look, short } = useEnv(), [run, setRun] = useState(true), [at] = useWalk(11 * 60, run), [said, setSaid] = useState<string | null>(null), left = Math.max(0, 30 - Math.floor(at / 60));
  const reply = said === 'How long?' ? `${Math.floor(at / 60)} minutes so far, ${left} to go.` : said === 'This is hard' ? 'Slow down until a whole sentence comes easily. I’ll keep the note.' : said === 'Pause' ? (run ? 'Carrying on.' : 'Paused. Say “carry on” when you’re ready.') : 'Talk to me whenever you like. I’ll stay quiet otherwise.';
  return (
    <Stage bg={look.quiet} time="6:04" foot={(
      <Box g={10}>
        <Box row g={8} wrap>{['How long?', 'This is hard', 'Pause'].map((q) => <Btn key={q} small kind="quiet" bg={look.paper} label={q === 'Pause' && !run ? 'Carry on' : q} onPress={() => { setSaid(q); if (q === 'Pause') setRun(!run); }} />)}</Box>
        <Btn label="I’m back" onPress={() => onDone(Math.max(1, Math.floor(at / 60)))} />
        <StopLine />
      </Box>
    )}>
      <Box flex={1} ju="center" g={short ? 12 : 22}>
        <T s={short ? 84 : 104} f="display" num lh={1}>{clock(at)}</T>
        <Rise id={`${said}${run}`} style={{ gap: sp.s8 }}>
          {said ? <Box row g={10} al="center"><I name="mic" size={20} c={look.soft} /><T s={18} c={look.soft}>You: “{said === 'Pause' && run ? 'Carry on' : said}”</T></Box> : null}
          <Box row g={10}><Box pt={6}><I name="volume-2" size={24} c={look.accent} /></Box><Box flex={1}><T s={27} f="display" live>{reply}</T></Box></Box>
        </Rise>
        <T s={16} c={look.soft}>Works from your pocket. These are things you can say. Sample walk, sped up.</T>
      </Box>
    </Stage>
  );
}

export default function V3({ start }: VersionProps) {
  const { look, short } = useEnv(), [tab, setTab] = useState<TabId>('today'), [screen, setScreen] = useState(start === 'heard' || start === 'missing' ? 'sentence' : start);
  const [typed, setTyped] = useState(''), [text, setText] = useState<string>(start === 'missing' ? 'Went out with the dog, just walking' : EXAMPLES[0]), [over, setOver] = useState<{ minutes?: number; talk?: Talk }>({}), [fix, setFix] = useState<Fix>(start === 'missing' ? 'minutes' : null), [listening, setListening] = useState(false), [editing, setEditing] = useState<string | null>(null);
  const book = useUndo<Diary>(() => (start === 'diary' || start === 'later' ? [{ id: 'new', day: 2, kind: 'errand', title: 'Errand', minutes: 35, talk: 'talk', words: 'Walked to the shops and back, hilly, 35 minutes, and I could talk, not sing.' }, ...DIARY] : DIARY));
  const heard = readSentence(text), minutes = over.minutes ?? heard.minutes, talk = over.talk ?? heard.talk, t = totals(book.value);
  const send = (words: string, id: string | null = null) => { setEditing(id); const h = readSentence(words); setText(words); setOver({}); setTyped(''); setListening(false); setFix(h.minutes === null ? 'minutes' : !h.now && h.talk === null ? 'talk' : null); setScreen('sentence'); };
  if (tab !== 'today') return <Elsewhere tab={tab} onGo={setTab} />;
  if (screen === 'moving') return <Moving onDone={(m) => send(`Walked for ${m} minutes`)} />;
  if (screen === 'sentence') {
    const ready = heard.now ? minutes !== null : minutes !== null && talk !== null;
    const save = () => {
      if (heard.now) { setScreen('moving'); return; }
      const extra = heard.parts.some((p) => p.is === 'talk') && !over.talk ? '' : `, and ${TALK[talk!].say}`, long = heard.minutes === null ? `, ${mins(minutes!)}` : '';
      const words = `${over.minutes && heard.minutes !== null ? text.replace(heard.parts.find((p) => p.is === 'minutes')!.text, mins(over.minutes)) : text}${long}${extra}.`;
      const kind = heard.kind ?? 'walk', entry = { kind, title: KIND_WORDS[kind], minutes: minutes!, talk: talk!, words };
      book.change((d) => (editing ? d.map((o) => (o.id === editing ? { ...o, ...entry } : o)) : [{ id: `n${d.length}`, day: TODAY, ...entry }, ...d]), editing ? 'Changed.' : 'Written into today.', 'top'); setScreen('diary');
    };
    return (
      <Stage time="5:41" id={text} foot={<Box g={6}>{ready ? <Btn label={heard.now ? 'Start walking' : 'Keep it'} onPress={save} /> : <T center c={look.soft}>Fill in the dashed words to keep it.</T>}<Btn kind="text" label="Say it again" onPress={() => { setTyped(text); setScreen('today'); }} /></Box>}>
        <Box flex={1} ju="center" g={short ? 16 : 24}>
          <Sentence heard={heard} over={over} fix={fix} setFix={setFix} />
          {fix === 'minutes' ? <Rise id="m" style={{ gap: sp.s10 }}><T s={20} f="strong">{minutes === null ? 'I missed how long. About…' : 'How long was it?'}</T><Box row g={8} wrap>{[10, 15, 20, 30, 45, 60].map((m) => <Btn key={m} small kind="quiet" label={`${m} min`} onPress={() => { setOver({ ...over, minutes: m }); setFix(!heard.now && talk === null ? 'talk' : null); }} />)}</Box></Rise> : null}
          {fix === 'talk' ? <Rise id="t" style={{ gap: sp.s10 }}><T s={20} f="strong">How was talking on the way?</T><Box g={8}>{TALKS.map((x) => <Tap key={x} role="radio" on={talk === x} label={TALK[x].say} onPress={() => { setOver({ ...over, talk: x }); setFix(null); }} style={{ backgroundColor: talk === x ? look.quiet2 : look.quiet, borderRadius: look.radius, paddingHorizontal: sp.s16, minHeight: sp.s56 }}><Box row g={14} al="center"><Level talk={x} size={22} /><T s={18} f="strong">{TALK[x].say}</T></Box></Tap>)}</Box></Rise> : null}
          {ready && !fix ? <Rise id={`${minutes}${talk}`}><T s={19}>{heard.now ? 'I’ll keep the time. You can talk to me on the way.' : TALK[talk!].counts === 0 ? `${mins(minutes!)} of easy moving. It sits beside your week’s 150.` : `Counts as ${worth(minutes!, talk!)} minutes this week${talk === 'words' ? ', because hard minutes count twice' : ''}.`}{heard.hills && !heard.now ? ' Hills count by how they felt, not by how high they were.' : ''}</T></Rise> : null}
        </Box>
      </Stage>
    );
  }
  if (screen === 'diary') return (
    <Stage time="5:43" id="diary" tabs={<Tabs at="today" onGo={(x) => { setTab(x); if (x === 'today') setScreen('today'); }} />}>
      <T s={32} f="display" head style={st.titleTop}>This week, in your words</T>
      <Box g={8} mt={12}><Bar share={t.counted / 150} h={12} /><T>{t.counted} of about 150 minutes. Strength on one of two days.</T></Box>
      <Undone said={book.said} onUndo={book.undo} />
      <Box g={22} mt={12}>
        {[2, 1, 0].map((day) => {
          const list = book.value.filter((o) => o.day === day); if (!list.length && day !== 1) return null;
          return (
            <Box key={day} g={4}>
              <T f="strong" c={look.accent}>{dayName(day)}</T>
              {day === 1 ? <T s={20} lh={1.4}>Lifted: legs, heavy.</T> : null}
              {list.map((o) => <Tap key={o.id} label={`${o.words} Change it`} onPress={() => send(o.words.replace(/\.$/, ''), o.id)} style={{ paddingVertical: sp.s4 }}><Box row g={12} al="center"><Box flex={1}><T s={20} lh={1.4}>{o.words}</T></Box><I name="pencil" size={18} c={look.soft} /></Box></Tap>)}
            </Box>
          );
        })}
      </Box>
      <Box mt={16}><Btn kind="quiet" icon="plus" label="Say something else" onPress={() => setScreen('today')} /></Box>
    </Stage>
  );
  const later = screen === 'later';
  return (
    <Stage time={later ? '7:15' : '5:40'} tabs={<Tabs at="today" onGo={setTab} />} foot={(
      <Box g={10}>
        {listening ? <Rise id="l"><Box row g={12} al="center" bg={look.quiet} r={look.radius} p={16}><I name="mic" c={look.accent} /><Box flex={1}><T f="strong">Listening. Tap a sentence to try it.</T><T s={16} c={look.soft}>This sample doesn’t use your microphone.</T></Box></Box></Rise> : null}
        <Box row g={8} al="center"><Box flex={1}><Field value={typed} onChange={setTyped} label="Write it here" onSend={() => { if (typed.trim()) send(typed.trim()); }} /></Box><Tap label="Say it out loud" onPress={() => setListening(!listening)} style={[st.round, { width: sp.s56, height: sp.s56, borderRadius: sp.s28, backgroundColor: look.accent }]}><I name="mic" c={look.onAccent} /></Tap></Box>
      </Box>
    )}>
      <Box flex={1} ju="center" g={short ? 14 : 22}>
        <T s={36} f="display" head>{later ? 'Same as last night?' : 'What did you do, or what are you about to do?'}</T>
        {later ? <><T s={22}>“Walked to the shops and back, hilly, 35 minutes.”</T><Box row g={8} wrap><Btn small label="Yes, the same" onPress={() => send('Walked to the shops and back, hilly, 35 minutes')} /><Btn small kind="quiet" label="Shorter today" onPress={() => send('Walked to the shops and back')} /></Box></> : (
          <Box g={2}>
            <T c={look.soft}>One sentence is enough. For example:</T>
            {EXAMPLES.map((e) => <Tap key={e} label={e} onPress={() => send(e)} style={{ paddingVertical: short ? sp.s6 : sp.s10 }}><T s={20} c={look.accent} lh={1.35}>“{e}”</T></Tap>)}
          </Box>
        )}
        <Tap label="See this week" onPress={() => setScreen('diary')}><Box row g={8} al="center"><Box flex={1}><T c={look.soft}>{t.counted} of about 150 minutes this week</T></Box><I name="chevron-right" c={look.soft} size={20} /></Box></Tap>
      </Box>
    </Stage>
  );
}
