// 3. Standard: I did it. A notebook of real life. Nothing is asked and nothing is scored: the person notes a time it happened
// and how it went, and Form only points out firsts. The pattern is a climbing logbook, where how you did it is part of the entry.
import { useState } from 'react';
import { CoachTab, DateLine, PlanTab, ProgressTab, TodaysWorkout, WorkoutTab } from './app';
import { change, GOAL_LIST, GOALS, MOVES, movesIn, useKept, worrying, type MoveId, type VersionProps } from './data';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Field, Hair, Page, Pic, Private, Row, SeeSomeone, Sideways, T, Tap, useFrame, useLook, type TabId } from './ui';

type Ask = { q: string; options: readonly string[] };
type Thing = { id: string; name: string; asks: readonly Ask[]; moves: readonly MoveId[]; status: 'on' | 'resting' | 'ordinary' };
type Entry = { thing: string; when: string; how: readonly string[]; note?: string };
type Kept = { things: Thing[]; log: Entry[] };

const ASKS: Record<string, Ask> = {
  stops: { q: 'Stops', options: ['no stops', 'one stop', 'two or more'] }, load: { q: 'How much', options: ['a full load', 'the usual', 'a light one'] }, help: { q: 'Help', options: ['by myself', 'with some help'] },
  hands: { q: 'Hands', options: ['no hands', 'one hand', 'both hands'] }, after: { q: 'The next day', options: ['felt fine', 'a bit stiff', 'sore'] }, went: { q: 'How it went', options: ['easily', 'all right', 'with effort'] },
};
const THINGS: Thing[] = [
  { id: 'stairs', name: 'Shopping up two flights', asks: [ASKS.stops, ASKS.load], moves: ['carry', 'lunge'], status: 'on' },
  { id: 'garden', name: 'An afternoon in the garden', asks: [ASKS.after], moves: ['squat', 'deadlift'], status: 'on' },
  { id: 'floor', name: 'Up from the floor', asks: [ASKS.hands, ASKS.help], moves: ['lunge', 'pushup'], status: 'on' },
];
const LOG: Entry[] = [
  { thing: 'stairs', when: 'Saturday', how: ['no stops', 'a light one'] }, { thing: 'garden', when: 'Sunday 21 February', how: ['a bit stiff'] }, { thing: 'stairs', when: 'Friday 19 February', how: ['one stop', 'the usual'] },
  { thing: 'floor', when: 'Sunday 14 February', how: ['one hand', 'by myself'], note: 'Playing on the rug.' }, { thing: 'stairs', when: 'Saturday 6 February', how: ['two or more', 'a full load'] }, { thing: 'garden', when: 'Saturday 30 January', how: ['sore'] },
  { thing: 'stairs', when: 'Saturday 23 January', how: ['one stop', 'the usual'] }, { thing: 'floor', when: 'Sunday 17 January', how: ['both hands', 'with some help'] }, { thing: 'stairs', when: 'Tuesday 12 January', how: ['two or more', 'the usual'] },
];
const seed = (start: VersionProps['start']): Kept => {
  if (start === 'none') return { things: [], log: [] };
  if (start === 'new') return { things: THINGS.slice(0, 1), log: [] };
  if (start === 'hard') return { things: THINGS, log: [{ thing: 'stairs', when: 'Saturday', how: ['two or more', 'the usual'], note: 'Harder than last week.' }, ...LOG.slice(1)] };
  return { things: THINGS.map((x) => (x.id === 'stairs' && (start === 'paused' || start === 'done') ? { ...x, status: start === 'paused' ? 'resting' : 'ordinary' } : x)), log: LOG };
};
/** What had never been noted before this entry, in the order it happened. Only the best answer to a question counts as a first. */
function firsts(log: readonly Entry[], i: number, thing: Thing): string[] {
  const before = log.slice(i + 1).filter((e) => e.thing === thing.id); if (!before.length) return [];
  return thing.asks.flatMap((a) => (log[i].how.includes(a.options[0]) && !before.some((e) => e.how.includes(a.options[0])) ? [a.options[0]] : []));
}
const say = (how: readonly string[]) => { const s = how.join(', '); return s.charAt(0).toUpperCase() + s.slice(1); };

export default function V3({ start }: VersionProps) {
  const look = useLook(), { height } = useFrame(), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start));
  const [tab, setTab] = useState<TabId>(start === 'paused' || start === 'done' ? 'progress' : 'today'), [adding, setAdding] = useState(false), [open, setOpen] = useState<string | null>(null), [how, setHow] = useState<Record<string, string>>({}), [day, setDay] = useState('Today'), [note, setNote] = useState(''), [saved, setSaved] = useState<string | null>(null);
  const [shown, setShown] = useState('stairs'), [only, setOnly] = useState(false), [menu, setMenu] = useState(false), [words, setWords] = useState(''), [asks, setAsks] = useState<string[]>(['went']), [worry, setWorry] = useState<'note' | 'add' | null>(null);
  const live = s.things.filter((x) => x.status === 'on'), thing = s.things.find((x) => x.id === shown) ?? s.things[0], of = (id: string) => s.log.filter((e) => e.thing === id);
  const begin = (id: string) => { quiet(); setSaved(null); setHow({}); setDay('Today'); setNote(''); setOpen(open === id ? null : id); };
  const keep = (x: Thing) => {
    if (worrying(note)) { setWorry('note'); return; }
    const entry: Entry = { thing: x.id, when: day, how: x.asks.flatMap((a) => (how[a.q] ? [how[a.q]] : [])), note: note.trim() || undefined }, log = [entry, ...s.log], first = firsts(log, 0, x);
    set({ log }, first.length ? `Noted. The first time with “${first.join('” and “')}” since you began.` : 'Noted.'); setSaved(x.id); setOpen(null);
  };
  const move = (status: Thing['status'], text: string) => { setMenu(false); setSaved(null); set({ things: s.things.map((x) => (x.id === thing.id ? { ...x, status } : x)) }, text); };

  if (adding) {
    const add = () => { if (worrying(words)) { setWorry('add'); return; } const id = `own${s.things.length}`; set({ things: [...s.things, { id, name: words.trim(), asks: asks.map((a) => ASKS[a]), moves: movesIn(words), status: 'on' }] }, 'Added. Note it whenever it happens.'); setShown(id); setAdding(false); setTab('today'); setWords(''); };
    return (
      <Page back={() => { setAdding(false); setWorry(null); }} title="What would you like to keep track of?" foot={worry ? null : <Btn label="Add it" disabled={words.trim().length < 5 || !asks.length} onPress={add} testID="sgl-add" />}>
        {worry ? <SeeSomeone onBack={() => { setWorry(null); setWords(''); }} /> : <>
          <Field one value={words} onChange={setWords} label="Something from your own life" placeholder="Getting out of the bath" testID="sgl-goal-words" />
          <Sideways g={8}>{GOAL_LIST.filter((g) => !s.things.some((x) => x.id === g.id)).map((g) => <Chip key={g.id} label={g.short} onPress={() => { setWords(g.short); setAsks(g.id === 'stairs' ? ['stops', 'load'] : g.id === 'floor' ? ['hands', 'help'] : g.id === 'garden' || g.id === 'walk' ? ['after'] : ['load', 'help']); }} testID={`sgl-example-${g.id}`} />)}</Sideways>
          <Col g={10} mt={8}><T v="strong">What is worth remembering each time?</T><Chips>{Object.entries(ASKS).map(([id, a]) => <Chip key={id} many label={a.q} on={asks.includes(id)} onPress={() => setAsks(asks.includes(id) ? asks.filter((x) => x !== id) : [...asks, id].slice(-3))} testID={`sgl-ask-${id}`} />)}</Chips><T v="small" c="mute">Up to three. You choose what counts, so you can see it change.</T></Col>
          {movesIn(words).length ? <Appear><T v="small" c="mute">{`Already in your plan for this: ${movesIn(words).map((m) => MOVES[m].name.toLowerCase()).join(', ')}.`}</T></Appear> : null}
        </>}
      </Page>
    );
  }
  if (tab === 'progress' && thing) {
    const mine = of(thing.id), rows = s.log.map((e, i) => ({ e, first: e.thing === thing.id ? firsts(s.log, i, thing) : [] })).filter((x) => x.e.thing === thing.id && (!only || x.first.length));
    return (
      <Page title="In real life" tab="progress" onTab={setTab} testID="sgl-v3-log">
        <Sideways g={8}>{s.things.map((x) => <Chip key={x.id} label={x.name} on={x.id === thing.id} onPress={() => { setShown(x.id); setMenu(false); setOnly(false); quiet(); }} testID={`sgl-show-${x.id}`} />)}</Sideways>
        <Row between top><Col flex><T v="big">{mine.length === 1 ? 'Once' : mine.length === 0 ? 'Not yet' : `${mine.length} times`}</T><T c="mute">{mine.length ? `Since ${mine.at(-1)?.when.replace(/^\w+day /, '')}` : 'It counts when it happens. There is no schedule.'}</T></Col><Tap onPress={() => setMenu(!menu)} open={menu} label={`Change ${thing.name}`} center w={k.tap} testID="sgl-menu"><Pic name="ellipsis" c={look.accent} /></Tap></Row>
        <Changed text={said} onUndo={undo} />
        {menu ? <Appear><Col px={16} py={6} r={look.radius} bg={look.soft}>
          {thing.status === 'on' ? <><Btn kind="text" label="Rest it for a while" onPress={() => move('resting', 'Resting. It is off Today and nothing builds up.')} testID="sgl-away" /><Btn kind="text" label="It’s ordinary now" onPress={() => move('ordinary', 'Ordinary now. The notes stay, Today stops offering it.')} testID="sgl-finish" /></> : <Btn kind="text" label="Put it back on Today" onPress={() => move('on', 'Back on Today, starting from now.')} testID="sgl-pick-up" />}
        </Col></Appear> : thing.status !== 'on' && !said ? <Col g={10}><T c="mute">{thing.status === 'ordinary' ? 'Ordinary now. You stopped noting it because you stopped needing to.' : 'Resting. Nothing builds up while it does.'}</T>{thing.status === 'ordinary' ? <Btn kind="quiet" label="Keep track of something new" onPress={() => { quiet(); setAdding(true); }} testID="sgl-next-one" /> : <Btn kind="quiet" label="Put it back on Today" onPress={() => move('on', 'Back on Today, starting from now.')} testID="sgl-back-on" />}</Col> : null}
        {mine.length > 1 ? <Chips><Chip label="Every time" on={!only} onPress={() => setOnly(false)} /><Chip label="Only the firsts" on={only} onPress={() => setOnly(true)} testID="sgl-firsts" /></Chips> : null}
        {rows.map(({ e, first }, i) => <Appear key={`${e.when}-${i}-${only}`}><Row g={12} top><Col w={k.dotNow} pt={6} center><Col w={first.length ? k.dotNow : k.dot} h={first.length ? k.dotNow : k.dot} r={k.dotNow} bg={first.length ? look.accent : look.line} /></Col><Col flex g={1}><T v={first.length ? 'strong' : 'body'}>{say(e.how) || 'Did it'}</T><T v="small" c="mute">{e.when}{e.note ? `. ${e.note}` : ''}</T>{first.length ? <T v="small" c="accent">{`First time with “${first.join('” and “')}”`}</T> : null}</Col></Row></Appear>)}
        {only && !rows.length ? <T c="mute">No firsts yet. Every time still counts.</T> : null}
        <Hair />
        <Col g={4}><T v="strong">In training over the same weeks</T>{thing.moves.length ? thing.moves.map((m) => <T key={m} v="small" c="mute">{`${MOVES[m].name}: ${change(m)}.`}</T>) : <T v="small" c="mute">Nothing in your plan was picked for this one.</T>}</Col>
        <Private text="Your notes stay with you. Nobody is compared with anybody." />
      </Page>
    );
  }
  if (tab === 'plan') return <PlanTab onTab={setTab} />;
  if (tab === 'workout') return <WorkoutTab onTab={setTab} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (tab === 'progress') return <ProgressTab onTab={setTab} />;
  return (
    <Page tab="today" onTab={(t) => { quiet(); setSaved(null); setTab(t); }} testID="sgl-v3-today">
      <DateLine />
      {live.length ? <T v="title" header>Did one of these happen?</T> : null}
      {live.length ? <Col g={4}>
        {live.map((x) => { const last = of(x.id)[0], on = open === x.id; return (
          <Col key={x.id} g={10}>
            <Tap onPress={() => begin(x.id)} open={on} label={`${x.name}. Note a time it happened.`} testID={`sgl-thing-${x.id}`} py={7}>
              <Row g={14}><Col w={k.tap} h={k.tap} r={k.tap} center bg={on ? look.accent : look.tint}><Pic name={on ? 'chevron-down' : 'plus'} c={on ? look.onAccent : look.accent} size={k.iconSmall} /></Col><Col flex><T v="strong">{x.name}</T><T v="small" c="mute">{last ? `${last.when}: ${last.how.join(', ')}` : 'Nothing noted yet'}</T></Col></Row>
            </Tap>
            {saved === x.id ? <Changed text={said} onUndo={() => { undo(); setSaved(null); }} /> : null}
            {on ? <Appear><Col g={14} pb={12}>
              {worry ? <SeeSomeone onHold={() => { setWorry(null); setOpen(null); set({ things: s.things.map((y) => (y.id === x.id ? { ...y, status: 'resting' } : y)) }, 'On hold.'); }} onBack={() => { setWorry(null); setNote(''); }} /> : <>
                <Chips>{['Today', 'Yesterday', 'At the weekend'].map((d) => <Chip key={d} label={d} on={d === day} onPress={() => setDay(d)} />)}</Chips>
                {x.asks.map((a) => <Col key={a.q} g={6}><T v="small" c="mute">{a.q}</T><Chips>{a.options.map((o) => <Chip key={o} label={o} on={how[a.q] === o} onPress={() => setHow({ ...how, [a.q]: how[a.q] === o ? '' : o })} testID={`sgl-how-${o.replace(/\W/g, '')}`} />)}</Chips></Col>)}
                <Field one value={note} onChange={setNote} label="A few words, if you like" placeholder="A few words, if you like" testID="sgl-note" />
                <Btn label="Note it" onPress={() => keep(x)} testID="sgl-keep" />
              </>}
            </Col></Appear> : null}
          </Col>); })}
        <Row g={18} wrap><Btn kind="text" label="All your notes" onPress={() => { quiet(); setTab('progress'); }} testID="sgl-log-all" /><Btn kind="text" label="Add something" onPress={() => { quiet(); setAdding(true); }} testID="sgl-add-new" /></Row>
      </Col> : <Col g={12}>
        <T v="title" header>What do you want strength for?</T>
        <T c="mute">{s.things.length ? 'Nothing on Today at the moment. Your notes are still in Progress.' : 'Pick a few things from your own life. When one happens, note it here in two taps.'}</T>
        <Sideways g={8}>{GOAL_LIST.filter((g) => g.id !== 'walk').map((g) => <Chip key={g.id} label={g.short} onPress={() => { setWords(GOALS[g.id].short); setAsks(g.id === 'stairs' ? ['stops', 'load'] : g.id === 'floor' ? ['hands', 'help'] : g.id === 'garden' ? ['after'] : ['load', 'help']); setAdding(true); }} testID={`sgl-start-${g.id}`} />)}</Sideways>
        <Btn label="Add something" onPress={() => setAdding(true)} testID="sgl-start" />
      </Col>}
      {saved || !said ? null : <Changed text={said} onUndo={undo} />}
      <TodaysWorkout onOpen={() => setTab('workout')} plain={live.length > 1 && height < k.tallPhone} />
    </Page>
  );
}
