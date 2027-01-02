// One check after another, led by the person. Nothing starts before someone taps Start. After that the lines follow each other by
// themselves, with pause, back and stop always there, until it is time to answer. Answering waits for as long as it takes.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { clipFor } from '../../movements/figure/clips';
import type { Place } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { IconButton, Stack, Txt } from '../../whole/kit';
import { View } from 'react-native';
import { useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { AFTER, places, warnings, WAYS_OUT } from '../before';
import { Amount } from '../Amount';
import { askOf, checkById, forPerson, leftOut, type CheckId, type Side } from '../checks';
import { cameraOffers, EFFORT_ASK, effortName, TAPE, type Said } from '../results';
import { useCheck } from '../useCheck';
import { Both, Count, meaning, Quiet, sayOne, Sign, TimeLine, Yourself } from './parts';
import { Lead } from './Lead';
import { Main, Pick, Scene, Small, Under } from './Scene';
import { at as sizes } from './tokens';
import { asksFor, beatAt, leadOf, noAnswer, partName, takeFor, type Ask, type Mode } from './script';

type Step = 'intro' | 'steps' | 'take' | 'answer' | 'after' | 'stop' | 'easier' | 'unseen' | 'hurt' | 'rest' | 'ended';
type At = { id: CheckId; step: Step; beat: number; ask: number; from: Step };
/** A tick this late means the phone was away. That time doesn't count. */
const TICK = 100, LATE = 1.2;

export function Follow({ p }: { p: Params }) {
  const { s, go, home, back } = useForm(), c = useCheck(), { short, roomy } = useLook(), showing = useShowing(), edit = !!p.edit;
  const [at, setAt] = useState<At>(() => {
    const id = checkById[p.id as CheckId] ? p.id as CheckId : c.next?.id ?? c.mine[0]?.id ?? 'shoulders', check = forPerson(s, id), step = p.step ?? 'intro', beat = beatAt(takeFor(s, id), step === 'paused' ? p.part ?? 'left' : step, p.side), ask = Math.max(0, asksFor(check).indexOf((p.ask ?? p.side) as Ask));
    return { id, step: c.unwell ? 'ended' : beat >= 0 ? 'take' : (['intro', 'steps', 'answer', 'after', 'stop', 'easier', 'unseen', 'hurt', 'rest', 'ended'].includes(step) ? step : 'intro') as Step, beat: Math.max(0, beat), ask, from: 'intro' };
  });
  const [easy, setEasy] = useState(false), [tape, setTape] = useState(p.tape === '1' || typeof c.said.ankles?.left === 'number');
  const { id, step } = at, check = forPerson(s, id), take = takeFor(s, id, easy), beat = take[at.beat], asks = asksFor(check), ask = asks[at.ask];
  const [paused, setPaused] = useState(p.step === 'paused'), [draft, setDraft] = useState<Said>(() => c.said[id]?.state === 'done' ? c.said[id]! : { state: 'done' }), [seen, setSeen] = useState<Partial<Record<Ask, number>>>({}), [hurtAt, setHurtAt] = useState<string>(p.where ? places.find((x) => x.id === p.where)?.name ?? '' : '');
  const gone = useRef(Number(p.now) || 0), [, redraw] = useState(0), move = (next: Partial<At>) => setAt((was) => ({ ...was, ...next }));

  /* ---- the take ---- */
  const begin = (i: number) => { gone.current = 0; setPaused(false); move({ step: 'take', beat: i }); };
  /** On to the next line. What was counted on the way is kept for the answer. */
  const on = useCallback((full: boolean) => {
    const b = take[at.beat]; if (b.end) { const counted = b.count === 'reps' ? Math.min(check.count!.max, Math.floor(gone.current / (clipFor(leadOf(s, id, 'left', easy)).durationMs / 1000))) : b.count === 'up' ? (full ? b.secs : Math.floor(gone.current)) : undefined; if (counted !== undefined) setSeen((was) => ({ ...was, [b.side ?? 'count']: counted })); }
    // Two ticks or two taps in a row still count as one.
    gone.current = 0; const then = (to: Partial<At>) => setAt((was) => (was.step === 'take' && was.beat === at.beat ? { ...was, ...to } : was));
    if (at.beat + 1 < take.length) then({ beat: at.beat + 1 }); else if (noAnswer(id, easy)) { c.say(id, { state: 'cant' }); then({ step: 'after' }); } else then({ step: 'answer', ask: 0 });
  }, [at.beat, take, check, id, s, easy, c]);
  const next = useRef(on); next.current = on;
  const running = step === 'take' && !paused && showing && !beat.open;
  useEffect(() => {
    if (!running) return undefined; let last = Date.now();
    const timer = setInterval(() => { const t = Date.now(), by = (t - last) / 1000; last = t; gone.current += by > LATE ? 0 : by; if (gone.current >= beat.secs) next.current(true); else redraw((n) => n + 1); }, TICK);
    return () => clearInterval(timer);
  }, [running, beat]);

  /* ---- from one check to the next ---- */
  const open = (to: CheckId) => { setDraft({ state: 'done' }); setSeen({}); setEasy(false); setHurtAt(''); gone.current = 0; setPaused(false); setAt({ id: to, step: 'intro', beat: 0, ask: 0, from: 'intro' }); };
  const onward = (hurts: readonly Place[] = c.hurts) => {
    if (edit) { back(); return; }
    const rest = c.mine.find((x) => x.id !== id && !c.said[x.id] && !leftOut(s, x.id, hurts)); if (rest) open(rest.id); else { c.finish(); go('check-results'); }
  };
  const leave = (state: 'cant' | 'skipped' | 'unseen') => { c.say(id, { state }); onward(); };
  const answer = (patch: Partial<Said>, unsure?: boolean) => {
    const said: Said = { ...draft, ...patch, state: 'done' }; setDraft(said);
    if (at.ask + 1 < asks.length && !unsure) { move({ ask: at.ask + 1 }); return; } c.say(id, said); if (edit) back(); else move({ step: 'after' });
  };
  const unwell = () => { c.patch({ unwell: true }); c.remember({ unwellOn: TODAY }); move({ step: 'ended' }); };
  /** Opens the ways out. A count that was under way starts again from its own beginning. */
  const halt = (to: 'stop' | 'hurt') => { if (beat.count && step === 'take') { let i = at.beat; while (i > 0 && take[i].count !== 'in') i -= 1; gone.current = 0; move({ step: to, from: 'take', beat: take[i].count === 'in' ? i : at.beat }); } else move({ step: to, from: step }); }, stop = () => halt('stop');
  const goBack = () => {
    if (step === 'take') { if (at.beat === 0) { gone.current = 0; move({ step: 'intro' }); } else { let i = at.beat - 1; if (take[i].count === 'in') i -= 1; begin(Math.max(0, i)); } return; }
    if (step === 'answer') { if (at.ask > 0) move({ ask: at.ask - 1 }); else if (edit) back(); else { move({ step: 'take', beat: take.length - 1 }); let i = take.length - 1; while (i > 0 && take[i].count && take[i].count !== 'in') i -= 1; begin(i); setPaused(true); } return; }
    if (step === 'after') { if (noAnswer(id, easy)) begin(0); else move({ step: 'answer', ask: asks.length - 1 }); return; }
    if (step === 'stop') { move({ step: at.from }); return; }
    if (step === 'easier' || step === 'unseen' || step === 'hurt') { move({ step: 'stop' }); return; }
    if (step === 'steps') { move({ step: 'intro' }); return; }
    const i = c.mine.findIndex((x) => x.id === id), before = c.mine[i - 1]; if (!edit && before && c.said[before.id]?.state === 'done') { open(before.id); setDraft(c.said[before.id]!); move({ id: before.id, step: 'after' }); } else back();
  };

  /* ---- what the person does ---- */
  const side: Side = (step === 'take' ? beat.side : step === 'answer' && (ask === 'left' || ask === 'right') ? ask : undefined) ?? 'left', figure = step === 'ended' ? 'calf-raise' : leadOf(s, id, side, easy || step === 'easier'), mode: Mode = step === 'take' ? beat.mode : step === 'answer' && check.sided ? 'holds' : step === 'intro' || step === 'steps' || step === 'easier' ? 'plays' : 'starts';
  const thumb = id === 'shoulders' && mode === 'holds' ? (side === 'left' ? 46 : -24) : 0, clock = step === 'take' && beat.count === 'reps' ? () => gone.current / (clipFor(figure).durationMs / 1000) : undefined;
  // Working: on show before the start, and from the first move of a take to its last hold.
  const works = step === 'take' ? beat.mode !== 'starts' : mode === 'plays';
  const person = <Lead id={figure} mode={mode} paused={step === 'take' && paused} at={clock} turnBy={thumb} muscles={works} label={`${check.name}, shown by a person`} />;
  const number = `${Math.max(1, c.mine.findIndex((x) => x.id === id) + 1)} of ${c.mine.length}`, shared = { testID: 'check-do', wash: check.kind, person, names: works ? figure : undefined, flat: figure.startsWith('check-side'), onBack: goBack, beat: `${id}-${step}-${step === 'take' ? at.beat : step === 'answer' ? at.ask : 0}`, beside: edit ? check.name : number };
  const end = { label: 'Stop', onPress: stop }, corner = c.camera ? <Yourself figure={figure} /> : undefined;

  if (step === 'intro') return <Scene {...shared} end={end} kicker={easy ? 'The easier way' : undefined} say={check.name} more={easy ? check.easier : `${check.why} Like ${check.life[0].toLowerCase()}${check.life.slice(1)}.`} corner={corner}
    foot={<Main label="Start" icon="play" onPress={() => begin(0)} />} also={<View style={sizes.middleRow}><Quiet label="All the steps" testID="check-steps" onPress={() => move({ step: 'steps' })} /><Quiet label="Skip this one" testID="check-skip" onPress={() => leave('skipped')} /></View>}>
    <View><Txt role="bodyStrong" testID="check-changes">{`It can change: ${check.changes[0].toLowerCase()}${check.changes.slice(1)}`}</Txt><Txt tone="soft">{`You need ${check.need[0].toLowerCase()}${check.need.slice(1)}. About ${check.minutes === 1 ? 'a minute' : `${check.minutes} minutes`}.${c.fell === 'no' || check.need === 'A counter' ? '' : ' Keep a counter within reach.'}`}</Txt></View></Scene>;
  if (step === 'steps') return <Scene {...shared} look="head" full end={end} say="All the steps" foot={<Main label="Start" icon="play" onPress={() => begin(0)} />}>
    <Stack gap="s16">{check.steps.map((x, i) => <Txt key={x}>{`${i + 1}. ${x}`}</Txt>)}<Stack gap="s4">{check.cues.map((x) => <Txt key={x} tone="soft">{x}</Txt>)}</Stack><Txt role="bodyStrong">{`An easier way: ${check.easier[0].toLowerCase()}${check.easier.slice(1)}`}</Txt><Txt role="bodyStrong" tone="care">{check.stop}</Txt></Stack></Scene>;

  if (step === 'take') {
    const n = gone.current, left = Math.max(1, Math.ceil(beat.secs - n)), shown = beat.count === 'up' ? Math.floor(n) : beat.count === 'reps' ? Math.min(check.count!.max, Math.floor(n / (clipFor(figure).durationMs / 1000)) + 1) : left, half = beat.count === 'up' && n >= beat.secs / 2 && beat.secs - n > 1;
    const words = beat.end && half ? `${beat.say}. Halfway.` : beat.say;
    return <Scene {...shared} look={beat.count ? 'lead' : beat.mode === 'starts' ? 'side' : 'over'} full={beat.mode !== 'starts'} end={end} beside={short || roomy ? number : `${number}, ${check.name.toLowerCase()}`} line={<TimeLine take={take} now={at.beat} part={beat.open ? 1 : Math.min(1, n / beat.secs)} />} kicker={paused ? 'Paused' : partName(beat.part)} say={words} more={beat.more} corner={corner}
      count={beat.count ? <Count n={shown} say={words} unit={beat.count === 'up' ? 'seconds' : undefined} /> : undefined}
      foot={<>{beat.end ? (paused ? <Main big label="Carry on" icon="play" testID="check-go" onPress={() => setPaused(false)} /> : <Main big label={beat.end} testID="check-end" onPress={() => on(false)} />)
        : <View style={sizes.takeRow}><View style={sizes.grow}><Main label={paused ? 'Carry on' : 'Pause'} icon={paused ? 'play' : 'pause'} testID={paused ? 'check-go' : 'check-pause'} onPress={() => setPaused(!paused)} /></View><IconButton icon="chevrons-right" label="Skip ahead" testID="check-ahead" onPress={() => on(true)} /></View>}<View style={sizes.takeRow}><Small label="Something hurts" testID="take-hurts" onPress={() => halt('hurt')} /><Small label="Skip" testID="check-skip" onPress={() => leave('skipped')} /></View></>} />;
  }

  if (step === 'answer') {
    const offer = c.camera ? cameraOffers[id] : undefined, counted = seen[ask], counts = ask === 'count' || (check.count && check.sided);
    if (counts) {
      const was = draft[ask as 'count' | Side], start = typeof was === 'number' ? was : counted ?? (offer && 'count' in offer ? offer.count : check.count!.from);
      const why = offer && 'count' in offer ? `The camera counted ${offer.count}. That’s a sample. Put it right if it isn’t.` : offer && 'unsure' in offer ? offer.unsure : counted !== undefined ? (counted >= check.count!.max ? 'The count ran to the end. Put it right if you stopped sooner.' : 'That’s when you tapped. Put it right if it isn’t.') : 'Close is good enough.';
      return <Counted key={`${id}-${ask}`} start={start} max={check.count!.max} unit={check.count!.unit === 'sec' ? 'seconds' : 'times'} label={askOf(check, side)} onYes={(n) => answer({ [ask]: n, ...(offer && 'count' in offer && n === offer.count ? { camera: true } : null) })} onUnsure={() => answer({ [ask]: 'unsure' }, ask === 'count')}
        draw={(body, foot, also) => <Scene {...shared} look="head" end={end} say={askOf(check, side)} sentence more={why} corner={short ? undefined : corner} foot={foot} also={also}>{body}</Scene>} />;
    }
    if (ask === 'hands' || ask === 'effort') return <Scene {...shared} look="head" end={end} say={ask === 'hands' ? 'Did your hands help?' : EFFORT_ASK} sentence>
      <Under>{ask === 'hands' ? <><Pick label="No, just my legs" testID="pick-no" on={draft.hands === false} onPress={() => answer({ hands: false })} /><Pick label="Yes, a little or a lot" testID="pick-yes" on={draft.hands === true} onPress={() => answer({ hands: true })} /></> : (['easy', 'okay', 'hard'] as const).map((x) => <Pick key={x} label={effortName[x]} testID={`pick-${x}`} on={draft.effort === x} onPress={() => answer({ effort: x })} />)}</Under></Scene>;
    if (id === 'ankles' && tape) { const was = draft[side]; return <Counted key={`tape-${side}`} start={typeof was === 'number' ? was : TAPE.from} max={TAPE.max} unit="inches" label={TAPE.ask.replace('@', side)} onYes={(n) => answer({ [side]: n })} onUnsure={() => answer({ [side]: 'unsure' })}
      draw={(body, foot, also) => <Scene {...shared} look="head" end={end} say={TAPE.ask.replace('@', side)} sentence more="Close is good enough." foot={foot} also={<View style={sizes.middleRow}>{also}<Quiet label="Pick it instead" testID="tape-off" onPress={() => setTape(false)} /></View>}>{body}</Scene>} />; }
    return <Scene {...shared} look="head" end={end} say={askOf(check, side)} sentence more={offer && 'unsure' in offer ? offer.unsure : undefined} corner={short ? undefined : corner}>
      <Under>{check.choices!.map((x) => <Pick key={x.id} label={x.label} sub={short ? undefined : meaning[x.id]} testID={`pick-${x.id}`} on={draft[side] === x.id} sign={<Sign id={id} choice={x.id} />} onPress={() => answer({ [side]: x.id })} />)}<Pick unsure label="Not sure" testID="pick-unsure" on={draft[side] === 'unsure'} onPress={() => answer({ [side]: 'unsure' })} />{id === 'ankles' ? <Quiet label={TAPE.open} testID="tape-on" onPress={() => setTape(true)} /> : null}</Under></Scene>;
  }
  if (step === 'after') return <Scene {...shared} look="head" say={AFTER.title} end={{ label: 'Stop for now', onPress: () => home() }}>
    <Under>{noAnswer(id, easy) ? <Txt>You did it the easier way. Your plan starts easy here.</Txt> : check.sided ? <Both id={id} said={draft} onEdit={(x) => move({ step: 'answer', ask: asks.indexOf(x) })} /> : <View style={sizes.takeRow}><Txt role="bodyStrong" style={sizes.grow}>{sayOne(id, draft)}</Txt><Quiet label="Change" testID="edit-count" onPress={() => move({ step: 'answer', ask: 0 })} /></View>}
      <Pick label={AFTER.fine} icon="check" testID="after-fine" onPress={() => onward()} /><Pick label={AFTER.hurt} testID="after-hurt" onPress={() => move({ step: 'hurt', from: 'after' })} /><Pick label={AFTER.unwell} testID="after-unwell" onPress={unwell} /></Under></Scene>;

  if (step === 'stop') return <Scene {...shared} person={undefined} say="What’s best for you?" sentence foot={<Main label={at.from === 'take' ? 'Carry on' : 'Back to the check'} icon="play" testID="check-go" onPress={() => { setPaused(false); move({ step: at.from }); }} />}>
    <Under><Pick label="Stop for now" sub={`Come back any time.${c.doneCount ? ` Your ${c.doneCount} so far ${c.doneCount === 1 ? 'is' : 'are'} kept.` : ''}`} testID="stop-now" onPress={() => home()} />
      {WAYS_OUT.filter((w) => w.id !== 'unseen' || c.camera).map((w) => <Pick key={w.id} label={w.name} testID={`way-${w.id}`} onPress={() => (w.id === 'cant' ? (easy ? leave('cant') : move({ step: 'easier' })) : w.id === 'skipped' ? leave('skipped') : move({ step: w.id === 'hurt' ? 'hurt' : 'unseen' }))} />)}
      <Pick label={AFTER.unwell.replace('felt', 'feel')} testID="way-unwell" onPress={unwell} /></Under></Scene>;
  if (step === 'easier') return <Scene {...shared} kicker="An easier way" say={check.easier} sentence more="Or move on. Your plan starts easy here." foot={<Main label="Try it this way" onPress={() => { setEasy(true); begin(0); }} />} also={<Quiet label="Move on" testID="move-on" onPress={() => leave('cant')} />} />;
  if (step === 'unseen') return <Scene {...shared} say="We couldn’t see this one" sentence more="That happens in many rooms. You did nothing wrong. Without the camera it’s the same check, and it counts just the same." foot={<Main label="Do it without the camera" onPress={() => { c.patch({ camera: false }); move({ step: 'intro' }); }} />} also={<Quiet label="Move on" testID="move-on" onPress={() => leave('unseen')} />} />;
  if (step === 'hurt') {
    const here = places.filter((x) => check.uses.includes(x.id)), hurt = (name: string, list: Place[]) => { const all = [...new Set([...c.hurts, ...list])]; c.say(id, { state: 'hurt', where: name.toLowerCase() }); c.patch({ hurts: all }); setHurtAt(name); move({ step: 'rest' }); };
    return <Scene {...shared} look="head" say="Stop there. Where does it hurt?" sentence>
      <Under>{here.map((x) => <Pick key={x.id} label={x.name} testID={`hurt-${x.id}`} onPress={() => hurt(x.name, [x.id])} />)}<Pick label="Somewhere else, or not sure" testID="hurt-other" onPress={() => hurt('', here.map((x) => x.id))} /><Quiet label="When to get help" testID="hurt-help" onPress={() => go('get-help')} /></Under></Scene>;
  }
  if (step === 'rest') { const more = c.mine.some((x) => x.id !== id && !c.said[x.id]); return <Scene {...shared} beside="" onBack={undefined} say={`We’ll leave ${hurtAt ? `your ${hurtAt.toLowerCase().replace('ankle or foot', 'ankle and foot')}` : 'that'} alone today`} sentence more="Your plan starts easy there. You won’t be asked to try this one again today."
    foot={<Main label={more ? 'Go on with the rest' : 'See your results'} testID="hurt-on" onPress={() => onward()} />} also={<View style={sizes.middleRow}><Quiet label="Stop for now" testID="stop-now" onPress={() => home()} /><Quiet label="When to get help" testID="hurt-help" onPress={() => go('get-help')} /></View>} />; }
  return <Scene {...shared} onBack={undefined} beside="" aside say="That’s enough for today" sentence more="Sit down and rest. What you did is kept." also={<Quiet label="When to get help" testID="to-help" onPress={() => go('get-help')} />} flow>
    <View><Txt role="bodyStrong">Did you have any of these, even for a moment?</Txt>{warnings.map((x) => <Txt key={x.id}>{x.name}</Txt>)}</View>
    <Under><Pick label="Yes, one of these" testID="ended-sign" onPress={() => { c.warned(); go('get-help'); }} /><Pick label="No, none of these" testID="ended-none" onPress={() => home()} /></Under></Scene>;
}
/** A number to put right, and the two ways to answer. */
function Counted({ start, max, unit, label, onYes, onUnsure, draw }: { start: number; max: number; unit: string; label: string; onYes: (n: number) => void; onUnsure: () => void; draw: (body: ReactNode, foot: ReactNode, also: ReactNode) => ReactNode }) {
  const [n, setN] = useState(start), one = (x: number) => (x === 1 ? { seconds: 'second', times: 'time', inches: 'inch' }[unit] ?? unit : unit);
  return <>{draw(<View style={sizes.number}><Amount value={n} max={max} unit={one(n)} label={label} onChange={setN} testID="count" /></View>, <Main label={`${n} ${one(n)}`} spoken={`That’s right, ${n} ${one(n)}`} testID="count-yes" onPress={() => onYes(n)} />, <Quiet label="Not sure" testID="pick-unsure" onPress={onUnsure} />)}</>;
}
