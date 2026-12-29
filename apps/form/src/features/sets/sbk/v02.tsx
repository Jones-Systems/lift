// 2. Standard: the first set decides. Form proposes no number. One light set and one plain answer move the weight, as an
// optician does with lenses, until it settles. Old weights stay folded away unless someone asks for them.
import { useState } from 'react';
import { Animated } from 'react-native';
import { Figure } from './figure/Figure';
import { Appear, Bar, Box, boxStyle, Button, Page, Stepper, Tabs, Tap, Txt, useGlide, useScreen, useUI, Word, type Tab, type VersionProps } from './kit';
import { answer, kilos, lift, startSearch, thisWeek, type Feel, type LiftId, type Search } from './model';
import { Care, CareLink, Elsewhere, Fold, Held } from './parts';
import { layout } from './tokens';

type Screen = 'today' | 'find' | 'done' | 'care' | 'held';
const ORDER: readonly LiftId[] = ['squat', 'row', 'press'];
const FEELS: readonly { id: Feel; label: string; means: string }[] = [{ id: 'easy', label: 'Easy', means: 'Plenty left' }, { id: 'right', label: 'About right', means: 'Some work, all steady' }, { id: 'heavy', label: 'Heavy', means: 'It slowed down' }];
type Found = Partial<Record<LiftId, number>>;

export function FirstSet({ start }: VersionProps) {
  const { skin, short, h, roomy } = useUI(), again = start === 'again';
  const [tab, setTab] = useState<Tab>('today'), [screen, setScreen] = useState<Screen>(start === 'care' ? 'care' : start === 'lifting' || start === 'found' ? 'find' : 'today'), [old, setOld] = useState(false);
  const first = startSearch(lift('squat')), begun = start === 'found' ? answer(lift('squat'), answer(lift('squat'), first, 'easy'), 'right') : first;
  const [at, setAt] = useState(0), [search, setSearch] = useState<Search>(begun), [past, setPast] = useState<Search[]>([]), [asking, setAsking] = useState(false), [reps, setReps] = useState(8), [sets, setSets] = useState(start === 'found' ? 1 : 0), [found, setFound] = useState<Found>(again ? { squat: 14, row: 12, press: 6 } : {}), [show, setShow] = useState(false);
  useScreen(`${tab}-${screen}-${at}`);
  const l = lift(ORDER[at]), cap = l.kg!, kg = search.found ?? search.kg;
  const begin = (i: number, known?: number) => { const n = lift(ORDER[i]); setAt(i); setSearch(known ? { ...startSearch(n), kg: known, found: known } : startSearch(n)); setPast([]); setAsking(false); setReps(n.reps); setSets(0); setShow(false); setScreen('find'); };
  const feel = (f: Feel) => { setPast([...past, search]); const next = answer(l, search, f); setSearch(next); setAsking(false); if (next.found) { setSets(1); setFound({ ...found, [l.id]: next.found }); } };
  const back = () => { setSearch(past[past.length - 1]); setPast(past.slice(0, -1)); setAsking(true); setSets(0); };
  const next = () => { setFound({ ...found, [l.id]: kg }); if (at < ORDER.length - 1) begin(at + 1, again ? found[ORDER[at + 1]] : undefined); else setScreen('done'); };
  const press = () => { if (!search.found) setAsking(true); else if (sets < 2) setSets(sets + 1); else next(); };
  const go = (t: Tab) => { setTab(t); if (screen !== 'done') setScreen('today'); }, tabs = <Tabs tab={tab} onTab={go} />, list = ORDER.filter((id) => found[id]);

  if (screen === 'care') return <Care onBack={() => setScreen('today')} onHold={() => { setTab('today'); setScreen('held'); }} onCleared={() => setScreen('today')} />;
  if (screen === 'find') return (
    <Page scrollKey={l.id} gap={short ? 10 : 16} top={<Bar back="Stop here" onBack={() => setScreen(list.length ? 'done' : 'today')} right={<Txt role="small" soft>{`${at + 1} of ${ORDER.length}`}</Txt>} />}
      foot={(
        <Box gap={12}>
          <Box row gap={18}>
            <Stepper wide testID="sbk-kg" label="Weight" unit="kg" value={String(kg)} less={asking || kg <= l.step} more={asking} onLess={() => setSearch({ ...search, ...(search.found ? { found: kg - l.step } : { kg: kg - l.step }) })} onMore={() => setSearch({ ...search, ...(search.found ? { found: kg + l.step } : { kg: kg + l.step }) })} />
            <Stepper wide testID="sbk-reps" label="Reps" unit={reps === 1 ? 'rep' : 'reps'} value={String(reps)} less={asking} more={asking} onLess={() => setReps(Math.max(1, reps - 1))} onMore={() => setReps(reps + 1)} />
          </Box>
          <Button testID="sbk-log" icon="check" disabled={asking} label={search.found ? (sets < 2 ? 'Log one more set' : at < ORDER.length - 1 ? `Next, ${lift(ORDER[at + 1]).name.toLowerCase()}` : 'Finish') : `Log this set at ${kilos(kg)}`} onPress={press} />
        </Box>
      )}>
      <Txt role="title" header>{l.name}</Txt>
      <Track cap={cap} step={l.step} search={search} />
      {asking ? (
        <Appear key={`ask-${search.kg}`}><Box gap={8}>
          <Txt role="read" live>{`How did ${kilos(search.kg)} feel?`}</Txt>
          <Box row={!roomy} gap={2} round={skin.corner} clip style={EVEN}>{FEELS.map((f) => <Tap key={f.id} testID={`sbk-feel-${f.id}`} label={`${f.label}. ${f.means}`} onPress={() => feel(f.id)} flex={!roomy} x={12} y={14} gap={4} minH={short ? 92 : 112} bg={skin.quiet}><Txt strong>{f.label}</Txt><Txt role="small" soft>{f.means}</Txt></Tap>)}</Box>
          <Box row between wrap><Word testID="sbk-hurt" label="Something hurts" onPress={() => setScreen('care')} /><Word label="Not done yet" onPress={() => setAsking(false)} /></Box>
        </Box></Appear>
      ) : search.found ? (
        <Appear key="found"><Box gap={8}>
          <Txt role="read" live>{`${kilos(kg)} is right for today.`}</Txt>
          <Txt soft>{sets < 2 ? 'Do another set here if you’d like, or move on.' : 'Two sets done. That’s plenty for a first day.'}</Txt>
          <Box row wrap gap={20}>{sets < 2 ? <Word testID="sbk-skip" label={at < ORDER.length - 1 ? 'Go to the next lift' : 'Finish here'} onPress={next} /> : null}{past.length ? <Word testID="sbk-undo" label="Change my answer" icon="undo-2" onPress={back} /> : null}</Box>
        </Box></Appear>
      ) : (
        <Box gap={8}>
          <Txt role="read">{search.tries.length ? `Now try ${kilos(search.kg)}.` : l.cue}</Txt>
          {short && show ? null : <Txt soft>{search.tries.length ? 'Same easy pace. Stop the set whenever you want.' : 'This one should feel light. It’s only here to be answered.'}</Txt>}
          <Box row wrap gap={20} gy={0}>{roomy ? null : <Word testID="sbk-show" label={show ? 'Hold still' : 'Show me'} onPress={() => setShow(!show)} />}{past.length ? <Word testID="sbk-undo" label="Change my answer" icon="undo-2" onPress={back} /> : null}</Box>
          {roomy || (short && !show) ? null : <Box mx={-skin.gutter}><Figure move={l.id} playing={show} ground={skin.paper} mat={skin.quiet} height={Math.round(h * (short ? 0.2 : 0.34))} label={`${l.name}. ${l.cue}`} /></Box>}
        </Box>
      )}
    </Page>
  );
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={go} gap="five-weeks" onStart={() => { setTab('today'); begin(0, found.squat); }} moves={ORDER.map((id) => ({ ...lift(id), kg: found[id] ?? startSearch(lift(id)).kg, sets: found[id] ? 2 : 1 }))} onHurt={() => setScreen('care')} change={{ label: 'Find today’s weights', go: () => go('today') }} />;
  if (screen === 'held') return <Held tabs={tabs} onCleared={() => setScreen('today')} />;
  if (screen === 'done') return (
    <Page tabs={tabs} gap={18} foot={<Button testID="sbk-next" kind="quiet" label="Back to Today" onPress={() => { setScreen('today'); }} />}>
      <Txt role="title" header>{list.length === ORDER.length ? 'Three weights for now' : list.length ? 'A start, and it counts' : 'Nothing logged'}</Txt>
      <Box gap={10}>{list.map((id, i) => <Appear key={id} delay={i * 90}><Box row between gap={12} p={18} round={skin.corner} bg={i === 0 ? skin.field : skin.quiet}><Txt strong flex>{lift(id).name}</Txt><Txt role="number">{kilos(found[id]!)}</Txt></Box></Appear>)}</Box>
      <Txt>{`Next Tuesday opens at these weights. Thursday’s lifts find theirs the same way. Week ${thisWeek()} counts from today.`}</Txt>
      <Txt role="small" soft>They describe today, nothing more. Any first set can find them again.</Txt>
    </Page>
  );
  return (
    <Page tabs={tabs} gap={short ? 14 : 12} foot={list.length ? <><Button testID="sbk-start" label={`Start at ${kilos(found.squat ?? startSearch(lift('squat')).kg)}`} onPress={() => begin(0, found.squat)} /><Button testID="sbk-again" kind="quiet" label="Find it again" onPress={() => { setFound({}); begin(0); }} /></> : <Button testID="sbk-start" label="Start with one light set" onPress={() => begin(0)} />}>
      <Txt role="small" soft>{again ? `Tuesday 26 January, week ${thisWeek(1)}` : `Tuesday 12 January, week ${thisWeek()}`}</Txt>
      <Txt role="title" header>{list.length ? again ? 'Pick up from your last squat' : 'Pick up from today’s squat' : 'Let the first set decide'}</Txt>
      <Txt role="read">{list.length ? again ? 'You were away again, and that’s fine. Your squat was right at 14 kg last time. Use it, or let a light set decide.' : 'These weights came from your own sets. Use them, or let a light set decide again.' : 'Lift something light. Say how it felt. Form moves the weight from there, one set at a time.'}</Txt>
      {short || roomy ? null : <Figure move="squat" playing={false} ground={skin.paper} mat={skin.quiet} height={Math.round(h * 0.29)} label="A goblet squat, half way down" />}
      <Txt soft>Three lifts today: squat, row and shoulder press. Stop after any of them.</Txt>
      <Fold testID="sbk-old" title="What I lifted before" open={old} onPress={() => setOld(!old)}><Txt soft>On 8 December: squat 20 kg, row 16 kg, shoulder press 10 kg. These are a record, not a target for today.</Txt></Fold>
      <CareLink onPress={() => setScreen('care')} />
    </Page>
  );
}

/** Every try on one line, from nothing to the heaviest you've used. The space still open closes in as you answer. */
function Track({ cap, step, search }: { cap: number; step: number; search: Search }) {
  const { skin } = useUI(), top = cap + step, pct = (kg: number) => Math.min(100, (kg / top) * 100), kg = search.found ?? search.kg;
  const low = useGlide(search.found ? pct(kg) : pct(search.low)), high = useGlide(100 - (search.found ? pct(kg) : pct(search.high ?? top))), place = useGlide(pct(kg)), share = (v: Animated.Value) => v.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });
  return (
    <Box gap={4} b={4}>
      <Txt role="huge" live>{kilos(kg)}</Txt>
      <Box h={30} middle>
        <Box h={8} round={4} bg={skin.quiet} />
        <Animated.View style={[boxStyle({ h: 8, round: 4, bg: skin.mat }), OVER, { left: share(low), right: share(high) }]} />
        {search.tries.map((x, i) => <Box key={i} w={layout.dot} h={layout.dot} round={layout.dot / 2} ml={-layout.dot / 2} bg={skin.soft} style={[OVER, { left: `${pct(x.kg)}%` }]} />)}
        <Animated.View style={[boxStyle({ w: 24, h: 24, round: 12, bg: skin.accent, ml: -12 }), OVER, { left: share(place) }]} />
      </Box>
      <Txt role="small" soft>{search.tries.length ? search.tries.map((x) => `${kilos(x.kg)} ${x.feel === 'right' ? 'about right' : x.feel}`).join(', ') : 'No answers yet'}</Txt>
    </Box>
  );
}
const EVEN = { alignItems: 'stretch' } as const, OVER = { position: 'absolute' } as const;
