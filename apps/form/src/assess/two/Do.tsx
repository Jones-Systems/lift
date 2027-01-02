// One check, the way the workout does a set: the person first and large, then the steps, then the log. After it, one line of today's sets changes.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { useNow } from '../../whole/areas/workout/parts';
import { Stage } from '../../whole/areas/workout/Stage';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Chip, Chips, Icon, IconButton, Segments, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { AFTER, places } from '../before';
import { askOf, checkById, forPerson, type Check, type CheckId, type Side } from '../checks';
import { Amount } from '../Amount';
import { Muscles } from '../Muscles';
import { cameraOffers, EFFORT_ASK, effortName, resultOf, TAPE, type Answer, type Effort, type Said } from '../results';
import { goesWith, linesFor, STEPS, useFlow, type At, type Step } from './flow';
import { Ask, Bar, Big, Frame, Mirror, Pair, Pick, Picks, Steps, Trail, Under } from './parts';
import { Lines } from './Sets';
import { Rested } from './Start';
import { k, sizes } from './tokens';

const lower = (words: string) => words[0].toLowerCase() + words.slice(1);
/** Seconds to count for. Only balance and holds have any: nothing else is timed. */
const secondsOf = (c: Check) => (c.count?.unit === 'sec' ? c.count.max : 0);
export const fromParams = (p: Params): At => ({ id: p.id in checkById ? (p.id as CheckId) : 'chair', side: p.side === 'right' ? 'right' : 'left', step: STEPS.find((x) => x === p.step) ?? 'show' });

export function Do({ p }: { p: Params }) {
  const { s, go, back } = useForm(), flow = useFlow(), { showing } = useSpot(), { short, roomy } = useLook(), styles = useStyles(), held = !!s.nav.sheet || s.nav.coach;
  const [own] = useState(() => fromParams(p)), at = flow.more.at ?? own, { id, side, step } = at, c = forPerson(s, id), draft = flow.more.draft[id] ?? flow.said[id] ?? {}, figure = flow.figure(id, side), camera = flow.camera && !flow.more.blind.includes(id);
  // The workout's clock. It stops while something covers the check.
  const [spent, setSpent] = useState(flow.more.spent), running = showing && !held && step !== 'changed'; useEffect(() => { if (!running) return undefined; const timer = setInterval(() => setSpent((n) => n + 1), 1000); return () => clearInterval(timer); }, [running]);
  const scroller = useRef<ScrollView>(null), put = (next: Partial<At>, said?: Partial<Said>) => flow.keep({ at: { ...at, ...next }, spent, ...(said && { draft: { ...flow.more.draft, [id]: { ...draft, ...said } } }) });
  const sheet = (name: string) => { put({}); go(name); }, timed = secondsOf(c);
  const save = (said: Said) => { haptic('success'); if (flow.applied) flow.giveBack(); flow.say(id, said); flow.keep({ at: { ...at, step: 'changed' }, spent, draft: { ...flow.more.draft, [id]: undefined } }); };
  /** Both arms go up at once, so one go answers both sides. */ const together = id === 'shoulders';
  const answered = (said: Partial<Said>) => {
    haptic('medium'); if (c.sided && side === 'left') { put({ side: 'right', step: at.edit || together ? 'answer' : 'show' }, said); return; }
    if (at.edit && !c.effort) { save({ ...draft, ...said, state: 'done' }); return; } put({ step: 'feel' }, said);
  };
  const onward = () => { if (at.from) { flow.keep({ at: null }); if (at.from === 'later') { flow.finish(); go('check-finish', { step: 'plan' }); } else back(); return; } if (flow.next) flow.keep({ at: { id: flow.next.id, side: 'left', step: 'show' } }); else go('check-carry'); };
  /** One tap, from anywhere someone is moving. */ const hurts = <Button kind="plain" small label="Something hurts" testID="check-hurts" onPress={() => put({ step: 'where' })} />, skip = <Button kind="plain" small label={roomy ? 'Skip' : 'Skip this one'} spoken="Skip this one" testID="check-skip" onPress={() => save({ state: 'skipped' })} />;

  if (flow.unwell) return <Rested />;
  if (!showing) return <View testID="check-do" />;
  const later = linesFor(s).length, bar = <Bar spent={spent} onPause={() => sheet('check-stop')} onSets={() => sheet('check-sets')} />, trail = <Trail flow={flow} at={id} side={side === 'right' ? 1 : 0} later={later} onPress={() => sheet('check-sets')} />, n = flow.mine.findIndex((x) => x.id === id) + 1;
  const sideName = together ? 'Both arms together' : c.sided ? `${side === 'left' ? 'Left' : 'Right'} side, ${side === 'left' ? 1 : 2} of 2` : `You need ${lower(c.need)}`, person = camera ? <Mirror id={figure} /> : <Big id={figure} />;

  if (step === 'count') return <Count key={`${id}-${side}`} c={c} side={side} figure={figure} frozen={p.sec === undefined ? null : Number(p.sec)} onEnd={(secs) => put({ step: 'answer' }, secs > 0 ? { [side]: secs } : undefined)} hurts={hurts} />;
  if (step === 'answer') return <Log key={`${id}-${side}`} c={c} side={side} draft={draft} camera={camera} bar={bar} trail={trail} tone={c.kind} person={short || roomy || c.count ? undefined : person} edit={!!at.edit} onBack={() => (at.edit ? side === 'right' ? put({ side: 'left' }) : onward() : put(together ? { side: 'left', step: side === 'right' ? 'answer' : 'show' } : { step: 'show' }))} onLog={answered} />;
  if (step === 'feel') return <Frame testID="check-do" tone={c.kind} bar={bar} trail={trail} head={<Ask above={c.name} title={c.effort ? EFFORT_ASK : AFTER.title} onBack={() => put({ step: 'answer' })} />}>
    <Picks label={c.effort ? EFFORT_ASK : AFTER.title}>
      {c.effort ? (['easy', 'okay', 'hard'] as Effort[]).map((x) => <Pick key={x} role="button" testID={`feel-${x}`} label={effortName[x]} onPress={() => save({ ...draft, state: 'done', effort: x })} />) : <Pick role="button" testID="feel-fine" label={AFTER.fine} onPress={() => save({ ...draft, state: 'done' })} />}
    </Picks>
    <View style={styles.apart}>{c.effort ? <Txt role="bodyStrong" tone="soft">Or did something feel wrong?</Txt> : null}<Pick role="button" testID="feel-hurt" label={AFTER.hurt} onPress={() => put({ step: 'where' })} /><Pick role="button" testID="feel-unwell" label={AFTER.unwell} onPress={() => { flow.patch({ unwell: true }); go('get-help'); }} /></View>
  </Frame>;
  if (step === 'unseen') return <Frame testID="check-do" tone="room" bar={bar} trail={trail} stage={short || roomy ? undefined : <Mirror id={figure} />} foot={<Button label="Do it without the camera" testID="unseen-hand" onPress={() => { flow.keep({ blind: [...flow.more.blind, id] }); put({ step: 'show' }); }} />} second={<Under>{<Button kind="plain" small label="Skip this one" testID="unseen-skip" onPress={() => save({ state: 'unseen' })} />}</Under>}>
    <Ask above={c.name} title="Couldn’t see this one" onBack={() => put({ step: 'show' })} /><Txt role="button">That happens with many home videos. You did nothing wrong.</Txt><Txt tone="soft">{c.count ? 'Count it yourself instead. Your plan comes out the same.' : 'You say how it went. Your plan comes out the same.'}</Txt>
  </Frame>;
  if (step === 'where') return <Where c={c} side={side} bar={bar} trail={trail} onBack={() => put({ step: 'show' })} onDone={(where, place) => { if (place) flow.patch({ hurts: [...new Set([...flow.hurts, place])] }); save({ ...draft, state: 'hurt', where }); }} />;
  if (step === 'easier') return <Frame testID="check-do" tone={c.kind} bar={bar} trail={trail} stage={<Big id={id === 'pushup' ? 'wall-push-up' : figure} />} foot={<><Button label="Try it this way" testID="easier-try" onPress={() => put({ step: 'show' })} /></>} second={<><Button kind="plain" label="I still can’t. Move on" testID="easier-cant" onPress={() => save({ state: 'cant' })} /></>}>
    <Ask above={c.name} title="An easier way" onBack={() => put({ step: 'show' })} /><Txt role="button">{c.easier}</Txt>
  </Frame>;
  if (step === 'changed') return <Changed key={id} id={id} bar={<Bar spent={spent} onPause={() => sheet('check-stop')} />} trail={trail} from={at.from} onNext={onward} onEdit={() => put({ side: 'left', step: 'answer', edit: true })} />;

  const second = c.sided && side === 'right', main = timed ? <View style={styles.two}><Button icon={roomy ? undefined : 'timer'} label="Start the count" testID="check-count" onPress={() => put({ step: 'count' })} style={styles.grow} /><IconButton icon="check" label="I’ve done it without the count" testID="check-done" onPress={() => put({ step: 'answer' })} /></View> : <Button icon="check" label="I’ve done it" testID="check-done" onPress={() => put({ step: 'answer' })} />;
  const first = c.steps[0], ways = <><Button kind="plain" small label="Easier way" testID="check-easier" onPress={() => put({ step: 'easier' })} />{camera ? <Button kind="plain" small label="It couldn’t see me" testID="check-unseen" onPress={() => put({ step: 'unseen' })} /> : null}</>;
  return <Frame testID="check-do" tone={c.kind} bar={bar} trail={trail} tall={roomy || short} stage={roomy || short ? person : <Seen on={camera} id={figure}><Stage plain={camera} key={`${id}-${side}`} id={figure} moveKey={figure} mode="cues" held={held} peekLabel={`Show the steps. ${first}`} peek={<><Txt role={short || roomy ? 'bodyStrong' : 'sectionTitle'}>{short || roomy ? 'Steps' : 'How to do it'}</Txt>{short || roomy ? null : <Txt role="caption">{`${c.steps.length} steps`}</Txt>}</>}
    note={roomy || short ? undefined : <View style={styles.beneath}>{camera ? null : <Muscles id={figure} most={1} column />}{c.need === 'A wall' ? <Txt role="bodyStrong">You need a wall</Txt> : null}</View>}
    head={short ? null : <View><Txt role="sectionTitle">What to do</Txt><Txt role="bodyStrong" tone="soft">{sideName}</Txt></View>}><Steps steps={c.steps} cues={short ? undefined : c.cues} /></Stage></Seen>}
    foot={<>{main}<Under>{hurts}{skip}</Under></>} second={roomy ? <Under>{ways}</Under> : undefined}>
    <View style={styles.title}><View style={styles.row}>{second ? <IconButton icon="chevron-left" label="Back to your left side" testID="check-back" onPress={() => put({ side: 'left', step: 'answer' })} /> : null}<Txt role={short ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" style={styles.grow}>{second ? 'Now your right side' : c.name}</Txt></View>
      <View style={roomy ? undefined : styles.row}><Txt role="button" digits style={roomy ? undefined : styles.grow}>{second ? c.name : sideName}</Txt><Txt role="meta" tone="soft" digits>{`Check ${n} of ${flow.mine.length}`}</Txt></View></View>
    {second ? null : <Txt>{c.why}</Txt>}
    {roomy || short ? <Steps steps={c.steps} /> : null}
    <Txt tone="soft">{second ? c.stop : `It can change ${lower(c.changes)}`}</Txt>
    {roomy ? null : <View style={styles.ways}>{ways}</View>}
  </Frame>;
}

/** With the camera on, the same stage sits in a frame that says what it is. */
const Seen = ({ on, id, children }: { on: boolean; id: string; children: React.ReactElement }) => (on ? <Mirror id={id}>{children}</Mirror> : children);

/* ---------------- the count ---------------- */

/** Nothing to read and nothing to type: very large digits, and one big stop. */
function Count({ c, side, figure, frozen, onEnd, hurts }: { c: Check; side: Side; figure: string; /** Held still, for a picture. */ frozen: number | null; onEnd: (secs: number) => void; /** In view for as long as someone is moving. */ hurts: React.ReactNode }) {
  const styles = useStyles(), { short } = useLook(), [from] = useState(() => Date.now()), now = useNow(frozen === null), past = frozen ?? (now - from) / 1000 - k.lead, most = secondsOf(c), ready = past < 0 ? Math.ceil(-past) : 0, secs = Math.min(most, Math.max(0, Math.floor(past))), full = past >= most, end = useRef(onEnd); end.current = onEnd;
  useEffect(() => { if (full && frozen === null) { haptic('success'); end.current(most); } }, [full, frozen, most]);
  // Said three times at most: get ready, go, and halfway.
  const said = ready ? 'Get ready' : secs < 2 ? 'Go' : secs >= most / 2 ? `${Math.floor(most / 2)} seconds` : 'Go', who = `${side === 'left' ? 'Left' : 'Right'} ${c.id === 'balance' ? 'leg' : 'side'}`;
  return <Frame testID="check-counting" tone={c.kind} alone>
    <View style={styles.countPerson}><Big id={figure} /></View>
    <View style={styles.countMid}><Txt role="sectionTitle" style={styles.middle} maxFontSizeMultiplier={1.35}>{ready ? 'Get ready' : who}</Txt><Txt role="stat" digits testID="check-digits" maxFontSizeMultiplier={1} aria-hidden accessibilityElementsHidden style={[styles.middle, short ? sizes.digitsShort : sizes.digits]}>{ready || secs}</Txt><Txt role="button" tone="soft" style={styles.middle} maxFontSizeMultiplier={1.35}>{`Up to ${most} seconds`}</Txt></View>
    <View accessibilityLiveRegion="assertive" accessible accessibilityLabel={said} style={styles.said} />
    <View style={styles.stopSpot}><Tap testID="check-stop-count" label="Stop the count" onPress={() => onEnd(secs)} style={styles.stop}><Txt role="sectionTitle" tone="onAction" maxFontSizeMultiplier={1.35} style={sizes.stopWords}>Stop</Txt></Tap><Under>{hurts}</Under></View>
  </Frame>;
}

/* ---------------- the log ---------------- */

function Log({ c, side, draft, camera, bar, trail, tone, person, edit, onBack, onLog }: { c: Check; side: Side; draft: Partial<Said>; camera: boolean; bar: React.ReactNode; trail: React.ReactNode; tone: Check['kind']; person?: React.ReactNode; edit: boolean; onBack: () => void; onLog: (said: Partial<Said>) => void }) {
  const styles = useStyles(), offer = camera ? cameraOffers[c.id] : null, counted = offer && 'count' in offer ? offer.count : null, was = c.sided ? draft[side] : draft.count, [value, setValue] = useState<Answer | undefined>(was ?? (c.count ? counted ?? c.count.from : undefined)), [hands, setHands] = useState<boolean | undefined>(draft.hands), [tape, setTape] = useState(c.id === 'ankles' && (typeof was === 'number' || typeof draft.left === 'number')), { count } = c;
  const number = typeof value === 'number' ? value : count?.from ?? TAPE.from, off = value === 'unsure', unit = tape ? number === 1 ? 'inch' : 'inches' : count?.unit === 'sec' ? number === 1 ? 'second' : 'seconds' : number === 1 ? 'time' : 'times', title = tape ? TAPE.ask.replace('@', side) : askOf(c, side);
  const label = `${edit ? 'Save' : 'Log'}${c.sided ? ` ${side} side` : ''}`, words = c.sided || edit || off ? label : `Log ${number} ${unit}`, log = () => onLog(c.sided ? { [side]: value, ...(camera && { camera }) } : { count: value as number | 'unsure', hands, ...(camera && { camera }) });
  const foot = <Button icon="check" label={words} testID="check-log" disabled={value === undefined || (!!c.hands && hands === undefined)} onPress={log} />, note = offer ? <Txt tone="soft" testID="check-offer">{'count' in offer ? `The sample camera counted ${offer.count}. Change it if that’s not right.` : offer.unsure}</Txt> : null;
  const unsure = <Pick open role="checkbox" testID="answer-unsure" label="Not sure" on={off} onPress={() => setValue(off ? (c.count || tape ? number : undefined) : 'unsure')} />;
  const amount = <View style={[styles.number, off && sizes.faint]}><Amount testID="answer" label={title} value={number} min={tape ? 0 : 1} max={tape ? TAPE.max : count?.max ?? 1} unit={unit} onChange={setValue} /></View>;
  if (!c.choices) return <Frame testID="check-do" tone={tone} bar={bar} trail={trail} head={<Ask above={c.name} title={title} onBack={onBack}>{note}</Ask>} foot={foot}>
    {amount}{c.hands ? <Segments testID="answer-hands" label="Did your hands help?" options={[{ id: 'no', label: 'No hands' }, { id: 'yes', label: 'Hands helped' }]} value={(hands === undefined ? '' : hands ? 'yes' : 'no') as 'no'} onChange={(x: string) => setHands(x === 'yes')} /> : null}{unsure}
  </Frame>;
  return <Frame testID="check-do" tone={tone} tall bar={bar} trail={trail} stage={person} foot={foot}>
    <Ask above={c.name} title={title} onBack={onBack} />{note}
    {tape ? <>{amount}{unsure}</> : <Picks label={title}>{c.choices.map((x) => <Pick key={x.id} testID={`answer-${x.id}`} label={x.label} on={value === x.id} onPress={() => setValue(x.id)} />)}{unsure}</Picks>}
    {c.id === 'ankles' ? <Button kind="plain" small icon={tape ? 'list' : 'ruler'} label={tape ? 'Pick an answer instead' : TAPE.open} testID="answer-tape" onPress={() => { setTape(!tape); setValue(tape ? undefined : TAPE.from); }} style={styles.start} /> : null}
  </Frame>;
}

/* ---------------- something hurts ---------------- */

function Where({ c, side, bar, trail, onBack, onDone }: { c: Check; side: Side; bar: React.ReactNode; trail: React.ReactNode; onBack: () => void; onDone: (where: string, place: Check['uses'][number] | null) => void }) {
  const { go } = useForm(), styles = useStyles(), { roomy } = useLook(), [spot, setSpot] = useState(''), [which, setWhich] = useState<Side>(side), list = [...places.filter((x) => c.uses.includes(x.id)), { id: 'else' as const, name: 'Somewhere else' }], one = list.find((x) => x.id === spot), sided = spot !== 'else' && !['neck', 'lower-back'].includes(spot);
  return <Frame testID="check-do" tone="room" bar={bar} trail={trail} head={<Ask above={c.name} title="Where does it hurt?" onBack={onBack}><Txt>You’ve stopped this check. We won’t try it again today.</Txt></Ask>} foot={<Button label={roomy ? 'Leave it alone' : 'Leave it alone today'} testID="where-done" disabled={!one} onPress={() => onDone(!one || one.id === 'else' ? 'somewhere else' : `${sided ? `${which} ` : ''}${one.name.toLowerCase()}`, one && one.id !== 'else' ? one.id : null)} />}>
    <Chips label="Where does it hurt?">{list.map((x) => <Chip key={x.id} role="radio" testID={`where-${x.id}`} label={x.name} icon={spot === x.id ? 'check' : undefined} on={spot === x.id} onPress={() => setSpot(x.id)} />)}</Chips>
    {one && sided ? <Segments testID="where-side" label="Which side?" options={[{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }]} value={which} onChange={setWhich} /> : null}
    <Button kind="stop" small icon="shield-alert" label="It’s new, severe or getting worse" testID="where-help" onPress={() => go('get-help')} style={styles.start} />
  </Frame>;
}

/* ---------------- one line changes ---------------- */

function Changed({ id, bar, trail, from, onNext, onEdit }: { id: CheckId; bar: React.ReactNode; trail: React.ReactNode; from?: At['from']; onNext: () => void; onEdit: () => void }) {
  const { s } = useForm(), flow = useFlow(), styles = useStyles(), { short, roomy } = useLook(), scroller = useRef<ScrollView>(null), c = checkById[id], said = flow.said[id], list = linesFor(s), line = list.find((x) => x.check === goesWith(id)), set = !!line && line.state !== 'waiting', r = resultOf(id, said), known = said?.state === 'done', other = checkById[goesWith(id)];
  const title = said?.state === 'hurt' ? 'Good that you stopped' : !known ? 'That’s fine' : !set ? 'Noted' : line.state === 'changed' ? 'One line changed' : line.state === 'out' ? 'Out for today' : line.why.includes('beside a counter') ? 'Same sets, by a counter' : 'Stays as planned';
  return <Frame testID="check-do" tone={c.kind} bar={bar} trail={trail} scroller={scroller} foot={<Button label={from === 'later' ? 'See what it changes' : from ? 'Back to your results' : flow.next ? `Next: ${flow.next.name}` : 'See your sets'} testID="check-next" onPress={onNext} />}
    head={<Arrive><View style={styles.head}>{roomy ? null : <Pic id={flow.figure(id)} box={short ? k.miniShort : k.mini} playing={false} />}<View style={styles.grow}><Txt role={short ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header" testID="changed-title">{title}</Txt><Txt role={short ? 'meta' : 'body'}>{r.words}</Txt></View></View></Arrive>}>
    {known && c.sided ? <Pair c={c} said={said!} small={short} /> : null}
    {known && !set && flow.left.includes(other) ? <View style={styles.noted}><Icon name="list" tone="action" /><Txt style={styles.grow}>{`Nothing changes yet. This goes together with ${other.name}, still to come.`}</Txt></View> : null}
    <View style={styles.sets}><Txt role="bodyStrong" tone="soft" style={roomy ? undefined : styles.grow}>Today’s sets</Txt>{known ? <Button kind="plain" small icon="pencil" label="Change answer" spoken={`Change your answer, ${c.name}`} testID="check-edit" onPress={onEdit} /> : null}</View>
    <Lines list={list} quiet fresh={set ? line.key : undefined} onPut={flow.put} onFresh={(y) => scroller.current?.scrollTo({ y: Math.max(0, y - space.s24), animated: true })} />
  </Frame>;
}
export type { Step };

const useStyles = makeStyles(({ c, short }) => ({
  grow: { flex: 1, minWidth: 0 }, beneath: { gap: space.s8 }, two: { flexDirection: 'row', gap: space.s12, alignItems: 'center' }, title: { gap: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, middle: { textAlign: 'center' as const }, start: { alignSelf: 'flex-start' as const, marginLeft: -space.s8 }, number: { zIndex: 5 }, apart: { gap: space.s8, paddingTop: short ? space.s8 : space.s20 }, ways: { flexDirection: 'row', flexWrap: 'wrap' as const, gap: space.s8, marginLeft: -space.s8 },
  countPerson: { flex: 1, minHeight: 0 }, countMid: { paddingHorizontal: size.gutter }, said: sizes.said, stopSpot: { paddingHorizontal: size.gutter, paddingTop: space.s16 }, stop: { ...sizes.stop, ...(short ? sizes.stopShort : null), backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', gap: space.s16, alignItems: 'center' }, sets: { flexDirection: 'row', flexWrap: 'wrap' as const, alignItems: 'center', gap: space.s8 }, noted: { flexDirection: 'row', gap: space.s12, alignItems: 'center' },
}));
