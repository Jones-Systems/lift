// 9. Clinical: more while you rest. Nearly half of a workout is rest, and that is when there is time to read. You choose the
// moments when Form shows more: before you start, while you rest, when you look back. While you lift it is always short.
// (Pattern: the numbers a match broadcast shows between points, never during one.)
import { useEffect, useRef, useState } from 'react';
import { Box, Btn, Care, Changed, IconBtn, Link, Page, Phone, Reveal, Rise, SetScreen, StartBtn, T, Toggle, useApp, useUI, Weeks, type App } from './kit';
import { Fact, Heading, Person, PlanList } from './parts';
import { factsOf, kg, movesOf, piecesOf, SETS, WORKOUT, type PieceId, type StateName } from './model';

type Moment = 'before' | 'rest' | 'after';
type When = Readonly<Record<Moment, boolean>>;
const SHORT: When = { before: false, rest: false, after: false };
const MOMENTS: readonly { id: Moment; name: string; adds: string }[] = [
  { id: 'before', name: 'Before you start', adds: 'The three movements, how hard, last time and why.' },
  { id: 'rest', name: 'While you rest', adds: 'That set beside last time, your last eight weeks, and what is next.' },
  { id: 'after', name: 'When you look back', adds: 'Your weights, sets, effort and time over eight weeks.' },
];
const said = (w: When): string => {
  const xs = MOMENTS.filter((m) => w[m.id]).map((m) => m.name.toLowerCase());
  return xs.length ? `More ${xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]}.` : 'Short all the way through. Nothing is deleted.';
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** The workout in time: tall stretches are moments you could read in, low ones are sets. A dark stretch is where Form shows more. */
function Band({ when, onPress }: { when: When; onPress?: () => void }) {
  const lit = (m: Moment) => (when[m] ? 'accent' : 'mark'), sets = SETS * 3;
  return (
    <Box id="band" onPress={onPress} label={`Today is about 35 minutes: 5 to warm up, 14 lifting and 16 resting. ${said(when)}${onPress ? ' Change when.' : ''}`} gap={8}>
      <Box row align="center" gap={3} h={40} hide>
        <Box flex={5} h={40} r={10} bg={lit('before')} />
        {Array.from({ length: sets }, (_, i) => [<Box key={`s${i}`} flex={1.55} h={8} r={4} bg="line" />, i < sets - 1 ? <Box key={`r${i}`} flex={2} h={40} r={7} bg={lit('rest')} /> : null])}
        <Box flex={5} h={40} r={10} bg={lit('after')} />
      </Box>
      <Box row just="space-between" hide><T s={16} c="soft" cap={1.15}>Before</T><T s={16} c="soft" cap={1.15}>Rests, 16 of 35 min</T><T s={16} c="soft" cap={1.15}>After</T></Box>
    </Box>
  );
}

/** What a rest shows: the set just done beside the same set last time, the weeks behind it, then what goes on the bar next. */
function RestRead({ app }: { app: App }) {
  const w = app.workout, done = w.logged[w.logged.length - 1], at = done?.move ?? w.move, m = movesOf(app.account)[at], was = done ? m.last[done.set] : undefined;
  const get = (id: PieceId, move = at) => piecesOf(app.account, 'set', move, w.logged).find((p) => p.id === id)!, trend = get('trend');
  return (
    <Box gap={18}>
      {done ? (
        <Box row gap={18}>
          <Box flex={1}><T s={34} w={7}>{`${done.reps} reps`}</T><T s={16} c="soft">{`${m.name.toLowerCase()}, just now, with ${kg(done.kg)}`}</T></Box>
          <Box flex={1}>{was ? <><T s={34} w={7} c="soft">{`${was} reps`}</T><T s={16} c="soft">{`set ${done.set + 1} on ${factsOf(app.account).lastDate}, with ${kg(m.lastKg)}`}</T></> : <T s={16} c="soft">No last time to compare with yet. Next time, this set will be here.</T>}</Box>
        </Box>
      ) : <Fact piece={get('last')} s={30} />}
      <Box gap={6}><Fact piece={trend} s={24} />{trend.series ? <Weeks key={`${at}-${app.account}`} piece={trend} account={app.account} h={84} /> : null}</Box>
      <Box gap={2}><T s={18} w={6}>{`Next: ${app.move.name.toLowerCase()}, set ${w.set + 1}`}</T><T>{`${get('plates', w.move).say} ${get('effort').say}`}</T></Box>
    </Box>
  );
}
function BeforeRead({ app }: { app: App }) {
  const get = (id: PieceId) => app.piecesFor('today').find((p) => p.id === id)!;
  return (
    <Box gap={20}>
      <PlanList account={app.account} s={18} gap={8} />
      <Box row gap={18}><Box flex={1}><Fact piece={get('feel')} s={26} /></Box><Box flex={1}><Fact piece={get('lastday')} s={26} /></Box></Box>
      <T>{`${get('why').say} ${get('why').more}`}</T>
    </Box>
  );
}
function AfterRead({ app }: { app: App }) {
  const get = (id: PieceId) => app.piecesFor('progress').find((p) => p.id === id)!;
  const chart = (id: PieceId) => <Box gap={6}><Fact piece={get(id)} s={28} />{get(id).series ? <Weeks key={`${id}-${app.account}`} piece={get(id)} account={app.account} h={88} /> : null}</Box>;
  return <Box gap={24}>{chart('lift')}<Box row gap={18}><Box flex={1}><Fact piece={get('sets')} s={26} /></Box><Box flex={1}><Fact piece={get('hours')} s={26} /></Box></Box>{chart('hard')}{get('hard').empty ? null : <T c="soft">{get('hard').more}</T>}</Box>;
}
/** The part of a moment worth seeing before you keep it, with this person's own numbers. */
function Taste({ id, app }: { id: Moment; app: App }) {
  const p = (x: PieceId, s: 'set' | 'progress') => app.piecesFor(s).find((q) => q.id === x)!;
  if (id === 'before') return <PlanList account={app.account} s={17} gap={5} />;
  const piece = id === 'rest' ? p('trend', 'set') : p('lift', 'progress');
  return <Box gap={6}>{id === 'rest' ? <Fact piece={p('last', 'set')} s={24} /> : null}<Fact piece={piece} s={24} />{piece.series ? <Weeks piece={piece} account={app.account} h={68} /> : null}</Box>;
}

export default function V9({ state }: { state: StateName }) {
  const app = useApp(state), { calm, short } = useUI(), fresh = state === 'start' || state === 'new', w = app.workout;
  const [when, setWhen] = useState<When>(fresh ? SHORT : state === 'back' ? { before: true, rest: true, after: true } : { before: false, rest: true, after: true });
  const [draft, setDraft] = useState<When | null>(null), [see, setSee] = useState<Moment | null>(null), [peek, setPeek] = useState(false), [note, setNote] = useState<{ text: string; undo: When } | null>(null);
  const [left, setLeft] = useState<number | null>(state === 'set' ? 84 : null), [asked, setAsked] = useState(!fresh), [welcomed, setWelcomed] = useState(false);
  const clear = () => { setPeek(false); setNote(null); };
  const live: App = {
    ...app, go: (t) => { clear(); app.go(t); }, begin: () => { clear(); setLeft(null); app.begin(); }, undoLog: () => { setLeft(null); app.undoLog(); }, finish: () => { setLeft(null); app.finish(); },
    jump: (a) => { clear(); setLeft(null); setWelcomed(false); app.jump(a); },
  };
  // Logging a set starts the rest. The clock only counts: when it runs out, nothing changes until you say you are ready.
  const ticks = useRef(app.ticks);
  useEffect(() => {
    if (app.ticks === ticks.current) return;
    ticks.current = app.ticks; setPeek(false); setNote(null);
    const last = w.logged[w.logged.length - 1];
    setLeft(w.status === 'on' && last ? movesOf(app.account)[last.move].restMin * 60 : null);
  }, [app.ticks, app.account, w]);
  const running = left !== null && left > 0, step = calm ? 15 : 1;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setLeft((x) => (x === null ? null : Math.max(0, x - step))), step * 1000);
    return () => clearInterval(timer);
  }, [running, step]);
  const keep = (next: When) => { setNote({ text: said(next), undo: when }); setWhen(next); setAsked(true); setPeek(false); };
  const choose = () => { setDraft(when); setSee(null); setNote(null); };

  if (draft) return (
    <Phone app={app} tabs={false}>
      <Page id="choose-when" gap={short ? 12 : 16} foot={<Box row gap={10}><Btn kind="quiet" flex={1} onPress={() => setDraft(null)} id="when-cancel">Cancel</Btn><Btn flex={1.7} onPress={() => { keep(draft); setDraft(null); }} id="when-keep">Keep</Btn></Box>}>
        <T f="title" s={short ? 26 : 31} head>When should Form show you more?</T>
        <Band when={draft} />
        {MOMENTS.map((m) => { const on = draft[m.id], flip = () => { setDraft({ ...draft, [m.id]: !on }); setSee(on ? null : m.id); }; return (
          <Box key={m.id} gap={10}>
            <Box row align="center" gap={14} minH={52}>
              <Box flex={1} onPress={flip} label={m.name} gap={1}><T s={19} w={6}>{m.name}</T><T s={16} c="soft" lh={1.32}>{on ? m.adds : 'Short.'}</T></Box>
              <Toggle id={`when-${m.id}`} label={`Show more ${m.name.toLowerCase()}`} on={on} onFlip={flip} />
            </Box>
            {on && see === m.id ? <Reveal><Rise><Box bg="panel" r={22} p={16} up="soft" id="taste"><Taste id={m.id} app={app} /></Box></Rise></Reveal> : null}
          </Box>); })}
        <Box gap={1}><T s={19} w={6}>While you lift</T><T s={16} c="soft">Always short: the cue, the reps and the weight.</T></Box>
      </Page>
    </Phone>
  );

  const corner = <IconBtn n="clock-3" onPress={choose} id="when" label="When Form shows more" bg="quiet" />;
  const changed = note ? <Changed text={note.text} onUndo={() => { setWhen(note.undo); setNote(null); }} /> : null;
  const now = <Link onPress={() => setPeek(true)} id="peek">Show more now</Link>, back = <Link onPress={() => setPeek(false)} id="unpeek" c="soft">Back to short</Link>;
  const first = movesOf(app.account)[0], workouts = app.piecesFor('progress')[0];
  const wide = when.before || when.after;
  const welcome = app.account === 'back' && !welcomed && (when.before || when.rest || when.after) ? (
    <Box id="ask-back" bg="wash" r={22} p={16} gap={10}>
      <T s={18} w={6}>{wide ? 'Welcome back. Form still shows more at the moments you chose in November. Would you like it only while you rest?' : 'Welcome back. Form still shows more while you rest, as you chose in November. Does that still suit you?'}</T>
      <Box row wrap gap={8}>{wide ? <Btn small onPress={() => { setWelcomed(true); keep({ before: false, rest: true, after: false }); }} id="only-rest">Only while I rest</Btn> : null}<Btn small kind={wide ? 'line' : 'main'} onPress={() => setWelcomed(true)} id="keep">Keep it</Btn>{wide ? null : <Btn small kind="line" onPress={() => { setWelcomed(true); keep(SHORT); }} id="all-short">Short for now</Btn>}</Box>
    </Box>
  ) : null;
  const resting = left !== null && w.status === 'on', reading = (resting && when.rest) || peek;
  const strip = resting ? (
    <Box id="resting" bg="wash" r={20} pl={16} pr={8} py={8} row align="center" gap={12}>
      <T s={32} w={7} cap={1.1}>{clock(left)}</T><T s={16} flex={1} lh={1.25}>{left > 0 ? 'left to rest' : 'Rested. Longer is fine.'}</T>
      <Btn small kind="line" onPress={() => { setLeft(null); clear(); }} id="ready" label={`Ready for set ${w.set + 1}`}>Ready</Btn>
    </Box>
  ) : null;
  const ask = resting && !when.rest && !asked ? (
    <Rise><Box id="ask-rest" bg="panel" up="soft" r={22} p={16} gap={10}>
      <T s={18} w={6}>{app.account === 'new' ? 'You have about two minutes. Form can show the set you just did, and what goes on the bar next.' : 'You have about two minutes. Form can show the set you just did beside last time, and your last eight weeks.'}</T>
      <Box row wrap gap={8}><Btn small onPress={() => keep({ ...when, rest: true })} id="rest-more">Show it while I rest</Btn><Btn small kind="line" onPress={() => setAsked(true)} id="rest-quiet">Keep rests short</Btn></Box>
    </Box></Rise>
  ) : null;
  return (
    <Phone app={live} tabs={app.tab !== 'workout' || w.status !== 'on'}>
      {app.tab === 'today' ? (
        <Page id="today" gap={20} foot={<StartBtn app={live} />}>
          {welcome}<Heading title={WORKOUT.name} sub={`${factsOf(app.account).weekday}, about ${WORKOUT.minutes} min`} right={corner} s={31} />{changed}
          {when.before || peek ? <Rise key="long"><BeforeRead app={app} /></Rise>
            : <Box gap={2}><T c="soft">First</T><T s={44} w={7} lh={1.05}>{first.name}</T><T s={21}>{`${SETS} sets of ${first.reps} with ${kg(first.kg)}`}</T></Box>}
          <Band when={when} onPress={choose} />
          {asked ? null : <T>You rest for 16 of these 35 minutes. Form can show you more then, and stay short while you lift.</T>}
          <Box row wrap gap={22}>{asked ? null : <Link onPress={choose} id="choose-when-link">Choose when</Link>}{when.before ? null : peek ? back : now}</Box>
          <Care account={app.account} />
        </Page>
      ) : app.tab === 'workout' ? (
        <SetScreen app={live} corner={corner} under={strip} cue={!reading}>
          {changed}{ask}
          {reading ? <Rise key={`read-${w.logged.length}`}><RestRead app={app} /></Rise> : null}
          {peek && !(resting && when.rest) ? back : null}
          {!reading && !ask ? <><Box align="center"><Person move={app.move} h={short ? 120 : 220} w={300} /></Box><Box row wrap align="center" just="space-between" gap={4}><T c="soft">{resting ? 'Short while you rest.' : when.rest ? 'More comes when you rest.' : 'Short while you lift.'}</T>{now}</Box></> : null}
        </SetScreen>
      ) : (
        <Page id="progress" gap={22}>
          <Heading title={app.account === 'new' ? 'Your progress starts here' : 'Looking back'} sub={app.account === 'new' ? undefined : `Last 8 full weeks, ${factsOf(app.account).range}`} right={corner} s={31} />{changed}
          <Box gap={8}><Fact piece={workouts} s={48} />{workouts.series ? <Weeks key={app.account} piece={workouts} account={app.account} h={110} /> : null}</Box>
          {when.after || peek ? <Rise key="long"><AfterRead app={app} /></Rise> : null}
          {when.after ? null : peek ? back : now}
        </Page>
      )}
    </Phone>
  );
}
