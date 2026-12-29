// 1. Standard: easy, with effort, not now. The person sorts things from their own life into three groups, one card at a time.
// Closer means a card moved, and only they can move it. Easy counts too: it can be kept. The pattern is the card sort that
// occupational therapists use to hear what someone does and wants to do.
import { useState } from 'react';
import { CoachTab, DateLine, PlanTab, TodaysWorkout, WorkoutTab } from './app';
import { change, MOVES, movesIn, useKept, worrying, type MoveId, type VersionProps } from './data';
import type { MotionId } from './motions';
import { Person } from './Person';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Credit, Field, Page, Pic, Private, Row, SeeSomeone, T, Tap, useFrame, useLook, type TabId } from './ui';

export type Place = 'easy' | 'effort' | 'not';
type Card = { id: string; name: string; motion: MotionId; at: number; moves: readonly MoveId[] };
type Sorted = Card & { place: Place; /** Where it was before, and until when. */ was?: { place: Place; until: string } };
type Kept = { cards: Sorted[]; work: string | null; keep: string[]; looked: string; resting: boolean };
const PLACES: readonly (readonly [Place, string])[] = [['easy', 'Easy'], ['effort', 'With effort'], ['not', 'Not now']], ORDER: Record<Place, number> = { easy: 2, effort: 1, not: 0 }, NAMED: Record<Place, string> = { easy: 'Easy', effort: 'With effort', not: 'Not now' };
const CARDS: readonly Card[] = [
  { id: 'chair', name: 'Out of a low chair', motion: 'low', at: 0.5, moves: ['squat'] }, { id: 'stairs', name: 'Shopping up two flights', motion: 'lunge', at: 0.8, moves: ['carry', 'lunge'] },
  { id: 'shelf', name: 'A pan on the top shelf', motion: 'reach', at: 0.5, moves: ['press'] }, { id: 'garden', name: 'An afternoon in the garden', motion: 'hinge', at: 0.5, moves: ['deadlift', 'squat'] },
  { id: 'floor', name: 'Up from the floor, hands free', motion: 'lunge', at: 0.5, moves: ['lunge', 'pushup'] }, { id: 'hill', name: 'A long walk with hills', motion: 'toes', at: 0.45, moves: ['calf', 'lunge'] },
];
const put = (places: Partial<Record<string, Place>>): Sorted[] => CARDS.flatMap((c) => { const place = places[c.id]; return place ? [{ ...c, place }] : []; });
const seed = (start: VersionProps['start']): Kept => {
  const going: Kept = { cards: put({ chair: 'easy', shelf: 'easy', stairs: 'effort', garden: 'effort', floor: 'not' }).map((c) => (c.id === 'shelf' ? { ...c, was: { place: 'effort', until: '14 February' } } : c)), work: 'stairs', keep: ['chair'], looked: '2 February', resting: false };
  const patch = (id: string, p: Partial<Sorted>) => going.cards.map((c) => (c.id === id ? { ...c, ...p } : c));
  if (start === 'none') return { cards: [], work: null, keep: [], looked: '', resting: false };
  if (start === 'new') return { ...going, cards: patch('shelf', { place: 'effort', was: undefined }), keep: [], looked: 'today' };
  if (start === 'hard') return { ...going, cards: patch('garden', { was: { place: 'easy', until: 'Sunday' } }), looked: 'today' };
  if (start === 'done') return { ...going, cards: patch('stairs', { place: 'easy', was: { place: 'effort', until: 'today' } }), work: null, looked: 'today' };
  return { ...going, resting: start === 'paused' };
};

export default function V1({ start }: VersionProps) {
  const look = useLook(), { height } = useFrame(), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start));
  const [tab, setTab] = useState<TabId>(start === 'none' ? 'today' : 'progress'), [view, setView] = useState<'home' | 'sort' | 'own' | 'pick'>('home'), [i, setI] = useState(0), [open, setOpen] = useState<string | null>(start === 'hard' ? 'garden' : null), [touched, setTouched] = useState<string | null>(null);
  const [slip, setSlip] = useState<{ id: string; to: Place } | null>(null), [worry, setWorry] = useState(false), [words, setWords] = useState(''), [place, setPlace] = useState<Place | null>(null), [won, setWon] = useState<string | null>(start === 'done' ? 'stairs' : null), [adding, setAdding] = useState(false), [gone, setGone] = useState<Place | null>(null);
  const work = s.cards.find((c) => c.id === s.work), wonCard = s.cards.find((c) => c.id === won), extra = (c: Card) => MOVES[c.moves[0]].plain, day = (c: Card) => (MOVES[c.moves[0]].days.includes('Fri') ? 'on Friday' : 'next Tuesday'), home = () => { setView('home'); setTab('progress'); setWorry(false); setAdding(false); };
  const move = (c: Sorted, to: Place, more = '') => {
    const over = to === 'easy' && s.work === c.id;
    set({ cards: s.cards.map((x) => (x.id === c.id ? { ...x, place: to, was: { place: c.place, until: 'today' } } : x)), ...(over ? { work: null } : null) }, `Moved to “${NAMED[to]}”.${more}`); setTouched(c.id); setGone(null); setOpen(null); setSlip(null); setWon(over ? c.id : null);
  };
  const begin = (id: string | null) => { const c = s.cards.find((x) => x.id === id); set({ work: id, resting: false }, c ? `Form adds a set of ${extra(c)} ${day(c)} for this.` : 'Nothing picked. Your plan stays as it is.'); setTouched(id); setGone(null); setWon(null); setOpen(null); home(); };
  const keepEasy = (c: Card) => { const on = s.keep.includes(c.id); set({ keep: on ? s.keep.filter((x) => x !== c.id) : [...s.keep, c.id] }, on ? 'Form may leave its exercise out of a week again.' : `Every week keeps at least one set of ${extra(c)}.`); setTouched(c.id); setGone(null); setOpen(null); setWon(null); };
  const remove = (c: Sorted) => { set({ cards: s.cards.filter((x) => x.id !== c.id), keep: s.keep.filter((x) => x !== c.id), work: s.work === c.id ? null : s.work }, `“${c.name}” is off the list.`); setTouched(null); setOpen(null); setGone(c.place); };
  const figure = (c: Card, size: number, bg: string) => <Col w={size} h={size} r={size} bg={bg} clip><Person motion={c.motion} at={c.at} high={size} wide={size} look={look.id} behind={bg} label="" /></Col>;
  const picks = s.cards.filter((c) => c.place !== 'easy' && c.id !== s.work);

  if (view === 'sort') {
    const c = CARDS[i], drop = (p: Place | null) => { set({ cards: [...s.cards.filter((x) => x.id !== c.id), ...(p ? [{ ...c, place: p }] : [])], looked: 'today' }); if (i < CARDS.length - 1) setI(i + 1); else setView('own'); };
    return (
      <Page back={() => { if (i) setI(i - 1); else { quiet(); setView('home'); } }} right={<Col px={8}><T v="small" c="mute">{`${i + 1} of ${CARDS.length}`}</T></Col>} testID="sgl-v1-sort"
        foot={<Col g={8}>{PLACES.map(([id, label]) => <Btn key={id} kind="quiet" label={label} onPress={() => drop(id)} testID={`sgl-sort-${id}`} />)}<Row center><Btn wide={false} kind="text" label="Not part of my life" onPress={() => drop(null)} testID="sgl-sort-skip" /></Row></Col>}>
        <Appear key={c.id}><Col g={16}><Col r={look.radius} bg={look.soft} clip><Person motion={c.motion} at={c.at} high={Math.round(height * 0.3)} look={look.id} behind={look.soft} label={`3D person: ${c.name}`} /></Col><Col g={4}><T v="title" header>{c.name}</T><T c="mute">How is this for you at the moment?</T></Col></Col></Appear>
        <Credit />
      </Page>
    );
  }
  if (view === 'own') return (
    <Page back={() => { setWorry(false); if (adding) home(); else setView('sort'); }} testID="sgl-v1-own" foot={worry ? null : <Btn label={words.trim() || adding ? 'Add it' : 'Nothing missing'} disabled={(adding || !!words.trim()) && (words.trim().length < 5 || !place)} onPress={() => {
      if (!words.trim()) { setView('pick'); return; } if (worrying(words)) { setWorry(true); return; } if (!place) return;
      const m = movesIn(words), moves: MoveId[] = m.length ? m : ['squat'], id = `own${s.cards.length}`; set({ cards: [...s.cards, { id, name: words.trim(), motion: MOVES[moves[0]].motion, at: 0.5, moves, place }] }, adding ? 'Added here.' : undefined); setWords(''); setPlace(null);
      if (adding) { setTouched(id); home(); } else setView('pick');
    }} testID="sgl-next" />}>
      {worry ? <SeeSomeone onBack={() => { setWorry(false); setWords(''); }} /> : <>
        <T v="title" header>{adding ? 'What would you like to add?' : 'Is something missing?'}</T><Field one value={words} onChange={setWords} label="Something from your own life" placeholder="Lifting the canoe onto the car" testID="sgl-goal-words" />
        {words.trim().length > 4 ? <Appear><Col g={10}><T v="strong">How is it for you now?</T><Chips>{PLACES.map(([id, label]) => <Chip key={id} label={label} on={place === id} onPress={() => setPlace(id)} testID={`sgl-own-${id}`} />)}</Chips></Col></Appear> : null}
      </>}
    </Page>
  );
  if (view === 'pick') return (
    <Page back={home} testID="sgl-v1-pick" foot={<Btn kind="quiet" label="None for now" onPress={() => begin(null)} testID="sgl-pick-none" />}>
      <T v="title" header>Which would you like to be easier first?</T><T c="mute">Your plan leans on one at a time. The others stay where they are.</T>
      <Col>{picks.map((c) => <Tap key={c.id} onPress={() => begin(c.id)} py={8} testID={`sgl-pick-${c.id}`}><Row g={14}>{figure(c, k.mini, look.soft)}<Col flex><T v="strong">{c.name}</T><T v="small" c="mute">{`${NAMED[c.place]}. ${MOVES[c.moves[0]].name}, ${MOVES[c.moves[0]].days}`}</T></Col><Pic name="arrow-right" c={look.accent} size={k.iconSmall} /></Row></Tap>)}</Col>
      {picks.length ? <Credit /> : <T>Nothing here is hard at the moment. You can keep it that way: open a card and tap “Keep it easy”.</T>}
    </Page>
  );

  if (tab === 'plan') return <PlanTab onTab={setTab} extra={work && !s.resting ? <T c="mute">{`One extra set of ${extra(work)} ${day(work)}, for “${work.name}”.`}</T> : null} />;
  if (tab === 'workout') return <WorkoutTab onTab={setTab} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (tab === 'today') return (
    <Page tab="today" onTab={(t) => { quiet(); setTab(t); }} testID="sgl-v1-today">
      <DateLine />
      {!s.cards.length ? <Col g={14}><T v="title" header>What is easy for you, and what isn’t?</T><T c="mute">Sort six everyday things into three groups. Your plan can then lean on one of them.</T><Btn label="Start sorting" onPress={() => { quiet(); setI(0); setView('sort'); }} testID="sgl-start" /></Col>
        : <Tap onPress={() => setTab('progress')} p={16} r={look.radius} bg={look.tint} testID="sgl-ask-today"><Row g={14}>{work ? figure(work, k.mini, look.paper) : null}<Col flex><T v="strong">{work ? work.name : 'In everyday life'}</T><T v="small" c="mute">{work ? (s.resting ? 'Resting' : `${NAMED[work.place]}. Your plan leans on this`) : 'What is easy, and what isn’t'}</T></Col><Pic name="arrow-right" c={look.accent} size={k.iconSmall} /></Row></Tap>}
      <TodaysWorkout onOpen={() => setTab('workout')} />
    </Page>
  );
  if (!s.cards.length) return <Page tab="progress" onTab={setTab} title="In everyday life"><T c="mute">Nothing sorted yet.</T><Btn label="Start sorting" onPress={() => { setI(0); setView('sort'); }} testID="sgl-start" /></Page>;

  const detail = (c: Sorted) => (
    <Appear key={slip?.id ?? ''}><Col g={12} pt={4} pb={10}>{worry ? <SeeSomeone onHold={() => { setWorry(false); setSlip(null); setOpen(null); set({ resting: s.work === c.id ? true : s.resting, cards: s.cards.map((x) => (x.id === c.id && slip ? { ...x, place: slip.to, was: { place: c.place, until: 'today' } } : x)) }, 'On hold. Form adds nothing for this.'); setTouched(c.id); }} onBack={() => { setWorry(false); setSlip(null); }} />
      : slip?.id === c.id ? <><T v="strong">How did it change?</T><Chips>{['Slowly', 'After some weeks off', 'All at once, or it hurts'].map((x, j) => <Chip key={x} bg={look.paper} label={x} onPress={() => { if (j === 2) { setWorry(true); return; } move(c, slip.to, ' That happens. Your plan stays as it is.'); }} testID={`sgl-slip-${j}`} />)}</Chips></>
        : <>
          <Row g={8} wrap>{PLACES.map(([id, label]) => <Chip key={id} bg={look.paper} label={label} on={c.place === id} onPress={() => { if (id === c.place) return; if (ORDER[id] < ORDER[c.place]) setSlip({ id: c.id, to: id }); else move(c, id); }} testID={`sgl-to-${id}`} />)}</Row>
          <T v="small">{`${MOVES[c.moves[0]].name} trains part of it: ${change(c.moves[0])}. Whether this got easier is for you to say.`}</T>
          {c.id === 'floor' ? <T v="small">Try the whole thing only with someone in the house and something solid beside you.</T> : null}
          {c.place === 'easy' ? <Btn wide={false} kind="text" label={s.keep.includes(c.id) ? 'Stop keeping it' : 'Keep it easy'} onPress={() => keepEasy(c)} testID="sgl-keep" />
            : s.work === c.id ? <Btn wide={false} kind="text" label={s.resting ? 'Pick it up again' : 'Rest this one for a while'} onPress={() => { set({ resting: !s.resting }, s.resting ? 'Picked up again, from today.' : 'Resting. The extra set is out and nothing builds up.'); setTouched(c.id); setOpen(null); }} testID={s.resting ? 'sgl-pick-up' : 'sgl-away'} />
              : <Btn wide={false} kind="text" label={work ? 'Work on this one instead' : 'Work on this one'} onPress={() => begin(c.id)} testID="sgl-work" />}
          <Btn wide={false} kind="text" label="Take it off the list" onPress={() => remove(c)} testID="sgl-drop" />
        </>}</Col></Appear>
  );
  return (
    <Page tab="progress" onTab={(t) => { quiet(); setTouched(null); setGone(null); setTab(t); }} title="In everyday life" testID="sgl-v1-groups" g={12}>
      {said && !touched && !gone ? <Changed text={said} onUndo={undo} /> : null}
      {wonCard ? <Appear><Col g={10} p={16} r={look.radius} border={look.line}><T v="strong">{`“${wonCard.name}” is easy now. What next?`}</T><Row g={8} wrap><Chip label="Pick another" onPress={() => { quiet(); setTouched(null); setWon(null); setView('pick'); }} testID="sgl-next-one" /><Chip label="Keep this one easy" onPress={() => keepEasy(wonCard)} testID="sgl-keep-it" /><Chip label="Nothing for now" onPress={() => setWon(null)} testID="sgl-nothing" /></Row></Col></Appear> : null}
      {PLACES.map(([id, label]) => { const mine = s.cards.filter((c) => c.place === id); return (
        <Col key={id} g={2} px={14} pt={10} pb={mine.length ? 6 : 10} r={look.radius} bg={id === 'easy' ? look.tint : id === 'effort' ? look.soft : undefined} border={id === 'not' ? look.line : undefined} testID={`sgl-group-${id}`}>
          <T v="head" header>{label}</T>
          {mine.map((c) => { const o = open === c.id, on = s.work === c.id, note = on ? (s.resting ? 'Resting' : 'Your plan leans on this') : c.was ? `${NAMED[c.was.place]} until ${c.was.until}` : s.keep.includes(c.id) && id === 'easy' ? 'Kept easy, one set a week' : null; return (
            <Col key={c.id}>
              <Tap onPress={() => { quiet(); setTouched(null); setGone(null); setSlip(null); setWorry(false); setOpen(o ? null : c.id); }} open={o} label={`${c.name}, ${label}. ${note ?? ''}`} testID={`sgl-card-${c.id}`} py={5}><Row g={12}>{figure(c, k.tap, look.paper)}<Col flex><T v="strong">{c.name}</T>{note ? <T v="small" c={on ? 'accent' : 'mute'}>{note}</T> : null}</Col><Pic name={o ? 'chevron-up' : 'chevron-down'} c={look.mute} size={k.iconSmall} /></Row></Tap>
              {touched === c.id && said ? <Col pb={8}><Changed bg={look.paper} text={said} onUndo={() => { undo(); setTouched(null); setWon(null); }} /></Col> : null}
              {o ? detail(c) : null}
            </Col>); })}
          {gone === id && said ? <Col pb={8}><Changed bg={look.paper} text={said} onUndo={() => { undo(); setGone(null); }} /></Col> : null}
          {mine.length ? null : <T v="small" c="mute">Nothing here</T>}
        </Col>); })}
      <Row between g={10} wrap>{s.looked === 'today' ? <T v="small" c="mute">Looked through today</T> : <Tap onPress={() => { set({ looked: 'today' }, 'Noted: all still right.'); setTouched(null); setGone(null); }} testID="sgl-still" label={`Last looked through on ${s.looked}. Still right.`}><T v="small" c="accent">All still right</T></Tap>}<Tap onPress={() => { quiet(); setTouched(null); setGone(null); setAdding(true); setView('own'); }} testID="sgl-add-new"><T v="small" c="accent">Add something</T></Tap></Row>
      <Private /><Credit />
    </Page>
  );
}
