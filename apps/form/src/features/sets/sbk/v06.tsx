// 6. Refined: five minutes is the day. The first day back is one movement without weight, and it is complete as it is. Later
// days grow only when someone says yes to more, and they stay the same size for as long as someone is away.
import { useEffect, useState } from 'react';
import { Figure } from './figure/Figure';
import type { FigureMove } from './figure/moves';
import { Box, Button, Glyph, Page, Tabs, Tap, Txt, Undo, useScreen, useUI, useUndo, Word, type Tab, type VersionProps } from './kit';
import { kilos, movesOn, thisWeek } from './model';
import { Care, CareLink, Elsewhere, Held, Session } from './parts';

type Screen = 'day' | 'go' | 'after' | 'session' | 'care' | 'held';
const MOVES: readonly { id: string; move: FigureMove; name: string; many: string; how: string; reps: number }[] = [
  { id: 'squat', move: 'air', name: 'Squat', many: 'slow squats', how: 'Arms out in front. Sit down as far as feels easy, then stand tall.', reps: 8 },
  { id: 'calf', move: 'calf', name: 'Calf raise', many: 'calf raises', how: 'Rest a hand on a wall. Rise onto your toes, pause, and lower slowly.', reps: 10 },
  { id: 'pushup', move: 'pushup', name: 'Push-up', many: 'push-ups', how: 'On the floor, or with your hands on a kitchen counter. Keep one long line.', reps: 5 },
];
const SIZE = ['', 'One movement', 'Two movements', 'Three movements', 'Your plan, lighter'], ROUNDS = 5, MINUTE = 60;

export function FiveMinutes({ start }: VersionProps) {
  const { skin, short, calm, h, roomy } = useUI(), again = start === 'again';
  const [tab, setTab] = useState<Tab>('today'), [screen, setScreen] = useState<Screen>(start === 'care' ? 'care' : start === 'after' ? 'after' : 'day'), [at, setAt] = useState(0), [day, setDay] = useState(0), [playing, setPlaying] = useState(false), size = useUndo(1);
  const [round, setRound] = useState(start === 'after' ? ROUNDS : 0), [left, setLeft] = useState(MINUTE), [paused, setPaused] = useState(false), m = MOVES[at], count = Math.min(3, day ? size.now : 1);
  useScreen(`${tab}-${screen}-${day}`);
  const nextMinute = () => {
    if (round + 1 < ROUNDS) { setRound(round + 1); setLeft(MINUTE); return; }
    if (at < count - 1 && day) { setAt(at + 1); setRound(0); setLeft(MINUTE); return; }
    setRound(ROUNDS); setScreen('after');
  };
  // One minute at a time, only after someone presses Begin. The last one ends the day by itself.
  useEffect(() => { if (screen !== 'go' || paused) return undefined; const id = setInterval(() => setLeft((s) => s - 1), 1000); return () => clearInterval(id); }, [screen, paused]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (screen === 'go' && left <= 0) nextMinute(); }, [left]);
  const begin = () => { if (day && size.now === 4) { setScreen('session'); return; } if (day) setAt(0); setRound(0); setLeft(MINUTE); setPaused(false); setScreen('go'); };
  const go = (t: Tab) => { setTab(t); if (screen === 'go') setScreen('day'); }, tabs = <Tabs tab={tab} onTab={go} />, stage = Math.round(h * (roomy ? 0.24 : short ? 0.34 : 0.42)), plan = movesOn('thu', 0.6, 2);

  if (screen === 'care') return <Care onBack={() => setScreen('day')} onHold={() => { setTab('today'); setScreen('held'); }} onCleared={() => setScreen('day')} />;
  if (screen === 'session') return <Session moves={plan} onHurt={() => setScreen('care')} onDone={() => { setRound(ROUNDS); setScreen('after'); }} onStop={(l) => { setRound(l.length ? ROUNDS : 0); setScreen(l.length ? 'after' : 'day'); }} />;
  if (screen === 'go') return (
    <Page gap={short ? 8 : 14} foot={(
      <Box gap={8}>
        <Box row gap={12}><Button flex kind="quiet" testID="sbk-pause" label={paused ? 'Go on' : 'Pause'} onPress={() => setPaused(!paused)} /><Button flex testID="sbk-minute" label={round + 1 < ROUNDS ? 'Next minute' : 'Finish'} onPress={nextMinute} /></Box>
        <Box row between wrap><Word testID="sbk-hurt" label="Something hurts" onPress={() => setScreen('care')} /><Word testID="sbk-enough" label="That’s enough today" onPress={() => { setRound(left < MINUTE - 15 ? round + 1 : round); setScreen('after'); }} /></Box>
      </Box>
    )}>
      <Figure move={m.move} playing={!paused && !calm} ground={skin.paper} mat={skin.quiet} height={stage} label={`${m.name}. ${m.how}`} />
      <Box row gap={6}>{Array.from({ length: ROUNDS }, (_, i) => <Box key={i} flex h={6} round={3} bg={i < round ? skin.accent : i === round ? skin.mat : skin.quiet} />)}</Box>
      <Box row between gap={10}><Txt role="title" header>{`Minute ${round + 1} of ${ROUNDS}`}</Txt><Txt role="number" soft>{`0:${String(Math.max(0, Math.min(MINUTE - 1, left))).padStart(2, '0')}`}</Txt></Box>
      <Txt role="read">{`${m.reps} ${m.many}, then rest until the minute is up.`}</Txt>
    </Page>
  );
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={go} gap="four-months" share={0.5} sets={2} moves={[{ id: 'squat', name: 'Squat, no weight', kg: null, step: 1, sets: 1, reps: 8, cue: MOVES[0].how }]} onStart={() => { setTab('today'); begin(); }} onHurt={() => setScreen('care')} change={{ label: 'See today’s five minutes', go: () => { setTab('today'); setScreen('day'); } }} />;
  if (screen === 'held') return <Held tabs={tabs} onCleared={() => setScreen('day')} />;
  if (screen === 'after') return (
    <Page tabs={tabs} gap={short ? 12 : 22} foot={<Button testID="sbk-thursday" kind="quiet" label="Show me Thursday" onPress={() => { setDay(1); setAt(0); setScreen('day'); }} />}>
      <Txt role="title" header>{round ? 'That was today' : 'Another time, then'}</Txt>
      <Txt>{round >= ROUNDS ? `Week ${thisWeek()} has begun, and there’s nothing left to do.` : round ? `${round} ${round === 1 ? 'minute' : 'minutes'}, and week ${thisWeek()} has begun. That’s a whole day here.` : 'Nothing was logged, and nothing is waiting for you.'}</Txt>
      <Box gap={2}>
        <Txt strong>How big should Thursday be?</Txt>
        {[1, 2, 3, 4].map((n) => (
          <Tap key={n} testID={`sbk-size-${n}`} role="radio" selected={size.now === n} label={SIZE[n]} onPress={() => { if (n !== size.now) size.set(n, `Thursday: ${SIZE[n].toLowerCase()}.`); }} row between gap={12} x={18} y={short ? 4 : 12} round={skin.corner} bg={size.now === n ? skin.field : undefined}>
            <Txt role="read" size={21} flex>{SIZE[n]}</Txt><Txt role="small" soft>{n < 4 ? `${n * 5} min` : '25 min'}</Txt>{size.now === n ? <Glyph name="check" size={20} color={skin.accent} /> : null}
          </Tap>
        ))}
        <Undo what={size.what} onUndo={size.undo} />
      </Box>
      <Txt soft>It stays that size until you change it, even if you’re away again.</Txt>
    </Page>
  );
  const whole = day > 0 && size.now === 4;
  return (
    <Page tabs={tabs} gap={short ? 6 : 12} foot={<Button testID="sbk-begin" label={whole ? 'Start, about 25 min' : `Begin ${count * 5} minutes`} onPress={begin} />}>
      {whole ? null : <Figure move={m.move} playing={playing} ground={skin.paper} mat={skin.quiet} height={stage} label={`${m.name}. ${m.how}`} />}
      <Box row between gap={10}><Txt role="small" soft flex>{day ? 'Thursday 14 January' : again ? 'Sunday 24 January' : 'Tuesday 12 January'}</Txt>{whole ? null : <Word testID="sbk-watch" label={playing ? 'Pause' : 'Watch it'} onPress={() => setPlaying(!playing)} />}</Box>
      <Txt role="title" header>{whole ? 'Your plan, lighter' : again ? 'Still five minutes' : day && count > 1 ? `${SIZE[count]}, ${count * 5} minutes` : `${day ? 'Thursday' : 'Today'} is five minutes`}</Txt>
      <Txt>{whole ? `${plan.map((x) => `${x.name} ${kilos(x.kg)}`).join(', ')}. The weights are a suggestion.` : again ? 'You were away again, and the day didn’t grow. One movement, whenever you like.' : count > 1 ? `${MOVES.slice(0, count).map((x, i) => (i ? x.name.toLowerCase() : x.name)).join(', ')}. Nothing to lift.` : `${m.name}s, with nothing to lift. That’s the whole ${day ? 'day' : 'first day'}.`}</Txt>
      {day ? <Box row><Word testID="sbk-resize" label="Make it smaller or bigger" onPress={() => setScreen('after')} /></Box> : (
        <Box row wrap gap={8}>
          {MOVES.map((x, i) => <Tap key={x.id} testID={`sbk-move-${x.id}`} role="radio" selected={i === at} label={x.name} onPress={() => setAt(i)} x={16} middle round={skin.radius} bg={i === at ? skin.tint : skin.quiet}><Txt role="small" strong={i === at}>{x.name}</Txt></Tap>)}
        </Box>
      )}
      <CareLink onPress={() => setScreen('care')} />
    </Page>
  );
}
