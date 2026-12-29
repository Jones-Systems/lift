// 6. Refined: the long page on your planning day. The amount of detail belongs to a day, not to a person. Training days are
// one short page; the day you choose for planning gets the long one. (Pattern: a weekday paper and a weekend paper.)
import { useState } from 'react';
import { Box, Btn, Care, Changed, Link, Page, Phone, Rise, SetScreen, StartBtn, T, useApp, useUI, Weeks, type App } from './kit';
import { PlanList } from './parts';
import { clear } from './tokens';
import { factsOf, kg, movesOf, WORKOUT, type PieceId, type StateName } from './model';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
type Day = (typeof DAYS)[number];
const FULL: Record<Day, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const TRAINS: readonly Day[] = ['Tue', 'Thu', 'Sun'];
const said = (days: readonly Day[]) => { const xs = DAYS.filter((d) => days.includes(d)).map((d) => FULL[d]); return xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? 'no day'; };

/** The week in words. A filled day has the long page; the ring is the day you are reading. */
function Week({ long, at, today, onDay, id }: { long: readonly Day[]; at?: Day; today: Day; onDay: (d: Day) => void; id: string }) {
  return (
    <Box row just="space-between">
      {DAYS.map((d) => { const on = long.includes(d); return (
        <Box key={d} onPress={() => onDay(d)} id={`${id}-${d}`} on={on} label={`${FULL[d]}${d === today ? ', today' : ''}: ${on ? 'long page' : 'short page'}`} align="center" just="center" w={44} minH={52} r={22} bg={on ? 'accent' : undefined} line="all" lineW={2} lineInk={on ? 'accent' : d === at ? 'ink' : undefined} style={!on && d !== at ? { borderColor: clear } : undefined}>
          <T s={16} w={d === today ? 7 : 4} c={on ? 'onAccent' : 'ink'} cap={1.05}>{d}</T>
        </Box>); })}
    </Box>
  );
}
function LongToday({ app }: { app: App }) {
  const get = (id: PieceId) => app.piecesFor('today').find((p) => p.id === id)!, sq = app.piecesFor('progress').find((p) => p.id === 'workouts')!;
  return (
    <Box gap={22}>
      <Box gap={8}><T f="title" s={24} head>The workout</T><T>{`${get('plan').say} ${get('time').say}`}</T><PlanList account={app.account} s={17} gap={8} /></Box>
      <Box gap={6}><T f="title" s={24} head>How to take it</T><T>{`${get('feel').say} ${get('feel').more}`}</T></Box>
      <Box gap={6}><T f="title" s={24} head>{get('lastday').empty ? 'Last time' : 'Since last time'}</T><T>{get('lastday').say}</T>{get('lastday').empty ? null : <T>{`${get('why').say} ${get('why').more}`}</T>}</Box>
      {sq.series ? <Box gap={8}><T f="title" s={24} head>The last eight weeks</T><T>{sq.say}</T><Weeks key={app.account} piece={sq} account={app.account} h={96} /></Box> : null}
    </Box>
  );
}
function LongProgress({ app }: { app: App }) {
  const ps = app.piecesFor('progress');
  return <Box gap={26}>{ps.map((p) => <Box key={`${p.id}-${app.account}`} gap={8}><T f="title" s={24} head>{p.name}</T><T>{p.say}</T>{p.series ? <Weeks piece={p} account={app.account} h={88} /> : null}{p.id === 'hard' && !p.empty ? <T c="soft">{p.more}</T> : null}</Box>)}</Box>;
}

export default function V6({ state }: { state: StateName }) {
  const app = useApp(state), { short: small } = useUI(), today: Day = app.account === 'back' ? 'Sun' : 'Tue', fresh = state === 'start' || state === 'new';
  const [long, setLong] = useState<readonly Day[]>(fresh ? [] : ['Sun']), [draft, setDraft] = useState<readonly Day[] | null>(null), [pick, setPick] = useState<Day | null>(null), [early, setEarly] = useState(false), [missed, setMissed] = useState(!fresh);
  const [note, setNote] = useState<{ text: string; undo: readonly Day[] } | null>(null), [asked, setAsked] = useState(false), [see, setSee] = useState<Day>('Tue');
  const at = pick ?? today, setAt = (d: Day) => setPick(d === today ? null : d);
  const isLong = long.includes(today) || early, name = FULL[today], first = movesOf(app.account)[0];
  const go = (t: App['tab']) => { setNote(null); setPick(null); app.go(t); };
  const live: App = { ...app, go, jump: (a) => { setNote(null); setPick(null); setEarly(false); setAsked(false); setDraft(null); app.jump(a); } };
  const next = DAYS.find((d) => long.includes(d) && DAYS.indexOf(d) > DAYS.indexOf(today)) ?? DAYS.find((d) => long.includes(d));
  const save = (days: readonly Day[]) => { setNote({ text: days.length ? `The long page now comes on ${said(days)}.` : 'Every day is a short page now.', undo: long }); setLong(days); setDraft(null); setEarly(false); };

  if (draft) {
    const lens = draft.includes(see), d = (x: Day) => { setDraft(draft.includes(x) ? draft.filter((y) => y !== x) : [...draft, x]); setSee(x); };
    return (
      <Phone app={app} tabs={false}>
        <Page id="choose-days" gap={small ? 14 : 20} foot={<Box row gap={10}><Btn kind="quiet" onPress={() => setDraft(null)} id="days-cancel" flex={1}>Cancel</Btn><Btn onPress={() => save(draft)} id="days-keep" flex={1.6}>Keep</Btn></Box>}>
          <T f="title" s={small ? 28 : 34} head>When do you like to look closely?</T>
          <T>Those days get the long page. The rest get a short one.</T>
          <Week long={draft} at={see} today={today} onDay={d} id="pick" />
          <Rise key={`${see}-${lens}`}><Box bg="panel" r={24} p={20} gap={10} id="day-preview">
            <T c="soft">{`${FULL[see]} will look like this`}</T>
            {lens ? <><T f="title" s={24}>{`${FULL[see]}, the long page`}</T><T>{TRAINS.includes(see) ? 'The three movements with weights, how hard, last time, why this workout, and your last eight weeks.' : 'No workout. Last time, your last eight weeks, and what is coming next.'}</T><T>During a set: last time, effort, rest, pace and what goes on the bar.</T></>
              : <><T f="title" s={24}>{TRAINS.includes(see) ? `${first.name} first` : 'A day off'}</T><T>{TRAINS.includes(see) ? 'What to do next, and the button to start. During a set: the cue, and the same set last time.' : 'One line about when you train next.'}</T></>}
          </Box></Rise>
          <T c="soft">Whatever you choose, care notes and logged sets show every day, and the long page is always one tap away.</T>
        </Page>
      </Phone>
    );
  }
  const say = (id: PieceId) => app.piecesFor('set').find((x) => x.id === id)!.say, trend = app.piecesFor('set').find((x) => x.id === 'trend')!, was = app.move.last[app.workout.set];
  const other = at !== today && app.tab === 'today', longHere = other ? long.includes(at) : isLong;
  const head = <Week long={long} at={at} today={today} onDay={setAt} id="day" />;
  const change = <Link onPress={() => setDraft(long.length ? long : ['Sun'])} id="change-days" c="soft">{long.length ? 'Change your days' : 'Choose a day for the long page'}</Link>;
  const changed = note ? <Changed text={note.text} onUndo={() => { setLong(note.undo); setNote(null); }} /> : null;
  const notes = (
    <>
      {app.account === 'back' && !asked && long.length ? <Box id="ask-back" gap={10}><T f="serif" s={21}>Welcome back. Sunday is your long page, but five weeks have nothing logged. Would a short one be better today?</T><Box row gap={10}><Btn small kind="quiet" onPress={() => { setAsked(true); setNote({ text: 'Every day is a short page now. Your long page is one tap away.', undo: long }); setLong([]); }} id="back-short">Short, please</Btn><Btn small kind="quiet" onPress={() => setAsked(true)} id="back-long">Keep it long</Btn></Box></Box> : null}
      {app.account === 'usual' && missed && long.includes('Sun') && !isLong ? <Box id="missed" row wrap align="center" just="space-between" gap={4}><T>You did not open Sunday’s long page.</T><Box row gap={18}><Link onPress={() => { setMissed(false); setEarly(true); }} id="read-missed">Read it now</Link><Link onPress={() => setMissed(false)} id="skip-missed" c="soft">Skip it</Link></Box></Box> : null}
    </>
  );
  return (
    <Phone app={live} tabs={app.tab !== 'workout' || app.workout.status !== 'on'}>
      {app.tab === 'today' ? (
        <Page id="today" grow gap={small ? 14 : 20} foot={other ? <Btn kind="quiet" onPress={() => setAt(today)} id="to-today">{`Back to ${name}`}</Btn> : <StartBtn app={app} />}>
          {head}{changed}
          {other ? (
            <Rise key={at}><Box gap={14}><T c="soft">{`How ${FULL[at]} will read`}</T>{longHere ? <><T f="title" s={34} head>{TRAINS.includes(at) ? WORKOUT.name : `${FULL[at]}, no workout`}</T><LongToday app={app} /></> : <><T f="title" s={42} head>{TRAINS.includes(at) ? `${first.name} first` : 'A day off'}</T><T s={20}>{TRAINS.includes(at) ? 'A short page: what to do next, and nothing to study.' : `Your next workout is ${at === 'Mon' ? 'Tuesday' : at === 'Wed' ? 'Thursday' : 'Sunday'}.`}</T></>}</Box></Rise>
          ) : longHere ? (
            <Rise key="long"><Box gap={16}><T f="title" s={36} head>{WORKOUT.name}</T>{notes}<LongToday app={app} />{early ? <Link onPress={() => setEarly(false)} id="shorter" c="soft">Back to the short page</Link> : null}</Box></Rise>
          ) : (
            <><Box flex={1} just="center" gap={14}><T f="title" s={small ? 40 : 50} head>{`${first.name} first`}</T><T s={21}>{`Three sets of ${first.reps} with ${first.kg} kg. About ${WORKOUT.minutes} minutes in all.`}</T><Link onPress={() => setEarly(true)} id="long-now">Read the long page now</Link></Box>{notes}</>
          )}
          {other ? null : change}<Care account={app.account} />
        </Page>
      ) : app.tab === 'workout' ? (
        <SetScreen app={live}>
          {isLong ? <Box gap={14}><T>{`${say('last')} ${say('effort')}`}</T><T>{`${say('plates')} ${say('pace')} ${say('rest')}`}</T><Box gap={6}><T>{say('trend')}</T>{trend.series ? <Weeks key={app.workout.move} piece={trend} account={app.account} h={84} /> : null}</Box>{early ? <Link onPress={() => setEarly(false)} id="shorter" c="soft">Back to short</Link> : null}</Box>
            : (
              <Box gap={small ? 4 : 14} pt={small ? 0 : 14}>
                <Box id="same-set"><T s={19} c="soft">{was ? `Set ${app.workout.set + 1} on ${factsOf(app.account).lastShort}` : 'This set'}</T><T f="title" s={small ? 62 : 92} lh={1.04}>{`${was ?? app.workout.reps} reps`}</T><T s={small ? 20 : 23}>{was ? `with ${kg(app.move.lastKg)}` : `with ${kg(app.workout.kg)}. There is no last time yet.`}</T></Box>
                <Link onPress={() => setEarly(true)} id="long-now">{`Show more for the rest of ${name}`}</Link>
              </Box>
            )}
        </SetScreen>
      ) : (
        <Page id="progress" grow gap={20}>
          {isLong ? <><T f="title" s={34} head>Your last eight weeks</T><LongProgress app={app} />{early ? <Link onPress={() => setEarly(false)} id="shorter" c="soft">Back to short</Link> : null}</>
            : <Box flex={1} just="center" gap={16}><T f="title" s={small ? 34 : 40} head>{app.piecesFor('progress')[0].say}</T>{app.account === 'new' ? null : <T s={20}>{factsOf(app.account).missed}</T>}<T c="soft">{next ? `The long page comes on ${FULL[next]}.` : 'You have no day set for the long page.'}</T><Link onPress={() => setEarly(true)} id="long-now">Read it now</Link></Box>}
        </Page>
      )}
    </Phone>
  );
}
