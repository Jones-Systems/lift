// What every version needs but none is about: the workout itself, the "see someone first" screen, and the rest of the app,
// so that no tab is a dead end.
import { useState, type ReactNode } from 'react';
import { Appear, Bar, Box, Button, Field, Page, Stepper, Tabs, Tap, Txt, useUI, Glyph, Word, type Tab } from './kit';
import { Figure } from './figure/Figure';
import { DAYS, GAPS, kilos, LIFTS, lift, minutes, movesOn, named, needsCare, setsIn, thisWeek, WEEKS_DONE, type Gap, type Logged, type Move } from './model';

/* ---------------- see someone first ---------------- */

/** No workout, no advice about the problem, and nothing kept. The plan simply waits. */
export function Care({ onBack, onHold, onCleared }: { onBack: () => void; onHold: () => void; onCleared: () => void }) {
  const { skin } = useUI();
  return (
    <Page top={<Bar back="Back" onBack={onBack} />} gap={18} foot={<><Button testID="sbk-hold" label="Hold my plan" onPress={onHold} /><Button testID="sbk-cleared" kind="plain" label="I’ve been told I can train" onPress={onCleared} /></>}>
      <Txt role="title" header>See someone first</Txt>
      <Txt>After an illness, an operation, chest pain, dizziness or a new pain, check with your doctor or physiotherapist before you train. Form can’t judge this, so it won’t suggest a workout.</Txt>
      <Box p={18} round={skin.corner} bg={skin.careTint}><Txt strong color={skin.care}>Chest pain or trouble breathing right now? Call your local emergency number.</Txt></Box>
      <Box gap={6}><Txt strong>Worth asking them</Txt><Txt soft>Which movements should I leave out for now? How hard can I work? When should we look at it again?</Txt></Box>
      <Txt role="small" soft>Your plan and goals wait as they are. Form doesn’t save what you tell it here.</Txt>
    </Page>
  );
}
export function Held({ onCleared, tabs }: { onCleared: () => void; tabs?: ReactNode }) {
  return (
    <Page tabs={tabs} gap={18} foot={<Button testID="sbk-cleared" kind="quiet" label="I’ve been told I can train" onPress={onCleared} />}>
      <Txt role="small" soft>Tuesday 12 January</Txt>
      <Txt role="title" header>Your plan is on hold</Txt>
      <Txt>It waits until you say so. There is no end date, because a date can’t tell whether you’re ready.</Txt>
      <Txt soft>{`${WEEKS_DONE} weeks, every weight and every note are where you left them. Goals are paused too, so nothing adds up while you rest.`}</Txt>
    </Page>
  );
}

/* ---------------- a workout ---------------- */

/** One set at a time. Weight, reps and Log stay in the same place from the first set to the last. */
export function Session({ moves, onDone, onStop, onHurt, note }: { moves: readonly Move[]; onDone: (log: Logged[]) => void; onStop: (log: Logged[]) => void; onHurt: () => void; note?: string }) {
  const { skin, short, roomy, h } = useUI(), [show, setShow] = useState(false), [log, setLog] = useState<Logged[]>([]), [draft, setDraft] = useState<{ at: number; kg: number | null; reps: number }>({ at: 0, kg: moves[0].kg, reps: moves[0].reps });
  const m = moves[draft.at], body = m.shows === undefined ? m.id : m.shows, done = log.filter((x) => x.id === m.id), last = draft.at === moves.length - 1, full = done.length >= m.sets;
  const add = () => {
    const next = [...log, { id: m.id, kg: draft.kg, reps: draft.reps, set: done.length + 1 }]; setLog(next);
    if (done.length + 1 < m.sets) return;
    if (last) onDone(next); else { const n = moves[draft.at + 1]; setShow(false); setDraft({ at: draft.at + 1, kg: n.kg, reps: n.reps }); }
  };
  return (
    <Page scrollKey={m.id} top={<Bar back="Stop here" onBack={() => onStop(log)} right={<Txt role="small" soft>{`${draft.at + 1} of ${moves.length}`}</Txt>} />} gap={short ? 10 : 18}
      foot={(
        <Box gap={12}>
          <Box row={!roomy} gap={roomy ? 8 : 18}>
            {m.kg === null ? null : <Stepper wide testID="sbk-kg" label="Weight" unit="kg" value={String(draft.kg)} onLess={() => setDraft({ ...draft, kg: Math.max(m.step, draft.kg! - m.step) })} onMore={() => setDraft({ ...draft, kg: draft.kg! + m.step })} />}
            <Stepper wide testID="sbk-reps" label="Reps" unit={draft.reps === 1 ? 'rep' : 'reps'} value={String(draft.reps)} onLess={() => setDraft({ ...draft, reps: Math.max(1, draft.reps - 1) })} onMore={() => setDraft({ ...draft, reps: draft.reps + 1 })} />
          </Box>
          <Button testID="sbk-log" label={full ? 'Next' : `Log set ${done.length + 1} of ${m.sets}`} icon="check" onPress={add} />
        </Box>
      )}>
      <Txt role="title" header>{m.name}</Txt>
      <Txt role="read" size={short ? undefined : skin.size.heading}>{m.cue}</Txt>
      {roomy || !body ? null : <Box mx={-skin.gutter}><Figure move={body} playing={show} ground={skin.paper} mat={skin.quiet} height={Math.round(h * (short ? 0.27 : 0.34))} label={`${m.name}. ${m.cue}`} /></Box>}
      <Box row wrap gap={8}>
        {Array.from({ length: m.sets }, (_, i) => { const d = done[i]; return (
          <Box key={i} row gap={6} x={14} y={8} minH={44} round={22} bg={d ? skin.tint : i === done.length ? skin.quiet : undefined} border={d || i === done.length ? undefined : skin.line}>
            {d ? <Glyph name="check" size={16} color={skin.accent} /> : null}<Txt role="small" soft={!d && i !== done.length}>{d ? `${kilos(d.kg)} × ${d.reps}` : `Set ${i + 1}`}</Txt>
          </Box>); })}
      </Box>
      <Box row wrap gap={20}>{roomy || !body ? null : <Word testID="sbk-show" label={show ? 'Hold still' : 'Show me'} onPress={() => setShow(!show)} />}<Word testID="sbk-hurt" label="Something hurts" onPress={onHurt} /></Box>
      {note ? <Txt role="small" soft>{note}</Txt> : null}
      {last ? null : <Txt role="small" soft>{`Then ${moves[draft.at + 1].name.toLowerCase()}. Rest as long as you like between sets.`}</Txt>}
    </Page>
  );
}

/* ---------------- the rest of the app ---------------- */

const line = (moves: readonly Move[]) => moves.map(named).join(', ');
/** The tabs a version isn't about, telling the same story in the same words: everything is still here. */
export function Elsewhere({ tab, onTab, gap, share = 1, sets = 9, moves, onStart, onHurt, change, names }: {
  tab: Exclude<Tab, 'today'>; onTab: (t: Tab) => void; gap: Gap; share?: number; sets?: number; moves?: readonly Move[]; onStart: () => void; onHurt: () => void; /** Where this version lets people change things. */ change: { label: string; go: () => void }; names?: Partial<Record<Tab, string>>;
}) {
  const { skin } = useUI(), tabs = <Tabs tab={tab} onTab={onTab} names={names} />, today = moves ?? movesOn('tue', share, sets), g = GAPS[gap];
  const [said, setSaid] = useState<string | null>(null), [draft, setDraft] = useState('');
  const say = (text: string) => { if (!text.trim()) return; if (needsCare(text)) { setDraft(''); onHurt(); return; } setSaid(text.trim()); setDraft(''); };
  if (tab === 'workout') return (
    <Page tabs={tabs} foot={<Button testID="sbk-start" label="Start workout" onPress={onStart} />}>
      <Txt role="title" header>{today.length > 1 ? 'Legs and pull' : today[0].name}</Txt>
      <Txt soft>{`About ${minutes(setsIn(today))} minutes. It starts when you say so.`}</Txt>
      {today.map((m) => <Box key={m.id} gap={2} y={4}><Txt strong role="read">{m.name}</Txt><Txt soft>{`${m.sets} ${m.sets === 1 ? 'set' : 'sets'} of ${m.reps}${m.kg === null ? '' : ` at ${kilos(m.kg)}`}`}</Txt></Box>)}
    </Page>
  );
  if (tab === 'plan') return (
    <Page tabs={tabs} gap={20}>
      <Box gap={6}><Txt role="title" header>Your plan</Txt><Txt soft>{`Week ${thisWeek()}. The same three days, whenever you start.`}</Txt></Box>
      {DAYS.map((d) => <Box key={d.id} gap={2}><Txt strong role="read">{`${d.day}, ${d.name.toLowerCase()}`}</Txt><Txt soft>{line(movesOn(d.id, share, sets))}</Txt></Box>)}
      <Box row><Word label={change.label} onPress={change.go} /></Box>
    </Page>
  );
  if (tab === 'coach') return (
    <Page tabs={tabs} foot={<Field testID="sbk-ask" value={draft} onChange={setDraft} onSend={() => say(draft)} label="Write to Coach" placeholder="Write to Coach" />}>
      <Txt role="title" header>Anything you’d like to change?</Txt>
      <Txt soft>You don’t have to say why you were away.</Txt>
      {said ? <Appear key={said}><Box gap={8}><Txt role="small" soft>{`You wrote: ${said}`}</Txt><Txt role="read">I can change the days, the length or the weights. Nothing changes until you’ve seen it.</Txt></Box></Appear> : null}
      <Box gap={10}><Button kind="quiet" label={change.label} onPress={change.go} /><Button kind="quiet" label="Something hurts, or I’ve been unwell" onPress={onHurt} /></Box>
    </Page>
  );
  return (
    <Page tabs={tabs} gap={18}>
      <Box gap={2}><Txt role="huge" color={skin.accent}>{String(WEEKS_DONE)}</Txt><Txt role="read" header>weeks with a workout in them</Txt></Box>
      <Txt>{`Your next workout makes it ${thisWeek()}. Time away doesn’t take any off.`}</Txt>
      <Box gap={12}>{(['squat', 'row', 'press'] as const).map((id) => <Box key={id} row between gap={12}><Txt flex>{lift(id).name}</Txt><Txt soft>{`${kilos(lift(id).kg)} on ${g.month}`}</Txt></Box>)}</Box>
      <Txt role="small" soft>{`${LIFTS.length} lifts and ${WEEKS_DONE} weeks of notes are kept on your account. Only you see them.`}</Txt>
    </Page>
  );
}
/** One line that is always near the start of a way back in. */
export const CareLink = ({ onPress }: { onPress: () => void }) => <Box row mt={-10}><Word testID="sbk-care" label="Been unwell, or does something hurt?" onPress={onPress} /></Box>;
/** A row that opens in place, with a sign of which way it goes. */
export function Fold({ title, open, onPress, children, testID }: { title: string; open: boolean; onPress: () => void; children: ReactNode; testID?: string }) {
  const { skin } = useUI();
  return <Box><Tap testID={testID} onPress={onPress} expanded={open} label={title} row between gap={12}><Txt strong flex>{title}</Txt><Glyph name={open ? 'chevron-up' : 'chevron-down'} color={skin.accent} /></Tap>{open ? <Appear from={6}>{children}</Appear> : null}</Box>;
}
/** An answer is a line of words, not a box. */
export function Answer({ title, about, onPress, testID }: { title: string; about: string; onPress: () => void; testID: string }) {
  const { skin, short } = useUI();
  return (
    <Tap testID={testID} label={`${title}. ${about}`} onPress={onPress} row between gap={14} y={short ? 7 : 13}>
      <Box flex gap={2}><Txt role="read" size={short ? 24 : 27}>{title}</Txt><Txt role="small" soft>{about}</Txt></Box><Glyph name="chevron-right" color={skin.accent} />
    </Tap>
  );
}
