// 5. A fitting. One unhurried quarter of an hour, planned like an appointment. At each stop Form proposes a starting place and
// the person moves it until it feels right, so the sheet at the end holds their choices, not a machine's verdict.
// Pattern: a bike shop's fitting, where measuring only decides where to begin and the rider decides where to stop.
import { useReducer, useState, type ReactNode } from 'react';
import { CHANGE, offered, reduce, SAMPLE, start, verdict, WORDS, type Built, type LiftId, type RatioId } from './data';
import { Btn, Changed, Icon, Link, Pain, Round, Sample, Tabs, Top, useFlow } from './kit';
import { Cant, Forget, Pose, Ratio, Shoot, Tape } from './parts';

const STATES = ['today', 'plan', 'shoot', 'cut', 'tape', 'stance', 'grip', 'seat', 'sheet', 'later', 'pain'] as const;
type Stop = 'stance' | 'grip' | 'seat';
type Fit = Record<Stop, number>;
const BEFORE: Fit = { stance: 1, grip: 1, seat: 4 };
const STANCE = ['Under your hips', 'A little wider', 'Half a hand wider', 'A hand wider', 'Well wide'], GRIP = ['At your shoulders', 'Just outside', 'A finger wider', 'Half a thumb wider', 'A thumb wider'];
const STOPS: Record<Stop, { name: string; title: string; from: RatioId; most: number; says: (n: number) => string; feel: string; why: string; less: string; more: string }> = {
  stance: { name: 'Squat stance', title: 'Where your feet go', from: 'legs', most: 5, says: (n) => STANCE[n - 1], feel: 'Sit down slowly. Stop where you tip forward least.', why: CHANGE.squat.why, less: 'Narrower', more: 'Wider' },
  grip: { name: 'Overhead press grip', title: 'Where your hands go', from: 'arm', most: 5, says: (n) => GRIP[n - 1], feel: 'Hold the empty bar at your chin. Look for upright forearms.', why: CHANGE.press.why, less: 'Narrower', more: 'Wider' },
  seat: { name: 'Leg press seat', title: 'Where the seat goes', from: 'legs', most: 8, says: (n) => `Seat at ${n}`, feel: 'At the bottom your hips should stay down on the seat. Set it when you’re next at the machine.', why: CHANGE.legpress.why, less: 'Closer', more: 'Further' },
};
const ORDER: readonly Stop[] = ['stance', 'grip', 'seat'];
/** Where each stop begins: a suggestion if the range allows one, otherwise exactly where it was. */
const begin = (b: Built | null): Fit => { const ids = offered(b); return { stance: ids.includes('squat') ? 4 : BEFORE.stance, grip: ids.includes('press') ? 5 : BEFORE.grip, seat: ids.includes('legpress') ? 5 : BEFORE.seat }; };

export function V5() {
  const { at, go, back, opened } = useFlow(5, 'today', STATES), known = !['today', 'plan', 'shoot', 'cut', 'tape'].includes(opened);
  const [s, act] = useReducer(reduce, start(known ? SAMPLE.both : null)), [fit, setFit] = useState<Fit>(known ? begin(SAMPLE.both) : BEFORE), [fitted, setFitted] = useState(opened === 'later' || opened === 'sheet'), [was, setWas] = useState<Fit | null>(null), [notNow, setNotNow] = useState(false);
  const measured = (built: Built, keepPhotos = false) => { act({ type: 'measure', built, keepPhotos }); setFit(begin(built)); go('stance'); };
  if (at === 'shoot' || at === 'cut') return <Shoot look="card" first={opened === 'cut' ? 'cut' : 'place'} onClose={back} onType={() => go('tape')} onDone={measured} />;
  if (at === 'tape') return <><Top onBack={back} /><div className="scroll v5pad"><h1 className="h1">By tape measure</h1><p className="soft">Any pair is useful. Easier with someone helping.</p><Tape only={['legs', 'arm']} onDone={measured} action="Begin the fitting" /></div></>;
  if (at === 'pain') return <><Top onBack={back} /><div className="scroll"><Pain onDone={() => go('today')} done="Stop the fitting" /></div></>;
  if (at === 'stance' || at === 'grip' || at === 'seat') {
    const i = ORDER.indexOf(at), next = () => { if (i < 2) go(ORDER[i + 1]); else { setFitted(true); go('sheet'); } };
    return <Station key={at} stop={at} i={i} value={fit[at]} begin={begin(s.built)[at]} built={s.built} onChange={(n) => setFit({ ...fit, [at]: n })} onBack={back} onNext={next} onPain={() => go('pain')} />;
  }
  if (at === 'plan') return (
    <div className="view"><style>{CSS}</style><Top onBack={back} />
      <div className="scroll v5pad">
        <h1 className="h1">Your fitting</h1><p className="lead">About a quarter of an hour, at home. Stop at any point; what you’ve set is kept.</p>
        <ol className="v5stops"><li><b>Two photos</b><span className="soft">Only to know where to begin. You can skip them.</span></li>{ORDER.map((k) => <li key={k}><b>{STOPS[k].name}</b><span className="soft">{k === 'seat' ? 'A number to take to the gym' : 'Try it, move it, stop where it’s right'}</span></li>)}</ol>
        <p className="soft">{WORDS.wear} {WORDS.photos}</p><Cant />
        <div className="grow" /><Btn onClick={() => go('shoot')}>Begin with the photos</Btn>
        <div className="spread"><Link className="left" onClick={() => { setFit(BEFORE); go('stance'); }}>Skip the photos</Link><Link onClick={() => go('tape')}>Use a tape measure</Link></div>
      </div>
    </div>
  );
  if (at === 'sheet') return (
    <div className="view"><style>{CSS}</style><Top onBack={() => go('later')} back="Close" />
      <div className="scroll v5pad">
        <div><p className="soft">29 December</p><h1 className="h1">{fitted ? 'Your fitting sheet' : 'No fitting saved'}</h1></div>
        {fitted ? <div className="v5sheet">{ORDER.map((k) => <button type="button" key={k} onClick={() => go(k)}><span className="soft">{STOPS[k].name}</span><span className="h2">{STOPS[k].says(fit[k])}</span><span className="soft small">{fit[k] === BEFORE[k] ? 'As it was' : `Was: ${STOPS[k].says(BEFORE[k]).toLowerCase()}`}</span></button>)}</div> : null}
        {was ? <Changed onUndo={() => { setFit(was); setWas(null); }}>Everything is back as it was</Changed> : fitted ? <Link className="left" icon="undo-2" onClick={() => { setWas(fit); setFit(BEFORE); }}>Put everything back as it was</Link> : null}
        {s.built ? <details className="v5how"><summary>What the photos said<Icon name="chevron-down" size={18} /></summary><Ratio id="legs" built={s.built} /><Ratio id="arm" built={s.built} /><Ratio id="span" built={s.built} /><Ratio id="frame" built={s.built} onType={() => go('tape')} /></details> : null}
        {s.built || s.before ? <Forget using={ORDER.filter((k) => fit[k] !== BEFORE[k]).length} gone={!!s.before} kept={s.keepPhotos} onDelete={(settings) => { act({ type: 'delete', settings }); if (settings) { setWas(fit); setFit(BEFORE); } }} onUndo={() => { act({ type: 'undo-delete' }); if (was) { setFit(was); setWas(null); } }} /> : null}
        <div className="grow" /><Btn onClick={() => go('later')}>Done</Btn>{s.built ? <Sample className="mid" /> : null}
      </div>
    </div>
  );
  return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v5today">
        <p className="soft">{at === 'later' ? 'Tuesday, 29 June' : 'Tuesday, 29 December'}</p>
        <button type="button" className="v5work"><span><span className="h2">Full-body strength</span><span className="soft">35 minutes, five movements</span></span><Icon name="chevron-right" /></button>
        {notNow && at !== 'later' ? <Changed onUndo={() => setNotNow(false)}>It’s under Plan when you want it</Changed> : <>
          <Pose className="clip v5hero" lift={at === 'later' && fit.stance > 2 ? 'squat-4' : 'squat-1'} moving={at !== 'later'} label="The 3D person squats" room="moss" />
          {at === 'later' ? <><h1 className="h1">Six months since your fitting</h1><p>Nothing needs redoing. If a squat, a press or the leg press has stopped feeling right, begin from your last sheet.</p><Btn onClick={() => go('stance')}>Fit again from my sheet</Btn><div className="spread"><Link className="left" onClick={() => go('sheet')}>See my sheet</Link><Link onClick={() => go('shoot')}>Take new photos</Link></div></>
            : <><h1 className="h1">A squat that suits how you’re built</h1><p>The same stance won’t feel right for everyone. A fitting finds yours, along with your grip and your seat.</p><Btn onClick={() => go('plan')}>See what’s in a fitting</Btn><Link onClick={() => setNotNow(true)}>Not now</Link></>}
        </>}
      </div>
      <Tabs on="today" onHome={() => go('today')} />
    </div>
  );
}

function Station({ stop, i, value, begin: first, built, onChange, onBack, onNext, onPain }: { stop: Stop; i: number; value: number; begin: number; built: Built | null; onChange: (n: number) => void; onBack: () => void; onNext: () => void; onPain: () => void }) {
  const st = STOPS[stop], [why, setWhy] = useState(false), sure = !!built?.ratios[st.from], moved = value !== first, lift = (stop === 'grip' ? `press-${value}` : `squat-${value}`) as LiftId;
  let picture: ReactNode;
  if (stop === 'seat') picture = <div className="v5seat"><span className="h1 num">{value}</span><span className="soft">on the seat’s own numbers</span></div>;
  else picture = <Pose className="v5fig" key={lift} lift={lift} label={`${st.name}: ${st.says(value)}`} room="moss" yaw={stop === 'grip' ? 0 : 0.34} zoom={stop === 'grip' ? 1.1 : 1.16} up={stop === 'grip' ? 0.1 : -0.12} />;
  return (
    <div className="view"><style>{CSS}</style>
      {picture}<Round className="on x v5back" icon="chevron-left" label="Back" onClick={onBack} />
      <div className="scroll v5pad">
        <div><p className="soft">Stop {i + 1} of 3. {st.name}</p><h1 className="h1">{st.says(value)}</h1></div>
        <div className="v5move"><Btn className="half" tone="quiet" disabled={value <= 1} onClick={() => onChange(value - 1)}>{st.less}</Btn><Btn className="half" tone="quiet" disabled={value >= st.most} onClick={() => onChange(value + 1)}>{st.more}</Btn></div>
        <p>{st.feel}</p>
        {moved ? <Changed onUndo={() => onChange(first)}>You moved it from “{st.says(first).toLowerCase()}”</Changed>
          : <div><button type="button" className="v5why" aria-expanded={why} onClick={() => setWhy(!why)}><span>{!sure ? 'Beginning where you were' : first === BEFORE[stop] ? 'Nothing suggested here' : 'Why Form begins here'}</span><Icon name={why ? 'chevron-up' : 'chevron-down'} size={18} /></button>
            {why ? <div className="in">{!sure ? <p className="soft">No photos or lengths, so there’s nothing to suggest from. Your own feel is enough.</p> : first === BEFORE[stop] ? <p className="soft">{verdict(built, st.from) === 'fine' ? 'What you had suits how you’re built.' : 'The range was too wide to suggest a change.'} So it begins where you were.</p> : <><p className="soft">{st.why} {WORDS.starting}</p><Ratio id={st.from} built={built!} /></>}</div> : null}</div>}
        <div className="grow" /><Btn onClick={onNext}>{i < 2 ? 'This feels right' : 'Finish the fitting'}</Btn>
        <div className="spread">{stop === 'seat' ? <span /> : <Link className="left" onClick={onPain}>Something hurts</Link>}{built ? <Sample /> : null}</div>
      </div>
    </div>
  );
}

const CSS = `
.bbs .v5pad{padding-top:14px;gap:14px}.bbs .v5pad .soft+.h1{margin-top:4px}.bbs .v5today{padding-top:max(38px,env(safe-area-inset-top));gap:12px}
.bbs .v5work{display:flex;align-items:center;justify-content:space-between;min-height:56px}.bbs .v5work span{display:block}
.bbs .v5hero{flex:1 1 200px;min-height:180px}.bbs .v5fig,.bbs .v5seat{flex:0 0 43%}.bbs .v5back{left:16px;right:auto}
.bbs .v5seat{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;background:var(--tint)}.bbs .v5seat .h1{font-size:104px;line-height:1}
.bbs .v5stops{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:14px}.bbs .v5stops b,.bbs .v5stops span{display:block}
.bbs .v5move{display:flex;gap:10px}.bbs .v5why,.bbs .v5how summary{display:flex;align-items:center;gap:8px;min-height:46px;color:var(--accent);font-family:AtkinsonNext600,sans-serif;cursor:pointer;list-style:none}.bbs .v5how summary::-webkit-details-marker{display:none}
.bbs .v5sheet{display:flex;flex-direction:column;gap:18px;padding:22px;border-radius:var(--r);background:var(--panel)}.bbs .v5sheet button span{display:block}
@media (max-height:720px){.bbs .v5fig,.bbs .v5seat{flex-basis:32%}.bbs .v5hero{flex-basis:130px;min-height:130px}}
`;
