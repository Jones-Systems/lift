// 10. Clinical: life next to training. The real task is measured once and set beside the same thing in training, in the
// same units. What training doesn't cover is named. The pattern is a requirements check, where the gaps are the useful part.
import { useState } from 'react';
import { CoachTab, DateLine, PlanTab, ProgressTab, TodaysWorkout, WorkoutTab } from './app';
import { GOAL_LIST, MOVES, movesIn, useKept, worrying, type GoalId, type MoveId, type VersionProps } from './data';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Field, Grow, Hair, Page, Pair, Pic, Row, SeeSomeone, Step, T, Tap, useFrame, useLook, type TabId } from './ui';

type Need = { id: string; name: string; unit: string; /** Null until the person has measured it. */ home: number | null; step: number; gym: number | null; from?: MoveId; how: string; differs: string; more?: { label: string; gym: number; done: string; /** What gives way for it. */ also?: { id: string; gym: number } }; flag?: boolean };
type Kept = { name: string | null; needs: Need[]; last: { how: string; when: string } | null; status: 'on' | 'away' | 'done' };
const need = (id: string, name: string, unit: string, home: number | null, step: number, gym: number | null, how: string, differs: string, from?: MoveId, more?: Need['more']): Need => ({ id, name, unit, home, step, gym, how, differs, from, more });
const SETS: Record<GoalId | 'own', Need[]> = {
  stairs: [
    need('weight', 'In each hand', 'kg', 7, 0.5, 12, 'Stand on the scales with both bags, then without. Halve the difference.', 'Bag handles are thinner than a weight.', 'carry'),
    need('steps', 'Steps up', 'steps', 34, 1, 48, 'Count them once on the way up.', 'Lunges are not stairs. The leg does something similar.', 'lunge'),
    need('time', 'Without putting them down', 'sec', 75, 5, 40, 'Look at a clock at the bottom and at your door.', 'In training you walk on the flat.', 'carry', { label: 'Carry 80 m with 8 kg, not 40 m with 12', gym: 80, done: 'From Friday: 80 m with 2 × 8 kg.', also: { id: 'weight', gym: 8 } }),
    need('breath', 'Getting your breath', '', null, 0, null, 'You notice this one yourself.', 'Your strength plan doesn’t train it. Walking most days does something for it, and Form doesn’t measure that.'),
  ],
  case: [
    need('weight', 'The suitcase', 'kg', 11, 0.5, 14, 'Weigh yourself holding it, then without it.', 'Two weights are easier to hold than one case.', 'press'), need('floor', 'Picked up from the floor', 'kg', 11, 0.5, 36, 'The same case, so the same weight.', 'A bar has two good places to hold it.', 'deadlift'),
    need('height', 'How high it goes', 'cm', 190, 5, null, 'Roughly the top of a door frame, a little lower.', 'The press ends above your head, but Form doesn’t measure how high.'), need('turn', 'Turning with it', '', null, 0, null, 'You notice this one yourself.', 'Nothing in your plan turns while holding a weight.'),
  ],
  floor: [
    need('push', 'Pushing up off your hands', 'times', 1, 1, 10, 'Once is enough in real life.', 'Your hands are on a bench in training, not on the floor.', 'pushup'), need('leg', 'Standing up through one leg', 'times', 1, 1, 8, 'Once, from as low as it goes.', 'You start lower on the floor than in a lunge.', 'lunge'),
    need('low', 'Starting from the floor', '', null, 0, null, 'Only try this with someone in the house and something solid beside you.', 'Nothing in your plan starts from lying or sitting.'),
  ],
  garden: [
    need('hours', 'How long', 'min', 180, 15, 35, 'From going out to coming in.', 'A workout is short. A gardening day isn’t.', undefined), need('lift', 'The heaviest thing', 'kg', 20, 1, 36, 'It is printed on the bag of compost.', 'A bag sags and has no handles.', 'deadlift'), need('down', 'Down and up again', 'times', 30, 5, 24, 'Count for one bed, then guess the rest.', 'In training you rest every eight.', 'squat', { label: 'Add one set of squats', gym: 32, done: 'Goblet squat has one more set from Friday.' }),
  ],
  walk: [
    need('hours', 'Longest day', 'min', 300, 15, 120, 'From the route, without breaks.', 'This is your longest walk so far, not a workout.', undefined), need('climb', 'Pushing off uphill', 'times', null, 50, 32, 'Leave it open. Nobody counts this.', 'Calf raises are short. Hills are long.', 'calf'), need('pack', 'On your back', 'kg', 6, 0.5, null, 'Weigh the pack when it’s ready.', 'Nothing in your plan is carried on your back.'),
  ],
  own: [need('weight', 'How heavy', 'kg', null, 0.5, 12, 'Weigh yourself holding it, then without it.', 'Real things have worse handles.', 'carry'), need('time', 'How long', 'sec', null, 5, 40, 'Look at a clock at the start and at the end.', 'In training you rest between sets.', 'carry'), need('times', 'How many times', 'times', null, 1, 24, 'Count once, the next time you do it.', 'In training they come in eights.', 'squat')],
};
export type Covered = 'more' | 'less' | 'none' | 'open';
/** Only compares two numbers in the same unit. It never says whether the task will go well. */
export const cover = (n: Pick<Need, 'home' | 'gym' | 'unit'>): Covered => (n.gym === null ? 'none' : n.home === null ? 'open' : n.gym >= n.home ? 'more' : 'less');
const COUNT = ['none', 'one', 'two', 'three', 'four'];
const SAYS: Record<Covered, string> = { more: 'In training', less: 'Less in training', none: 'Not in training', open: 'Not measured yet' }, ORDER: Record<Covered, number> = { less: 0, none: 1, open: 2, more: 3 };
/** What training covers less of comes first. Sorted once, so a row never moves while its number changes. */
const sort = (needs: Need[]) => [...needs].sort((a, b) => Number(!!b.flag) - Number(!!a.flag) || ORDER[cover(a)] - ORDER[cover(b)]);
const seed = (start: VersionProps['start']): Kept => {
  const on: Kept = { name: 'Shopping up two flights', needs: sort(SETS.stairs), last: { how: 'One stop', when: 'Saturday' }, status: 'on' };
  if (start === 'none') return { name: null, needs: [], last: null, status: 'on' };
  if (start === 'new') return { ...on, last: null, needs: sort(SETS.stairs.map((n) => ({ ...n, home: n.id === 'weight' ? n.home : null }))) };
  if (start === 'hard') return { ...on, last: { how: 'Harder', when: 'Saturday' }, needs: sort(SETS.stairs.map((n) => (n.id === 'time' ? { ...n, flag: true } : n))) };
  return { ...on, status: start === 'paused' ? 'away' : start === 'done' ? 'done' : 'on' };
};

export default function V10({ start }: VersionProps) {
  const look = useLook(), { scale } = useFrame(), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start));
  const [tab, setTab] = useState<TabId>('progress'), [open, setOpen] = useState<string | null>(null), [touched, setTouched] = useState<string | null>(null), [menu, setMenu] = useState(false), [words, setWords] = useState<string | null>(null), [worry, setWorry] = useState(false), [asking, setAsking] = useState<'no' | 'how' | 'which'>('no');
  const covered = s.needs.filter((n) => cover(n) === 'more').length;
  const put = (id: string, patch: Partial<Need>, text?: string) => { setTouched(id); set({ needs: s.needs.map((n) => (n.id === id ? { ...n, ...patch } : n)) }, text); };
  const begin = (name: string) => { const known = GOAL_LIST.find((g) => g.short === name); quiet(); set({ name, needs: sort((known ? SETS[known.id] : SETS.own).map((n) => (known ? n : { ...n, from: movesIn(name)[0] ?? n.from }))), last: null, status: 'on' }); setWords(null); setOpen(null); setTouched(null); setTab('progress'); };
  const show = (n: number | null, unit: string) => (n === null ? '–' : unit === 'min' && n >= 90 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60}` : ''}` : `${n} ${unit}`);

  if (words !== null) return (
    <Page back={() => { setWords(null); setWorry(false); }} foot={worry ? null : <Btn label="Set them side by side" disabled={words.trim().length < 5} onPress={() => (worrying(words) ? setWorry(true) : begin(words.trim()))} testID="sgl-add" />}>
      {worry ? <SeeSomeone onBack={() => { setWorry(false); setWords(''); }} /> : <><T v="title" header>What do you want to be strong enough for?</T><Field one value={words} onChange={setWords} label="Something from your own life" placeholder="Carrying the kayak to the water" testID="sgl-goal-words" /><Chips>{GOAL_LIST.map((g) => <Chip key={g.id} label={g.short} on={words === g.short} onPress={() => setWords(g.short)} testID={`sgl-example-${g.id}`} />)}</Chips><T v="small" c="mute">Form lists what it asks of you. You measure what you can, once. Guesses are fine and can be changed.</T></>}
    </Page>
  );
  if (tab === 'today') return <Page tab="today" onTab={setTab} title="Legs and pulling"><DateLine /><TodaysWorkout onOpen={() => setTab('workout')} />{s.name && s.status === 'on' ? <Tap onPress={() => { setTab('progress'); setAsking('how'); }} p={16} r={look.radius} bg={look.tint} testID="sgl-ask-today"><Row g={12}><Col flex><T v="strong">{s.name}</T><T v="small" c="mute">Did it lately? Say how it went</T></Col><Pic name="arrow-right" c={look.accent} size={k.iconSmall} /></Row></Tap> : null}</Page>;
  if (tab === 'plan') return <PlanTab onTab={setTab} />;
  if (tab === 'workout') return <WorkoutTab onTab={setTab} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (!s.name) return <ProgressTab onTab={setTab} extra={<><Changed text={said} onUndo={undo} /><Col g={10} p={16} r={look.radius} bg={look.tint}><T v="strong">Strong enough for what?</T><T v="small" c="mute">Put something from your own life next to your training, in the same units.</T><Btn label="Choose something" onPress={() => { quiet(); setWords(''); }} testID="sgl-start" /></Col></>} />;
  return (
    <Page tab="progress" onTab={(t) => { quiet(); setTab(t); }} testID="sgl-v10" g={12}>
      <Row between><T v="title" header flex>{s.name}</T><Tap onPress={() => setMenu(!menu)} open={menu} label="Change this" center w={k.tap} testID="sgl-menu"><Pic name="ellipsis" c={look.accent} /></Tap></Row>
      {menu ? <Appear><Col px={16} py={6} r={look.radius} bg={look.soft}>
        <Btn kind="text" label="Measure something else" onPress={() => { setMenu(false); quiet(); setWords(''); }} testID="sgl-change" />
        {s.status === 'on' ? <><Btn kind="text" label="Rest it for a while" onPress={() => { setMenu(false); setTouched(null); set({ status: 'away' }, 'Resting. The numbers wait, nothing builds up.'); }} testID="sgl-away" /><Btn kind="text" label="I can do this now" onPress={() => { setMenu(false); setTouched(null); set({ status: 'done' }, 'Finished, by your own account.'); }} testID="sgl-finish" /></> : null}
      </Col></Appear> : null}
      {said && !touched ? <Changed text={said} onUndo={undo} /> : null}
      {s.status !== 'on' ? <Row between g={10}><T c="mute" flex>{s.status === 'done' ? 'You said you can do this now.' : 'Resting.'}</T><Btn wide={false} kind="text" label={s.status === 'done' ? 'Choose the next one' : 'Take it up again'} onPress={() => { if (s.status === 'done') { quiet(); setWords(''); } else set({ status: 'on' }, 'Taken up again, from today.'); }} testID="sgl-pick-up" /></Row> : null}
      <T v="head" testID="sgl-covered">{covered === s.needs.length ? 'You practise every part of this in training.' : covered ? `You practise ${COUNT[covered]} ${covered === 1 ? 'part' : 'parts'} of this in training. ${COUNT[s.needs.length - covered].replace(/^./, (c) => c.toUpperCase())} ${s.needs.length - covered === 1 ? 'is' : 'are'} missing or short.` : 'Measure a part to see it next to your training.'}</T>
      {s.status !== 'on' ? null : asking === 'no' ? (
        <Tap onPress={() => { quiet(); setAsking('how'); }} testID="sgl-ask"><Pair between g={scale > k.tabMost ? 0 : 10}><T style={{ flexShrink: 1 }}>{s.last ? `Last time, ${s.last.when}: ${s.last.how.toLowerCase()}` : 'Not tried since you wrote this down'}</T><T v="strong" c="accent">{s.last ? 'Did it again' : 'Did it'}</T></Pair></Tap>
      ) : <Appear key={asking}><Col g={10} p={16} r={look.radius} bg={look.tint}>{worry ? <SeeSomeone onHold={() => { setWorry(false); setAsking('no'); setTouched(null); set({ status: 'away' }, 'On hold.'); }} onBack={() => setWorry(false)} /> : asking === 'how' ? <><T v="strong">How did it go?</T><Chips>{['Went well', 'About the same', 'Harder', 'It hurt'].map((h) => <Chip key={h} bg={look.panel} label={h} onPress={() => { if (h === 'It hurt') { setWorry(true); return; } setTouched(null); set({ last: { how: h, when: 'today' }, needs: s.needs.map((n) => ({ ...n, flag: false })) }, h === 'Harder' ? undefined : `Noted: ${h.toLowerCase()}.`); setAsking(h === 'Harder' ? 'which' : 'no'); }} testID={`sgl-how-${h.replace(/\W/g, '')}`} />)}</Chips></>
        : <><T v="strong">Which part was it?</T><Chips>{s.needs.map((n) => <Chip key={n.id} bg={look.panel} label={n.name} onPress={() => { set({ needs: sort(s.needs.map((x) => ({ ...x, flag: x.id === n.id }))) }, `Noted. “${n.name}” is at the top now.`); setTouched(null); setAsking('no'); setOpen(n.id); }} testID={`sgl-which-${n.id}`} />)}<Chip bg={look.panel} label="Can’t say" onPress={() => setAsking('no')} /></Chips></>}</Col></Appear>}
      <Col px={16} py={4} r={look.radius} bg={look.panel} style={{ boxShadow: k.shadow } as object}>
        <Row g={18} py={8}><Row g={7}><Col w={k.dot} h={k.dot} r={k.dot} bg={look.mid} /><T v="small" c="mute">In real life</T></Row><Row g={7}><Col w={k.dot} h={k.dot} r={k.dot} bg={look.accent} /><T v="small" c="mute">In training</T></Row></Row>
        {s.needs.map((n, i) => { const c = cover(n), o = open === n.id, max = Math.max(n.home ?? 0, n.gym ?? 0, 1); return (
          <Col key={n.id}>{i ? <Hair /> : null}
            <Tap onPress={() => { quiet(); setTouched(null); setOpen(o ? null : n.id); }} open={o} testID={`sgl-need-${n.id}`} py={10} g={7} label={`${n.name}. In real life ${show(n.home, n.unit)}, in training ${show(n.gym, n.unit)}. ${SAYS[c]}.`}>
              <Pair between g={scale > k.tabMost ? 0 : 10}><Row g={7} flex={scale <= k.tabMost}>{n.flag ? <Pic name="flag" c={look.accent} size={k.iconSmall} /> : null}<T v="strong" flex>{n.name}</T></Row><T v="small" c={c === 'more' ? 'accent' : 'mute'}>{SAYS[c]}</T></Pair>
              {n.unit ? <Col g={5}>{([['home', n.home, look.mid], ['gym', n.gym, look.accent]] as const).map(([id, v, color]) => <Row key={id} g={10}><Col flex>{v === null ? <Col h={k.track} r={k.track} bg={look.soft} /> : <Grow to={Math.max(0.03, v / max)} h={k.track} bg={color} />}</Col><Col w={76 * Math.min(scale, k.most)}><T v="strong" style={{ textAlign: 'right' }}>{show(v, n.unit)}</T></Col></Row>)}</Col> : null}
            </Tap>
            {o ? <Appear><Col g={10} pb={14}>
              {n.unit && n.step ? <Row between g={8}><T v="small" c="mute" flex>In real life, measured by you</T><Step what={`${n.name} in real life`} value={show(n.home, n.unit)} onLess={() => put(n.id, { home: Math.max(n.step, (n.home ?? n.gym ?? n.step) - n.step) })} onMore={() => put(n.id, { home: (n.home ?? n.gym ?? 0) + n.step })} /></Row> : null}
              {touched === n.id && said ? <Changed text={said} onUndo={undo} /> : null}
              <T v="small">{n.how}</T>
              <T v="small" c="mute">{`${n.from ? `${MOVES[n.from].name}, ${MOVES[n.from].days}. ` : ''}${n.differs}`}</T>
              {n.more && c === 'less' ? <Btn kind="quiet" label={n.more.label} onPress={() => { const m = n.more!; setTouched(n.id); set({ needs: s.needs.map((q) => (q.id === n.id ? { ...q, gym: m.gym } : q.id === m.also?.id ? { ...q, gym: m.also.gym } : q)) }, m.done); }} testID="sgl-more" /> : null}
            </Col></Appear> : null}
          </Col>); })}
      </Col>
      <T v="small" c="mute">More in training doesn’t mean it will go well out there. It means you practise that part.</T>
    </Page>
  );
}
