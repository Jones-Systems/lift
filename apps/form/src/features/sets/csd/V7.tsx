// 7. Refined: the questions you want answered. Nobody picks a level. You pick questions, and each screen answers those and
// nothing else. Anything else can be asked once, in your own words, and the answer leaves when you do.
// (Pattern: the enquiry desk in a library.)
import { useState } from 'react';
import { Box, Btn, Care, Changed, Field, Glyph, Link, Page, Phone, Reveal, Rise, SetScreen, StartBtn, T, useApp, useUI, Weeks, type App } from './kit';
import { PlanList } from './parts';
import { factsOf, ORDER, SCREENS, screenOf, toggle, USUAL, WORKOUT, type PieceId, type Screen, type Shown, type StateName } from './model';

const WORDS: Partial<Record<PieceId, readonly string[]>> = {
  plan: ['what', 'movement', 'exercise', 'doing'], feel: ['hard', 'feel', 'heavy', 'effort'], lastday: ['last', 'sunday', 'before'], week: ['week'], why: ['why'], time: ['long', 'minutes', 'time'],
  last: ['last', 'before', 'previous'], effort: ['hard', 'feel', 'effort', 'heavy'], rest: ['rest', 'wait', 'break'], pace: ['fast', 'slow', 'pace', 'speed'], plates: ['plate', 'bar', 'load'], trend: ['more', 'weeks', 'progress', 'stronger'], total: ['total', 'far', 'lifted'],
  workouts: ['often', 'workouts', 'trained'], lift: ['squat', 'stronger', 'more', 'weight'], sets: ['sets', 'many'], hard: ['hard', 'effort'], hours: ['long', 'hours', 'time'], days: ['day', 'days', 'when'],
};
/** The question on this screen that shares the most words with what was typed, or null when nothing does. */
export function matchQuestion(text: string, screen: Screen): PieceId | null {
  const words = text.toLowerCase().split(/[^a-z]+/);
  const best = ORDER[screen].map((id) => ({ id, n: (WORDS[id] ?? []).filter((w) => words.includes(w)).length })).sort((a, b) => b.n - a.n)[0];
  return best && best.n > 0 ? best.id : null;
}

function Answer({ id, app, big }: { id: PieceId; app: App; big?: boolean }) {
  const p = app.piecesFor(screenOf(id)).find((x) => x.id === id)!;
  return (
    <Box gap={8}>
      <T f="serif" s={big ? 23 : 21}>{p.say}</T>
      {id === 'plan' ? <PlanList account={app.account} s={17} gap={8} /> : null}
      {p.series ? <Weeks key={`${id}-${app.account}-${app.workout.move}`} piece={p} account={app.account} h={88} /> : null}
      {id === 'hard' && !p.empty ? <T s={16} c="soft">{p.more}</T> : null}
    </Box>
  );
}

export default function V7({ state }: { state: StateName }) {
  const app = useApp(state), { short } = useUI(), screen = app.screen, first = state === 'start' || state === 'new';
  const [shown, setShown] = useState<Shown>(first ? { today: [], set: ['last'], progress: ['workouts'] } : state === 'back' ? { today: ['plan', 'feel', 'lastday', 'week'], set: ['last', 'effort', 'rest', 'trend'], progress: ['workouts', 'lift', 'hard'] } : { ...USUAL, today: ['feel', 'lastday'] });
  const [setup, setSetup] = useState<Screen | null>(first ? 'today' : null), [entry, setEntry] = useState(shown), [once, setOnce] = useState<PieceId | 'unknown' | null>(null), [text, setText] = useState(''), [heard, setHeard] = useState(''), [asked, setAsked] = useState(false);
  const [said, setSaid] = useState<{ text: string; undo: Shown } | null>(null);
  const change = (next: Shown, words: string) => { setSaid({ text: words, undo: shown }); setShown(next); };
  const go = (t: App['tab']) => { setOnce(null); setSaid(null); setHeard(''); app.go(t); };
  const ask = (id: PieceId) => { setHeard(''); setOnce(id); setSaid(null); };
  const send = () => { if (!text.trim()) return; const id = matchQuestion(text, screen); setHeard(text.trim()); setOnce(id ?? 'unknown'); setText(''); setSaid(null); };
  const q = (id: PieceId) => app.piecesFor(screenOf(id)).find((p) => p.id === id)!.ask;

  if (setup) {
    const i = SCREENS.indexOf(setup), on = shown[setup], when: Record<Screen, string> = { today: 'Before a workout, what do you like to know?', set: 'And during a set?', progress: 'And when you look back?' };
    return (
      <Phone app={app} tabs={false}>
        <Page id="questions" gap={10} foot={<Box row gap={10}>{i > 0 || !first ? <Btn kind="quiet" flex={1} onPress={() => { if (i === 0) { setShown(entry); setSetup(null); } else setSetup(SCREENS[i - 1]); }} id="q-back">{i === 0 ? 'Cancel' : 'Back'}</Btn> : null}<Btn flex={1.7} onPress={() => (i < 2 ? setSetup(SCREENS[i + 1]) : setSetup(null))} id="q-next">{i < 2 ? (on.length ? 'Next' : 'None of these') : 'Done'}</Btn></Box>}>
          <T c="soft">{`${i + 1} of 3`}</T><T f="title" s={short ? 28 : 34} head>{when[setup]}</T>
          <T c="soft">Tap a question to see its answer. The ones you tick are answered every time.</T>
          <Box pt={6}>{ORDER[setup].map((id) => { const yes = on.includes(id); return (
            <Box key={id} pb={yes ? 14 : 0}>
              <Box onPress={() => setShown(toggle(shown, id))} id={`q-${id}`} role="checkbox" on={yes} label={q(id)} row gap={14} align="center" minH={54}>
                <Box w={28} h={28} r={14} bg={yes ? 'accent' : undefined} line="all" lineW={2} lineInk={yes ? 'accent' : 'mark'} align="center" just="center">{yes ? <Glyph n="check" s={16} c="onAccent" /> : null}</Box><T s={19} w={yes ? 6 : 4} flex={1}>{q(id)}</T>
              </Box>
              {yes ? <Rise><Box pl={42}><Answer id={id} app={app} /></Box></Rise> : null}
            </Box>); })}</Box>
        </Page>
      </Phone>
    );
  }
  const rest = ORDER[screen].filter((id) => !shown[screen].includes(id) && id !== once), two = rest.slice(0, 2);
  const answers = (
    <Box gap={screen === 'set' ? 14 : 22}>
      {shown[screen].map((id, i) => (
        <Box key={`${id}-${app.account}`} gap={3}>
          <Box row align="center" just="space-between" gap={8}><T c="soft" flex={1}>{q(id)}</T><Box onPress={() => change(toggle(shown, id, false), 'Form will not answer that here. Nothing is deleted.')} id={`stop-${id}`} label={`Stop answering: ${q(id)}`} w={44} h={44} align="center" just="center"><Glyph n="x" s={18} c="soft" /></Box></Box>
          <Answer id={id} app={app} big={i === 0 && screen !== 'set'} />
        </Box>
      ))}
      {said ? <Changed text={said.text} onUndo={() => { setShown(said.undo); setSaid(null); }} /> : null}
    </Box>
  );
  const desk = (
    <Box gap={8} id="desk">
      {once ? (
        <Reveal key={once}><Rise><Box bg="wash" r={22} p={16} gap={8} live>
          <T c="soft">{once === 'unknown' ? `“${heard}”` : heard ? `“${heard}”. This answers: ${q(once).toLowerCase()}` : q(once)}</T>
          {once === 'unknown' ? <T f="serif" s={21}>Form has no answer for that here. It can answer these.</T> : <Answer id={once} app={app} />}
          {once !== 'unknown' ? <Box row wrap gap={18}><Link onPress={() => { change(toggle(shown, once, true), 'Form will answer that here every time.'); setOnce(null); }} id="every-time">Answer it every time</Link><Link onPress={() => setOnce(null)} id="just-once" c="soft">Just this once</Link></Box> : null}
        </Box></Rise></Reveal>
      ) : null}
      <Box row wrap gap={8}>{(once === 'unknown' ? rest.slice(0, 3) : two).map((id) => <Box key={id} onPress={() => ask(id)} id={`ask-${id}`} label={q(id)} minH={46} px={16} py={8} r={23} bg="quiet" just="center"><T s={16} w={6}>{q(id)}</T></Box>)}</Box>
      <Field value={text} onChange={setText} onSend={send} placeholder="Ask something else" id="ask" />
    </Box>
  );
  const edit = <Link onPress={() => { setEntry(shown); setSetup(screen); setSaid(null); }} id="my-questions" icon="list-checks" c="soft">Your questions</Link>;
  const back = app.account === 'back' && !asked ? (
    <Box id="ask-back" gap={10}><T f="serif" s={21}>Welcome back. Form still answers the questions you chose in November. Do you want fewer for now?</T><Box row wrap gap={10}><Btn small kind="quiet" onPress={() => { setAsked(true); change({ today: ['feel'], set: ['last'], progress: ['workouts'] }, 'One answer on each screen. You can still ask the rest.'); }} id="fewer">Just one each</Btn><Btn small kind="quiet" onPress={() => setAsked(true)} id="keep">Keep them</Btn></Box></Box>
  ) : null;
  return (
    <Phone app={{ ...app, go }} tabs={app.tab !== 'workout' || app.workout.status !== 'on'}>
      {app.tab === 'today' ? <Page id="today" gap={18} foot={<StartBtn app={app} />}><Box gap={4}><T f="title" s={38} head>{WORKOUT.name}</T><T>{`${factsOf(app.account).weekday}. Three movements, about ${WORKOUT.minutes} minutes.`}</T></Box>{back}{answers}<Care account={app.account} />{desk}{edit}</Page>
        : app.tab === 'workout' ? <SetScreen app={app}>{answers}{desk}</SetScreen>
          : <Page id="progress" gap={18}><T f="title" s={34} head>Looking back</T>{answers}{desk}{edit}</Page>}
    </Phone>
  );
}
