// 2. Standard: less and more on each screen. One control at the foot of every screen, remembered for that screen only.
// It names what the next press adds before you press it. (Pattern: zooming a map in and out.)
import { useState } from 'react';
import { Box, Btn, Care, Glyph, Link, Page, Phone, Rise, SetScreen, StartBtn, T, useApp, useUI, type App } from './kit';
import { Credit, Deeper, Fact, Person, PlanList } from './parts';
import { factsOf, firstOf, names, SCREENS, WORKOUT, type PieceId, type Screen, type StateName } from './model';

const STEPS: Record<Screen, readonly number[]> = { today: [0, 2, 4, 6], set: [0, 2, 4, 7], progress: [1, 2, 4, 6] };
const USUAL_STEP = 1, TOP = 3;
type Levels = Record<Screen, number>;
const idsAt = (s: Screen, level: number) => firstOf(s, STEPS[s][level]);
const between = (s: Screen, a: number, b: number) => idsAt(s, Math.max(a, b)).filter((x) => !idsAt(s, Math.min(a, b)).includes(x));

function Dial({ screen, level, from, onSet, onUndo }: { screen: Screen; level: number; from: number | null; onSet: (n: number) => void; onUndo: () => void }) {
  const changed = from !== null && from !== level, up = changed && level > from;
  const end = (way: 'Less' | 'More') => {
    const to = level + (way === 'More' ? 1 : -1), off = to < 0 || to > TOP;
    return (
      <Box onPress={() => onSet(to)} off={off} id={way.toLowerCase()} label={off ? `${way}: nothing further` : `${way}: ${way === 'More' ? 'adds' : 'folds away'} ${names(between(screen, level, to))}`} row gap={8} align="center" just="center" minH={48} px={16} r={24} bg="panel">
        {way === 'Less' ? <Glyph n="minus" s={18} /> : null}<T w={7} s={17} cap={1.4}>{way}</T>{way === 'More' ? <Glyph n="plus" s={18} /> : null}
      </Box>
    );
  };
  const line = changed ? `${up ? 'Added' : 'Folded away'}: ${names(between(screen, from, level))}.${up ? '' : ' Nothing is deleted.'}` : level < TOP ? `More adds ${names(between(screen, level, level + 1))}.` : 'Everything is showing.';
  return (
    <Box id="dial" bg="quiet" r={28} p={6}>
      <Box row align="center" just="space-between">
        {end('Less')}
        <Box row align="center">{[0, 1, 2, 3].map((i) => <Box key={i} onPress={() => onSet(i)} id={`dot-${i}`} label={`Step ${i + 1} of 4${i === USUAL_STEP ? ', how Form comes' : ''}`} on={i === level} w={30} h={44} align="center" just="center"><Box w={i === level ? 14 : 9} h={i === level ? 14 : 9} r={7} bg={i <= level ? 'accent' : 'mark'} /></Box>)}</Box>
        {end('More')}
      </Box>
      <Box px={12} row align="center" just="space-between" gap={6} minH={44} live>
        <T s={16} lh={1.3} flex={1}>{line}</T>
        {changed ? <Link onPress={onUndo} id="undo" icon="undo-2">Undo</Link> : level !== USUAL_STEP ? <Link onPress={() => onSet(USUAL_STEP)} id="usual" c="soft">Usual</Link> : null}
      </Box>
    </Box>
  );
}

function Piece({ id, app, fresh, big }: { id: PieceId; app: App; fresh: boolean; big?: boolean }) {
  const p = app.piecesFor(app.screen).find((x) => x.id === id)!;
  const body = id === 'plan' ? <PlanList account={app.account} s={18} gap={8} /> : p.empty ? <Fact piece={p} />
    : p.series ? <Box gap={6}><Fact piece={p} s={big ? 48 : 26} /><Deeper piece={{ ...p, more: '' }} app={app} h={big ? 118 : 80} say={false} /></Box>
      : <Box gap={1}><T w={7} s={17}>{p.name}</T><T s={18}>{p.say}</T></Box>;
  return fresh ? <Rise from={16} style={{ marginHorizontal: -14 / 2 }}><Box bg="wash" r={20} px={14} py={12}>{body}</Box></Rise> : body;
}

export default function V2({ state }: { state: StateName }) {
  const app = useApp(state), { short } = useUI(), screen = app.screen;
  const [levels, setLevels] = useState<Levels>(state === 'back' ? { today: 3, set: 2, progress: 3 } : state === 'start' || state === 'new' ? { today: 0, set: 1, progress: 1 } : { today: 1, set: 1, progress: 2 });
  const [was, setWas] = useState<Partial<Levels>>({}), [asked, setAsked] = useState(false), level = levels[screen], from = was[screen] ?? null;
  const set = (n: number) => { if (n < 0 || n > TOP || n === level) return; setWas({ [screen]: level }); setLevels({ ...levels, [screen]: n }); };
  const undo = () => { if (from !== null) setLevels({ ...levels, [screen]: from }); setWas({}); };
  const fresh = from !== null && level > from ? between(screen, from, level) : [], ids = idsAt(screen, level);
  const dial = <Dial screen={screen} level={level} from={from} onSet={set} onUndo={undo} />;
  const go = (t: App['tab']) => { setWas({}); app.go(t); };
  const back = app.account === 'back' && !asked && SCREENS.some((s) => levels[s] !== USUAL_STEP) ? (
    <Box id="ask-back" gap={10} bg="wash" r={22} p={16}><T s={18} w={6}>It has been five weeks. Each screen is still set the way you left it.</T>
      <Box row wrap gap={8}><Btn small onPress={() => setAsked(true)} id="keep">Leave it</Btn><Btn small kind="line" onPress={() => { setAsked(true); setWas({ [screen]: level }); setLevels({ today: 1, set: 1, progress: 1 }); }} id="reset">Back to usual</Btn></Box></Box>
  ) : null;
  return (
    <Phone app={{ ...app, go }} tabs={app.tab !== 'workout' || app.workout.status !== 'on'}>
      {app.tab === 'today' ? (
        <Page id="today" grow gap={16} foot={<Box gap={10}>{dial}<StartBtn app={app} /></Box>}>
          <Box gap={6}><T f="title" s={level === 0 ? 52 : level === 1 ? 42 : 32} head>{WORKOUT.name}</T><T s={level === 0 ? 22 : 18}>{level === 0 ? `Three movements, about ${WORKOUT.minutes} minutes.` : `${factsOf(app.account).weekday}, about ${WORKOUT.minutes} minutes`}</T></Box>
          {back}{ids.map((id) => <Piece key={`${id}-${app.account}`} id={id} app={app} fresh={fresh.includes(id)} />)}
          {level === 0 && !back ? <Box flex={1} align="center" just="center"><Person move={app.move} h={short ? 130 : 290} w={330} /></Box> : null}
          <Care account={app.account} />{level === 0 && !back ? <Credit /> : null}
        </Page>
      ) : app.tab === 'workout' ? <SetScreen app={app} under={dial}>{ids.map((id) => <Piece key={id} id={id} app={app} fresh={fresh.includes(id)} />)}</SetScreen> : (
        <Page id="progress" gap={22} foot={dial}><T f="title" s={32} head>Progress</T>{ids.map((id, i) => <Piece key={`${id}-${app.account}`} id={id} app={app} fresh={fresh.includes(id)} big={i === 0} />)}</Page>
      )}
    </Phone>
  );
}
