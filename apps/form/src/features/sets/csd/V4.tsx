// 4. Standard: Form asks after three looks. Everything starts folded behind its name. Form counts what you open, and when you
// have opened the same thing before three workouts it asks, once, whether to leave it open. It never changes anything by
// itself. It also offers the reverse: to fold away what you stopped reading. (Pattern: "always allow?" in a phone.)
import { useRef, useState, type ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { Box, Btn, Care, Changed, Glyph, IconBtn, Link, Page, Phone, Reveal, Rise, SetScreen, StartBtn, T, Toggle, useApp, useUI, type App } from './kit';
import { Credit, Deeper, Heading, PlanList } from './parts';
import { ASK_AFTER, factsOf, nameOf, ORDER, SCREEN_NAME, SCREENS, screenOf, shouldAsk, WORKOUT, type Habit, type PieceId, type Screen, type StateName } from './model';

type Habits = Partial<Record<PieceId, Habit>>;
const LOOKED: Habits = { lastday: { opened: 2, answer: 'none' }, last: { opened: 2, answer: 'none' }, workouts: { opened: 2, answer: 'none' }, rest: { opened: 1, answer: 'none' } };
const LATER: Habits = { lastday: { opened: 5, answer: 'leave' }, effort: { opened: 4, answer: 'leave' }, workouts: { opened: 6, answer: 'leave' } };
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/** What is folded, on one line that goes sideways. The arrow moves it on, for anyone who cannot swipe. */
function Folded({ children }: { children: ReactNode }) {
  const { look } = useUI(), ref = useRef<ScrollView>(null), at = useRef({ x: 0, room: 0, full: 0 });
  const on = () => { const a = at.current, end = a.full - a.room, next = a.x >= end - 4 ? 0 : Math.min(end, a.x + a.room * 0.7); a.x = next; ref.current?.scrollTo({ x: next, animated: true }); };
  return (
    <Box row align="center" gap={6}>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={{ marginLeft: -look.gutter }} contentContainerStyle={{ paddingLeft: look.gutter, gap: look.gutter / 3 }} scrollEventThrottle={32}
        onScroll={(e) => { at.current.x = e.nativeEvent.contentOffset.x; }} onLayout={(e) => { at.current.room = e.nativeEvent.layout.width; }} onContentSizeChange={(width) => { at.current.full = width; }}>{children}</ScrollView>
      <IconBtn n="chevron-right" onPress={on} id="more-names" label="See the other names" size={44} />
    </Box>
  );
}

export default function V4({ state }: { state: StateName }) {
  const app = useApp(state), screen = app.screen;
  const [habits, setHabits] = useState<Habits>(state === 'back' ? LATER : state === 'new' ? {} : state === 'today' ? { ...LOOKED, lastday: { opened: 3, answer: 'leave' } } : LOOKED);
  const [open, setOpen] = useState<PieceId | null>(null), [counted, setCounted] = useState<readonly PieceId[]>([]), [asking, setAsking] = useState(true), [page, setPage] = useState(false), [stale, setStale] = useState(true);
  const [said, setSaid] = useState<{ text: string; undo: Habits; at: PieceId | 'top' } | null>(null);
  const change = (next: Habits, text: string, at: PieceId | 'top') => { setSaid({ text, undo: habits, at }); setHabits(next); };
  const answer = (id: PieceId, a: Habit['answer'], text: string) => { change({ ...habits, [id]: { opened: habits[id]?.opened ?? 0, answer: a } }, text, id); setOpen(null); };
  const undo = () => { if (said) { setHabits(said.undo); if (said.at !== 'top') setOpen(said.at); } setSaid(null); };
  const tap = (id: PieceId) => {
    setSaid(null); setOpen(open === id ? null : id);
    if (open !== id && !counted.includes(id)) { setCounted([...counted, id]); setHabits({ ...habits, [id]: { answer: habits[id]?.answer ?? 'none', opened: (habits[id]?.opened ?? 0) + 1 } }); }
  };
  const left = (s: Screen) => ORDER[s].filter((id) => habits[id]?.answer === 'leave' || (id === 'plan' && s === 'today')), folded = (s: Screen) => ORDER[s].filter((id) => !left(s).includes(id));
  const piece = (id: PieceId) => app.piecesFor(screenOf(id)).find((p) => p.id === id)!;
  const go = (t: App['tab']) => { setOpen(null); setSaid(null); setPage(false); app.go(t); };

  const kept = (id: PieceId) => (
    <Box gap={4}>
      {id === 'plan' ? null : <Box row just="space-between" align="center"><T s={19} w={7}>{nameOf(id)}</T><Link onPress={() => answer(id, 'none', `${nameOf(id)} is folded again. Nothing is deleted.`)} id={`fold-${id}`} c="soft">Fold</Link></Box>}
      {id === 'plan' ? <PlanList account={app.account} s={18} pics /> : <Deeper piece={piece(id)} app={app} h={88} />}
    </Box>
  );
  const middle = (s: Screen) => (
    <Box gap={16}>
      {left(s).map((id) => <Box key={`${id}-${app.account}`} gap={6}>{kept(id)}{said?.at === id ? <Changed text={said.text} onUndo={undo} /> : null}</Box>)}
      <Box gap={10}>
        <T c="soft">{left(s).length > (s === 'today' ? 1 : 0) ? 'Also here' : 'Tap to look closer'}</T>
        <Folded key={`${s}-${folded(s).length}`}>{folded(s).map((id) => (
          <Box key={id} onPress={() => tap(id)} id={`look-${id}`} label={nameOf(id)} expanded={open === id} row gap={7} align="center" minH={46} px={16} r={23} bg={open === id ? 'wash' : 'quiet'}><T s={17} w={6} cap={1.6}>{nameOf(id)}</T><Glyph n={open === id ? 'chevron-up' : 'chevron-down'} s={16} c="soft" /></Box>))}</Folded>
        {open && folded(s).includes(open) ? (
          <Reveal key={open}><Rise><Box gap={12} pt={4}>
            <Deeper key={open} piece={piece(open)} app={app} h={96} />
            {asking && shouldAsk(habits[open]) ? (
              <Box id="ask" bg="wash" r={22} p={16} gap={10} live>
                <T s={18} w={6}>{`You have opened this ${s === 'progress' ? 'on three visits' : 'in three workouts'} now. Leave it open?`}</T>
                <Box row wrap gap={8}><Btn small onPress={() => answer(open, 'leave', 'It will be open here from now on.')} id="leave-open">Leave it open</Btn><Btn small kind="line" onPress={() => answer(open, 'never', 'Fine. Form will not ask about this one again.')} id="dont-ask">No, keep it folded</Btn></Box>
              </Box>
            ) : null}
          </Box></Rise></Reveal>
        ) : null}
        {said && said.at !== 'top' && folded(s).includes(said.at) ? <Changed text={said.text} onUndo={undo} /> : null}
      </Box>
    </Box>
  );
  const eye = <IconBtn n="eye" onPress={() => setPage(true)} id="noticed" label="What Form noticed" bg="quiet" />;
  const reverse = app.account === 'back' && stale && habits.effort?.answer === 'leave' ? (
    <Box id="ask-back" bg="wash" r={22} p={16} gap={10}><T s={18} w={6}>Welcome back. In your last few workouts you did not open Last time or Effort. Fold them away?</T>
      <Box row wrap gap={8}><Btn small onPress={() => { setStale(false); change({ ...habits, lastday: { opened: 5, answer: 'none' }, effort: { opened: 4, answer: 'none' } }, 'Both are folded. Tap their names to open them.', 'top'); }} id="fold-stale">Fold them</Btn><Btn small kind="line" onPress={() => setStale(false)} id="keep-stale">Leave them open</Btn></Box></Box>
  ) : said?.at === 'top' ? <Changed text={said.text} onUndo={undo} /> : null;

  if (page) {
    const seen = SCREENS.flatMap((s) => ORDER[s]).filter((id) => habits[id]?.opened || habits[id]?.answer === 'leave');
    return (
      <Phone app={{ ...app, go }}>
        <Page id="noticed-page" gap={18}>
          <Link onPress={() => setPage(false)} id="noticed-back" icon="arrow-left" c="ink">Back</Link>
          <Heading title="What Form noticed" s={32} />
          <T>{seen.length ? 'Only you see this. It is a count of what you opened, nothing else.' : 'Nothing yet. When you open the same thing before three workouts, Form will ask whether to leave it open.'}</T>
          {said?.at === 'top' ? <Changed text={said.text} onUndo={undo} /> : null}
          {seen.map((id) => { const h = habits[id]!, on = h.answer === 'leave'; return (
            <Box key={id} row align="center" gap={12}><Box flex={1}><T s={18} w={6}>{nameOf(id)}</T><T s={16} c="soft">{`${SCREEN_NAME[screenOf(id)]}. Opened ${times(h.opened)}. ${on ? 'Left open.' : h.answer === 'never' ? 'Folded, and Form will not ask.' : h.opened < ASK_AFTER ? 'Folded.' : 'Folded. Form will ask.'}`}</T></Box>
              <Btn small kind="line" id={`habit-${id}`} label={`${on ? 'Fold' : 'Leave open'}: ${nameOf(id)}`} onPress={() => change({ ...habits, [id]: { ...h, answer: on ? 'none' : 'leave' } }, on ? `${nameOf(id)} is folded.` : `${nameOf(id)} stays open.`, 'top')}>{on ? 'Fold' : 'Leave open'}</Btn></Box>); })}
          <Box row align="center" gap={12} minH={52}><Box flex={1}><T s={18} w={6}>Let Form ask</T><T s={16} c="soft">Off means it stops counting and never asks.</T></Box><Toggle id="let-ask" label="Let Form ask" on={asking} onFlip={setAsking} /></Box>
          {seen.length ? <Link onPress={() => change({}, 'Everything is folded and the counts are cleared. Your workouts are untouched.', 'top')} id="clear-habits" icon="rotate-cw" c="soft">Start again, everything folded</Link> : null}
        </Page>
      </Phone>
    );
  }
  return (
    <Phone app={{ ...app, go }} tabs={app.tab !== 'workout' || app.workout.status !== 'on'}>
      {app.tab === 'today' ? <Page id="today" gap={18} foot={<StartBtn app={app} />}><Heading title={WORKOUT.name} sub={`${factsOf(app.account).weekday}, about ${WORKOUT.minutes} minutes`} right={eye} s={36} />{reverse}{middle('today')}<Care account={app.account} /><Credit /></Page>
        : app.tab === 'workout' ? <SetScreen app={app} corner={eye}>{middle('set')}</SetScreen>
          : <Page id="progress" gap={18}><Heading title={app.account === 'new' ? 'Your progress starts here' : piece('workouts').say} right={eye} s={32} />{app.account === 'new' ? null : <T>{piece('workouts').more}</T>}{middle('progress')}</Page>}
    </Phone>
  );
}
