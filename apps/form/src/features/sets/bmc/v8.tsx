// 8. A line to reach. Live, with one signal. The person drags a line to the depth they want, stands still to begin, and the
// page changes color each time their hips reach it, large enough to see from across the room. A tone can be turned on too.
// Walking out ends it. The camera can go off at any rep without losing the count.
// Pattern: a parking sensor. One distance, one signal, and no opinion about how you drive.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { keyMoment, peakOf, repWords, SAMPLE } from './data';
import { Btn, Changed, Icon, Link, Pain, Person, Round, Sample, Tabs, Top, useFilm, useFlow, useMoment, useReads } from './kit';
import { KNEE, pictureHeight } from './person';
import { ink } from './tokens';

/** How wide a number is, in ems, so 102.5 still fits its card at any text size. */
const wide = (n: number) => ({ '--n': String(n).replace('.', '').length * 0.62 + (n % 1 ? 0.3 : 0) }) as CSSProperties;
const STATES = ['set', 'line', 'live', 'reps', 'refused', 'touch', 'pain', 'later'] as const;
const CLIP = SAMPLE.backSet, { peakFrom, peakTo } = peakOf('back-squat');
/** How far the seat is below the hip joint at the lowest point, in centimetres, on the person in the sample clips. */
const SEAT = 12;

export function V8() {
  const { at, go, back, opened } = useFlow(8, 'set', STATES), [line, setLine] = useState(KNEE + 4), [count, setCount] = useState(5), [kg, setKg] = useState(60), [logged, setLogged] = useState(0), [asked, setAsked] = useState(false), reads = useReads(CLIP);
  const reached = useMemo(() => reads.map((r) => r.hip <= line), [reads, line]);
  const first = opened === 'later' ? 1 : 2, set = Math.min(3, first + logged), done = first + logged > 3;
  return (
    <div className="view"><style>{CSS}</style>
      {at === 'set' || at === 'later' ? (
        <>
          <div className="scroll v8set">
            <div className="row v8head"><h1 className="h1 grow">Back squat</h1><span className="soft num">Set {set} of 3</span></div>
            <div className="v8figs"><div style={wide(count)}><b className="num">{count}</b><span>reps</span><p><Round icon="minus" label="One rep fewer" onClick={() => setCount(Math.max(0, count - 1))} /><Round icon="plus" label="One rep more" onClick={() => setCount(count + 1)} /></p></div><div style={wide(kg)}><b className="num">{kg}</b><span>kg</span><p><Round icon="minus" label="Less weight" onClick={() => setKg(Math.max(0, kg - 2.5))} /><Round icon="plus" label="More weight" onClick={() => setKg(kg + 2.5)} /></p></div></div>
            <Btn icon="check" disabled={done} onClick={() => setLogged(logged + 1)}>{done ? 'All three logged' : 'Log set'}</Btn>
            {logged ? <Changed onUndo={() => setLogged(logged - 1)}>Set {first + logged - 1} logged</Changed> : null}
            <button type="button" className="v8entry" onClick={() => go(opened === 'later' || asked ? 'line' : 'refused')}>
              <Person className="v8mini" label="Your line, at knee height" clip={SAMPLE.backNext} at={keyMoment(SAMPLE.backNext, 0)} room="gym" marks={[{ kind: 'height', metres: line / 100, color: ink.clinical }]} framing={{ zoom: 1.25, up: -0.24 }} />
              <span className="v8go"><span><b className="h2">{at === 'later' ? `Your line: ${line} cm` : 'Reach a line'}</b><span className="soft">{at === 'later' ? 'Where you left it on 29 December' : 'The screen changes color each time your hips get there'}</span></span><Icon name="chevron-right" /></span></button>
          </div>
          <Tabs on="workout" onHome={() => go('set')} />
        </>
      ) : at === 'refused' ? (
        <>
          <Top onBack={back} />
          <div className="scroll v8no"><Icon name="camera-off" size={40} /><h1 className="h1">The camera is off for Form</h1><p>That’s fine. Your sets and reps don’t need it. The line does, because the phone has to see your hips.</p>
            <div className="grow" />
            <Btn onClick={() => { setAsked(true); go('line'); }}>Allow it in Settings</Btn><Btn tone="quiet" onClick={() => go('touch')}>Use something to touch instead</Btn><Link onClick={() => go('set')}>Not now</Link></div>
        </>
      ) : at === 'touch' ? (
        <>
          <Top onBack={back} />
          <div className="scroll v8no"><h1 className="h1">Put something soft {line - SEAT} cm high behind you</h1><p>A sturdy box or a low bench with a folded towel. Try it without the bar first. Touch it lightly on every rep and stand back up, and your hips have reached {line} cm.</p>
            <Person className="fill" label="The 3D person at the lowest point, with the height marked" clip={SAMPLE.guide} at={keyMoment(SAMPLE.guide, 0) - 0.012} room="cool" marks={[{ kind: 'height', metres: (line - SEAT) / 100, color: ink.clinical }]} />
            <Btn onClick={() => go('set')}>Got it, back to my set</Btn></div>
        </>
      ) : at === 'line' ? <Draw line={line} setLine={setLine} onBack={() => go('set')} onNext={() => go('live')} />
        : at === 'live' ? <Live line={line} reached={reached} onDone={() => { setCount(5); go('reps'); }} onCount={setCount} onLeave={() => go('set')} />
        : at === 'pain' ? <><Top onBack={back} /><div className="scroll"><Pain onDone={() => go('set')} done="End my squats here" /></div></>
        : <Reps line={line} reads={reads} reached={reached} onKeep={() => go('later')} onMove={() => go('line')} onPain={() => go('pain')} onClose={() => go('set')} />}
    </div>
  );
}

/** The line is dragged on the picture itself; the number follows. */
function Draw({ line, setLine, onBack, onNext }: { line: number; setLine: (cm: number) => void; onBack: () => void; onNext: () => void }) {
  const box = useRef<HTMLDivElement | null>(null), [h, setH] = useState(0), [tone, setTone] = useState(false), held = useRef(false), put = (cm: number) => setLine(Math.max(30, Math.min(80, Math.round(cm))));
  useEffect(() => { const el = box.current; if (!el) return undefined; const see = new ResizeObserver(() => setH(el.clientHeight)); see.observe(el); return () => see.disconnect(); }, []);
  const map = pictureHeight('back-squat', box.current?.clientWidth ?? 1, h || 1), drag = (e: PointerEvent) => { if (!held.current || !box.current) return; put(map.metres(e.clientY - box.current.getBoundingClientRect().top) * 100); };
  return (
    <>
      <Top onBack={onBack}>Set your line</Top>
      <div className="fill v8cam"><div ref={box} className="v8box" onPointerMove={drag} onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }}>
        <Person className="clip v8full" label="You, standing side on" clip={CLIP} at={0} room="gym" marks={[{ kind: 'height', metres: line / 100, color: ink.clinical }]} />
        {h ? <div role="slider" tabIndex={0} aria-label="Height of your line" aria-valuemin={30} aria-valuemax={80} aria-valuenow={line} aria-valuetext={`${line} centimetres`} className="v8grip num" style={{ transform: `translateY(${map.y(line / 100)}px)` }} onPointerDown={(e) => { held.current = true; e.currentTarget.parentElement?.setPointerCapture(e.pointerId); }}
          onKeyDown={(e) => { if (e.key === 'ArrowUp') put(line + 1); if (e.key === 'ArrowDown') put(line - 1); }}><Icon name="chevrons" size={18} />{line} cm</div> : null}
      </div></div>
      <div className="foot"><p className="mid v8tip">{Math.abs(line - KNEE) < 5 ? 'About knee height.' : line > KNEE ? 'Above your knees. A fine place to start.' : 'Below your knees.'} Drag it to where you’d like to get.</p>
        <Btn onClick={onNext}>Use this line</Btn>
        <button type="button" className="lnk" aria-pressed={tone} onClick={() => setTone(!tone)}><Icon name="sound" size={18} />{tone ? 'With a tone at the line. Turn off' : 'Add a tone at the line'}</button></div>
    </>
  );
}

function Live({ line, reached, onDone, onCount, onLeave }: { line: number; reached: readonly boolean[]; onDone: () => void; onCount: (n: number) => void; onLeave: () => void }) {
  const [on, setOn] = useState(false), [camera, setCamera] = useState(true), [byHand, setByHand] = useState(0), [extra, setExtra] = useState(0), { play, rep } = useFilm(CLIP, on && camera, onDone, 1.15);
  useEffect(() => { if (on) return undefined; const id = window.setTimeout(() => setOn(true), 2200); return () => window.clearTimeout(id); }, [on]);
  const there = useMoment(play.clock, (t) => { const x = t % 1, i = Math.floor(t); return on && x > peakFrom - 0.05 && x < peakTo + 0.09 && !!reached[i]; });
  if (!camera) return (
    <div className="view v8hand">
      <button type="button" className="v8tap" aria-label={`${byHand} reps. Tap to add one`} onClick={() => setByHand(byHand + 1)}><b className="num">{byHand}</b><span>Tap anywhere for each rep</span></button>
      <div className="foot"><p className="mid soft">Camera off. The reps it counted are still here.</p><Btn onClick={() => { onCount(byHand); onLeave(); }}>Use {byHand} {byHand === 1 ? 'rep' : 'reps'}</Btn><Link icon="camera" onClick={() => { setExtra(byHand - rep); setCamera(true); }}>Turn the camera back on</Link></div>
    </div>
  );
  return (
    <div className={`view v8live${there ? ' there' : ''}`}>
      <Person className="fill" label="You, side on, with your line across the picture" clip={CLIP} clock={play.clock} room="gym" marks={[{ kind: 'height', metres: line / 100, color: there ? ink.pale : ink.clinical }, { kind: 'dot', at: 'hip', color: ink.clinical }]}><Round className="on v8x" icon="camera-off" label="Turn the camera off and count by hand" onClick={() => { setByHand(rep + extra); setCamera(false); }} /></Person>
      <div className="v8read" role="status"><b className="num">{on ? rep + extra || '' : ''}</b><span>{on ? there ? 'There' : rep ? 'Up, and again' : 'Down you go' : 'Stand still to begin'}</span></div>
      <div className="v8stop"><span className="soft">Walk out of the picture to stop</span><Link onClick={onDone}>Stop now</Link></div>
    </div>
  );
}

/** Each rep as a dot against the line: how far, never how good. */
function Reps({ line, reads, reached, onKeep, onMove, onPain, onClose }: { line: number; reads: readonly { hip: number }[]; reached: readonly boolean[]; onKeep: () => void; onMove: () => void; onPain: () => void; onClose: () => void }) {
  const [at, setAt] = useState(2), gap = reads.map((r) => r.hip - line), which = reached.flatMap((ok, i) => (ok ? [i] : [])), got = which.length, who = repWords(which, reached.length), off = gap[at] ?? 0;
  return (
    <>
      <Person className="v8still" label={`Rep ${at + 1} at its lowest point, with your line`} clip={CLIP} at={keyMoment(CLIP, at)} room="gym" framing={{ zoom: 1.15, up: -0.12 }} marks={[{ kind: 'height', metres: line / 100, color: ink.clinical }, { kind: 'dot', at: 'hip', color: ink.clinical }]}><Round className="on v8x" icon="x" label="Close" onClick={onClose} /></Person>
      <div className="scroll v8reps">
        <h1 className="h1">{got === 5 ? 'All five reps reached your line' : got ? `${who.charAt(0).toUpperCase()}${who.slice(1)} reached your line` : 'Your line is still below you'}</h1>
        <div className="v8plot" role="radiogroup" aria-label="Reps"><i />{gap.map((g, i) => <button type="button" role="radio" key={i} aria-checked={i === at} aria-label={`Rep ${i + 1}, ${g > 0 ? `${g} centimetres above` : 'reached'}`} onClick={() => setAt(i)}><em style={{ transform: `translateY(${Math.max(-38, Math.min(7, -g * 4))}px)` }} className={reached[i] ? 'ok' : ''} /><span className="num">{i + 1}</span></button>)}</div>
        <p className="lead num">Rep {at + 1}: {off > 0 ? `${off} cm above the line` : off < -1 ? `${-off} cm past the line` : 'on the line'}</p>
        <p>{got === 5 ? 'Same line next time, or move it if you’d like to.' : 'Next set, aim for the line on every rep, and rack the bar on the first one that misses.'}</p>
        <div className="grow" />
        <Btn onClick={onKeep}>Keep this line</Btn>
        <div className="v8links"><Link onClick={onMove}>Move the line</Link><Link onClick={onPain}>Something hurts</Link></div><Sample className="mid" />
      </div>
    </>
  );
}

const CSS = `
.bmc .v8set{padding-top:max(38px,env(safe-area-inset-top));gap:14px}.bmc .v8head{align-items:baseline}.bmc .v8figs{display:flex;gap:12px}.bmc .v8figs>div{flex:1;min-width:0;container-type:inline-size;padding:16px 8px 14px;border-radius:var(--r);background:var(--panel);text-align:center}.bmc .v8figs b{font:400 min(58px,calc((100cqi - 30px)/var(--n)))/58px AtkinsonNext700;letter-spacing:-.02em}.bmc.big .v8figs b{display:block;font-size:min(64px,calc(100cqi/var(--n)));line-height:64px}.bmc.big .v8figs span{margin-left:0}.bmc .v8figs span{margin-left:6px;color:var(--soft)}.bmc .v8figs p{display:flex;justify-content:center;gap:16px;margin-top:10px}
.bmc .v8entry{flex:1 0 210px;max-height:380px;display:flex;flex-direction:column;margin-top:4px;border-radius:var(--r);overflow:hidden;background:var(--tint)}.bmc .v8mini{flex:1;min-height:110px}.bmc .v8go{display:flex;align-items:center;gap:12px;padding:12px 16px 14px}.bmc .v8go>span{flex:1}.bmc .v8go>span>*{display:block}
.bmc .v8no{gap:12px;padding-top:10px}.bmc .v8no>svg{color:var(--accent)}.bmc .v8no .fill{min-height:180px}
.bmc .v8cam{padding:4px 16px 0;display:flex}.bmc .v8box{position:relative;flex:1;touch-action:none}.bmc .v8full{position:absolute;inset:0}.bmc .v8grip{position:absolute;right:12px;top:-24px;display:flex;align-items:center;gap:6px;height:48px;padding:0 16px 0 12px;border-radius:24px;background:var(--accent);color:#fff;font-family:AtkinsonNext700;cursor:ns-resize;touch-action:none}.bmc .v8tip{min-height:48px}
.bmc .v8x{position:absolute;right:14px;top:max(26px,env(safe-area-inset-top))}
.bmc .v8live{transition:background .12s}.bmc .v8live.there{background:#bcd8e8}.bmc .v8read{display:flex;align-items:center;justify-content:center;gap:20px;min-height:170px;padding:0 20px}.bmc .v8read b{font:400 150px/1 AtkinsonNext700;letter-spacing:-.04em}.bmc .v8read b:empty{display:none}.bmc .v8read span{font:400 calc(27px*var(--fs))/1.15 AtkinsonNext700}.bmc .v8stop{display:flex;align-items:center;justify-content:space-between;padding:0 var(--g) 22px}.bmc .v8stop svg{vertical-align:-3px}
.bmc .v8tap{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--tint)}.bmc .v8tap b{font:400 190px/1 AtkinsonNext700;letter-spacing:-.04em}
.bmc .v8still{flex:0 0 36%}@media (max-height:720px){.bmc .v8still{flex-basis:29%}}.bmc .v8reps{padding-top:16px;gap:8px}
.bmc .v8plot{position:relative;display:flex;height:112px;padding-top:44px}.bmc .v8plot>i{position:absolute;left:0;right:0;top:64px;height:3px;border-radius:2px;background:var(--accent);opacity:.55}.bmc .v8plot button{flex:1;display:flex;flex-direction:column;align-items:center;gap:8px;position:relative;margin-top:-44px;padding-top:54px;border-radius:16px}.bmc .v8plot button[aria-checked=true]{background:var(--quiet)}.bmc .v8plot em{flex:none;width:22px;height:22px;border-radius:11px;background:var(--panel);border:4px solid var(--soft)}.bmc .v8plot em.ok{background:var(--accent);border-color:var(--accent)}
.bmc .v8links{display:flex;justify-content:space-between}
`;
