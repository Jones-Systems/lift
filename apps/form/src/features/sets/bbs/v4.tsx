// 4. With a tape, one length at a time. It starts from a number the gym asks for, the leg press seat. The 3D person shows where
// the tape goes, and every second length sets up another exercise, so the person can stop as soon as they have enough.
// Pattern: a tailor's card, one measurement called out and written down at a time.
import { useReducer, useState } from 'react';
import { CHANGE, clipOf, fromTape, inWords, lengthProblem, offered, reduce, start, TAPE, verdict, type Built, type ChangeId, type Lengths, type RatioId } from './data';
import { Btn, Changed, Icon, Link, Person, Sample, Tabs, Top, useFlow } from './kit';
import { Cant, Forget, Pair, Shoot, Take } from './parts';
import { FRONT, type Joint } from './person';
import { ink } from './tokens';

const STATES = ['press', 'leg', 'torso', 'first', 'upper', 'fore', 'second', 'shoot', 'later'] as const;
type Ask = 'leg' | 'torso' | 'upper' | 'fore';
const WHERE: Record<Ask, readonly Joint[]> = { leg: ['hip', 'knee', 'ankle'], torso: ['shoulder', 'hip'], upper: ['shoulder', 'elbow'], fore: ['elbow', 'wrist'] };
const NEXT: Record<Ask, 'torso' | 'first' | 'fore' | 'second'> = { leg: 'torso', torso: 'first', upper: 'fore', fore: 'second' };
const SAMPLED: Lengths = { leg: 88, torso: 48 };

export function V4() {
  const { at, go, back, opened } = useFlow(4, 'press', STATES), first = opened === 'first' || opened === 'later' || opened === 'upper' || opened === 'fore' || opened === 'second', all = opened === 'second';
  const [len, setLen] = useState<Lengths>(all ? { ...SAMPLED, upper: 33, fore: 25 } : first ? SAMPLED : opened === 'torso' ? { leg: 88 } : {}), [s, act] = useReducer(reduce, start(first ? fromTape(all ? { ...SAMPLED, upper: 33, fore: 25 } : SAMPLED) : null, opened === 'later' ? ['legpress', 'squat'] : []));
  if (at === 'shoot') return <Shoot onClose={back} onDone={(built, keepPhotos) => { act({ type: 'measure', built, keepPhotos }); go('first'); }} />;
  if (at === 'leg' || at === 'torso' || at === 'upper' || at === 'fore') return <One key={at} id={at} n={at === 'leg' || at === 'upper' ? 1 : 2} old={len[at]} onBack={back} onNext={(cm) => { const l = { ...len, [at]: cm }; setLen(l); act({ type: 'measure', built: fromTape(l) }); go(NEXT[at]); }} onPhotos={() => go('shoot')} />;
  if (at === 'first' || at === 'second') return <Found built={s.built} from={at === 'first' ? 'legs' : 'arm'} ids={(at === 'first' ? ['legpress', 'squat'] : ['press', 'bench']) as readonly ChangeId[]} using={s.using} onUse={(id) => act({ type: 'use', id })} onStop={(id) => act({ type: 'stop', id })} onFix={() => go(at === 'first' ? 'leg' : 'upper')} onMore={at === 'first' ? () => go('upper') : undefined} onDone={() => go('later')} />;
  const on = s.using.includes('legpress'), known = !!s.built;
  return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v4home">
        <p className="soft">Tuesday’s workout, 4 of 5</p><h1 className="h1">Leg press</h1><p className="soft">3 sets of 10, 70 kg</p>
        <div className="v4seat"><span className="soft">Seat</span><b className="num">{on ? 5 : 4}</b><span>{on ? 'Set for your legs' : 'Everyone starts here'}</span></div>
        {on ? <Changed onUndo={() => act({ type: 'stop', id: 'legpress' })}>Seat moved from 4 to 5</Changed> : null}
        {s.before ? <Changed onUndo={() => act({ type: 'undo-delete' })}>Your lengths are deleted</Changed> : null}
        {known ? <><p>From your leg and torso, {s.built!.when}.{s.using.includes('squat') ? ' Your squat stance uses them too.' : ''}</p><div className="spread"><Link className="left" onClick={() => go('first')}>See what they changed</Link><Link onClick={() => go('leg')}>Measure again</Link></div><Forget using={s.using.length} gone={false} kept={s.keepPhotos} onDelete={(settings) => { act({ type: 'delete', settings }); setLen({}); }} onUndo={() => undefined} /></>
          : <><p className="lead">Does the seat feel cramped, or too far away? It should follow the length of your legs.</p><div className="grow" /><Btn onClick={() => go('leg')}>Work out my seat</Btn><p className="soft mid">Two lengths and any tape measure. No photo.</p></>}
      </div>
      <Tabs on="workout" onHome={() => go('press')} />
    </div>
  );
}

function One({ id, n, old, onBack, onNext, onPhotos }: { id: Ask; n: number; old?: number; onBack: () => void; onNext: (cm: number) => void; onPhotos: () => void }) {
  const [text, setText] = useState(old ? String(old) : ''), [unit, setUnit] = useState<'cm' | 'in'>('cm'), [tried, setTried] = useState(false), wrong = lengthProblem(text, unit), t = TAPE[id], arm = id === 'upper' || id === 'fore';
  const next = () => { setTried(true); if (text.trim() && !wrong) onNext(Number(text.replace(',', '.')) * (unit === 'in' ? 2.54 : 1)); };
  return (
    <div className="view"><style>{CSS}</style>
      <Person className="v4fig" label={`Where the tape goes: ${t.how.toLowerCase()}`} clip={clipOf('front')} at={0} room="quiet" framing={arm ? { ...FRONT, zoom: 1.9, side: -0.42, up: 0.48 } : { ...FRONT, zoom: 1.08, up: id === 'leg' ? -0.12 : 0 }} marks={[{ kind: 'limb', joints: WHERE[id], color: ink.line }, ...WHERE[id].filter((_, i, a) => i === 0 || i === a.length - 1).map((j) => ({ kind: 'dot' as const, at: j, color: ink.line }))]}><button type="button" className="round on x v4back" aria-label="Back" onClick={onBack}><Icon name="chevron-left" /></button></Person>
      <div className="scroll v4one"><p className="soft">Length {n} of 2</p><h1 className="h1">{t.name}</h1><p className="lead">{t.how}.</p>
        <div className="v4in"><span className="field"><input type="text" inputMode="decimal" aria-label={t.name} aria-invalid={tried && !!wrong} value={text} onChange={(e) => { setText(e.target.value); setTried(false); }} /><em>{unit}</em></span><Link onClick={() => setUnit(unit === 'cm' ? 'in' : 'cm')}>Use {unit === 'cm' ? 'inches' : 'cm'}</Link></div>
        {tried && wrong ? <p className="wrong" role="alert">{wrong}</p> : <p className="soft">{id === 'leg' ? 'Lift your knee to find the crease of your hip.' : 'Close is good enough. You’ll get a range, not one number.'}</p>}
        <div className="grow" /><Btn disabled={!text.trim()} onClick={next}>{n === 1 ? 'Next length' : 'See what it changes'}</Btn>
        <div className="spread"><Link className="left" onClick={() => { setUnit('cm'); setText(String(t.sample)); }}>Use a sample length</Link>{id === 'leg' ? <Link onClick={onPhotos}>Photos instead</Link> : null}</div></div>
    </div>
  );
}
function Found({ built, from, ids, using, onUse, onStop, onFix, onMore, onDone }: { built: Built | null; from: RatioId; ids: readonly ChangeId[]; using: readonly ChangeId[]; onUse: (id: ChangeId) => void; onStop: (id: ChangeId) => void; onFix: () => void; onMore?: () => void; onDone: () => void }) {
  const r = built?.ratios[from] ?? null, suits = ids.filter((id) => offered(built).includes(id));
  return (
    <div className="view"><style>{CSS}</style><Top onBack={onDone} back="Close" />
      <div className="scroll v4found"><h1 className="h1">{suits.length ? `${CHANGE[suits[0]].short}, to start with` : r ? 'Keep what you have' : 'Can’t tell yet'}</h1>
        {r ? <div className="v4card"><Pair id={from} range={r} /><p>{inWords(from, r)}</p><Link className="left" onClick={onFix}>Fix a length</Link></div> : <p>One of the two lengths is missing.</p>}
        {suits.length ? suits.map((id) => <Take key={id} id={id} on={using.includes(id)} onUse={() => onUse(id)} onStop={() => onStop(id)} />) : r ? <p>{verdict(built, from) === 'fine' ? 'These lengths suit the setup you have.' : 'These lengths are too close to call. Go by what feels better.'}</p> : null}
        {onMore ? <button type="button" className="v4more" onClick={onMore}><span><b>Two more lengths, two more exercises</b><span className="soft">Your arms, for presses</span></span><Icon name="chevron-right" /></button> : <Cant />}
        <Btn onClick={onDone}>{onMore ? 'That’s enough for today' : 'Done'}</Btn><Sample className="mid" /></div>
    </div>
  );
}

const CSS = `
.bbs .v4home{padding-top:max(36px,env(safe-area-inset-top));gap:12px}.bbs .v4home>.h1{margin-top:-10px}.bbs .v4home>.h1+p{margin-top:-8px}
.bbs .v4seat{display:flex;flex-direction:column;align-items:center;padding:26px 20px 24px;border-radius:var(--r);background:var(--quiet)}.bbs .v4seat b{font:700 112px/1.05 var(--title)}
.bbs .v4fig{flex:0 0 46%}.bbs .v4back{left:16px;right:auto}.bbs .v4one{padding-top:14px;gap:8px}.bbs .v4in{display:flex;gap:10px;align-items:center}.bbs .v4in .field{flex:1;margin:0}.bbs .v4in input{font-size:26px;min-height:60px}
.bbs .v4found{gap:18px}.bbs .v4card{display:flex;flex-direction:column;gap:10px;padding:18px 18px 8px;border-radius:var(--r);background:var(--quiet)}
.bbs .v4more{display:flex;align-items:center;gap:8px;min-height:60px}.bbs .v4more>span{flex:1}.bbs .v4more b,.bbs .v4more span span{display:block}
@media (max-height:720px){.bbs .v4fig{flex-basis:32%}.bbs .v4seat{padding:12px}.bbs .v4seat b{font-size:76px}}
`;
