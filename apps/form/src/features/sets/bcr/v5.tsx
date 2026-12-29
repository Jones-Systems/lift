// 5. Refined: places you go. Cardio is kept by place, not by day. Each place remembers its visits, so the same hill shows what
// has changed. Learned from field notebooks and wine journals, where the same subject is written up again and again.
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { mins, TALKS, useUndo, type Talk } from './cardio';
import { Box, Btn, Elsewhere, Field, I, Rise, Stage, st, StopLine, T, Tabs, Tap, Undone, useEnv, useWalk, type TabId, type VersionProps } from './kit';
import { sp } from './tokens';

type Visit = { id: string; when: string; minutes: number; talk: Talk; words: string };
type Place = { id: string; name: string; line: string; usual: number; visits: readonly Visit[] };
const PLACES: readonly Place[] = [
  { id: 'hill', name: 'The hill to the quarry', line: 'Easier than in October', usual: 32, visits: [
    { id: 'a', when: '11 Oct', minutes: 38, talk: 'words', words: 'Stopped twice on the way up' }, { id: 'b', when: '25 Oct', minutes: 36, talk: 'words', words: 'Stopped once, by the gate' },
    { id: 'c', when: '8 Nov', minutes: 35, talk: 'words', words: 'No stops, no talking either' }, { id: 'd', when: '22 Nov', minutes: 33, talk: 'talk', words: 'Talked on the lower half' }, { id: 'e', when: '6 Dec', minutes: 32, talk: 'talk', words: 'Talked most of the way up' }] },
  { id: 'river', name: 'The river path', line: 'Flat. Good the day after heavy legs', usual: 25, visits: [{ id: 'r1', when: '28 Nov', minutes: 26, talk: 'talk', words: 'With a friend, talked throughout' }, { id: 'r2', when: '2 Dec', minutes: 25, talk: 'talk', words: 'Cold, brisk' }] },
  { id: 'shops', name: 'The shops and back', line: 'Most Mondays', usual: 24, visits: [{ id: 's1', when: '30 Nov', minutes: 24, talk: 'talk', words: 'Two bags home' }, { id: 's2', when: '7 Dec', minutes: 24, talk: 'talk', words: 'Two bags home' }] },
  { id: 'pool', name: 'The pool', line: 'Not visited yet', usual: 30, visits: [] },
];
type Compared = 'easier' | 'same' | 'harder';
const COMPARED: Record<Compared, { label: string; words: string }> = { easier: { label: 'Easier than last time', words: 'Easier than last time' }, same: { label: 'About the same', words: 'About the same as last time' }, harder: { label: 'Harder than last time', words: 'Harder than last time' } };

const FIRST: Record<Compared, string> = { easier: 'Easy', same: 'Talked, didn’t sing', harder: 'A few words at a time' };

/** Every visit to one place, as tall as it felt, with its minutes. Shorter bars mean the same place asked less. */
function Visits({ place, on, onPick }: { place: Place; on: string; onPick: (id: string) => void }) {
  const { look } = useEnv(), row = useRef<ScrollView | null>(null);
  return (
    <ScrollView ref={row} onContentSizeChange={() => row.current?.scrollToEnd({ animated: false })} horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: sp.s6, alignItems: 'flex-end', flexGrow: 1 }}>
      {place.visits.map((v) => {
        const high = sp.s40 + TALKS.indexOf(v.talk) * sp.s40, sel = v.id === on;
        return (
          <Tap key={v.id} role="radio" on={sel} label={`${v.when}, ${mins(v.minutes)}. ${v.words}`} onPress={() => onPick(v.id)} style={{ flexGrow: 1, minWidth: sp.s48, justifyContent: 'flex-end' }}>
            <Box g={6} al="center"><View style={{ alignSelf: 'stretch', height: high, borderRadius: sp.s12, justifyContent: 'flex-end', paddingBottom: sp.s8, backgroundColor: sel ? look.accent : look.quiet2 }}><T s={16} f="strong" center num c={sel ? look.onAccent : look.ink} lh={1.2}>{v.minutes}</T></View><T s={16} center lh={1.2} f={sel ? 'strong' : 'body'} c={sel ? look.ink : look.soft}>{v.when === 'Today' ? 'Today\n ' : v.when.replace(' ', '\n')}</T></Box>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

export default function V5({ start }: VersionProps) {
  const { look, short } = useEnv(), [tab, setTab] = useState<TabId>('today'), [screen, setScreen] = useState(start === 'forgot' ? 'back' : start === 'later' || start === 'empty' ? 'place' : start === 'hill' ? 'place' : start);
  const book = useUndo<readonly Place[]>(() => (start === 'later' ? PLACES.map((p) => (p.id === 'hill' ? { ...p, visits: [...p.visits, { id: 'f', when: '20 Dec', minutes: 31, talk: 'talk' as Talk, words: 'Easier than last time' }] } : p)) : PLACES));
  const [id, setId] = useState(start === 'empty' ? 'pool' : 'hill'), place = book.value.find((p) => p.id === id)!, newest = place.visits[place.visits.length - 1], [seen, setSeen] = useState<string | null>(null), visit = place.visits.find((v) => v.id === seen) ?? newest;
  const [at, setAt] = useWalk(start === 'out' ? 18 * 60 : 0, screen === 'out', 40), [forgot, setForgot] = useState(start === 'forgot'), [long, setLong] = useState(32), [note, setNote] = useState(''), [adding, setAdding] = useState(false), [name, setName] = useState('');
  if (tab !== 'today') return <Elsewhere tab={tab} onGo={setTab} />;
  const tabs = <Tabs at="today" onGo={(t) => { setTab(t); if (t === 'today') setScreen('places'); }} />;
  const open = (next: string) => { setId(next); setSeen(null); setScreen('place'); };

  if (screen === 'out') return (
    <Stage bg={look.quiet} time="2:28" foot={<Box g={12}><Btn label="I’m back" onPress={() => { setLong(Math.max(1, Math.round(at / 60))); setForgot(false); setScreen('back'); }} /><StopLine /></Box>}>
      <Box flex={1} ju="center" g={22}>
        <T s={44} f="display" head>{place.name}</T>
        <T s={22}>Out for {mins(Math.floor(at / 60))}.</T>
        <T s={20} c={look.soft}>{newest ? `Last time you wrote: ${newest.words.toLowerCase()}. ` : ''}Your phone can stay in your pocket. There is nothing to watch.</T>
        <T s={16} c={look.soft}>Sample outing, sped up</T>
      </Box>
    </Stage>
  );
  if (screen === 'back') {
    const save = (c: Compared) => {
      const first = { easier: 'sing', same: 'talk', harder: 'words' } as const, talk: Talk = !newest ? first[c] : c === 'harder' ? 'words' : c === 'easier' && newest.talk === 'words' ? 'talk' : newest.talk, words = note.trim() || (newest ? COMPARED[c].words : FIRST[c]);
      book.change((all) => all.map((p) => (p.id === id ? { ...p, visits: [...p.visits, { id: 'new', when: 'Today', minutes: long, talk, words }] } : p)), 'Written down for today.', 'visit'); setNote(''); setSeen(null); setAt(0); setScreen('place');
    };
    return (
      <Stage time={forgot ? '5:36' : '2:43'} id={`back${forgot}`} foot={forgot ? null : <Field value={note} onChange={setNote} label="Add a few words, if you like" />}>
        {forgot ? (
          <Box flex={1} ju="center" g={20}>
            <T s={40} f="display" head>You’ve been out for three hours and ten minutes.</T>
            <T s={20}>That may just be a forgotten button. The hill usually takes you about {place.usual} minutes.</T>
            <Box g={10}><Btn label={`Call it ${place.usual} minutes`} onPress={() => { setLong(place.usual); setForgot(false); }} /><Btn kind="quiet" label="It really was that long" onPress={() => { setLong(190); setForgot(false); }} /><Btn kind="text" label="Leave today out" onPress={() => setScreen('places')} /></Box>
          </Box>
        ) : (
          <Box flex={1} ju="center" g={short ? 14 : 20}>
            <T s={20} c={look.soft}>{place.name}, {mins(long)}</T>
            <T s={40} f="display" head>{newest ? 'How was it, next to last time?' : 'How was the first visit?'}</T>
            {newest ? <T s={20}>On {newest.when} you wrote: “{newest.words}.”</T> : null}
            <Box g={0} mt={4}>{(['easier', 'same', 'harder'] as const).map((c) => <Tap key={c} label={COMPARED[c].label} onPress={() => save(c)} style={{ minHeight: short ? sp.s56 : sp.s72 }}><Box row al="center" ju="space-between"><T s={27} f="display" c={look.accent}>{newest ? COMPARED[c].label : FIRST[c]}</T><I name="chevron-right" c={look.soft} /></Box></Tap>)}</Box>
          </Box>
        )}
      </Stage>
    );
  }
  if (screen === 'place') {
    const first = place.visits[0], harder = newest?.when === 'Today' && newest.talk === 'words';
    return (
      <Stage time="1:58" id={id} foot={<Btn label={newest ? 'Go there now' : 'Go for the first time'} onPress={() => { setAt(0); setScreen('out'); }} />}>
        <Tap label="All places" onPress={() => setScreen('places')} style={st.self}><Box row g={6} al="center"><I name="chevron-left" size={20} c={look.accent} /><T f="strong" c={look.accent}>Places</T></Box></Tap>
        <Box flex={1} g={short ? 12 : 20}>
          <T s={short ? 34 : 40} f="display" head>{place.name}</T>
          {newest && first && visit ? (
            <>
              <T s={short ? 21 : 24} lh={1.4}>{harder ? 'Harder today. Cold, sleep and yesterday’s lifting all change a hill. One visit doesn’t undo the others.' : place.id === 'hill' ? `In October you stopped twice. ${newest.when === 'Today' ? 'Today' : `On ${newest.when}`} ${newest.id === 'e' ? 'you talked most of the way up' : `it was ${newest.words.toLowerCase()}`}.` : newest.words + '.'}</T>
              <Undone said={book.said} onUndo={book.undo} />
              <Visits place={place} on={visit.id} onPick={setSeen} />
              <Rise id={visit.id}><T s={20} f="strong">{visit.words}</T><T c={look.soft}>{visit.when}, {mins(visit.minutes)}</T></Rise>
              {place.visits.length > 2 ? <T c={look.soft}>Taller felt harder. The number is minutes. It’s the same hill each time.</T> : null}
            </>
          ) : (
            <><T s={24} lh={1.4}>No visits yet. The first one is only for getting to know the place.</T><T s={19} c={look.soft}>Swims count like walks do: by whether you could talk at the end of a length.</T><Btn kind="quiet" label="Take it off my list" onPress={() => { book.change((all) => all.filter((p) => p.id !== id), `${place.name} taken off.`, 'list'); setId('hill'); setScreen('places'); }} /></>
          )}
        </Box>
      </Stage>
    );
  }
  return (
    <Stage time="1:55" id="places" tabs={tabs}>
      <Box g={6} mt={short ? 4 : 16}><T s={20} c={look.soft}>No lifting today. Legs were yesterday.</T><T s={short ? 34 : 40} f="display" head>Where would you like to go?</T></Box>
      {book.at === 'list' ? <Undone said={book.said} onUndo={book.undo} /> : null}
      <Box mt={short ? 8 : 24} g={short ? 2 : 10}>
        {book.value.map((p) => (
          <Tap key={p.id} label={`${p.name}. ${p.line}`} onPress={() => open(p.id)} style={{ paddingVertical: sp.s8 }}>
            <Box row al="center" g={12}><Box flex={1}><T s={short ? 24 : 28} f="display" c={look.accent}>{p.name}</T><T c={look.soft}>{p.id === 'river' ? 'Flat. Suits today, after heavy legs' : p.visits.length ? `${p.line}. ${p.visits.length} visits` : p.line}</T></Box><I name="chevron-right" c={look.soft} /></Box>
          </Tap>
        ))}
        {adding ? <Rise style={{ gap: sp.s8, marginTop: sp.s8 }}><Field value={name} onChange={setName} label="What do you call it?" onSend={() => { if (!name.trim()) return; const next = `p${book.value.length}`; book.change((all) => [...all, { id: next, name: name.trim(), line: 'Not visited yet', usual: 30, visits: [] }], `${name.trim()} added.`, 'list'); setName(''); setAdding(false); }} /></Rise>
          : <Btn kind="text" icon="plus" label="Add a place" onPress={() => setAdding(true)} />}
      </Box>
      <Box mt={short ? 8 : 20}><T c={look.soft}>This week: two outings, 44 minutes. Your lifting stays in Plan.</T></Box>
    </Stage>
  );
}
