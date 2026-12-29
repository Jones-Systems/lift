// 5. Refined: working back from May. The goal has a date, so the page is the weeks before it, one beside the other. A missed
// week or a moved date lays them out again, with the difference shown first. The pattern is an itinerary read backwards.
import { useState } from 'react';
import { CoachTab, DateLine, PlanTab, ProgressTab, TodaysWorkout, WorkoutTab } from './app';
import { MOVES, useKept, worrying, type MoveId, type VersionProps } from './data';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Field, Hair, Page, Pair, Pic, Row, SeeSomeone, Sideways, Step, T, Tap, useFrame, useLook, type TabId } from './ui';

type Kind = 'walk' | 'garden' | 'carry';
type Trip = { name: string; kind: Kind; /** Weeks from this Monday to the Monday of the trip. */ weeks: number; longest: number; reach: number; from: number };
type Past = { week: number; hours: number | null };
type Kept = { trip: Trip | null; past: Past[]; /** 0 when this week was skipped. */ now: number | null; status: 'none' | 'on' | 'away' | 'back'; keep: string | null; /** Which week didn’t happen, while Form asks how the rest should go. */ ask: 'last' | 'this' | null };
const KIND: Record<Kind, { label: string; week: (h: string) => string; so: string; moves: MoveId[] }> = {
  walk: { label: 'Walking', week: (h) => `A walk of ${h}`, so: 'for the climbs and the high steps', moves: ['calf', 'lunge'] },
  garden: { label: 'Gardening', week: (h) => `${h} outside`, so: 'for getting down to the beds and up', moves: ['squat', 'deadlift'] },
  carry: { label: 'Carrying and moving', week: (h) => `${h} on your feet`, so: 'for the boxes and the stairs', moves: ['carry', 'deadlift'] },
};
const MONDAY = Date.UTC(2027, 2, 1), DAY = 86400000, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dated = (week: number, day = 0) => { const d = new Date(MONDAY + (week * 7 + day) * DAY); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
const long = (h: number) => { const m = Math.round(h * 60), a = Math.floor(m / 60), b = m % 60; return a ? (b ? `${a}\u00a0h\u00a0${b}` : a === 1 ? '1 hour' : `${a}\u00a0hours`) : `${b} minutes`; };
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const quarter = (h: number) => Math.round(h * 4) / 4;
/** One longest outing for each week before the trip: even steps, an easier week every fourth, and a light last one. */
export function lay(from: number, reach: number, weeks: number): number[] {
  const steps = Math.max(1, weeks - 1);
  return Array.from({ length: weeks }, (_, i) => (i === weeks - 1 && weeks > 1 ? quarter(Math.max(0.5, from * 0.6)) : quarter((from + (reach - from) * ((i + 1) / steps)) * (i % 4 === 3 && i < weeks - 2 ? 0.7 : 1))));
}
const COAST: Trip = { name: 'Five days on the coast path', kind: 'walk', weeks: 10, longest: 5, reach: 4, from: 2 };
const PAST: Past[] = [{ week: -5, hours: 1.25 }, { week: -4, hours: 1.5 }, { week: -3, hours: null }, { week: -2, hours: 1.75 }, { week: -1, hours: 2 }];
const seed = (start: VersionProps['start']): Kept => {
  const on: Kept = { trip: COAST, past: PAST, now: null, status: 'on', keep: null, ask: null };
  if (start === 'none') return { ...on, trip: null, past: [], status: 'none' };
  if (start === 'new') return { ...on, past: [] };
  if (start === 'hard') return { ...on, past: [...PAST.slice(0, 4), { week: -1, hours: null }], trip: { ...COAST, from: 1.75 }, ask: 'last' };
  return start === 'paused' ? { ...on, status: 'away' } : start === 'done' ? { ...on, status: 'back' } : on;
};

export default function V5({ start }: VersionProps) {
  const look = useLook(), { width } = useFrame(), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start));
  const [tab, setTab] = useState<TabId>('today'), [view, setView] = useState<'home' | 'ask' | 'move' | 'log'>('home'), [step, setStep] = useState(0), [draft, setDraft] = useState<Trip>({ ...COAST, name: '' }), [hours, setHours] = useState(2.25), [felt, setFelt] = useState<string | null>(null), [worry, setWorry] = useState(false), [words, setWords] = useState('');
  const trip = s.trip, weeksOf = (t: Trip, skipped: boolean) => (skipped ? lay(t.from, t.reach, t.weeks - 1) : lay(t.from, t.reach, t.weeks)), plan = trip ? [...(s.now === 0 ? [0] : []), ...weeksOf(trip, s.now === 0)] : [], kind = trip ? KIND[trip.kind] : KIND.walk, best = Math.max(0, ...s.past.map((p) => p.hours ?? 0), s.now ?? 0), away = (n: number) => (n === 1 ? 'one week' : `${n} weeks`);
  const card = Math.min(width - look.gutter * 2 - 26, 300), home = () => { setView('home'); setTab('today'); setWorry(false); };
  const ask = (from: Trip | null) => { quiet(); setDraft(from ?? { ...COAST, name: '' }); setStep(0); setView('ask'); };

  if (view === 'ask') {
    const last = step === 3, next = () => { if (step === 0 && worrying(draft.name)) { setWorry(true); return; } if (!last) { setStep(step + 1); return; } set({ trip: { ...draft, name: draft.name.trim(), reach: quarter(Math.max(draft.from, draft.longest * 0.8)) }, past: [], now: null, status: 'on', ask: null }, 'Laid out. Every week can be changed.'); home(); };
    return (
      <Page back={() => (step ? setStep(step - 1) : home())} scrollKey={step} foot={worry ? null : <Btn label={last ? 'Lay out the weeks' : 'Next'} disabled={step === 0 && draft.name.trim().length < 4} onPress={next} testID="sgl-next" />}>
        {worry ? <SeeSomeone onBack={() => { setWorry(false); setDraft({ ...draft, name: '' }); }} /> : <Appear key={step}><Col g={look.gap}>
          {step === 0 ? <>
            <T v="title" header>What is coming up?</T><Field one value={draft.name} onChange={(name) => setDraft({ ...draft, name })} label="What is coming up" placeholder="Five days on the coast path" testID="sgl-goal-words" />
            <T>Mostly</T><Chips>{(Object.keys(KIND) as Kind[]).map((x) => <Chip key={x} label={KIND[x].label} on={draft.kind === x} onPress={() => setDraft({ ...draft, kind: x })} testID={`sgl-kind-${x}`} />)}</Chips>
          </> : step === 1 ? <>
            <T v="title" header>When does it start?</T><T v="big">{dated(draft.weeks, 5)}</T><Step wide what="weeks until it starts" value={`${away(draft.weeks)} from now`} onLess={() => setDraft({ ...draft, weeks: draft.weeks - 1 })} onMore={() => setDraft({ ...draft, weeks: draft.weeks + 1 })} lessOff={draft.weeks <= 1} moreOff={draft.weeks >= 26} />
            {draft.weeks < 5 ? <T c="mute">There isn’t time for many steps, so the list stays short. A rest day in the middle, or a shorter first day, may help more than a steeper list here.</T> : null}
          </> : step === 2 ? <>
            <T v="title" header>How long is the longest day there?</T><T v="big">{`About ${long(draft.longest)}`}</T><Step wide what="longest day" value={long(draft.longest)} onLess={() => setDraft({ ...draft, longest: draft.longest - 0.5 })} onMore={() => setDraft({ ...draft, longest: draft.longest + 0.5 })} lessOff={draft.longest <= 1} moreOff={draft.longest >= 9} /><T c="mute">Your best guess, without breaks. You can change it when you know more.</T>
          </> : <>
            <T v="title" header>And the longest one lately?</T><T v="big">{long(draft.from)}</T><Step wide what="longest lately" value={long(draft.from)} onLess={() => setDraft({ ...draft, from: quarter(draft.from - 0.25) })} onMore={() => setDraft({ ...draft, from: quarter(draft.from + 0.25) })} lessOff={draft.from <= 0.25} moreOff={draft.from >= draft.longest} /><T c="mute">The weeks start from here.</T>
          </>}
        </Col></Appear>}
      </Page>
    );
  }
  if (view === 'move' && trip) return (
    <Page back={home} foot={<Btn label="Lay the weeks out again" onPress={() => { set({ trip: draft }, `Moved. ${dated(draft.weeks, 5)}, ${away(draft.weeks)} from now.`); home(); }} testID="sgl-relay" />}>
      <T v="title" header>{trip.name}</T>
      <Col g={6}><T>Starts</T><T v="head">{dated(draft.weeks, 5)}</T><Step wide what="weeks until it starts" value={away(draft.weeks)} onLess={() => setDraft({ ...draft, weeks: draft.weeks - 1 })} onMore={() => setDraft({ ...draft, weeks: draft.weeks + 1 })} lessOff={draft.weeks <= 1} moreOff={draft.weeks >= 26} /></Col>
      <Col g={6}><T>Longest outing before you go</T><T v="head">{long(draft.reach)}</T><Step wide what="longest outing before you go" value={long(draft.reach)} onLess={() => setDraft({ ...draft, reach: quarter(draft.reach - 0.5) })} onMore={() => setDraft({ ...draft, reach: quarter(draft.reach + 0.5) })} lessOff={draft.reach <= draft.from} moreOff={draft.reach >= draft.longest} /></Col>
      <Hair />
      <Btn kind="text" label="Put it aside for now" onPress={() => { set({ status: 'away' }, 'Put aside. No weeks are counted while it is.'); home(); }} testID="sgl-away" />
      <Btn kind="text" label="We’re not going after all" onPress={() => { set({ status: 'none', trip: null, past: [], now: null }, 'The weeks are gone. Your plan and your walks stay.'); home(); }} testID="sgl-off" />
    </Page>
  );
  if (view === 'log' && trip) return (
    <Page back={home} foot={worry ? null : <Btn label="Save it" disabled={!felt} onPress={() => { set({ now: hours, trip: felt === 'Too much' ? { ...trip, reach: Math.max(trip.from, quarter(trip.reach - 0.5)) } : trip }, felt === 'Too much' ? `Saved: ${long(hours)}. The steps after this are smaller.` : `Saved: ${long(hours)}.`); home(); }} testID="sgl-save" />}>
      {worry ? <SeeSomeone onHold={() => { set({ status: 'away' }, 'On hold.'); home(); }} onBack={() => { setWorry(false); setFelt(null); }} /> : <>
        <T v="title" header>How long was it?</T><T v="big">{long(hours)}</T><Step wide what="how long" value={long(hours)} onLess={() => setHours(quarter(hours - 0.25))} onMore={() => setHours(quarter(hours + 0.25))} lessOff={hours <= 0.25} />
        <T v="head">And how was it?</T><Chips>{['Comfortable', 'Hard work', 'Too much', 'Something hurt'].map((x) => <Chip key={x} label={x} on={felt === x} onPress={() => (x === 'Something hurt' ? setWorry(true) : setFelt(x))} testID={`sgl-felt-${x[0]}`} />)}</Chips>
      </>}
    </Page>
  );
  if (tab === 'plan') return <PlanTab onTab={setTab} extra={trip && s.status === 'on' ? <T c="mute">{`${kind.moves.map((m) => MOVES[m].name).join(' and ')} are in the week ${kind.so}.`}</T> : null} />;
  if (tab === 'workout') return <WorkoutTab onTab={setTab} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (tab === 'progress') return <ProgressTab onTab={setTab} />;
  if (s.status === 'none' || !trip) return (
    <Page tab="today" onTab={setTab}><DateLine /><Changed text={said} onUndo={undo} /><T v="title" header>Is something coming up?</T><T>A walking holiday, a move, a garden to clear. Give Form the date and it lays out the weeks before it, one at a time.</T><Btn label="Add a date" onPress={() => ask(null)} testID="sgl-start" /><TodaysWorkout onOpen={() => setTab('workout')} /></Page>
  );
  if (s.status === 'away') return (
    <Page tab="today" onTab={setTab}><DateLine /><Changed text={said} onUndo={undo} /><T v="title" header>{trip.name}</T><T c="mute">Put aside. When you take it up again, the weeks are laid out from that day.</T><Btn kind="quiet" label="Take it up again" onPress={() => { quiet(); setDraft({ ...trip }); set({ status: 'on', past: [], now: null }); setView('move'); }} testID="sgl-pick-up" /><TodaysWorkout onOpen={() => setTab('workout')} /></Page>
  );
  if (s.status === 'back') return (
    <Page tab="today" onTab={setTab} testID="sgl-v5-back"><T v="title" header>You’re back</T><T>{`${trip.name}. How was it, in a few words?`}</T>
      <Field value={words} onChange={setWords} label="How it was" placeholder="Day three was the long one." testID="sgl-back-words" />
      {worrying(words) ? <SeeSomeone onBack={() => setWords('')} /> : null}
      <T v="head">What stays?</T>
      <Chips>{[`${long(quarter(trip.reach / 2))} most Sundays`, 'Just the strength days', 'Nothing, a rest first'].map((x) => <Chip key={x} label={x} on={s.keep === x} onPress={() => set({ keep: x }, x.startsWith('Nothing') ? 'Nothing is planned for Sundays.' : `Kept: ${x.toLowerCase()}.`)} />)}</Chips>
      <Changed text={said} onUndo={undo} />
      <Btn label="Add another date" onPress={() => ask(null)} testID="sgl-next-one" />
    </Page>
  );

  const off = s.ask === 'this', when = off ? 'Next week' : 'This week', first = (t: Trip) => { const h = weeksOf(t, off)[0]; return h ? long(h) : 'is the trip'; }, again: Trip = { ...trip, reach: quarter(trip.reach - 0.5) }, onward: Trip = { ...trip, from: trip.from + 0.25 }, smaller: Trip = { ...trip, from: trip.from - 0.25, reach: quarter(trip.reach - 1) };
  const options = [
    { label: off ? 'Do it next week instead' : 'Do last week’s this week', note: `${when} ${first(again)}. The longest before you go becomes ${long(again.reach)}.`, trip: again },
    { label: 'Carry on from here', note: `${when} ${first(onward)}. The longest stays ${long(trip.reach)}.`, trip: onward }, { label: 'Make every step smaller', note: `${when} ${first(smaller)}. The longest becomes ${long(smaller.reach)}.`, trip: smaller }];
  return (
    <Page tab="today" onTab={setTab} testID="sgl-v5-today" g={16}>
      <Tap onPress={() => { quiet(); setDraft(trip); setView('move'); }} testID="sgl-trip" label={`${trip.name}, ${dated(trip.weeks, 5)}. Change it.`} g={4}>
        <T v="title">{trip.name}</T>
        <Row g={8}><T c="mute" flex>{`Saturday ${dated(trip.weeks, 5)}, ${away(trip.weeks)} from now`}</T><Pic name="pencil" c={look.accent} size={k.iconSmall} /></Row>
      </Tap>
      <Changed text={said} onUndo={undo} />
      {s.ask ? <Appear><Col g={6}><T v="head">{`${off ? 'Not this week, then.' : 'Last week didn’t happen.'} How should the rest go?`}</T>{options.map((o, i) => <Tap key={o.label} onPress={() => set({ trip: o.trip, ask: null, now: off ? 0 : s.now }, o.label === 'Carry on from here' ? 'Nothing to catch up on.' : 'Laid out again.')} testID={`sgl-option-${i}`} py={8}><T v="strong" c="accent">{o.label}</T><T v="small" c="mute">{o.note}</T></Tap>)}</Col></Appear> : <>
        <Sideways g={12} label="The weeks, one beside the other" start={s.past.length * (card * 0.62 + 12)}>
          {s.past.map((p) => <Col key={p.week} w={card * 0.62} minH={212} p={18} r={look.radius} bg={look.soft} between><T v="small" c="mute">{dated(p.week)}</T><T v="head" c={p.hours ? 'ink' : 'mute'}>{p.hours ? long(p.hours) : 'Didn’t happen'}</T><Pic name={p.hours ? 'check' : 'minus'} c={look.mute} size={k.iconSmall} /></Col>)}
          {plan.map((h, i) => { const now = i === 0, light = i === plan.length - 1 || (i % 4 === 3 && i < plan.length - 2); return (
            <Col key={i} w={card} minH={212} p={20} r={look.radius} bg={now ? look.tint : look.panel} border={now ? undefined : look.line} between g={10} testID={now ? 'sgl-this-week' : undefined}>
              <Row between><T v="small" c={now ? 'accent' : 'mute'}>{now ? 'This week' : dated(i)}</T><T v="small" c="mute">{i === plan.length - 1 ? 'last week before' : `${trip.weeks - i} to go`}</T></Row>
              <Col g={4}><T v="title">{now && s.now === 0 ? 'Not this week' : now && s.now ? `Done: ${long(s.now)}` : kind.week(long(h))}</T><T v="small" c="mute">{now && s.now === 0 ? 'It happens. The weeks after this fit round it.' : light ? 'An easier week, on purpose.' : `${capital(kind.moves.map((m) => MOVES[m].plain).join(' and '))}, ${kind.so}.`}</T></Col>
              {now ? (s.now === 0 ? <T v="small" c="mute"> </T> : s.now ? <T v="small">That was this week.</T> : <Row g={8} wrap><Chip bg={look.paper} label="Done it" onPress={() => { quiet(); setHours(h); setFelt(null); setView('log'); }} testID="sgl-did" /><Chip bg={look.paper} label="Not this week" onPress={() => { quiet(); set({ ask: 'this' }); }} testID="sgl-missed" /></Row>) : <T v="small" c="mute"> </T>}
            </Col>); })}
          <Col w={card * 0.8} minH={212} p={20} r={look.radius} bg={look.accent} between><T v="small" c="on">{`Saturday ${dated(trip.weeks, 5)}`}</T><T v="head" c="on">{trip.name}</T><T v="small" c="on">{`Longest day about ${long(trip.longest)}`}</T></Col>
        </Sideways>
        <Pair g={18}><Col flex g={2}><T v="small" c="mute">Your longest so far</T><T v="head">{best ? long(best) : 'None yet'}</T></Col><Col flex g={2}><T v="small" c="mute">Longest day there</T><T v="head">{`About ${long(trip.longest)}`}</T></Col></Pair>
        <T v="small" c="mute">Two lengths, both from you. A flat walk near home isn’t a coast path, so take this as a guide and not a promise.</T>
      </>}
      <TodaysWorkout plain onOpen={() => setTab('workout')} />
    </Page>
  );
}
