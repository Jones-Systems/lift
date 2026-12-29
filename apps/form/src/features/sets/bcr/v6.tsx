// 6. Refined: ten minutes after dinner. One small walk joined to something that already happens. The app asks once an evening,
// turns you round at the half so you end at home, and moves the walk by itself when it keeps getting a no. Learned from medicine
// reminders, which hang on a meal rather than on a clock.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { mins } from './cardio';
import { Bar, Box, Btn, Elsewhere, I, Rise, Stage, st, StopLine, T, Tabs, Tap, Undone, useEnv, useWalk, type TabId, type VersionProps } from './kit';
import { sp } from './tokens';

const ANCHORS = ['dinner', 'lunch', 'school pickup', 'the evening news'] as const;
type Anchor = (typeof ANCHORS)[number];
/** When the question comes, on a twelve hour clock, and how it is put. */
const ASK: Record<Anchor, { hour: number; minute: number; question: string; when: string }> = {
  dinner: { hour: 7, minute: 20, question: 'Dinner done?', when: 'tonight' }, lunch: { hour: 1, minute: 5, question: 'Lunch done?', when: 'today' },
  'school pickup': { hour: 3, minute: 35, question: 'Back from school?', when: 'today' }, 'the evening news': { hour: 6, minute: 32, question: 'News over?', when: 'tonight' },
};
const EVENINGS = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'] as const;
type Evening = 'walked' | 'no' | 'open';

/** The last seven evenings. A missed one is simply empty; nothing is counted against you. */
function Evenings({ list, unit }: { list: readonly Evening[]; unit: string }) {
  const { look } = useEnv();
  return (
    <Box row ju="space-between" label={`${list.filter((e) => e === 'walked').length} of the last seven ${unit}s`}>
      {list.map((e, i) => <Box key={EVENINGS[i]} al="center" g={6}><View style={[st.day, { borderRadius: sp.s20, backgroundColor: e === 'walked' ? look.accent : look.quiet }]}>{e === 'walked' ? <I name="check" size={18} c={look.onAccent} /> : null}</View><T s={16} c={look.soft} cap={1.05}>{i === 6 ? 'Today' : EVENINGS[i]}</T></Box>)}
    </Box>
  );
}
function Picker<V extends string | number>({ options, value, word, onPick }: { options: readonly V[]; value: V; word: (v: V) => string; onPick: (v: V) => void }) {
  const { look } = useEnv();
  return <Rise style={{ paddingVertical: sp.s8 }}>{options.map((o) => <Tap key={o} role="radio" on={o === value} label={word(o)} onPress={() => onPick(o)}><Box row ju="space-between" al="center"><T s={21} f={o === value ? 'strong' : 'body'}>{word(o)}</T>{o === value ? <I name="check" c={look.accent} /> : null}</Box></Tap>)}</Rise>;
}

export default function V6({ start }: VersionProps) {
  const { look, short, calm } = useEnv(), [tab, setTab] = useState<TabId>('today'), [screen, setScreen] = useState(start === 'turn' ? 'moving' : start), [anchor, setAnchor] = useState<Anchor>('dinner'), [long, setLong] = useState(10), [open, setOpen] = useState<'anchor' | 'long' | null>(null), [inside, setInside] = useState(false), [friend, setFriend] = useState(false);
  const [at, setAt] = useWalk(start === 'turn' ? 5 * 60 : start === 'moving' ? 70 : 0, screen === 'moving', 20), [turned, setTurned] = useState(false), [half, setHalf] = useState(5), [moved, setMoved] = useState<string | null>(null), [hard, setHard] = useState<string | null>(null);
  const [evenings, setEvenings] = useState<readonly Evening[]>(start === 'later' || start === 'home' ? ['walked', 'walked', 'no', 'walked', 'walked', 'no', 'walked'] : start === 'ignored' ? ['walked', 'walked', 'no', 'walked', 'no', 'no', 'no'] : ['walked', 'walked', 'no', 'walked', 'walked', 'no', 'open']);
  const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
  const minute = Math.floor(at / 60), turning = !turned && minute >= half && !inside, left = Math.max(0, half * 2 - minute);
  useEffect(() => { if (screen === 'moving' && (turned || inside) && left === 0) { setEvenings((e) => [...e.slice(0, 6), 'walked']); setScreen('home'); } }, [screen, turned, inside, left]);
  if (tab !== 'today') return <Elsewhere tab={tab} onGo={setTab} />;
  const ask = ASK[anchor], tabs = <Tabs at="today" onGo={(t) => { setTab(t); if (t === 'today') setScreen('later'); }} />, count = evenings.filter((e) => e === 'walked').length, unit = ask.when === 'tonight' ? 'evening' : 'day';
  const later = (n: number) => { const t = ask.hour * 60 + ask.minute + n; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  const go = () => { setHalf(Math.round(long / 2)); setAt(0); setTurned(false); setScreen('moving'); };

  if (screen === 'moving') return (
    <Stage bg={turning ? look.quiet2 : look.quiet} time={later(half)} foot={(
      <Box g={10}>
        {turning ? <Btn label="I’ve turned around" onPress={() => setTurned(true)} /> : <Btn kind="quiet" bg={look.paper} label="I’m home already" onPress={() => { setEvenings((e) => [...e.slice(0, 6), 'walked']); setScreen('home'); }} />}
        {turning ? <Btn kind="quiet" bg={look.paper} label="Two minutes further" onPress={() => setHalf(half + 2)} /> : null}
        <StopLine />
      </Box>
    )}>
      <Rise id={`${turning}${turned}`} style={{ flexGrow: 1, justifyContent: 'center', gap: sp.s18 }}>
        {turning ? <><T s={short ? 52 : 64} f="display" head live>Turn around here.</T><T s={22}>Go home the same way and it comes to {mins(half * 2)}.</T></> : (
          <><T s={short ? 44 : 52} f="display" head live>{inside ? 'March in place, or walk the hall.' : turned ? 'Heading home.' : 'Walk any way you like.'}</T><T s={22}>{inside || turned ? `${mins(left)} left.` : `Your phone taps twice when it’s time to turn, in ${mins(Math.max(1, half - minute))}.`}</T></>
        )}
        <Bar share={at / (half * 120)} h={10} bg={look.paper} />
        <T s={20} c={look.soft}>{friend ? 'If you’re both still chatting, the pace is right.' : 'You should be able to talk. If not, slow down.'}</T>
        <T s={16} c={look.soft}>{calm ? 'Sample walk' : 'Sample walk, sped up'}</T>
      </Rise>
    </Stage>
  );
  if (screen === 'home') return (
    <Stage time={later(half * 2 + 1)} id="home" foot={<Btn label={unit === 'evening' ? 'Good night' : 'Back to today'} onPress={() => setScreen('later')} />}>
      <Box flex={1} ju="center" g={22}>
        <T s={44} f="display" head>{mins(Math.max(1, Math.min(half * 2, minute || long)))}, and you’re home.</T>
        <T s={21}>That’s {WORDS[count].toLowerCase()} of the last seven {unit}s.</T>
        <Evenings list={evenings} unit={unit} />
        {hard ? <Rise id={hard}><T s={19}>{hard === 'hard' ? 'Tomorrow I’ll suggest the flat way, a little slower. The day after heavy legs, that’s plenty.' : 'Good. Same again tomorrow, if you’d like.'}</T></Rise>
          : <Box g={10}><T s={20} f="strong">Was it harder than you meant?</T><Box row g={10} wrap><Btn small kind="quiet" label="No, about right" onPress={() => setHard('fine')} /><Btn small kind="quiet" label="Yes, a bit" onPress={() => setHard('hard')} /></Box></Box>}
      </Box>
    </Stage>
  );
  if (screen === 'ignored') return (
    <Stage time="7:20" id="ignored" tabs={tabs}>
      <Box flex={1} ju="center" g={20}>
        <T s={40} f="display" head>After dinner hasn’t suited you lately.</T>
        <T s={20}>Three evenings were a no, so tonight I’m not asking. Would another moment fit better?</T>
        <Box g={10}><Btn label="After lunch instead" onPress={() => { setAnchor('lunch'); setMoved('Moved to after lunch, from tomorrow.'); setScreen('later'); }} /><Btn kind="quiet" label="Only on weekends" onPress={() => { setMoved('Weekends only, after dinner.'); setScreen('later'); }} /><Btn kind="quiet" label="Leave it as it is" onPress={() => setScreen('evening')} /><Btn kind="text" label="Stop asking" onPress={() => { setMoved('No more evening questions.'); setScreen('later'); }} /></Box>
      </Box>
    </Stage>
  );
  if (screen === 'evening') return (
    <Stage bg={look.quiet} time={`${ask.hour}:${String(ask.minute).padStart(2, '0')}`} id="evening" foot={(
      <Box g={10}>
        <Btn label={inside ? 'Start indoors' : 'Going now'} onPress={go} />
        <Box row g={10}><Btn grow kind="quiet" bg={look.paper} label={`Not ${ask.when}`} onPress={() => { setEvenings((e) => [...e.slice(0, 6), 'no']); setMoved(`Not ${ask.when}. I’ll ask again tomorrow.`); setScreen('later'); }} /><Btn grow kind="quiet" bg={look.paper} label={inside ? 'Going outside' : 'It’s icy out'} onPress={() => setInside(!inside)} /></Box>
        <Btn kind="text" label={friend ? 'Going with someone' : 'Ask someone along'} onPress={() => setFriend(!friend)} />
      </Box>
    )}>
      <Box flex={1} ju="center" g={18}>
        <T s={short ? 46 : 56} f="display" head>{ask.question}</T>
        <Rise id={`${inside}`}><T s={24} lh={1.4}>{inside ? 'Ten minutes indoors: the hall, or marching in place while the kettle boils.' : `${long} minutes, ${Math.round(long / 2)} out and ${Math.round(long / 2)} back. You’ll be home by ${ask.hour}:${ask.minute + long < 10 ? '0' : ''}${ask.minute + long}.`}</T></Rise>
        {friend ? <Rise><T s={19} c={look.soft}>I’ve written “Walk around the block in ten minutes?” for you to send yourself. Form doesn’t message anyone.</T></Rise> : <T s={19} c={look.soft}>Legs were heavy yesterday. A slow one suits today.</T>}
      </Box>
    </Stage>
  );
  if (screen === 'later') return (
    <Stage time={start === 'later' ? '8:05' : later(25)} id="later" tabs={tabs}>
      <Box flex={1} ju="center" g={22}>
        <T s={40} f="display" head>{WORDS[count]} {unit}{count === 1 ? '' : 's'} out of seven.</T>
        <Evenings list={evenings} unit={unit} />
        <T s={20}>Each one is about {long} minutes at talking pace. Together that’s {count * long} of the 150 minutes general guidance suggests in a week, next to two days of strength.</T>
        <Undone said={moved} onUndo={() => { setMoved(null); setAnchor('dinner'); setEvenings((e) => (e[6] === 'no' ? [...e.slice(0, 6), 'open'] : e)); }} />
        <Box g={10}><Btn kind="quiet" label={`Change “after ${anchor}”`} onPress={() => setScreen('setup')} />{evenings[6] === 'walked' ? null : <Btn kind="text" label="Go now after all" onPress={() => setScreen('evening')} />}</Box>
      </Box>
    </Stage>
  );
  return (
    <Stage time="4:10" id="setup" tabs={tabs} foot={<Btn label={`Ask me ${ask.when}`} onPress={() => setScreen('evening')} />}>
      <Box flex={1} ju="center" g={short ? 12 : 20}>
        <T s={20} c={look.soft}>Add a small walk to a day you already have</T>
        <Box>
          <T s={40} f="display" head>After</T>
          <Tap label={`After ${anchor}. Change`} onPress={() => setOpen(open === 'anchor' ? null : 'anchor')}><Box row al="center" g={10}><T s={40} f="display" c={look.accent} style={st.under}>{anchor},</T><I name={open === 'anchor' ? 'chevron-up' : 'chevron-down'} c={look.accent} /></Box></Tap>
          {open === 'anchor' ? <Picker options={ANCHORS} value={anchor} word={(a) => `After ${a}`} onPick={(a) => { setAnchor(a); setOpen(null); }} /> : null}
          <T s={40} f="display">I walk for</T>
          <Tap label={`${long} minutes. Change`} onPress={() => setOpen(open === 'long' ? null : 'long')}><Box row al="center" g={10}><T s={40} f="display" c={look.accent} style={st.under}>{mins(long)}.</T><I name={open === 'long' ? 'chevron-up' : 'chevron-down'} c={look.accent} /></Box></Tap>
          {open === 'long' ? <Picker options={[6, 10, 16, 20]} value={long} word={(n) => `${n} minutes`} onPick={(n) => { setLong(n); setOpen(null); }} /> : null}
        </Box>
        <T s={19}>I’ll ask once, at about {ask.hour}:{String(ask.minute).padStart(2, '0')}. No is always fine.</T>
      </Box>
    </Stage>
  );
}
