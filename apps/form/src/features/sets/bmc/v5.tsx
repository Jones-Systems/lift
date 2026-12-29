// 5. A monthly look. The app asks first, once a month and never more, for the same movement from the same spot. Last month's
// picture lies faintly over the camera to line up with. The months then turn like pages at one moment of the movement.
// Pattern: rephotography, the same view taken again years apart, where the older picture guides the new one.
import { useEffect, useReducer, useState } from 'react';
import { keyMoment, reduce, SAMPLE, seen, start, type Clip } from './data';
import { Btn, Changed, Choices, Icon, Link, Pain, Person, Round, Sample, Tabs, Top, useFilm, useFlow } from './kit';
import { ink } from './tokens';

const STATES = ['today', 'match', 'look', 'pain', 'later'] as const;
type Often = 'month' | 'season' | 'never';
const OFTEN: Record<Often, string> = { month: 'Every month', season: 'Every three months', never: 'Don’t ask' };
const NEXT: Record<Often, string> = { month: 'Next look: 29 January', season: 'Next look: 29 March', never: 'Form won’t ask. It’s always on your squat page.' };
const MARKS = [{ kind: 'level', at: 'knee', color: ink.refined, dash: true }, { kind: 'dot', at: 'hip', color: ink.refined }] as const;

export function V5() {
  const { at, go, back, opened } = useFlow(5, 'today', STATES), [s, act] = useReducer(reduce, start(opened === 'today' || opened === 'match' ? [SAMPLE.squatNov, SAMPLE.squatSep] : [SAMPLE.squatDec, SAMPLE.squatNov, SAMPLE.squatSep]));
  const [often, setOften] = useState<Often>('month'), [open, setOpen] = useState(false), [skipped, setSkipped] = useState(false), [plan, setPlan] = useState(false);
  if (at === 'match') return <div className="view"><style>{CSS}</style><Match onBack={back} onDone={() => { act({ type: 'film', clip: SAMPLE.squatDec }); go('look'); }} /></div>;
  if (at === 'pain') return <div className="view"><Top onBack={back} /><div className="scroll"><Pain onDone={() => go('later')} done="Leave squats out this week" /></div></div>;
  if (at === 'look') return <div className="view"><style>{CSS}</style><Months clips={s.clips} gone={s.removed.length > 0} onDelete={(id) => act({ type: 'delete', ids: [id] })} onUndo={() => act({ type: 'undo-delete' })} onDone={() => go('later')} onPain={() => go('pain')} /></div>;
  const quiet = at === 'later' || skipped, last = s.clips[0], before = s.clips[1], month = (c: Clip) => c.when.split(' ')[1];
  return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v5today">
        <p className="soft">{at === 'later' ? 'Wednesday, 7 January' : 'Monday, 29 December'}</p>
        <button type="button" className="v5work" aria-expanded={plan} onClick={() => setPlan(!plan)}><span><span className="h2">Full-body strength</span><span className="soft">{plan ? 'Back squat, bench press, Romanian deadlift, overhead press and biceps curl. It starts when you do.' : '35 minutes, five movements'}</span></span><Icon name={plan ? 'chevron-up' : 'chevron-down'} /></button>
        {quiet ? (
          <section className="v5next in">
            {skipped && at !== 'later' ? <Changed onUndo={() => setSkipped(false)}>Not this month, then</Changed> : null}
            <button type="button" className="v5row" onClick={() => go('look')}>{last ? <Person className="clip v5both" label="Your last look, with the one before it faintly behind" clip={last} at={keyMoment(last, 0)} room="home" over={before ? { clip: before, at: keyMoment(before, 0), strength: 0.36 } : undefined}><span className="v5date">{month(last)}{before ? `, with ${month(before)} behind` : ''}</span></Person> : null}<span className="h2">Your squat, month by month</span><span className="soft">{NEXT[often]}</span></button>
            <Link className="left" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Change how often'}</Link>
            {open ? <Choices label="How often Form asks" value={often} onPick={setOften} options={(Object.keys(OFTEN) as Often[]).map((id) => ({ id, text: OFTEN[id] }))} /> : null}
          </section>
        ) : (
          <section className="v5ask">
            <Person className="clip v5last" label="Your squat on 29 November, at its lowest point" clip={SAMPLE.squatNov} at={keyMoment(SAMPLE.squatNov, 0)} room="home"><span className="v5date">29 November</span></Person>
            <h1 className="h1">A month since you last looked at your squat</h1>
            <p className="soft">Three reps from the same spot. You compare only with yourself.</p>
            <Btn onClick={() => go('match')}>Take this month’s look</Btn>
            <Link onClick={() => { setSkipped(true); setOften('month'); }}>Not this month</Link>
          </section>
        )}
      </div>
      <Tabs on="today" onHome={() => go('today')} />
    </div>
  );
}

/** Last month's picture guides this month's. It starts when the two line up and ends when the person walks away. */
function Match({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const [lined, setLined] = useState(false), [on, setOn] = useState(false), { play, rep } = useFilm(SAMPLE.squatDec, on, onDone, 1.2);
  useEffect(() => { if (!lined) return undefined; const id = window.setTimeout(() => setOn(true), 1800); return () => window.clearTimeout(id); }, [lined]);
  return (
    <>
      <Person className="fill v5cam" label={lined ? 'You, lined up with last month' : 'You stand closer than last month, whose picture shows faintly'} clip={SAMPLE.squatDec} clock={play.clock} room="home" framing={lined ? {} : { zoom: 1.24, side: -0.2, up: 0.06 }}
        over={on ? undefined : { clip: SAMPLE.squatNov, at: 0, strength: 0.42, framing: {} }}><Round className="on v5x" icon="x" label="Close the camera" onClick={onBack} /></Person>
      <div className="foot v5say">
        <h1 className="h1 mid" role="status">{on ? ['Begin', 'One', 'Two', 'Three'][rep] : lined ? 'Hold still' : 'Closer than November'}</h1>
        <p className="mid soft">{on ? 'Walk out of the picture when you’re done.' : lined ? 'You’re in the same place. It starts by itself.' : 'Move the phone back until you fill the faint figure.'}</p>
        {lined ? <Btn tone="quiet" onClick={onDone}>I’m done</Btn> : <Btn onClick={() => setLined(true)}>I’ve moved it</Btn>}
      </div>
    </>
  );
}

const PAGES: readonly { id: string; name: string; clip: Clip | null }[] = [
  { id: 'sep', name: 'Sep', clip: SAMPLE.squatSep }, { id: 'oct', name: 'Oct', clip: null }, { id: 'nov', name: 'Nov', clip: SAMPLE.squatNov }, { id: 'dec', name: 'Dec', clip: SAMPLE.squatDec },
];
function Months({ clips, gone, onDelete, onUndo, onDone, onPain }: { clips: readonly Clip[]; gone: boolean; onDelete: (id: string) => void; onUndo: () => void; onDone: () => void; onPain: () => void }) {
  const [page, setPage] = useState('dec'), at = PAGES.find((p) => p.id === page)!, clip = clips.find((c) => c.id === at.clip?.id) ?? null, before = PAGES.slice(0, PAGES.indexOf(at)).reverse().find((p) => clips.some((c) => c.id === p.clip?.id))?.clip;
  return (
    <>
      {clip ? <Person className="v5page" label={`Your squat on ${clip.when}, at its lowest point`} clip={clip} at={keyMoment(clip, 0)} room="home" marks={MARKS} framing={{ zoom: 1.12, up: -0.1 }}><Round className="on v5x" icon="x" label="Close" onClick={onDone} /><span className="v5date">{clip.when}</span></Person>
        : <div className="v5page v5none"><Round className="on v5x" icon="x" label="Close" onClick={onDone} /><p className="lead">{at.clip ? 'This one is deleted.' : 'No look in October. That’s fine.'}</p></div>}
      <div role="tablist" aria-label="Months" className="v5months">{PAGES.map((p) => <button type="button" role="tab" key={p.id} aria-selected={p.id === page} className={p.clip ? '' : 'none'} onClick={() => setPage(p.id)}>{p.name}</button>)}</div>
      <div className="scroll v5words">
        {clip ? <h1 className="h1">{!before ? 'Where you started' : clip.reach[0] - before.reach[0] > 0.05 ? `Lower than in ${before.when.split(' ')[1]}` : 'Much the same'}</h1> : null}
        {clip ? <p>{seen(clip)}</p> : null}
        {clip && page === 'dec' ? <p className="soft">Next time, notice whether the third rep still feels like the first.</p> : null}
        {gone ? <Changed onUndo={onUndo}>Clip deleted</Changed> : null}
        <div className="grow" />
        <Btn onClick={onDone}>Done for this month</Btn>
        <div className="v5links">{clip ? <Link icon="trash" onClick={() => onDelete(clip.id)}>Delete this one</Link> : <span />}<Link onClick={onPain}>Something hurts</Link></div>
        <Sample className="mid" />
      </div>
    </>
  );
}

const CSS = `
.bmc .v5today{padding-top:max(38px,env(safe-area-inset-top));gap:8px}.bmc .v5work{display:flex;align-items:center;justify-content:space-between;min-height:56px;margin-bottom:10px}.bmc .v5work span{display:block}
.bmc .v5ask{display:flex;flex-direction:column;gap:10px;flex:1}.bmc .v5last{flex:1 1 200px;min-height:190px}.bmc .v5date{position:absolute;left:14px;top:14px;max-width:calc(100% - 28px);padding:4px 14px;border-radius:16px;background:#fffffff0;font-family:AtkinsonNext600}
.bmc .v5next{display:flex;flex-direction:column;gap:12px}.bmc .v5row>span{display:block}.bmc .v5both{height:clamp(190px,40vh,360px);margin-bottom:14px}
.bmc .v5cam{border-radius:0 0 30px 30px}.bmc .v5x{position:absolute;right:16px;top:max(26px,env(safe-area-inset-top))}.bmc .v5say{gap:8px;padding-top:18px}.bmc .v5say p{min-height:52px}
.bmc .v5page{flex:0 0 46%}.bmc .v5page .v5date{left:18px;top:max(33px,env(safe-area-inset-top))}.bmc .v5none{position:relative;display:grid;place-items:center;background:var(--quiet);padding:0 40px;text-align:center}
.bmc .v5months{display:flex;padding:6px 14px 0}.bmc .v5months button{flex:1;min-height:50px;text-align:center;font:500 calc(21px*var(--fs))/1 Newsreader,serif;color:var(--soft);border-radius:18px}.bmc .v5months .none{opacity:.75}.bmc .v5months [aria-selected=true]{color:var(--accent);background:var(--quiet);opacity:1}
@media (max-height:720px){.bmc .v5page{flex-basis:36%}.bmc .v5words .grow{display:none}.bmc .v5ask .v5last{flex-basis:140px;min-height:140px}}
.bmc .v5words{padding-top:12px;gap:8px}.bmc .v5links{display:flex;justify-content:space-between}
`;
