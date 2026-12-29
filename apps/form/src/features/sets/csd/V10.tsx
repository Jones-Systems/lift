// 10. Clinical: borrow the full picture. Every screen is short. Full picture opens everything for one look and then goes back
// by itself, because you said when it should: after this look, this set or this workout, or never.
// (Pattern: "allow once" and "while using the app".)
import { useEffect, useRef, useState } from 'react';
import { Box, Btn, Care, Glyph, Link, Page, Phone, Rise, SetScreen, StartBtn, T, useApp, useUI, Weeks, type App } from './kit';
import { Credit, Fact, Person, PlanList } from './parts';
import { factsOf, kg, loanEnds, movesOf, WORKOUT, type Loan, type Piece, type PieceId, type StateName } from './model';

const SPAN: Record<Loan, string> = { look: 'for this look', set: 'until you log this set', workout: 'until this workout ends', stay: 'until you change it' };
const CHOICE: Record<Loan, string> = { look: 'Just this look', set: 'This set', workout: 'This workout', stay: 'Until I change it' };
const ENDED: Record<Loan, string> = { look: 'Short again, as you left the last screen.', set: 'Set logged, so this is short again.', workout: 'The workout is finished, so this is short again.', stay: '' };

function Full({ app }: { app: App }) {
  const screen = app.screen, get = (id: PieceId): Piece => app.piecesFor(screen).find((p) => p.id === id)!;
  const two = (a: PieceId, b: PieceId, s = 25) => <Box row gap={18}><Box flex={1}><Fact piece={get(a)} s={s} /></Box><Box flex={1}><Fact piece={get(b)} s={s} /></Box></Box>;
  const chart = (id: PieceId, h: number, s = 30) => <Box gap={6}><Fact piece={get(id)} s={s} />{get(id).series ? <Weeks key={`${id}-${app.account}-${app.workout.move}`} piece={get(id)} account={app.account} h={h} /> : null}</Box>;
  if (screen === 'today') return <Box gap={18}><PlanList account={app.account} s={18} gap={7} />{two('feel', 'time')}{two('lastday', 'week')}<Fact piece={get('why')} s={25} /></Box>;
  if (screen === 'set') return <Box gap={18}>{two('last', 'effort', 23)}{two('rest', 'pace', 23)}{two('plates', 'total', 23)}{chart('trend', 84, 23)}</Box>;
  return <Box gap={22}>{chart('workouts', 96, 40)}{chart('lift', 90)}{two('sets', 'hours')}{chart('hard', 76)}<T>{get('days').say}</T>{get('hard').empty ? null : <T c="soft">{get('hard').more}</T>}</Box>;
}

export default function V10({ state }: { state: StateName }) {
  const app = useApp(state), { short, scale } = useUI(), screen = app.screen, first = movesOf(app.account)[0], big = scale > 1.4;
  const [loan, setLoan] = useState<Loan | null>(state === 'back' ? 'stay' : null), [choosing, setChoosing] = useState(false), [ended, setEnded] = useState<Loan | null>(null), [used, setUsed] = useState(state !== 'start' && state !== 'new'), [asked, setAsked] = useState(false);
  const inSet = screen === 'set' && app.workout.status === 'on', options: readonly Loan[] = app.workout.status === 'on' ? (inSet ? ['look', 'set', 'workout', 'stay'] : ['look', 'workout', 'stay']) : ['look', 'stay'];
  const give = (event: Parameters<typeof loanEnds>[1]) => { setEnded(null); setChoosing(false); if (loan && loanEnds(loan, event)) { setEnded(loan); setLoan(null); } };
  const go = (t: App['tab']) => { if (t !== app.tab) give('leave-screen'); app.go(t); };
  const live: App = { ...app, go, jump: (a) => { setLoan(loan === 'stay' ? loan : null); setEnded(null); setChoosing(false); setAsked(false); app.jump(a); } };
  const ticks = useRef(app.ticks), status = useRef(app.workout.status);
  useEffect(() => { if (app.ticks !== ticks.current) { ticks.current = app.ticks; give('log-set'); } if (status.current !== app.workout.status) { if (app.workout.status === 'done') give('finish-workout'); status.current = app.workout.status; } });
  const borrow = (l: Loan = inSet ? 'set' : 'look') => { setUsed(true); setEnded(null); setLoan(l); setChoosing(false); };

  const bar = loan ? (
    <Rise key="loan"><Box id="loan" bg="wash" r={20} pl={14} pr={6} py={4} gap={4}>
      <Box row wrap align="center" just="space-between" gap={2}><Box row gap={9} align="center" minH={44} flex={1} minW={190}><Glyph n={loan === 'stay' ? 'eye' : 'clock-3'} s={19} c="accent" /><T s={16} w={6} flex={1} lh={1.25}>{`Full picture ${SPAN[loan]}`}</T></Box>
        <Box row><Link pad={8} onPress={() => setChoosing(!choosing)} id="longer">{choosing ? 'Close' : 'Change'}</Link><Link pad={8} onPress={() => { setLoan(null); setChoosing(false); }} id="hand-back">Short</Link></Box></Box>
      {choosing ? <Box row wrap gap={8} pb={8}>{options.map((l) => <Box key={l} onPress={() => borrow(l)} id={`loan-${l}`} role="radio" on={l === loan} label={CHOICE[l]} minH={46} px={15} r={16} just="center" bg={l === loan ? 'accent' : 'panel'}><T s={16} w={6} c={l === loan ? 'onAccent' : 'ink'}>{CHOICE[l]}</T></Box>)}</Box> : null}
    </Box></Rise>
  ) : ended ? (
    <Rise key="ended"><Box id="ended" row wrap align="center" just="space-between" bg="quiet" r={20} pl={14} pr={6} py={2}><Box flex={1} minW={170} py={8}><T s={16} lh={1.3}>{ENDED[ended]}</T></Box><Link pad={8} onPress={() => borrow(ended)} id="again" icon="undo-2">Bring it back</Link></Box></Rise>
  ) : null;
  const button = loan ? null : <Box onPress={() => borrow()} id="borrow" label={`Full picture, ${SPAN[inSet ? 'set' : 'look']}`} row gap={8} align="center" px={14} minH={44} r={16} bg="quiet"><Glyph n="eye" s={19} /><T s={16} w={6} cap={1.3}>Full picture</T></Box>;
  const hint = !used ? <T s={16} c="soft">Full picture opens everything for one look, then this goes back to short.</T> : null;
  const back = app.account === 'back' && !asked && loan === 'stay' ? <Box id="ask-back" bg="wash" r={22} p={16} gap={10}><T s={18} w={6}>Welcome back. The full picture has been on since 24 November. Still want it every time?</T><Box row wrap gap={8}><Btn small onPress={() => setAsked(true)} id="keep">Yes, keep it</Btn><Btn small kind="line" onPress={() => { setAsked(true); setLoan(null); setEnded(null); }} id="go-short">Go back to short</Btn></Box></Box> : null;
  const p = app.piecesFor('progress');
  const Head = (title: string, sub: string, s: number) => <Box row align="flex-start" just="space-between" gap={8}><Box flex={1}><T f="title" s={s} head>{title}</T><T s={16} c="soft">{sub}</T></Box></Box>;
  return (
    <Phone app={live} tabs={app.tab !== 'workout' || app.workout.status !== 'on'}>
      {app.tab === 'today' ? (
        <Page id="today" grow gap={16} foot={<StartBtn app={app} />}>
          {loan ? <>{back ?? bar}{Head(WORKOUT.name, `${factsOf(app.account).weekday}, about ${WORKOUT.minutes} min`, 30)}<Rise key="full"><Full app={app} /></Rise></> : (
            <><Box row just="space-between" align="center"><T c="soft" flex={1}>{`${factsOf(app.account).weekday}, about ${WORKOUT.minutes} min`}</T>{button}</Box>{bar}{hint}
              <Box flex={1} just="center" gap={6}><T s={20} c="soft">{WORKOUT.name} starts with</T><T s={short ? 38 : 46} f="title" head>{first.name}</T>
                <Box row={!big} align={big ? undefined : 'center'} gap={6}><Box gap={18} pt={8}><Box><T s={44} w={7} lh={1.05}>{`3 × ${first.reps}`}</T><T c="soft">sets and reps</T></Box><Box><T s={44} w={7} lh={1.05}>{kg(first.kg)}</T><T c="soft">to start with</T></Box></Box><Box flex={big ? undefined : 1} align={big ? 'center' : 'flex-end'}><Person move={first} h={short ? 170 : 250} w={short ? 190 : 230} /></Box></Box></Box></>
          )}
          <Care account={app.account} />{loan ? null : <Credit />}
        </Page>
      ) : app.tab === 'workout' ? <SetScreen app={live} corner={button} under={bar}>{loan ? <Rise key="full"><Full app={app} /></Rise> : <>{hint}<Box align="center"><Person move={app.move} h={short ? 130 : 230} w={300} /></Box></>}</SetScreen> : (
        <Page id="progress" grow gap={18}>
          {loan ? <>{bar}{Head('Progress', app.account === 'new' ? 'Nothing logged yet' : `Last 8 full weeks, ${factsOf(app.account).range}`, 28)}<Rise key="full"><Full app={app} /></Rise></> : (
            <><Box row just="space-between" align="center"><T c="soft" flex={1}>Progress</T>{button}</Box>{bar}{hint}
              <Box flex={1} just="center" gap={8}>{p[0].empty ? <T f="title" s={34} head>{p[0].say}</T> : <><T f="title" s={short ? 84 : 112} lh={0.98} head>{p[0].value}</T><T s={21}>{p[0].span}</T><T c="soft">{factsOf(app.account).missed}</T></>}</Box></>
          )}
        </Page>
      )}
    </Phone>
  );
}
