// 3. Standard: three ways in. The first screen is one decision: carry on, ease in, or change the plan. Each way opens in
// place and shows what today would hold, like routes on a map before setting off. The other two stay in reach all week.
import { useState } from 'react';
import { Animated } from 'react-native';
import { Appear, Box, boxStyle, Button, Page, Stepper, Tabs, Tap, Txt, Undo, useGlide, useScreen, useUI, useUndo, Word, type Tab, type VersionProps } from './kit';
import { GAPS, isGap, kilos, lift, minutes, movesOn, setsIn, shortName, thisWeek, type Gap, type Logged, type Move } from './model';
import { Figure } from './figure/Figure';
import { Care, CareLink, Elsewhere, Held, Session } from './parts';

type Way = 'carry' | 'ease' | 'change';
type Screen = 'ways' | 'today' | 'session' | 'done' | 'care' | 'held' | 'later';
const NAME: Record<Way, string> = { carry: 'Carry on', ease: 'Ease in', change: 'Change the plan' };
const ORDER: readonly Way[] = ['carry', 'ease', 'change'];
const DAY_WORDS: Record<number, string> = { 1: 'Tuesdays', 2: 'Tuesdays and Saturdays', 3: 'Tuesdays, Thursdays and Saturdays', 4: 'Tuesdays, Thursdays, Saturdays and Sundays' };
const list = (m: readonly Move[]) => m.map((x) => `${x.name.toLowerCase()} ${kilos(x.kg)}`).join(', ').replace(/^./, (c) => c.toUpperCase());

export function ThreeWays({ start }: VersionProps) {
  const { skin, short, roomy, h } = useUI(), gap: Gap = isGap(start) ? start : 'five-weeks', g = GAPS[gap], again = start === 'again';
  const [tab, setTab] = useState<Tab>('today'), [screen, setScreen] = useState<Screen>(start === 'care' ? 'care' : start === 'later' ? 'later' : again ? 'today' : 'ways'), [open, setOpen] = useState<Way>(gap === 'ten-days' ? 'carry' : gap === 'four-months' ? 'change' : 'ease');
  const way = useUndo<Way>(open), [days, setDays] = useState(2), [mins, setMins] = useState(25), [log, setLog] = useState<Logged[]>([]);
  useScreen(`${tab}-${screen}-${open}`);
  const movesFor = (w: Way): Move[] => { const m = movesOn('tue', w === 'carry' ? 1 : g.share, w === 'carry' ? 9 : w === 'ease' ? g.sets : 2); return w === 'change' ? m.slice(0, mins < 20 ? 1 : mins < 35 ? 2 : 3) : m; };
  const moves = movesFor(way.now), go = (t: Tab) => { setTab(t); if (screen !== 'ways') setScreen(screen === 'later' ? 'later' : 'today'); }, tabs = <Tabs tab={tab} onTab={go} />;
  const length = (w: Way) => (w === 'change' ? mins : minutes(setsIn(movesFor(w))));
  const choose = (w: Way) => { way.set(w); setScreen('today'); };
  const turn = (w: Way) => { if (w !== way.now) way.set(w, `${NAME[w]} from now: squat ${kilos(movesFor(w)[0].kg)}, about ${length(w)} minutes.`); };

  if (screen === 'care') return <Care onBack={() => setScreen(again ? 'today' : 'ways')} onHold={() => { setTab('today'); setScreen('held'); }} onCleared={() => setScreen('ways')} />;
  if (screen === 'session') return <Session moves={moves} onHurt={() => setScreen('care')} onDone={(l) => { setLog(l); setScreen('done'); }} onStop={(l) => { setLog(l); setScreen(l.length ? 'done' : 'today'); }} />;
  const Room = roomy ? Scrolls : Fits;
  if (screen === 'ways') return (
    <Room>
      <Box x={skin.gutter} b={short ? 8 : 14} t={8} gap={4}><Txt role="title" header>Which way in?</Txt>{short && roomy ? null : <Txt soft>{`Your plan is where you left it on ${g.month}.`}</Txt>}</Box>
      {ORDER.map((w, i) => (
        <Door key={w} way={w} open={open === w} onOpen={() => setOpen(w)} tone={open === w ? skin.field : i % 2 ? skin.paper : skin.quiet} hint={w === 'carry' ? 'Same weights, same days' : w === 'ease' ? `Lighter for ${gap === 'ten-days' ? 'a week' : gap === 'five-weeks' ? 'two weeks' : 'four weeks'}` : 'Other days, or less time'}>
          {w === 'change' ? (
            <Box gap={short ? 8 : 14}>
              <Txt>{`${mins} minutes on ${DAY_WORDS[days]}. The same lifts and all your history.`}</Txt>
              <Box row between gap={10}><Txt flex>Days a week</Txt><Box w={170}><Stepper wide on testID="sbk-days" label="Days a week" value={String(days)} less={days <= 1} more={days >= 4} onLess={() => setDays(days - 1)} onMore={() => setDays(days + 1)} /></Box></Box>
              <Box row between gap={10}><Txt flex>Minutes</Txt><Box w={170}><Stepper wide on testID="sbk-mins" label="Minutes each time" value={String(mins)} less={mins <= 10} more={mins >= 55} onLess={() => setMins(mins - 5)} onMore={() => setMins(mins + 5)} /></Box></Box>
            </Box>
          ) : (
            <Box gap={short ? 6 : 12}>
              <Txt>{w === 'carry' ? `The weights you used on ${g.month}. Drop any of them once you’re there.` : `${g.sets} sets instead of 3 and lighter weights. A suggestion you can change, end or stretch.`}</Txt>
              <Box gap={short ? 2 : 10}>
                <Txt strong>{`Today, about ${length(w)} minutes`}</Txt>
                {short || roomy ? <Txt>{list(movesFor(w))}</Txt> : <Box row gap={26}>{movesFor(w).map((m) => <Box key={m.id}><Txt role="number">{kilos(m.kg)}</Txt><Txt role="small" soft>{shortName(m.id)}</Txt></Box>)}</Box>}
              </Box>
            </Box>
          )}
          {short || roomy || w === 'change' ? null : <Figure move="squat" playing={false} ground={skin.field} mat={skin.tint} height={Math.round(h * 0.23)} label="A goblet squat, half way down" />}
          <Button testID={`sbk-go-${w}`} label={w === 'carry' ? 'Carry on' : w === 'ease' ? 'Ease in' : 'Use this plan'} onPress={() => choose(w)} />
        </Door>
      ))}
      <Box row between wrap x={skin.gutter - 2} b={short ? 4 : 14} t={2} gap={6} bg={skin.quiet}><Word testID="sbk-care" label="Been unwell, or hurting?" onPress={() => setScreen('care')} /><Word testID="sbk-later" label="Not today" onPress={() => setScreen('later')} /></Box>
    </Room>
  );
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={go} gap={gap} share={way.now === 'carry' ? 1 : g.share} sets={way.now === 'carry' ? 9 : g.sets} moves={moves} onStart={() => { setTab('today'); setScreen('session'); }} onHurt={() => setScreen('care')} change={{ label: 'Choose another way in', go: () => { setTab('today'); setScreen('ways'); } }} />;
  if (screen === 'held') return <Held tabs={tabs} onCleared={() => setScreen('ways')} />;
  if (screen === 'later') return (
    <Page tabs={tabs} gap={18} foot={<Button testID="sbk-ways" label="See the three ways in" onPress={() => setScreen('ways')} />}>
      <Txt role="small" soft>Tuesday 12 January</Txt><Txt role="title" header>Nothing planned today</Txt>
      <Txt>No day has a workout on it until you pick a way in. There’s no reminder set either.</Txt>
    </Page>
  );
  if (screen === 'done') return (
    <Page tabs={tabs} gap={18} foot={<Button kind="quiet" label="Back to Today" onPress={() => setScreen('today')} />}>
      <Txt role="title" header>{`Week ${thisWeek()} has begun`}</Txt>
      <Txt>{`${log.length} ${log.length === 1 ? 'set' : 'sets'} logged. How does this way suit you so far?`}</Txt>
      <Switch now={way.now} onTurn={turn} /><Undo what={way.what} onUndo={way.undo} />
      <Txt soft>You can change over after any workout. What you’ve logged stays.</Txt>
    </Page>
  );
  return (
    <Page tabs={tabs} gap={short ? 12 : 18} foot={<Button testID="sbk-start" label={`Start, about ${length(way.now)} min`} onPress={() => setScreen('session')} />}>
      <Switch now={way.now} onTurn={turn} /><Undo what={way.what} onUndo={way.undo} />
      <Box gap={6}><Txt role="small" soft>{again ? 'Thursday 21 January' : `Tuesday 12 January, week ${thisWeek()}`}</Txt><Txt role="title" header>Legs and pull</Txt>
        {again ? <Txt>You went away again two days in. You’re still easing in, from the same workout. The days simply moved.</Txt> : null}</Box>
      {moves.map((m) => <Box key={m.id} row between gap={12} y={4}><Box flex><Txt strong role="read">{m.name}</Txt><Txt soft>{`${m.sets} sets of ${m.reps}`}</Txt></Box><Txt role="number">{kilos(m.kg)}</Txt></Box>)}
      {way.now === 'ease' ? <Txt role="small" soft>{`Your plan has ${kilos(lift('squat').kg)} for the squat. It comes back a step at a time, or whenever you choose Carry on.`}</Txt> : null}
      <CareLink onPress={() => setScreen('care')} />
    </Page>
  );
}
/** All three ways, always at the top of Today, so changing over is one tap and not a new start. */
function Switch({ now, onTurn }: { now: Way; onTurn: (w: Way) => void }) {
  const { skin, roomy } = useUI();
  return (
    <Box row={!roomy} p={4} round={skin.radius} bg={skin.quiet}>
      {ORDER.map((w) => <Tap key={w} testID={`sbk-turn-${w}`} role="radio" selected={w === now} label={NAME[w]} onPress={() => onTurn(w)} flex={roomy ? undefined : true} minH={46} center middle round={skin.radius - 4} bg={w === now ? skin.raised : undefined}><Txt role="small" strong={w === now} color={w === now ? skin.accent : skin.soft}>{w === 'change' ? 'Change' : NAME[w]}</Txt></Tap>)}
    </Box>
  );
}
/** A full-width way in. The open one takes the room; the others keep their name and one line. */
const FILL = { flexGrow: 1 } as const;
/** The three doors fill the phone. At large text they need more than that, and the page scrolls. */
const Fits = ({ children }: { children: React.ReactNode }) => { const { skin, short } = useUI(); return <Box flex bg={skin.paper} t={short ? 10 : 18}>{children}</Box>; };
const Scrolls = ({ children }: { children: React.ReactNode }) => <Page pad={false} gap={0}>{children}</Page>;
function Door({ way, open, onOpen, tone, hint, children }: { way: Way; open: boolean; onOpen: () => void; tone: string; hint: string; children: React.ReactNode }) {
  const { skin, short } = useUI(), grow = useGlide(open ? 1 : 0, 360);
  return (
    <Animated.View style={[boxStyle({ bg: tone, x: skin.gutter, clip: true, middle: !open }), { flexGrow: grow, flexShrink: 0 }]}>
      <Tap testID={`sbk-door-${way}`} onPress={onOpen} expanded={open} label={`${NAME[way]}. ${hint}`} y={short ? 8 : 14} gap={2} minH={short ? 60 : 78} middle><Txt role="heading" size={open ? 28 : 21}>{NAME[way]}</Txt><Txt role="small" soft>{hint}</Txt></Tap>
      {open ? <Appear from={8} style={FILL}><Box flex between gap={short ? 10 : 18} b={short ? 12 : 20}>{children}</Box></Appear> : null}
    </Animated.View>
  );
}
