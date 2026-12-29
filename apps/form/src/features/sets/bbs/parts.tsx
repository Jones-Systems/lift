// The pieces several versions use, each in its own place and order: taking the two photos alone, a range drawn with a soft
// end, typed lengths, accepting a change, and deleting. Which of these exist, and when, is each version's own idea.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CHANGE, clipOf, fromTape, inWords, lengthProblem, lowest, num, RATIO, SAMPLE, TAPE, WORDS, type Built, type ChangeId, type Lengths, type LiftId, type Range, type RatioId, type TapeId } from './data';
import { Btn, Changed, Choices, Clock, Icon, Link, Person, Round, usePlay } from './kit';
import { FRONT } from './person';
import type { RoomId } from './tokens';

/* ---------------- a range ---------------- */

/** One length against another. The end is soft because a photo can't say exactly where it is. No norm, no other people. */
export function Pair({ id, range, className = '' }: { id: RatioId; range: Range; className?: string }) {
  const [a, b] = RATIO[id].pair, most = Math.max(1, range[1]), w = (n: number) => `${(n / most) * 100}%`;
  return (
    <div className={`pair ${className}`} role="img" aria-label={inWords(id, range)}>
      <span>{a}</span><i><b style={{ width: w(1) }} /></i>
      <span>{b}</span><i><b className="maybe" style={{ width: w(range[1]) }} /><b className="two" style={{ width: w(range[0]) }} /></i>
    </div>
  );
}
/** One ratio in words, opening in place to say where it comes from. */
export function Ratio({ id, built, numbers = false, onType }: { id: RatioId; built: Built; numbers?: boolean; onType?: () => void }) {
  const [open, setOpen] = useState(false), r = built.ratios[id];
  return (
    <div className="ratio">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><span className="strong">{RATIO[id].name}</span><span className={r ? 'num' : 'soft'}>{r ? (numbers ? num(r) : `${Math.round(r[0] * 100)} to ${Math.round(r[1] * 100)}%`) : 'Can’t tell'}</span><Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} /></button>
      {open ? <div className="in ratiomore">{r ? <><Pair id={id} range={r} /><p>{inWords(id, r)}</p><p className="soft">{built.source === 'tape' ? 'From the lengths you typed.' : RATIO[id].from}</p></>
        : <><p>{built.source === 'tape' ? 'You didn’t type these two lengths.' : 'These points weren’t clear in the photos.'} That’s a fine answer: nothing changes because of it.</p>{onType ? <Link className="left" onClick={onType}>Type lengths instead</Link> : null}</>}</div> : null}
    </div>
  );
}
/** What a photo can't say, closed until someone wants it. */
export function Cant({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return <div className={`cant ${className}`}><button type="button" className="tag" aria-expanded={open} onClick={() => setOpen(!open)}><span>What photos can’t show</span><Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} /></button>{open ? <p className="in soft">{WORDS.cant} {WORDS.never}</p> : null}</div>;
}

/* ---------------- two positions ---------------- */

/** The person in one position, moving slowly through one rep or held at the moment that matters. */
export function Pose({ lift, label, moving = false, room = 'quiet', yaw = 0.62, zoom = 1.02, up = 0, className = '', clock, children, style }: { lift: LiftId; label: string; moving?: boolean; room?: RoomId; yaw?: number; zoom?: number; up?: number; className?: string; clock?: Clock; children?: ReactNode; style?: CSSProperties }) {
  const clip = useMemo(() => clipOf(lift), [lift]), own = usePlay(clip, { auto: moving, speed: 0.8, at: moving ? 0 : lift.startsWith('press') ? 0 : lowest(lift) });
  return <Person className={className} style={style} label={label} clip={clip} clock={clock ?? own.clock} room={room} framing={{ yaw, zoom, up, pitch: 0.08 }}>{children}</Person>;
}

/* ---------------- a change ---------------- */

/** One change to one exercise: take it, or take it back, in the same spot. */
export function Take({ id, on, onUse, onStop, children, use = 'Use this', tone = 'quiet' }: { tone?: 'main' | 'quiet'; id: ChangeId; on: boolean; onUse: () => void; onStop: () => void; children?: ReactNode; use?: string }) {
  const c = CHANGE[id];
  return (
    <div className={`take ${on ? 'on' : ''}`}>
      <p className="strong">{c.exercise}, {c.part.toLowerCase()}</p>
      <p className="h2">{on ? c.after : c.short}</p>
      <p className="soft">{on ? `Was: ${c.before.toLowerCase()}` : c.why}</p>{children}
      {on ? <Changed onUndo={onStop}>In your plan</Changed> : <Btn tone={tone} onClick={onUse}>{use}</Btn>}
    </div>
  );
}

/* ---------------- taking the photos alone ---------------- */

type Step = 'place' | 'count' | 'cut' | 'good' | 'keep';
/**
 * Two photos with nobody to help. The phone counts in big numbers you can read from across the room, says what it sees,
 * and ends by itself. The sample's first side photo cuts the feet off, so the way out of a bad photo is always on show.
 */
export function Shoot({ onDone, onClose, onType, look = 'full', only, first = 'place' }: {
  onDone: (built: Built, keep: boolean) => void; onClose: () => void; onType?: () => void; look?: 'full' | 'card' | 'checks'; only?: 'front' | 'side'; first?: Step;
}) {
  const [view, setView] = useState<'front' | 'side'>(only ?? (first === 'cut' || first === 'keep' ? 'side' : 'front')), [step, setStep] = useState<Step>(first), [left, setLeft] = useState(5), [tries, setTries] = useState(first === 'keep' ? 1 : 0), [skipped, setSkipped] = useState(false), [keep, setKeep] = useState<'no' | 'yes'>('no');
  const front = view === 'front', cut = step === 'cut', here = step !== 'place', checks = look === 'checks', from = checks ? 4 : 5, timer = useRef(0);
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (step === 'count') timer.current = window.setTimeout(() => {
      if (left > 1) { setLeft(left - 1); return; }
      if (!front && tries === 0) { setTries(1); setStep('cut'); } else setStep('good');
    }, left === from ? 1100 : 800);
    if (step === 'good') timer.current = window.setTimeout(() => { if (front && !only) { setView('side'); setStep('place'); } else setStep('keep'); }, 1300);
    return () => window.clearTimeout(timer.current);
  }, [step, left, front, tries, from, only]);
  const go = () => { setLeft(from); setStep('count'); };
  const clip = clipOf(view), ticks = front ? ['Whole body in the picture', 'Facing the phone', 'Arms straight out'] : ['Whole body in the picture', 'Side to the phone', 'Arms relaxed'];
  const title = step === 'place' ? (front ? (only ? 'Face the phone' : 'First, facing the phone') : only ? 'Stand side-on' : 'Now turn side-on') : step === 'count' ? (checks ? 'Hold still' : front ? 'Arms straight out' : 'Arms relaxed') : cut ? 'Your feet are cut off' : step === 'good' ? (front ? 'That one’s clear' : 'Clear, head to feet') : skipped ? 'One photo is enough to start' : only ? 'That photo is clear' : 'Both photos are clear';
  const say = step === 'place' ? (front ? 'Lean the phone at hip height and step back about six paces. Arms straight out to the sides.' : tries ? 'One step further back, same place otherwise.' : 'Same spot. Either side is fine, arms relaxed.')
    : step === 'count' ? (checks ? 'It takes the photo by itself.' : 'No need to touch the phone again.') : cut ? 'Form can’t read this one. Move the phone back a step and take it again.' : step === 'good' ? ' ' : skipped ? 'Your legs will show as a wide range, and some answers will be “can’t tell”.' : only ? 'After measuring, what should happen to it?' : 'After measuring, what should happen to them?';
  return (
    <div className={`shoot ${look}`}>
      <Person className="cam" label={!here ? 'The camera, with a faint figure showing where to stand' : cut ? 'The photo, with the feet out of the picture' : `You from the ${view}, whole body in the picture`} clip={clip} at={0} room={checks ? 'gym' : 'home'}
        framing={{ ...(front ? FRONT : { zoom: 0.94 }), ...(cut ? { zoom: 1.3, up: 0.3 } : {}) }} empty={!here} over={here ? undefined : { clip, at: 0, strength: 0.4 }}>
        <Round className="on x" icon="x" label="Close the camera" onClick={onClose} />
        <span className="which">{front ? 'Front' : 'Side'}, {only ? 'one photo' : front ? '1 of 2' : '2 of 2'}</span>
        {step === 'count' && !checks ? <b className="count" role="timer" aria-label={`${left}`}>{left}</b> : null}
        {step === 'count' && checks ? <ul className="ticks">{ticks.map((t, i) => <li key={t} className={left <= from - 1 - i ? 'yes' : ''}><Icon name="check" size={18} />{t}</li>)}</ul> : null}
        {step === 'good' || (step === 'keep' && !skipped) ? <span className="ok in"><Icon name="check" size={26} /></span> : null}
      </Person>
      <div className="foot say">
        <h1 className="h2" role="status">{title}</h1><p className="soft">{say}</p>
        {step === 'place' ? <><Btn onClick={go}>{checks ? 'I’m ready' : 'Start the count'}</Btn>{front ? <p className="soft small mid">{WORDS.wear} {WORDS.photos}</p> : null}</>
          : step === 'count' ? <Btn tone="quiet" onClick={() => setStep('place')}>Stop</Btn>
          : cut ? <><Btn onClick={() => setStep('place')}>Take it again</Btn><div className="spread">{only ? <Link className="left" onClick={onClose}>Leave it out</Link> : <Link className="left" onClick={() => { setSkipped(true); setStep('keep'); }}>Use the front one only</Link>}{onType ? <Link onClick={onType}>Type lengths</Link> : null}</div></>
          : step === 'keep' ? <><Choices label="After measuring" value={keep} onPick={setKeep} options={[{ id: 'no', text: only ? 'Delete it' : 'Delete them' }, { id: 'yes', text: 'Keep on this phone' }]} /><Btn onClick={() => onDone(skipped ? SAMPLE.front : SAMPLE.both, keep === 'yes')}>Measure</Btn></>
          : <div className="hold" />}
      </div>
    </div>
  );
}

/* ---------------- typing lengths ---------------- */

const PAIRS: readonly { ratio: RatioId; ids: readonly (keyof typeof TAPE)[] }[] = [{ ratio: 'legs', ids: ['leg', 'torso'] }, { ratio: 'arm', ids: ['upper', 'fore'] }, { ratio: 'span', ids: ['height', 'span'] }];
/** Lengths typed in twos. Each pair shows its result as soon as both are in. */
export function Tape({ onDone, only = PAIRS.map((p) => p.ratio), action = 'Use these lengths' }: { onDone: (built: Built) => void; only?: readonly RatioId[]; action?: string }) {
  const [unit, setUnit] = useState<'cm' | 'in'>('cm'), [text, setText] = useState<Partial<Record<TapeId, string>>>({}), [left, setLeft] = useState<readonly TapeId[]>([]);
  const lengths = useMemo(() => Object.fromEntries(Object.entries(text).flatMap(([k, t]) => (t?.trim() && !lengthProblem(t, unit) ? [[k, Number(t.replace(',', '.')) * (unit === 'in' ? 2.54 : 1)]] : []))) as Lengths, [text, unit]), built = fromTape(lengths), any = only.some((r) => built.ratios[r]);
  return (
    <div className="tape">
      <div className="spread"><Choices label="Unit" value={unit} onPick={setUnit} options={[{ id: 'cm', text: 'cm' }, { id: 'in', text: 'inches' }]} /><Link onClick={() => { setUnit('cm'); setText(Object.fromEntries(Object.entries(TAPE).map(([k, t]) => [k, String(t.sample)]))); }}>Fill in sample lengths</Link></div>
      {PAIRS.filter((p) => only.includes(p.ratio)).map((p) => (
        <section key={p.ratio}>
          <div className="two">{p.ids.map((id) => { const wrong = left.includes(id) ? lengthProblem(text[id] ?? '', unit) : null; return (
            <label key={id}><span className="strong">{TAPE[id].name}</span><span className="soft small">{TAPE[id].how}</span>
              <span className={`field ${wrong ? 'bad' : ''}`}><input type="text" inputMode="decimal" value={text[id] ?? ''} aria-invalid={!!wrong} onChange={(e) => setText({ ...text, [id]: e.target.value })} onBlur={() => setLeft([...left, id])} /><em>{unit}</em></span>
              {wrong ? <span className="wrong" role="alert">{wrong}</span> : null}</label>); })}</div>
          {built.ratios[p.ratio] ? <p className="in result">{inWords(p.ratio, built.ratios[p.ratio]!)}</p> : null}
        </section>
      ))}
      <Btn disabled={!any} onClick={() => onDone(built)}>{any ? action : only.length === 1 ? 'Type both lengths' : 'Type any two that go together'}</Btn>
    </div>
  );
}

/* ---------------- deleting ---------------- */

/** Deletes what was measured, and asks about the exercises separately, because those are the person's own settings. */
export function Forget({ using, gone, kept, onDelete, onUndo }: { using: number; gone: boolean; kept?: boolean; onDelete: (settings: boolean) => void; onUndo: () => void }) {
  const [open, setOpen] = useState(false), [what, setWhat] = useState<'stay' | 'back'>('stay');
  if (gone) return <Changed onUndo={onUndo}>Your measurements are deleted</Changed>;
  if (!open) return <Link className="left" icon="trash" onClick={() => setOpen(true)}>Delete my measurements</Link>;
  return (
    <section className="forget in">
      <p>Deletes every range{kept ? ' and both photos' : ''} from this phone. {kept ? '' : 'The photos are already gone.'}</p>
      {using ? <><p className="strong">And your exercises?</p><Choices label="Your exercises" value={what} onPick={setWhat} options={[{ id: 'stay', text: 'Leave as they are' }, { id: 'back', text: 'Put them back' }]} /></> : null}
      <div className="row"><Btn className="half" tone="quiet" onClick={() => setOpen(false)}>Cancel</Btn><Btn className="half" onClick={() => { setOpen(false); onDelete(what === 'back'); }}>Delete</Btn></div>
    </section>
  );
}
