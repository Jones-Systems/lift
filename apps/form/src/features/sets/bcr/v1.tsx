// 1. Standard: it noticed your walks. Nothing is started. The phone notices outings during the day; the person says how each
// one felt, and only then does it count. Learned from banking apps that ask you to sort a few payments.
import { useState } from 'react';
import { View } from 'react-native';
import { GUIDE, mins, TALK, TALKS, totals, WEEK, worth, useUndo, type Outing, type Talk } from './cardio';
import { Bar, Box, Btn, dayName, DayStrip, Elsewhere, I, Level, Rise, Stage, st, T, Tabs, Tap, Undone, useEnv, type TabId, type VersionProps } from './kit';
import { sp } from './tokens';

type Noticed = { id: string; from: number; minutes: number; title: string; when: string; note: string; odd?: boolean };
const NOTICED: readonly Noticed[] = [
  { id: 'station', from: 8.2, minutes: 22, title: 'Walk to the station', when: '8:10 in the morning', note: 'You do this one most weekdays.' },
  { id: 'bus', from: 13.1, minutes: 11, title: 'Something on wheels', when: '1:05 in the afternoon', note: 'About 30 km an hour with stops. It looks like a bus or a car.', odd: true },
  { id: 'up', from: 18.4, minutes: 16, title: 'Walk home, uphill', when: '6:25 in the evening', note: 'About 40 meters of climb.' },
];
const EARLIER = WEEK.filter((o) => o.day < 2);
const DAWN = 6, NIGHT = 22;
type State = { outings: readonly Outing[]; left: readonly string[] };

/** The day as one line from six to ten. Outings sit where they happened: hollow until you say how they felt. */
function DayLine({ at, left, outings }: { at: string | null; left: readonly string[]; outings: readonly Outing[] }) {
  const { look } = useEnv();
  return (
    <Box label="Your day from six in the morning to ten at night" mt={4}>
      <View style={{ height: sp.track }}>
        <View style={[st.abs, { left: 0, right: 0, bottom: sp.s10, height: sp.s2, backgroundColor: look.quiet2 }]} />
        {NOTICED.map((n) => {
          const done = outings.find((o) => o.id === n.id), waiting = left.includes(n.id); if (!done && !waiting) return null;
          const x = ((n.from - DAWN) / (NIGHT - DAWN)) * 100, high = done ? sp.s24 + sp.s20 * TALKS.indexOf(done.talk) : sp.s44, on = at === n.id;
          return (
            <View key={n.id} style={[st.abs, { left: `${x - 6}%`, bottom: sp.s10, width: sp.s56, alignItems: 'center', gap: sp.s4 }]}>
              <T s={16} f={on ? 'strong' : 'body'} c={on || done ? look.ink : look.soft} lh={1.2} num cap={1.15} lines={1}>{n.minutes} min</T>
              <View style={{ width: sp.s28, height: high, borderRadius: sp.s10, backgroundColor: done ? look.accent : on ? look.quiet2 : look.paper, borderWidth: done ? 0 : sp.s2, borderColor: on ? look.ink : look.mid }} />
            </View>
          );
        })}
      </View>
      <Box row ju="space-between"><T s={16} c={look.soft}>Morning</T><T s={16} c={look.soft}>Midday</T><T s={16} c={look.soft}>Night</T></Box>
    </Box>
  );
}

function Feel({ onPick, value }: { onPick: (t: Talk) => void; value?: Talk }) {
  const { look, short } = useEnv();
  return (
    <Box g={8}>
      {TALKS.map((t) => (
        <Tap key={t} role="radio" on={value === t} label={TALK[t].say} onPress={() => onPick(t)} style={{ backgroundColor: value === t ? look.quiet2 : look.quiet, borderRadius: look.radius, minHeight: short ? sp.s56 : sp.s64, paddingHorizontal: sp.s18, paddingVertical: sp.s8 }}>
          <Box row g={16} al="center"><Level talk={t} size={24} /><Box flex={1}><T s={18} f="strong" lh={1.25}>{TALK[t].say}</T></Box></Box>
        </Tap>
      ))}
    </Box>
  );
}

/** Week total: what counted, with the easy strolls named rather than lost. */
function WeekTotal({ outings }: { outings: readonly Outing[] }) {
  const { look } = useEnv(), t = totals(outings), easy = outings.filter((o) => o.talk === 'sing').reduce((n, o) => n + o.minutes, 0);
  return (
    <Box g={8}>
      <Box row al="flex-end" g={8} wrap><T s={52} f="display" num>{t.counted}</T><Box pb={8}><T c={look.soft}>of about {GUIDE.minutes} minutes</T></Box></Box>
      <Bar share={t.counted / GUIDE.minutes} h={14} />
      <T c={look.soft}>{easy ? `Plus ${easy} easy minutes. Good for you, outside the ${GUIDE.minutes}. ` : ''}Strength: {t.lifted} of {GUIDE.lifts} days.</T>
    </Box>
  );
}

function WeekScreen({ week, onGo, onDone }: { week: ReturnType<typeof useUndo<State>>; onGo: (t: TabId) => void; onDone: () => void }) {
  const { look } = useEnv(), [open, setOpen] = useState<string | null>(null), [adding, setAdding] = useState(false), [minutes, setMinutes] = useState(20), [same, setSame] = useState(false), { outings } = week.value;
  const set = (o: Outing, talk: Talk) => { week.change((s) => ({ ...s, outings: s.outings.map((x) => (x.id === o.id ? { ...x, talk } : x)) }), `${o.title} changed. ${worth(o.minutes, talk)} minutes count.`, o.id); setOpen(null); };
  return (
    <Stage id="week" time="9:12" tabs={<Tabs at="today" onGo={(t) => (t === 'today' ? onDone() : onGo(t))} />}>
      <T s={32} f="display" head style={st.titleTop}>Your week so far</T>
      <Box mt={8}><WeekTotal outings={outings} /></Box>
      <Box mt={20} g={4}>
        {[...outings].sort((a, b) => b.day - a.day).map((o) => (
          <Box key={o.id}>
            <Tap label={`${dayName(o.day)}, ${o.title}, ${mins(o.minutes)}, ${TALK[o.talk].short}. Change how it felt`} onPress={() => setOpen(open === o.id ? null : o.id)} style={{ paddingVertical: sp.s8 }}>
              <Box row g={14} al="center">
                <Level talk={o.talk} size={26} />
                <Box flex={1}><T f="strong" lh={1.3}>{o.title}</T><T s={16} c={look.soft} lh={1.3}>{dayName(o.day)}, {mins(o.minutes)}. {TALK[o.talk].counts ? `Counts as ${worth(o.minutes, o.talk)}` : 'Easy'}</T></Box>
                <I name={open === o.id ? 'chevron-up' : 'chevron-down'} c={look.soft} size={20} />
              </Box>
            </Tap>
            {open === o.id ? <Rise style={{ paddingVertical: sp.s8 }}><Feel value={o.talk} onPick={(t) => set(o, t)} /></Rise> : null}
            {week.at === o.id ? <Undone said={week.said} onUndo={week.undo} /> : null}
          </Box>
        ))}
      </Box>
      {adding ? (
        <Rise style={{ marginTop: sp.s12, gap: sp.s12 }}>
          <T s={22} f="strong">A swim, without your phone</T>
          <Box row al="center" g={12}><Btn small kind="quiet" icon="minus" label="5" onPress={() => setMinutes((m) => Math.max(5, m - 5))} /><T s={26} f="display" num>{minutes} min</T><Btn small kind="quiet" icon="plus" label="5" onPress={() => setMinutes((m) => m + 5)} /></Box>
          <Feel onPick={(talk) => { week.change((s) => ({ ...s, outings: [...s.outings, { id: 'swim', day: 2, kind: 'swim', title: 'Swim', minutes, talk }] }), `Swim added, ${mins(minutes)}.`, 'swim'); setAdding(false); }} />
        </Rise>
      ) : outings.some((o) => o.id === 'swim') ? null : <Box mt={8}><Btn kind="text" icon="plus" label="Add one the phone missed" onPress={() => setAdding(true)} /></Box>}
      {outings.some((o) => o.id === 'station') ? (
        <Tap role="checkbox" on={same} label="Count the station walk the same way every time" onPress={() => setSame(!same)} style={{ backgroundColor: look.quiet, borderRadius: look.radius, padding: sp.s16, marginTop: sp.s12 }}>
          <Box row g={12} al="center"><I name={same ? 'square-check' : 'plus'} c={look.accent} /><Box flex={1}><T lh={1.35}>{same ? 'From now on the station walk counts the way you said today. You can still change any one.' : 'You take the station walk most weekdays. Count it like this every time?'}</T></Box></Box>
        </Tap>
      ) : null}
      <Box mt={16}><T s={16} c={look.soft}>{GUIDE.source}</T></Box>
    </Stage>
  );
}

export default function V1({ start }: VersionProps) {
  const { look, short } = useEnv(), [tab, setTab] = useState<TabId>('today'), [screen, setScreen] = useState(start);
  const week = useUndo<State>(() => (start === 'week' || start === 'later' ? { left: [], outings: [...EARLIER, { id: 'station', day: 2, kind: 'walk', title: 'Walk to the station', minutes: 22, talk: 'talk' }, { id: 'up', day: 2, kind: 'walk', title: 'Walk home, uphill', minutes: 16, talk: 'words' }] }
    : { left: start === 'odd' ? ['bus', 'up'] : start === 'empty' ? [] : NOTICED.map((n) => n.id), outings: EARLIER }));
  const { left, outings } = week.value, now = NOTICED.find((n) => n.id === left[0]) ?? null, last = outings.find((o) => o.id === week.at);
  if (tab !== 'today') return <Elsewhere tab={tab} onGo={setTab} />;
  const tabs = <Tabs at="today" onGo={(t) => { if (t === 'today') setScreen('today'); setTab(t); }} />;

  if (screen === 'week') return <WeekScreen week={week} onGo={setTab} onDone={() => setScreen('today')} />;
  if (screen === 'sort' || screen === 'odd') {
    if (!now) return <Stage time="8:52" id="sorted" foot={<Btn label="See my week" onPress={() => setScreen('week')} />}>
      <Box flex={1} ju="center" g={16}>
        <DayLine at={null} left={left} outings={outings} />
        <T s={34} f="display" head>That’s all of today.</T><WeekTotal outings={outings} />
        {last?.talk === 'words' ? <Rise><T s={18}>The walk home was harder than you’d want the day after heavy legs. It still counts, twice over. Friday is upper body, so nothing has to move.</T></Rise> : null}
        <Undone said={week.said} onUndo={week.undo} />
      </Box>
    </Stage>;
    const answer = (talk: Talk) => week.change((s) => ({ left: s.left.slice(1), outings: [...s.outings, { id: now.id, day: 2, kind: now.odd ? 'ride' : 'walk', title: now.odd ? 'Ride at lunch' : now.title, minutes: now.minutes, talk }] }), talk === 'sing' ? `${now.title}: easy, kept beside the 150.` : `${now.title}: ${worth(now.minutes, talk)} minutes counted.`, now.id);
    const drop = () => week.change((s) => ({ ...s, left: s.left.slice(1) }), now.odd ? 'Left out. It was a bus or a car.' : `${now.title} left out.`, now.id);
    return (
      <Stage time="8:52" id={now.id} foot={<Box><Undone said={week.said} onUndo={week.undo} />{now.odd ? null : <Btn kind="text" label="Leave this one out" onPress={drop} />}<Btn kind="text" label="Do the rest later" onPress={() => setScreen('today')} /></Box>}>
        <DayLine at={now.id} left={left} outings={outings} />
        <Rise id={now.id} style={{ flexGrow: 1, justifyContent: short ? 'flex-start' : 'center', paddingTop: sp.s16, gap: sp.s6 }}>
          <T c={look.soft}>{now.when}, {mins(now.minutes)}</T>
          <T s={34} f="display" head>{now.title}</T>
          <T c={look.soft}>{now.note}</T>
          <Box mt={16} g={12}>
            <T s={21} f="strong">{now.odd ? 'What was it?' : 'Could you have held a conversation?'}</T>
            {now.odd ? <Box g={8}><Btn label="A bus or a car" onPress={drop} /><Btn kind="quiet" label="I was on my bike, talking easily" onPress={() => answer('talk')} /></Box> : <Feel onPick={answer} />}
          </Box>
        </Rise>
      </Stage>
    );
  }
  const later = screen === 'later', empty = screen === 'empty', n = left.length;
  return (
    <Stage time={later ? '6:30' : '8:50'} tabs={tabs} id={screen}>
      <Box mt={8}><DayStrip today={later ? 3 : 2} mark={(d) => (d < 2 || (d === 2 && n === 0 && !empty) ? 'done' : d === 4 ? 'plan' : 'none')} /></Box>
      <Box flex={1} ju="center" g={14} pt={short ? 14 : 20}>
        {later ? (
          <>
            <T s={36} f="display" head>Nothing to sort today.</T>
            <T s={19}>One walk counted by itself, the way you said yesterday.</T>
            <Box row g={14} al="center" bg={look.quiet} r={look.radius} p={18}><Level talk="talk" size={28} /><Box flex={1}><T f="strong">Walk to the station</T><T s={16} c={look.soft}>22 minutes, talking</T></Box></Box>
            <Btn kind="quiet" label="It felt different today" onPress={() => { week.change((s) => ({ ...s, left: ['station'], outings: s.outings.filter((o) => o.id !== 'station') })); setScreen('sort'); }} />
            <WeekTotal outings={outings} />
          </>
        ) : empty ? (
          <>
            <T s={36} f="display" head>No walks noticed today.</T>
            <T s={19}>That can mean a quiet day, or that your phone stayed on the table.</T>
            <Btn label="Add something I did" onPress={() => setScreen('week')} />
            <WeekTotal outings={outings} />
          </>
        ) : n ? (
          <>
            <T s={40} f="display" head>{n === 1 ? 'One outing' : n === 2 ? 'Two outings' : 'Three outings'} to look at</T>
            <T s={19}>Your phone noticed {n === 1 ? 'it' : 'them'} from your pocket. Say how {n === 1 ? 'it' : 'each one'} felt and it joins your week.</T>
            <DayLine at={null} left={left} outings={outings} />
            <Btn label="Look at today" onPress={() => setScreen('sort')} />
            <T c={look.soft}>Rest day for lifting. Legs were yesterday.</T>
          </>
        ) : (
          <><T s={36} f="display" head>Today is in.</T><WeekTotal outings={outings} /><Btn kind="quiet" label="See my week" onPress={() => setScreen('week')} /></>
        )}
      </Box>
    </Stage>
  );
}
