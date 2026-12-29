// 10. Keep that set. The phone stands up once for the whole workout and remembers only the last minute. Nobody presses record:
// after a set that felt off, the person taps "Keep that", and everything else is let go by itself.
// Pattern: the dashcam and the instant replay. You decide after it happened, not before.
import { useEffect, useState } from 'react';
import { keyMoment, LIFT, peakOf, SAMPLE, seen } from './data';
import { Btn, Changed, Icon, Link, Pain, Person, Round, Sample, Scrub, Tabs, Top, useCalm, useFlow, usePlay } from './kit';
import { ink } from './tokens';

const STATES = ['start', 'set', 'logged', 'replay', 'next', 'beside', 'tipped', 'pain', 'end'] as const;
const W = LIFT['back-squat'], MARKS = [{ kind: 'level', at: 'knee', color: ink.clinical, dash: true }, { kind: 'dot', at: 'hip', color: ink.clinical }] as const;
const HOLD = 40;
/** Leaves floor under the feet for a label. */
const LOW = { zoom: 0.88, up: -0.26 };

export function V10() {
  const { at, go, back, opened } = useFlow(10, 'start', STATES), seenOne = opened === 'next' || opened === 'beside' || opened === 'end';
  const [rolling, setRolling] = useState(true), [reps, setReps] = useState(5), [kg, setKg] = useState(60), [cue, setCue] = useState(seenOne), [dropped, setDropped] = useState(false), [kept, setKept] = useState<'none' | 'kept' | 'deleted'>(seenOne ? 'kept' : 'none'), third = at === 'next';
  if (at === 'replay') return <div className="view"><style>{CSS}</style><Replay onUse={() => { setCue(true); go('next'); }} onDrop={() => { setCue(false); go('next'); }} onPain={() => go('pain')} /></div>;
  if (at === 'beside') return <div className="view"><style>{CSS}</style><Beside onDone={() => go('end')} /></div>;
  if (at === 'pain') return <div className="view"><Top onBack={back} /><div className="scroll"><Pain onDone={() => go('end')} done="End my squats here" /></div></div>;
  if (at === 'start') return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v10start">
        <h1 className="h1">Full-body strength</h1><p className="soft num">35 min · 11 sets · back squat first</p>
        <Person className="clip v10roll" label="The camera sees you from the side" clip={SAMPLE.backSet} at={0} room="gym" framing={LOW}><span className="v10tag low"><i />Last {HOLD} seconds</span></Person>
        <button type="button" role="switch" aria-checked={rolling} className="v10switch" onClick={() => setRolling(!rolling)}><span><b>Stand the phone up once</b><span className="soft">It holds the last {HOLD} seconds and lets the rest go. Tap “Keep that” after a set you want to see.</span></span><i /></button>
        <div className="grow" /><Btn onClick={() => go('set')}>{rolling ? 'Start, camera on' : 'Start without the camera'}</Btn>
      </div><Tabs on="workout" />
    </div>
  );
  if (at === 'end') return (
    <div className="view"><style>{CSS}</style>
      <Top onBack={() => go('start')} back="Close">Workout saved</Top>
      <div className="scroll v10end"><h1 className="h1">{kept === 'kept' ? 'One set kept, ten let go' : 'No clips kept'}</h1><p className="soft">Clips you didn’t ask for were never saved.</p>
        {kept === 'kept' ? <><Person className="clip v10keep" label="Set 2, rep 4" clip={SAMPLE.backSet} at={keyMoment(SAMPLE.backSet, 3)} room="gym" marks={MARKS}><span className="v10tag">Set 2, 0:22</span></Person><Link className="left" icon="trash" onClick={() => setKept('deleted')}>Delete this one too</Link></> : kept === 'none' ? null : <Changed onUndo={() => setKept('kept')}>Set 2 deleted. No clips left</Changed>}
        {cue ? <p className="v10for"><span className="soft">Before your next back squat</span><b className="h2">{W.short}</b><Link onClick={() => { setCue(false); setDropped(true); }}>Leave this out</Link></p> : dropped ? <Changed onUndo={() => { setCue(true); setDropped(false); }}>No cue for next time</Changed> : null}
        <div className="grow" /><Btn onClick={() => { setKept('none'); setDropped(false); go('start'); }}>Done</Btn></div>
    </div>
  );
  return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v10set">
        <div className="v10top"><div className="grow"><p className="soft num">Set {third ? 3 : 2} of 3</p><h1 className="h1">Back squat</h1>{cue ? <p className="lead v10cue">{W.short}</p> : <p className="soft">Sit between your feet.</p>}</div>
          {!rolling ? <button type="button" className="v10pip off" onClick={() => setRolling(true)}><Icon name="camera-off" /><span>Camera off</span></button>
            : at === 'tipped' ? <div className="v10pip off warn"><Icon name="triangle-alert" /><span>Tipped over</span></div> : <Pip />}</div>
        <div className="v10nums"><Round icon="minus" label="One rep fewer" onClick={() => setReps(Math.max(0, reps - 1))} /><p><b className="num">{reps}</b><span>reps</span></p><Round icon="plus" label="One rep more" onClick={() => setReps(reps + 1)} /></div>
        <div className="v10nums"><Round icon="minus" label="Less weight" onClick={() => setKg(Math.max(0, kg - 2.5))} /><p><b className="num">{kg}</b><span>kg</span></p><Round icon="plus" label="More weight" onClick={() => setKg(kg + 2.5)} /></div>
        <Btn icon="check" disabled={at === 'logged'} onClick={() => go(third ? (rolling && kept === 'kept' ? 'beside' : 'end') : 'logged')}>{at === 'logged' ? 'Set 2 logged' : 'Log set'}</Btn>
        {at === 'logged' && rolling ? <Holding onKeep={() => { setKept('kept'); go('replay'); }} onGone={() => go('next')} /> : null}
        {at === 'logged' && !rolling ? <Link onClick={() => go('next')}>Next set</Link> : null}
        {at === 'tipped' ? <section className="v10tip in"><h2 className="h2">The phone fell over</h2><p>Set 1 is logged. Nothing after 10:42 was filmed.</p><div className="row"><Btn className="half" onClick={() => go('set')}>It’s up again</Btn><Btn tone="quiet" className="half" onClick={() => { setRolling(false); go('set'); }}>Camera off</Btn></div></section> : null}
        <div className="grow" />
        {(at === 'set' || third) && rolling ? <div className="v10links"><Link icon="camera-off" onClick={() => setRolling(false)}>Turn the camera off</Link>{third ? null : <Link onClick={() => go('tipped')}>What if it tips over?</Link>}</div> : null}
      </div><Tabs on="workout" onHome={() => go('start')} />
    </div>
  );
}

const Pip = () => { const play = usePlay(SAMPLE.backSet, { auto: true, to: 2, speed: 0.9 }); return <Person className="v10pip" label="The camera is on" clip={SAMPLE.backSet} clock={play.clock} room="gym" framing={LOW}><span className="v10dot"><i />On</span></Person>; };

/** The set is still here, for a little while. The line shortens; nothing has to be decided. */
function Holding({ onKeep, onGone }: { onKeep: () => void; onGone: () => void }) {
  const calm = useCalm(), [left, setLeft] = useState(HOLD);
  useEffect(() => { if (left <= 0) { onGone(); return undefined; } const id = window.setTimeout(() => setLeft(left - 1), calm ? 1000 : 700); return () => window.clearTimeout(id); }, [left, calm, onGone]);
  return (
    <section className="v10hold in"><p className="lead"><b>Want to see set 2?</b> <span className="soft num">Here for {left} s</span></p><i style={{ transform: `scaleX(${left / HOLD})` }} />
      <Btn tone="quiet" onClick={onKeep}>Keep that</Btn><Link onClick={onGone}>Let it go</Link></section>
  );
}
function Replay({ onUse, onDrop, onPain }: { onUse: () => void; onDrop: () => void; onPain: () => void }) {
  const clip = SAMPLE.backSet, play = usePlay(clip, { at: keyMoment(clip, 3), speed: 0.5 });
  return (
    <>
      <Person className="v10main" label="Set 2, from the side" clip={clip} clock={play.clock} room="gym" marks={MARKS}><Round className="on v10x" icon="x" label="Close" onClick={onDrop} /><span className="v10tag">Set 2, half speed</span></Person>
      <div className="scroll v10words"><Scrub play={play} clip={clip} />
        <div className="v10jump" role="group" aria-label="Jump to a rep">{clip.reach.map((_, i) => <button type="button" key={i} aria-label={`Rep ${i + 1}`} className="num" onClick={() => play.hold(i + peakOf(clip.lift).peak)}>{i + 1}</button>)}</div>
        <h1 className="h1">{seen(clip)}</h1><p>For set 3: {W.cue.charAt(0).toLowerCase() + W.cue.slice(1)}</p><div className="grow" />
        <Btn onClick={onUse}>Use it in set 3</Btn><div className="v10links"><Link onClick={onDrop}>Just watching</Link><Link onClick={onPain}>Something hurts</Link></div><Sample className="mid" /></div>
    </>
  );
}
function Beside({ onDone }: { onDone: () => void }) {
  const [on, setOn] = useState<2 | 3>(3), clip = on === 2 ? SAMPLE.backSet : SAMPLE.backNext;
  return (
    <>
      <Person className="v10main" label={`Set ${on}, last rep at its lowest point`} clip={clip} at={keyMoment(clip, 4)} room="gym" marks={MARKS}><Round className="on v10x" icon="x" label="Close" onClick={onDone} /><span className="v10tag">Last rep of set {on}</span></Person>
      <div className="scroll v10words"><div className="v10flip" role="radiogroup" aria-label="Which set">{([2, 3] as const).map((n) => <button type="button" role="radio" aria-checked={on === n} key={n} onClick={() => setOn(n)}>Set {n}</button>)}</div>
        <h1 className="h1">{seen(clip)}</h1><p className="soft">{on === 3 ? 'With the cue, the last rep looks like the first.' : 'Before the cue.'} Switch between the two sets above.</p><div className="grow" /><Btn onClick={onDone}>Finish squats</Btn><Sample className="mid" /></div>
    </>
  );
}

const CSS = `
.bmc .v10start,.bmc .v10set{padding-top:max(38px,env(safe-area-inset-top));gap:10px}.bmc .v10roll{flex:1 0 calc(170px + 40px*var(--fs));margin-top:6px}
.bmc.big .v10roll{flex-basis:150px}.bmc .v10tag{position:absolute;left:12px;top:12px;display:inline-flex;align-items:center;gap:8px;padding:5px 14px;border-radius:14px;background:#fffffff0;font-family:AtkinsonNext600}.bmc .v10tag i,.bmc .v10dot i{width:10px;height:10px;border-radius:5px;background:var(--accent)}
.bmc .v10switch{display:flex;align-items:center;gap:14px;padding:8px 0}.bmc .v10switch>span{flex:1}.bmc .v10switch b,.bmc .v10switch span span{display:block}.bmc .v10switch>i{flex:none;width:50px;height:30px;border-radius:15px;background:var(--quietLip);position:relative;transition:background .15s}.bmc .v10switch>i:after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:12px;background:#fff;transition:transform .15s}.bmc .v10switch[aria-checked=true]>i{background:var(--accent)}.bmc .v10switch[aria-checked=true]>i:after{transform:translateX(20px)}
.bmc .v10top{display:flex;gap:14px;height:clamp(150px,60vh - 256px,268px);flex:none}.bmc .v10cue{color:var(--accent);font-family:AtkinsonNext700}.bmc.big .v10top{height:max(212px,60vh - 256px)}.bmc.big .v10top .h1{font-size:38px}.bmc.big .v10top .v10pip{flex-basis:36%}.bmc .v10pip{flex:0 0 40%;height:100%;border-radius:18px}.bmc .v10pip.off{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:var(--quiet);text-align:center}.bmc .v10pip.warn{background:var(--noteBg);color:var(--note)}.bmc .v10tag.low{top:auto;bottom:10px}.bmc .v10dot{position:absolute;left:8px;bottom:8px;display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border-radius:12px;background:#fffffff0}
.bmc .v10nums{display:flex;align-items:center;justify-content:space-between;padding:4px 8px;border-radius:26px;background:var(--panel)}.bmc .v10nums p{display:flex;align-items:baseline;gap:8px}.bmc .v10nums b{font:400 min(64px,calc(46px*var(--fs)))/1.1 AtkinsonNext700;letter-spacing:-.02em}
.bmc .v10hold{display:flex;flex-direction:column;gap:10px;margin-top:8px}.bmc .v10hold>i{height:6px;border-radius:3px;background:var(--accent);transform-origin:0 50%;transition:transform .7s linear}.bmc .v10tip{display:flex;flex-direction:column;gap:10px;margin-top:8px;padding:18px;border-radius:var(--r);background:var(--noteBg)}
.bmc .v10links{display:flex;justify-content:space-between;flex-wrap:wrap}.bmc .v10main{flex:0 0 46%}@media (max-height:720px){.bmc .v10main{flex-basis:37%}}.bmc .v10main .v10tag{left:16px;top:max(33px,env(safe-area-inset-top))}.bmc .v10x{position:absolute;right:14px;top:max(26px,env(safe-area-inset-top))}.bmc .v10words{padding-top:10px;gap:8px}
.bmc .v10jump,.bmc .v10flip{display:flex;gap:6px}.bmc .v10jump button{flex:1;height:44px;border-radius:14px;text-align:center;background:var(--quiet)}.bmc .v10flip button{flex:1;min-height:50px;border-radius:16px;text-align:center;background:var(--quiet);font-family:AtkinsonNext700}.bmc .v10flip [aria-checked=true]{background:var(--ink);color:#fff}
.bmc .v10end{gap:10px}.bmc .v10keep{flex:1 1 200px;min-height:180px}.bmc .v10for{display:flex;flex-direction:column;align-items:flex-start;margin-top:6px}
`;
