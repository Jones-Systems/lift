// 1. Standard: today, already edited. Form has lightened today's workout by itself and marks every change where it happened,
// the way suggested edits show in a shared document. Each one can be kept, moved or put back; nothing has to be decided first.
import { useState } from 'react';
import { Appear, Box, Button, Glyph, Page, Stepper, Tabs, Tap, Txt, Undo, useScreen, useUI, useUndo, Word, type Tab, type VersionProps } from './kit';
import { DAYS, GAPS, isGap, kilos, lift, liftsOn, minutes, moveOf, named, reached, setsIn, thisWeek, type DayId, type Gap, type LiftId, type Logged, type Move } from './model';
import { Care, CareLink, Elsewhere, Held, Session } from './parts';

type Screen = 'today' | 'session' | 'done' | 'care' | 'held';
const ENDS = ['today', '19 January', '26 January', '2 February', '9 February'];

export function AlreadyEdited({ start }: VersionProps) {
  const { skin, short, roomy } = useUI(), gap: Gap = isGap(start) ? start : 'five-weeks', g = GAPS[gap], quiet = start === 'nothing', again = start === 'again';
  const suggest = (day: DayId, share: number, sets: number) => liftsOn(day).map((l) => moveOf(l, share, sets));
  const [tab, setTab] = useState<Tab>('today'), [screen, setScreen] = useState<Screen>(start === 'care' ? 'care' : 'today'), [open, setOpen] = useState<LiftId | null>(null), [day, setDay] = useState<DayId>(again ? 'thu' : 'tue');
  const plan = useUndo<{ moves: Move[]; weeks: number }>({ moves: quiet ? suggest('tue', 1, 9) : suggest(again ? 'thu' : 'tue', g.share, g.sets), weeks: quiet ? 0 : gap === 'ten-days' ? 1 : gap === 'five-weeks' ? 2 : 4 }), { moves, weeks } = plan.now;
  const [log, setLog] = useState<Logged[]>([]), [early, setEarly] = useState(false);
  useScreen(`${tab}-${screen}`);
  const marks = moves.reduce((n, m) => n + (m.kg !== lift(m.id).kg ? 1 : 0) + (m.sets !== lift(m.id).sets ? 1 : 0), 0), info = DAYS.find((d) => d.id === day)!;
  const change = (id: LiftId, to: Partial<Move>, what: string) => plan.set({ ...plan.now, moves: moves.map((m) => (m.id === id ? { ...m, ...to } : m)) }, what, id);
  const allBack = () => { setOpen(null); plan.set({ moves: moves.map((m) => moveOf(lift(m.id))), weeks: 0 }, 'Everything is as it was in your plan.', 'all'); };
  const setWeeks = (n: number) => { if (n === 0) allBack(); else plan.set({ ...plan.now, weeks: n }, `Lighter until ${ENDS[n]}.`, 'weeks'); };
  const go = (t: Tab) => { setTab(t); setScreen('today'); }, tabs = <Tabs tab={tab} onTab={go} />;

  if (screen === 'care') return <Care onBack={() => setScreen('today')} onHold={() => { setTab('today'); setScreen('held'); }} onCleared={() => setScreen('today')} />;
  if (screen === 'session') return <Session moves={moves} onHurt={() => setScreen('care')} onDone={(l) => { setLog(l); setEarly(false); setScreen('done'); }} onStop={(l) => { setLog(l); setEarly(true); setScreen(l.length ? 'done' : 'today'); }} />;
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={go} gap={gap} share={quiet || !weeks ? 1 : g.share} sets={quiet || !weeks ? 9 : g.sets} moves={moves} onStart={() => { setTab('today'); setScreen('session'); }} onHurt={() => setScreen('care')} change={{ label: 'See the changes on Today', go: () => go('today') }} />;
  if (screen === 'held') return <Held tabs={tabs} onCleared={() => setScreen('today')} />;
  if (screen === 'done') {
    const good = reached(moves, log), next = suggest('thu', good ? Math.min(1, g.share + 0.1) : g.share, g.sets);
    return (
      <Page tabs={tabs} foot={<Button testID="sbk-next" label="Show Thursday on Today" onPress={() => { setDay('thu'); plan.set({ moves: next, weeks }); setScreen('today'); }} />}>
        <Txt role="title" header>{`Week ${thisWeek()} has begun`}</Txt>
        <Txt>{`${log.length} ${log.length === 1 ? 'set' : 'sets'} logged. ${early ? 'You stopped when you wanted to, and the week still counts.' : 'One workout is enough for the week to count.'}`}</Txt>
        <Appear delay={120}><Box gap={8} p={20} round={skin.corner} bg={skin.field}>
          <Txt strong>Thursday is ready, with its own marks</Txt>
          <Txt>{next.map(named).join(', ')}.</Txt>
          <Txt role="small" soft>{good ? 'You finished every set, so Form suggests a little more than today’s share.' : 'Form kept the same share as today.'}</Txt>
        </Box></Appear>
      </Page>
    );
  }
  return (
    <Page tabs={tabs} gap={short ? 10 : 16} foot={<Button testID="sbk-start" label={`Start, about ${minutes(setsIn(moves))} min`} onPress={() => setScreen('session')} />}>
      <Box gap={6}>
        <Txt role="small" soft>{day === 'tue' ? `Tuesday 12 January, week ${thisWeek()}` : again ? `Tuesday 19 January, week ${thisWeek(1)}` : `${info.day} ${info.date}, week ${thisWeek()}`}</Txt>
        <Txt role="title" header>{info.name}</Txt>
        <Txt>{quiet ? 'Four days away. Nothing needed changing.' : again ? 'Thursday’s workout moved to today, with the same marks. Nothing else was added.' : marks ? 'Form suggested what’s marked. Tap any line to change it.' : 'Nothing is marked. This is your plan as it was.'}</Txt>
        {plan.where === 'all' ? <Undo what={plan.what} onUndo={plan.undo} /> : null}
      </Box>
      <Box gap={short ? 0 : 4}>
        {moves.map((m) => { const was = lift(m.id), isOpen = open === m.id, kgOff = m.kg !== was.kg, setsOff = m.sets !== was.sets; return (
          <Box key={m.id}>
            <Tap testID={`sbk-edit-${m.id}`} label={`${m.name}, ${m.sets} sets of ${m.reps} at ${kilos(m.kg)}${kgOff || setsOff ? `, in your plan ${was.sets} sets at ${kilos(was.kg)}` : ''}`} expanded={isOpen} onPress={() => setOpen(isOpen ? null : m.id)} y={9} gap={5}>
              <Box row between gap={8}><Txt strong role="read" flex>{m.name}</Txt><Glyph name={isOpen ? 'chevron-up' : 'chevron-down'} color={skin.soft} size={20} /></Box>
              <Box row wrap gap={6}><Mark now={`${m.sets} sets`} was={setsOff ? String(was.sets) : null} /><Txt>{`of ${m.reps} at`}</Txt><Mark now={kilos(m.kg)} was={kgOff ? kilos(was.kg) : null} /></Box>
            </Tap>
            {isOpen ? (
              <Appear from={6}><Box gap={8} b={10}>
                <Box row gap={18}>
                  <Stepper wide testID="sbk-edit-kg" label={`${m.name} weight`} unit="kg" value={String(m.kg)} less={m.kg! <= m.step} onLess={() => change(m.id, { kg: m.kg! - m.step }, `${m.name} is now ${kilos(m.kg! - m.step)}.`)} onMore={() => change(m.id, { kg: m.kg! + m.step }, `${m.name} is now ${kilos(m.kg! + m.step)}.`)} />
                  <Stepper wide testID="sbk-edit-sets" label={`${m.name} sets`} unit={m.sets === 1 ? 'set' : 'sets'} value={String(m.sets)} less={m.sets <= 1} onLess={() => change(m.id, { sets: m.sets - 1 }, `${m.name} has a set less.`)} onMore={() => change(m.id, { sets: m.sets + 1 }, `${m.name} has a set more.`)} />
                </Box>
                {kgOff || setsOff ? <Box row><Word testID="sbk-put-back" label={`Put back ${was.sets} sets at ${kilos(was.kg)}`} onPress={() => change(m.id, { kg: was.kg, sets: was.sets }, `${m.name} is as it was in your plan.`)} /></Box> : null}
              </Box></Appear>
            ) : null}
            {plan.where === m.id ? <Undo what={plan.what} onUndo={plan.undo} /> : null}
          </Box>); })}
      </Box>
      {marks ? <Box row><Word testID="sbk-all-back" label="Put everything back" onPress={allBack} /></Box> : null}
      {weeks ? (
        <Box gap={6}>
          <Txt soft>{`You last trained on ${g.since.replace(/^\w+ /, '')}. A lighter weight is only a suggestion: how it feels today decides.`}</Txt>
          <Box row between gap={10}><Txt flex>{`Lighter until ${ENDS[weeks]}`}</Txt><Box w={roomy ? 210 : 172}><Stepper wide testID="sbk-weeks" label="Lighter weeks" unit={weeks === 1 ? 'week' : 'weeks'} value={String(weeks)} onLess={() => setWeeks(weeks - 1)} onMore={() => setWeeks(weeks + 1)} more={weeks >= 4} /></Box></Box>
          {plan.where === 'weeks' ? <Undo what={plan.what} onUndo={plan.undo} /> : null}
        </Box>
      ) : null}
      <CareLink onPress={() => setScreen('care')} />
    </Page>
  );
}
/** The new value on a tint, with what it replaced beside it. */
function Mark({ now, was }: { now: string; was: string | null }) {
  const { skin } = useUI();
  if (!was) return <Txt>{now}</Txt>;
  return <Box row gap={6}><Box x={8} y={2} round={8} bg={skin.tint}><Txt strong color={skin.accent}>{now}</Txt></Box><Txt soft struck label={`was ${was}`}>{was}</Txt></Box>;
}
