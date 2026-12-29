// 4. By feel, with no camera at all. One plain question the body can answer at the lowest point, three slow reps with the
// phone on the floor, then the person's own answer. It works for lifts a camera can't read and where nobody wants to film.
// Pattern: a hearing test. One thing is asked at one moment, and the only instrument is what you notice.
import { useEffect, useRef, useState } from 'react';
import { keyMoment, peakOf, SAMPLE } from './data';
import { Btn, Changed, Icon, Link, Pain, Person, Tabs, Top, useFilm, useFlow, useMoment } from './kit';
import type { Framing } from './person';

const STATES = ['home', 'do', 'answer', 'outcome', 'pain', 'later'] as const;
type Answer = 'yes' | 'just' | 'no';
const CHECKS: readonly { id: string; ask: string; moment: string; frame: Framing; yes: string; no: string; where: string }[] = [
  { id: 'toes', ask: 'Can you wiggle your toes at the bottom?', moment: 'Wiggle your toes', frame: { zoom: 2.3, up: -0.62, side: 0.02 }, where: 'Feet', yes: 'Your weight isn’t stuck at the front of your feet. Nothing to change.', no: 'Press down through your heel and your big toe together, then try again.' },
  { id: 'shirt', ask: 'Could someone in front read your shirt?', moment: 'Could they read it?', frame: { zoom: 1.9, up: -0.1, side: 0.1, yaw: 0.7, pitch: 0.05 }, where: 'Chest', yes: 'Your chest stays up enough to be seen. Nothing to change.', no: 'Look at a spot on the wall ahead, just below eye level, and try again.' },
  { id: 'pause', ask: 'Can you stay at the bottom for one calm breath?', moment: 'One calm breath', frame: { zoom: 1.3, up: -0.3 }, where: 'Lowest point', yes: 'You can stay where it’s hardest. Nothing to change.', no: 'Stop a little higher, where you can breathe, and make that your lowest point today.' },
];
const SAID: Record<Answer, string> = { yes: 'Yes, easily', just: 'Only just', no: 'No' };

export function V4() {
  const { at, go, back, opened } = useFlow(4, 'home', STATES), [pick, setPick] = useState(0), [answer, setAnswer] = useState<Answer | null>(opened === 'outcome' || opened === 'later' ? 'just' : null), [gone, setGone] = useState(false), check = CHECKS[pick];
  if (at === 'do') return <div className="view v4do"><style>{CSS}</style><Do moment={check.moment} frame={check.frame} onDone={() => go('answer')} onStop={() => go('home')} /></div>;
  return (
    <div className="view"><style>{CSS}</style>
      {at === 'answer' ? (
        <><Top onBack={back} /><h1 className="h1 pad v4ask">{check.ask}</h1>
          <div className="v4answers">{(['yes', 'just', 'no'] as const).map((a) => <button type="button" key={a} className={`v4a ${a}`} onClick={() => { setAnswer(a); setGone(false); go('outcome'); }}>{SAID[a]}</button>)}</div>
          <div className="v4hurt"><Link onClick={() => go('pain')}>It hurt</Link></div></>
      ) : at === 'pain' ? <><Top onBack={back} /><div className="scroll"><Pain onDone={() => go('home')} done="Leave squats out today" /></div></>
        : at === 'outcome' && answer ? (
          <><Top onBack={() => go('home')} back="Close" />
            <div className="scroll v4out"><p className="v4said"><span>You said <b>{SAID[answer].toLowerCase()}</b></span><Link onClick={() => { setAnswer(null); go('answer'); }}>Take it back</Link></p>
              <h1 className="h1">{answer === 'yes' ? 'That’s all this one checks.' : 'One thing to try'}</h1><p className="lead">{answer === 'yes' ? check.yes : check.no}</p>
              <Person className="v4pic" label={`The 3D person at the lowest point: ${check.where.toLowerCase()}`} clip={SAMPLE.guide} at={keyMoment(SAMPLE.guide, 0)} room="paper" framing={check.frame} />
              {answer === 'yes' ? <Btn onClick={() => go('later')}>Start my squats</Btn> : <Btn onClick={() => go('do')}>Three more, with that</Btn>}
              <Link onClick={() => go('later')}>{answer === 'yes' ? 'Try another check' : 'Keep it for my sets'}</Link></div></>
        ) : <Home pick={pick} setPick={setPick} last={at === 'later' && !gone ? answer ?? 'just' : null} gone={gone} onForget={() => setGone(true)} onUndo={() => setGone(false)} onStart={() => go('do')} />}
    </div>
  );
}

/** Three questions, one per page, moved sideways. The question is the headline; the person shows only where to notice. */
function Home({ pick, setPick, last, gone, onForget, onUndo, onStart }: { pick: number; setPick: (n: number) => void; last: Answer | null; gone: boolean; onForget: () => void; onUndo: () => void; onStart: () => void }) {
  const row = useRef<HTMLDivElement | null>(null), first = useRef(pick);
  useEffect(() => { const el = row.current; if (el) el.scrollLeft = first.current * el.clientWidth; }, []);
  return (
    <>
      <p className="mid soft v4top">Before your squats</p>
      <div className="v4row" data-side="" ref={row} onScroll={(e) => { const el = e.currentTarget, n = Math.round(el.scrollLeft / el.clientWidth); if (n !== pick) setPick(n); }}>
        {CHECKS.map((c) => <section key={c.id} className="v4page" aria-label={c.where}><h1 className="h1">{c.ask}</h1><Person className="fill" label={`The 3D person at the lowest point of a squat: ${c.where.toLowerCase()}`} clip={SAMPLE.guide} at={keyMoment(SAMPLE.guide, 0)} room="paper" framing={c.frame} /></section>)}
      </div>
      <div className="v4dots" role="tablist" aria-label="Checks">{CHECKS.map((c, i) => <button type="button" role="tab" key={c.id} aria-selected={i === pick} aria-label={c.where} onClick={() => row.current?.scrollTo({ left: i * row.current.clientWidth, behavior: 'smooth' })}><i /></button>)}</div>
      <div className="pad v4foot">
        {last ? <p className="v4said"><span>Last Monday you said <b>{SAID[last].toLowerCase()}</b></span><Link onClick={onForget}>Forget it</Link></p> : gone ? <Changed onUndo={onUndo}>Answer removed</Changed> : <p className="mid soft"><Icon name="camera-off" size={18} /> No camera. Three slow reps, about a minute.</p>}
        <Btn onClick={onStart}>{last ? 'Ask me again' : 'Try it now'}</Btn>
      </div>
      <Tabs on="workout" />
    </>
  );
}

/** The phone lies on the floor. One calm color fills it, the words change with the movement, and a tap anywhere stops. */
function Do({ moment, frame, onDone, onStop }: { moment: string; frame: Framing; onDone: () => void; onStop: () => void }) {
  // The words are always written, large. Reading them aloud is off until someone asks for it (this sample makes no sound).
  const [aloud, setAloud] = useState(false), { play, rep } = useFilm(SAMPLE.guide, true, onDone, 0.85), { peakFrom, peakTo } = peakOf('squat');
  const say = useMoment(play.clock, (t) => { const x = t % 1; return x < 0.1 ? 'Stand tall' : x < peakFrom - 0.05 ? 'Slowly down' : x < peakTo + 0.05 ? moment : 'And up'; });
  return (
    <>
      <button type="button" className="v4all" aria-label="Stop" onClick={onStop}>
        <span className="v4words" role="status">{say}</span>
        <Person className="fill" label="The 3D person moves with you" clip={SAMPLE.guide} clock={play.clock} room="tint" framing={{ ...frame, zoom: 1 + ((frame.zoom ?? 1) - 1) * 0.35, up: (frame.up ?? 0) * 0.4 }} />
        <span className="v4n num">{Math.min(3, rep + 1)} of 3</span><span className="v4stop">Tap to stop</span>
      </button>
      <button type="button" className="lnk v4aloud" aria-pressed={aloud} onClick={() => setAloud(!aloud)}><Icon name="sound" size={18} />{aloud ? 'Reading aloud. Turn off' : 'Read it aloud to me'}</button>
    </>
  );
}

const CSS = `
.bmc .v4top{padding-top:max(36px,env(safe-area-inset-top))}
.bmc .v4row{flex:1;min-height:0;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.bmc .v4row::-webkit-scrollbar{display:none}.bmc .v4page{flex:0 0 100%;scroll-snap-align:center;display:flex;flex-direction:column;text-align:center;padding-top:8px}.bmc .v4page .h1{padding:0 var(--g);font-size:calc(34px*var(--fs));line-height:1.08}.bmc.big .v4page .h1{font-size:calc(25px*var(--fs))}
.bmc .v4dots{display:flex;justify-content:center}.bmc .v4dots button{width:44px;height:44px;display:grid;place-items:center}.bmc .v4dots i{width:9px;height:9px;border-radius:5px;background:var(--quietLip)}.bmc .v4dots [aria-selected=true] i{width:24px;background:var(--accent)}
.bmc .v4foot{display:flex;flex-direction:column;gap:12px;padding-bottom:8px}.bmc .v4foot svg{vertical-align:-3px;margin-right:4px}
.bmc .v4said{display:flex;align-items:center;justify-content:space-between;gap:10px}
.bmc .v4do{background:var(--tint)}.bmc .v4all{flex:1;min-height:0;display:flex;flex-direction:column;align-items:stretch;text-align:center}.bmc .v4words{min-height:150px;padding:max(52px,env(safe-area-inset-top)) var(--g) 0;font:700 calc(46px*var(--fs))/1.04 Bricolage700}.bmc.big .v4words{font-size:calc(32px*var(--fs))}.bmc .v4n{font:700 calc(26px*var(--fs))/1.2 Bricolage700}.bmc .v4stop{padding:4px 0;color:var(--soft)}.bmc .v4aloud{align-self:center;margin-bottom:22px}
.bmc .v4ask{padding-bottom:18px}.bmc .v4answers{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;padding:0 14px}.bmc button.v4a{flex:1;border-radius:32px;text-align:center;font:700 calc(28px*var(--fs))/1.1 Bricolage700;background:var(--quiet)}.bmc button.v4a.yes{background:#d5e6de}.bmc button.v4a.just{background:var(--tint)}.bmc .v4a:active{transform:scale(.98)}.bmc .v4hurt{text-align:center;padding:8px 0 20px}
.bmc .v4page .person,.bmc .v4pic{-webkit-mask-image:linear-gradient(transparent,#000 22%);mask-image:linear-gradient(transparent,#000 22%)}.bmc .v4out{gap:10px}.bmc .v4pic{flex:1;min-height:180px;margin:0 calc(var(--g)*-1)}
`;
