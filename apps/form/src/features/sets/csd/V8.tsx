// 8. Clinical: detail follows how well you know it. Each movement gets the help it needs: a new one comes with the picture, the
// steps and how hard; one you have done many times is one line. The count that decides it is always in view, you can set any
// movement by hand and put it back with one press, and when you have done one often enough Form asks before it shortens it.
// (Pattern: a navigation app that says little on the roads you drive every day.)
import { useState } from 'react';
import { Box, Btn, Care, Changed, Glyph, Link, Page, Phone, Rise, SetScreen, StartBtn, T, useApp, useUI, Weeks, type App } from './kit';
import { Fact, Heading, Person } from './parts';
import { factsOf, HELP, helpFor, kg, movesOf, piecesOf, SETS, stepsOf, timesOf, timesSaid, trendFor, WORKOUT, type Account, type Help, type PieceId, type StateName } from './model';

type Levels = readonly Help[];
/** What Form shows for each movement when nobody has said otherwise. Passing a count never changes this by itself. */
const startsAt = (account: Account): Levels => movesOf(account).map((_, i) => helpFor(timesOf(account, i)));
type Said = Readonly<{ at: number | 'top'; text: string; undo: Readonly<{ form: Levels; hand: Readonly<Record<number, Help>>; declined: readonly number[] }> }>;

function Steps({ move, s = 17 }: { move: number; s?: number }) {
  return <Box gap={7}>{stepsOf(move).map((x, i) => <Box key={x} row gap={9}><T s={s} w={7} c="accent">{`${i + 1}`}</T><T s={s} flex={1} lh={1.3}>{x}</T></Box>)}</Box>;
}

export default function V8({ state }: { state: StateName }) {
  const app = useApp(state, 'mixed'), { short, scale } = useUI(), w = app.workout, moves = movesOf(app.account), big = scale > 1.4;
  // Two of the sample's states open after the tenth Romanian deadlift, which is when Form asks.
  const [extra, setExtra] = useState(state === 'today' || state === 'progress' ? 1 : 0);
  const [form, setForm] = useState<Levels>(() => startsAt(app.account)), [hand, setHand] = useState<Readonly<Record<number, Help>>>({});
  const [open, setOpen] = useState<number | null>(null), [said, setSaid] = useState<Said | null>(null), [welcomed, setWelcomed] = useState(false), [declined, setDeclined] = useState<readonly number[]>([]);
  const times = (i: number) => timesOf(app.account, i) + (i === 1 ? extra : 0) + (w.logged.filter((x) => x.move === i).length === SETS ? 1 : 0);
  const helpOf = (i: number): Help => hand[i] ?? form[i], name = (i: number) => moves[i].name.replace(/^(?!Romanian)./, (c) => c.toLowerCase());
  const quiet = () => { setOpen(null); setSaid(null); };
  const live: App = {
    ...app, go: (t) => { quiet(); app.go(t); }, begin: () => { quiet(); app.begin(); }, log: () => { quiet(); app.log(); },
    jump: (a) => { quiet(); setWelcomed(false); setExtra(0); setForm(startsAt(a === 'usual' ? 'mixed' : a)); app.jump(a); },
  };
  const change = (at: Said['at'], text: string, next: { form?: Levels; hand?: Readonly<Record<number, Help>>; declined?: readonly number[] }) => { setSaid({ at, text, undo: { form, hand, declined } }); if (next.declined) setDeclined(next.declined); if (next.form) setForm(next.form); if (next.hand) setHand(next.hand); setOpen(null); };
  const undo = () => { if (said) { setForm(said.undo.form); setHand(said.undo.hand); setDeclined(said.undo.declined); } setSaid(null); };
  const without = (i: number) => { const next = { ...hand }; delete next[i]; return next; };
  const set = (i: number, to: Help) => {
    if (to === helpOf(i)) { setOpen(null); return; }
    change(i, `${HELP[to].name} for the ${name(i)}, on every screen. ${to > helpOf(i) ? `Adds ${HELP[to].adds}.` : 'Nothing is deleted.'}`, { hand: to === form[i] ? without(i) : { ...hand, [i]: to } });
  };
  const putBack = (i: number) => change(i, `The ${name(i)} is back to ${HELP[form[i]].name.toLowerCase()}.`, { hand: without(i) });

  /** Why a movement shows as much as it does. Tapping it opens the choice. */
  const why = (i: number) => (
    <Box onPress={() => { setSaid(null); setOpen(open === i ? null : i); }} id={`know-${moves[i].id}`} label={`${moves[i].name}. ${timesSaid(times(i))}. Shows ${HELP[helpOf(i)].name.toLowerCase()}. Change how much shows`} expanded={open === i} row gap={6} align="center" px={14} minH={44} r={16} bg={times(i) ? 'quiet' : 'wash'}>
      <T s={16} w={6} cap={1.3}>{timesSaid(times(i))}</T><Glyph n={open === i ? 'chevron-up' : 'chevron-down'} s={16} c="soft" />
    </Box>
  );
  const choice = (i: number) => (open !== i ? null : (
    <Rise key={`choice-${i}`}><Box id="choice" bg="wash" r={20} p={12} gap={8}>
      <T s={16} lh={1.32}>{i in hand ? `You chose this. Form would show ${HELP[form[i]].name.toLowerCase()}.` : `${times(i) ? `${timesSaid(times(i))} since ${factsOf(app.account).since}` : timesSaid(0)}, so Form shows ${HELP[helpOf(i)].name.toLowerCase()}. Pick another if you like.`}</T>
      <Box row={!big} bg="panel" r={18} p={3}>{([0, 1, 2] as const).map((n) => <Box key={n} flex={big ? undefined : 1} onPress={() => set(i, n)} id={`help-${n}`} role="radio" on={helpOf(i) === n} label={HELP[n].name} minH={46} r={15} align="center" just="center" bg={helpOf(i) === n ? 'accent' : undefined}><T s={16} w={6} c={helpOf(i) === n ? 'onAccent' : 'ink'} center>{HELP[n].name}</T></Box>)}</Box>
    </Box></Rise>
  ));
  /** What just changed, a choice still standing, or Form asking. Never more than one of them. */
  const news = (i: number) => {
    if (said?.at === i) return <Changed text={said.text} onUndo={undo} />;
    if (open === i) return null;
    if (i in hand) return <Box row wrap align="center" just="space-between" gap={4}><T c="soft">{`You chose ${HELP[hand[i]].name.toLowerCase()}.`}</T><Link onPress={() => putBack(i)} id="put-back" icon="undo-2">Put it back</Link></Box>;
    // Asked once, and never on the day someone comes back after a break.
    if (helpFor(times(i)) >= form[i] || declined.includes(i) || app.account === 'back') return null;
    const to = helpFor(times(i));
    return (
      <Box id="offer" bg="wash" r={20} p={14} gap={10}>
        <T s={17} w={6} lh={1.32}>{`You have now done this ${times(i)} times. Show it as ${HELP[to].name.toLowerCase()} from now on?`}</T>
        <Box row wrap gap={8}><Btn small onPress={() => change(i, `${HELP[to].name} for the ${name(i)}, on every screen. Nothing is deleted.`, { form: form.map((x, k) => (k === i ? to : x)) })} id="offer-yes">{HELP[to].name}</Btn><Btn small kind="line" onPress={() => change(i, 'Kept as it is. Form will not ask again.', { declined: [...declined, i] })} id="offer-no">Keep it as it is</Btn></Box>
      </Box>
    );
  };
  const piece = (id: PieceId, i: number) => piecesOf(app.account, 'set', i, w.logged).find((p) => p.id === id)!;
  const lastLine = (i: number) => (moves[i].last.length ? `Last time: ${moves[i].last.join(', ')} with ${kg(moves[i].lastKg)}.` : 'No last time yet. Today becomes it.');

  const onToday = (i: number) => {
    const m = moves[i], help = helpOf(i), full = help === 2;
    const head = <Box row={!big} align={big ? 'flex-start' : 'center'} just="space-between" gap={8}><Box flex={big ? undefined : 1}><T s={full ? 25 : 20} w={7} lh={1.2}>{m.name}</T><T s={18}>{`${SETS} × ${m.reps}, ${kg(m.kg)}`}</T></Box>{why(i)}</Box>;
    const body = help === 0 ? null : help === 1 ? <Box gap={2}><T>{`${m.cue} ${m.cue2}`}</T><T>{lastLine(i)}</T></Box> : (
      <Rise key="full"><Box gap={10}>
        <Box row={!big} align="center" gap={12}><Person move={m} h={132} w={big ? 200 : 138} /><Box flex={big ? undefined : 1}><Steps move={i} /></Box></Box>
        <T>{`${piece('effort', i).say} ${lastLine(i)}`}</T>
      </Box></Rise>
    );
    return <Box key={`${m.id}-${app.account}`} id={`move-${m.id}`} gap={10} bg={full ? 'panel' : undefined} up={full ? 'soft' : undefined} r={26} p={full ? 16 : 0}>{head}{choice(i)}{news(i)}{body}</Box>;
  };
  const onProgress = (i: number) => {
    const m = moves[i], help = helpOf(i), p = trendFor(app.account, i);
    return (
      <Box key={`${m.id}-${app.account}`} id={`move-${m.id}`} gap={8}>
        <Box row={!big} align={big ? 'flex-start' : 'center'} just="space-between" gap={8}><Box flex={big ? undefined : 1}><T s={20} w={7} lh={1.2}>{m.name}</T></Box>{why(i)}</Box>{choice(i)}{news(i)}
        {p.empty ? <T>{`Nothing to compare yet. After two workouts with it, your best set of ${m.reps} each week shows here.`}</T> : <Fact piece={p} s={help === 0 ? 24 : 32} />}
        {help > 0 && p.series ? <Weeks key={app.account} piece={p} account={app.account} h={help === 2 ? 104 : 80} /> : null}
        {help === 2 && !p.empty ? <T>{`Each dot is your heaviest set of ${m.reps} that week. A gap is a week with nothing logged. Tap a dot to read it.`}</T> : null}
      </Box>
    );
  };
  const at = w.move, now = helpOf(at), workouts = app.piecesFor('progress')[0], all = moves.map((_, i) => i);
  const top = said?.at === 'top' ? <Changed text={said.text} onUndo={undo} /> : app.account === 'back' && !welcomed && form.some((x) => x < 2) ? (
    <Box id="ask-back" bg="wash" r={22} p={16} gap={10}><T s={18} w={6}>Welcome back. It has been five weeks. Would you like a little more help with each movement?</T>
      <Box row wrap gap={8}><Btn small onPress={() => { setWelcomed(true); change('top', 'Each movement shows one step more.', { form: form.map((x) => Math.min(2, x + 1) as Help) }); }} id="more-help">A little more</Btn><Btn small kind="line" onPress={() => setWelcomed(true)} id="keep">Leave it as it was</Btn></Box></Box>
  ) : null;
  const intro = app.account === 'new' ? 'All three are new to you, so each comes with full help. It gets shorter only when you say so.' : state === 'start' && app.account === 'mixed' && !w.logged.length ? 'What you know well takes one line. What is new to you comes with full help.' : null;
  return (
    <Phone app={live} tabs={app.tab !== 'workout' || w.status !== 'on'}>
      {app.tab === 'today' ? (
        <Page id="today" gap={short ? 14 : 18} foot={<StartBtn app={live} />}>
          <Heading title={WORKOUT.name} sub={`${factsOf(app.account).weekday}, about ${WORKOUT.minutes} min`} s={31} />
          {intro ? <T>{intro}</T> : null}<Care account={app.account} />{top}{all.map(onToday)}
        </Page>
      ) : app.tab === 'workout' ? (
        <SetScreen app={live} corner={big ? undefined : why(at)} under={big ? <><Box row>{why(at)}</Box>{choice(at)}</> : choice(at)} cue={now === 0 ? app.move.cue : true}>
          {news(at)}
          {now === 0 ? <Box pt={short ? 0 : 22}><Fact piece={piece('last', at)} s={short || big ? 56 : piece('last', at).value.length > 8 ? 70 : 98} span={short ? 18 : 20} /></Box> : now === 1 ? (
            <Box gap={short ? 10 : 20} pt={short ? 0 : 10}><Fact piece={piece('last', at)} s={short ? 38 : 60} span={18} /><Fact piece={piece('effort', at)} s={short ? 28 : 36} span={18} /></Box>
          ) : (
            <Rise key={`full-${at}`}><Box gap={14}><Box align="center"><Person move={app.move} h={short ? 130 : 190} w={280} /></Box><Steps move={at} s={18} /><T>{`${piece('effort', at).say} ${piece('pace', at).say}`}</T><T>{lastLine(at)}</T></Box></Rise>
          )}
        </SetScreen>
      ) : (
        <Page id="progress" gap={24}>
          <Heading title={app.account === 'new' ? 'Your progress starts here' : 'Progress'} sub={app.account === 'new' ? undefined : `Last 8 full weeks, ${factsOf(app.account).range}`} s={31} />
          {workouts.empty ? null : <Fact piece={workouts} s={52} span={18} />}{all.map(onProgress)}
        </Page>
      )}
    </Phone>
  );
}
