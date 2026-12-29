// 4. Standard: take the dates off. Workouts wait in a line, like episodes that play when you're ready. With no dates there is
// no gap to answer for: whatever is first is next. After a quiet spell Form puts one short workout at the front.
import { useState } from 'react';
import { Appear, Box, Button, Glyph, Page, Tabs, Tap, Txt, Undo, useScreen, useUI, useUndo, Word, type Tab, type VersionProps } from './kit';
import { DAYS, GAPS, lift, minutes, moveOf, movesOn, named, setsIn, thisWeek, type Logged, type Move } from './model';
import { Care, CareLink, Elsewhere, Held, Session } from './parts';

type Item = { id: string; name: string; moves: Move[]; byForm?: boolean };
type Screen = 'dated' | 'line' | 'session' | 'done' | 'care' | 'held';
const g = GAPS['five-weeks'];
const SHORT: Item = { id: 'short', name: 'A short one', moves: [moveOf(lift('squat'), g.share, 2), moveOf(lift('row'), g.share, 1)], byForm: true };
const PLAN: Item[] = DAYS.map((d) => ({ id: d.id, name: d.name, moves: movesOn(d.id, g.share, g.sets) }));
const length = (i: Item) => minutes(setsIn(i.moves)), words = (i: Item) => i.moves.map((m) => m.name.toLowerCase()).join(', ').replace(/^./, (c) => c.toUpperCase());

export function NoDates({ start }: VersionProps) {
  const { skin, short } = useUI(), again = start === 'again';
  const [tab, setTab] = useState<Tab>('today'), [screen, setScreen] = useState<Screen>(start === 'care' ? 'care' : start === 'queue' || again || start === 'empty' ? 'line' : 'dated'), [open, setOpen] = useState<string | null>(null), [log, setLog] = useState<Logged[]>([]), [justDone, setJustDone] = useState<Item | null>(null);
  const line = useUndo<Item[]>(start === 'empty' ? [] : again ? [PLAN[1], PLAN[2], PLAN[0]] : [SHORT, ...PLAN]), items = line.now, [first, ...rest] = items;
  useScreen(`${tab}-${screen}`);
  const move = (i: Item, to: 'front' | 'end' | 'out') => { const others = items.filter((x) => x.id !== i.id); setOpen(null); line.set(to === 'front' ? [i, ...others] : to === 'end' ? [...others, i] : others, to === 'front' ? `${i.name} is next.` : to === 'end' ? `${i.name} went to the end.` : `${i.name} is out of the line.`); };
  const home = (): Screen => (screen === 'dated' ? 'dated' : 'line'), go = (t: Tab) => { setTab(t); setScreen(home()); }, tabs = <Tabs tab={tab} onTab={go} names={screen === 'dated' ? undefined : { today: 'Up next' }} />;
  const finish = (l: Logged[]) => { setLog(l); if (!l.length) { setScreen('line'); return; } setJustDone(first); line.set(first.byForm ? rest : [...rest, first]); setScreen('done'); };

  if (screen === 'care') return <Care onBack={() => setScreen('line')} onHold={() => { setTab('today'); setScreen('held'); }} onCleared={() => setScreen('line')} />;
  if (screen === 'session' && first) return <Session moves={first.moves} onHurt={() => setScreen('care')} onDone={finish} onStop={finish} />;
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={go} gap="five-weeks" share={g.share} sets={g.sets} moves={first?.moves} names={screen === 'dated' ? undefined : { today: 'Up next' }} onStart={() => { setTab('today'); setScreen(first ? 'session' : 'line'); }} onHurt={() => setScreen('care')} change={screen === 'dated' ? { label: 'Take the dates off', go: () => { setTab('today'); setScreen('line'); } } : { label: 'Put the dates back', go: () => { setTab('today'); setScreen('dated'); } }} />;
  if (screen === 'held') return <Held tabs={tabs} onCleared={() => setScreen('line')} />;
  if (screen === 'dated') return (
    <Page tabs={tabs} gap={short ? 12 : 18} foot={<><Button testID="sbk-undate" label="Take the dates off" onPress={() => setScreen('line')} /><Button testID="sbk-keep" kind="plain" label="Keep the dates and start today" onPress={() => { line.set(PLAN); setScreen('line'); }} /></>}>
      <Txt role="title" header>Weeks don’t always go to plan</Txt>
      <Txt role="read">Your workouts can wait in a line instead. Do the first one whenever you’re ready, today or in a month.</Txt>
      <Box gap={short ? 10 : 16} t={4}>{DAYS.map((d) => <Box key={d.id} row gap={16}><Box w={64}><Txt strong accent>{d.short}</Txt><Txt role="small" soft>{d.date.replace(' January', ' Jan')}</Txt></Box><Box flex><Txt strong>{d.name}</Txt><Txt role="small" soft>{movesOn(d.id).map((m) => m.name).join(', ')}</Txt></Box></Box>)}</Box>
    </Page>
  );
  if (screen === 'done' && justDone) return (
    <Page tabs={tabs} gap={18} foot={first ? <Button testID="sbk-line" kind="quiet" label="See what’s waiting" onPress={() => setScreen('line')} /> : undefined}>
      <Txt role="title" header>{`${justDone.name} is done`}</Txt>
      <Txt>{`${log.length} ${log.length === 1 ? 'set' : 'sets'} logged. Week ${thisWeek()} counts.`}</Txt>
      {first ? <Appear delay={140} from={26}><Box p={22} gap={6} round={skin.corner} bg={skin.field}><Txt role="small" soft>Now first in line</Txt><Txt strong role="read">{first.name}</Txt><Txt>{`${length(first)} minutes. No day set.`}</Txt></Box></Appear> : null}
      <Txt soft>Tomorrow, next week or later: it stays first until you do it or move it.</Txt>
    </Page>
  );
  return (
    <Page tabs={tabs} pad={false} gap={0} cap={first ? skin.field : undefined}>
      {first ? (
        <Appear key={first.id} from={22}><Box bg={skin.field} x={skin.gutter} t={short ? 16 : 26} b={short ? 18 : 26} gap={short ? 8 : 12} mx={0}>
          <Box row between gap={10}><Txt role="small" soft flex>{first.byForm ? 'Form put this first' : 'First in line'}</Txt>{first.byForm ? <Word testID="sbk-out-short" label="Take it out" onPress={() => move(first, 'out')} /> : null}</Box>
          <Txt role="title" header>{first.name}</Txt>
          <Txt>{first.moves.map(named).join(', ')}</Txt>
          {first.byForm ? <Txt soft>It’s been five weeks, so here’s an easy one to begin with.</Txt> : again ? <Txt soft>You did one last week. This has been first ever since.</Txt> : null}
          <Box mt={4}><Button testID="sbk-start" label={`Start, about ${length(first)} min`} onPress={() => setScreen('session')} /></Box>
        </Box></Appear>
      ) : (
        <Box x={skin.gutter} t={24} gap={14}>
          <Txt role="title" header>Nothing in line</Txt><Txt>That’s allowed. Your plan and history are still here when you want them.</Txt>
          <Button testID="sbk-fill" label="Add my three workouts" onPress={() => line.set(PLAN, 'Three workouts are waiting.')} />
        </Box>
      )}
      <Box x={skin.gutter} t={14} gap={2}>
        <Undo what={line.what} onUndo={line.undo} />
        {rest.length ? <Txt role="small" soft>Then, whenever you like</Txt> : null}
        {rest.map((i) => (
          <Box key={i.id}>
            <Tap testID={`sbk-item-${i.id}`} label={`${i.name}, about ${length(i)} minutes`} expanded={open === i.id} onPress={() => setOpen(open === i.id ? null : i.id)} row between gap={12} y={10}><Box flex gap={1}><Txt strong role="read">{i.name}</Txt><Txt role="small" soft>{words(i)}</Txt></Box><Txt role="small" soft>{`${length(i)} min`}</Txt><Glyph name={open === i.id ? 'chevron-up' : 'chevron-down'} color={skin.soft} size={20} /></Tap>
            {open === i.id ? <Appear from={6}><Box row wrap gap={8} b={10}><Button small testID="sbk-front" kind="quiet" label="Do this next" onPress={() => move(i, 'front')} /><Button small testID="sbk-end" kind="quiet" label="Move to the end" onPress={() => move(i, 'end')} /><Button small testID="sbk-out" kind="plain" label="Take out" onPress={() => move(i, 'out')} /></Box></Appear> : null}
          </Box>
        ))}
        <Box row wrap gap={18} t={6}><Word testID="sbk-redate" label="Put the dates back" onPress={() => setScreen('dated')} /></Box>
        <CareLink onPress={() => setScreen('care')} />
      </Box>
    </Page>
  );
}
