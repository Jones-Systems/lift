// 6. One page this evening. Nothing interrupts the workout: the phone films only while the person is in the picture, and one
// page waits for the evening. It leads with a sentence, deletes its clip once read, and the tip turns up again just
// before the next set it is for. Some evenings there is nothing to say, and the page says so.
// Pattern: the trail camera, which films only when something walks in, and the evening edition, read once and put away.
import { useEffect, useState } from 'react';
import { keyMoment, LIFT, SAMPLE, seen, WORDS } from './data';
import { Btn, Changed, Icon, Link, Pain, Person, Round, Sample, Tabs, Top, useCalm, useFilm, useFlow } from './kit';
import { ink } from './tokens';

const STATES = ['set', 'film', 'after', 'evening', 'nothing', 'pain', 'thursday'] as const;
const W = LIFT['romanian-deadlift'], MARKS = [{ kind: 'level', at: 'knee', color: ink.refined, dash: true }, { kind: 'dot', at: 'bar', color: ink.refined }] as const;

export function V6() {
  const { at, go, back } = useFlow(6, 'set', STATES), [reps, setReps] = useState(8), [kept, setKept] = useState(false), [keepClip, setKeepClip] = useState(false), [skip, setSkip] = useState(false);
  return (
    <div className="view"><style>{CSS}</style>
      {at === 'set' || at === 'after' ? (
        <>
          <div className="scroll v6set">
            <p className="soft">Set {at === 'after' ? 3 : 2} of 3</p>
            <h1 className="h1">Romanian deadlift</h1>
            <Person className="v6guide" label="The 3D person shows a Romanian deadlift" clip={SAMPLE.hingeNext} at={at === 'after' ? 0 : keyMoment(SAMPLE.hingeNext, 0) - 0.18} room="cream" framing={{ yaw: 0.95, pitch: 0.08, zoom: 1.05 }} />
            <div className="v6num"><Round icon="minus" label="One rep fewer" onClick={() => setReps(Math.max(0, reps - 1))} /><p><b className="num">{reps}</b> reps, <b className="num">30</b> kg</p><Round icon="plus" label="One rep more" onClick={() => setReps(reps + 1)} /></div>
            <Btn icon="check" onClick={() => go(at === 'after' ? 'evening' : 'after')}>Log set</Btn>
            {at === 'after' ? <p className="v6wait"><Icon name="clock-3" size={20} /> <span>{skip ? 'Nothing kept for this evening.' : 'One clip is waiting for this evening.'}</span><Link onClick={() => setSkip(!skip)}>{skip ? 'Keep it' : 'Let it go'}</Link></p>
              : <button type="button" className="v6wait v6go" onClick={() => go('film')}><Icon name="camera" size={22} /><span><b>Film this one for later</b><span className="soft">Read about it this evening</span></span><Icon name="chevron-right" size={20} /></button>}
          </div>
          <Tabs on="workout" onHome={() => go('set')} />
        </>
      ) : at === 'film' ? <Trail onBack={back} onDone={() => go('after')} />
        : at === 'pain' ? <><Top onBack={back} /><div className="scroll"><Pain onDone={() => go('set')} done="Leave this one out on Thursday" /></div></>
        : at === 'evening' ? (
          <div className="scroll v6page">
            <div className="v6head"><p className="soft">Monday evening</p><Sample /></div>
            <h1 className="h1">{seen(SAMPLE.hinge)}</h1>
            <Person className="v6fig" label="Your second rep at its lowest point, with a line at knee height" clip={SAMPLE.hinge} at={keyMoment(SAMPLE.hinge, 1)} room="cream" marks={MARKS} framing={{ zoom: 1.24, up: -0.16 }} />
            <p>It turns round about a hand’s width above them, the same way each time.</p>
            <p className="v6next"><span className="soft">For Thursday</span><b className="h2">{W.cue}</b></p>
            {kept ? <Changed onUndo={() => setKept(false)}>You’ll see it on Thursday, before your first set</Changed> : <Btn onClick={() => setKept(true)}>Remind me on Thursday</Btn>}
            {kept ? <Link onClick={() => go('thursday')}>See Thursday</Link> : <div className="v6two"><Link onClick={() => go('set')}>Let it go</Link><Link onClick={() => go('pain')}>It hurts there</Link></div>}
            <p className="soft v6clip"><span>{keepClip ? 'The clip stays on this phone.' : 'The clip goes when you close this page.'}</span><Link onClick={() => setKeepClip(!keepClip)}>{keepClip ? 'Delete it' : 'Keep it'}</Link></p>
          </div>
        ) : at === 'nothing' ? (
          <div className="scroll v6page v6none">
            <p className="soft v6date">Monday evening, 29 December</p>
            <h1 className="h1">Nothing to tell you tonight</h1>
            <p className="lead">The light was too low to see your hips, so there’s no guess here. Your set is logged as you wrote it.</p>
            <p className="soft">Next time, a lamp behind the phone helps. {WORDS.private}</p>
            <Person className="clip v6dark" label="What the phone saw: too dark to make out your hips" clip={SAMPLE.hinge} at={keyMoment(SAMPLE.hinge, 1)} room="gym" dim={0.74} />
            <Btn onClick={() => go('set')}>Close and delete the clip</Btn><Link onClick={() => go('evening')}>See an evening with something to say</Link>
          </div>
        ) : (
          <div className="view v6thu">
            <p className="mid v6date">Thursday, first set</p>
            <h1 className="h1 mid pad">{W.cue}</h1>
            <Person className="fill" label="The 3D person with the bar just below the knees" clip={SAMPLE.hingeNext} at={keyMoment(SAMPLE.hingeNext, 0)} room="moss" marks={MARKS} />
            <div className="foot v6thufoot"><Btn onClick={() => go('set')}>Start my set</Btn><Link onClick={() => { setKept(false); go('set'); }}>I don’t need this any more</Link></div>
          </div>
        )}
    </div>
  );
}

/** Films only while someone is in the picture. When somebody else walks in, that part is left out. */
function Trail({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const calm = useCalm(), [phase, setPhase] = useState<'empty' | 'you' | 'other' | 'done'>('empty'), { play } = useFilm(SAMPLE.hinge, phase === 'you' || phase === 'other', () => setPhase('done'), 1.5);
  useEffect(() => { if (phase === 'done') return undefined; const id = window.setTimeout(() => setPhase(phase === 'empty' ? 'you' : 'other'), phase === 'empty' ? 1900 : calm ? 1700 : 4600); return () => window.clearTimeout(id); }, [phase, calm]);
  const words = { empty: ['Stand about here', 'Walk in and it films. Walk out and it stops.'], you: ['Filming', 'Only while you’re in the picture.'], other: ['Someone else is here', 'They’re blurred now, and this rep will be left out.'], done: ['Kept for this evening', 'Three clear reps. The one with company is gone.'] }[phase];
  return (
    <>
      <Top onBack={onBack} back="Close" />
      <div className="fill v6cam"><Person className="clip v6live" label={phase === 'empty' ? 'An empty room' : phase === 'other' ? 'You, and someone blurred at the edge' : 'You, filmed from the side'} clip={SAMPLE.hinge} clock={play.clock} room="gym" framing={{ side: phase === 'other' ? 0.24 : 0 }} empty={phase === 'empty' || phase === 'done'} over={phase === 'empty' ? { clip: SAMPLE.hinge, at: 0, strength: 0.26 } : undefined} other={phase === 'other' ? 'blurred' : undefined} /></div>
      <div className="foot v6camfoot"><h1 className="h1" role="status">{words[0]}</h1><p className="soft">{words[1]}</p><Btn tone={phase === 'done' ? 'main' : 'quiet'} onClick={onDone}>{phase === 'done' ? 'Back to my workout' : 'Stop here'}</Btn></div>
    </>
  );
}

const CSS = `
.bmc .v6set{padding-top:max(38px,env(safe-area-inset-top))}.bmc .v6guide{flex:1;min-height:170px;margin:4px calc(var(--g)*-1)}.bmc .v6num{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}.bmc .v6num p{white-space:nowrap}.bmc .v6num b{font:500 min(44px,calc(34px*var(--fs)))/1 Newsreader,serif}
.bmc .v6wait{display:flex;align-items:center;gap:12px;min-height:64px;margin-top:10px;color:var(--ink)}.bmc .v6wait>span{flex:1}.bmc .v6go span span,.bmc .v6go b{display:block}
.bmc .v6page{padding-top:max(44px,env(safe-area-inset-top));gap:12px}.bmc .v6date{padding-top:2px}.bmc .v6page .h1{font-size:calc(38px*var(--fs));line-height:1.08}.bmc.big .v6page .h1{font-size:calc(25px*var(--fs))}
.bmc .v6fig{flex:1 0 210px;margin:0 -10px}.bmc .v6next{display:flex;flex-direction:column;gap:2px;margin:2px 0}.bmc .v6next .h2{font-weight:500}.bmc .v6two{display:flex;justify-content:space-between}.bmc .v6clip{display:flex;align-items:center;gap:12px;margin:-6px 0}.bmc .v6clip>span{flex:1}
.bmc .v6head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;column-gap:14px;margin:-8px 0 -6px}.bmc .v6none .lead{margin-top:4px}.bmc .v6dark{flex:1 1 180px;min-height:150px;max-height:300px;margin-bottom:auto}
.bmc .v6thu{background:var(--tint)}.bmc .v6thu .v6date{padding:max(46px,env(safe-area-inset-top)) 0 10px}.bmc .v6thufoot{padding-bottom:26px}
.bmc .v6cam{display:flex;padding:0 16px}.bmc .v6live{flex:1}.bmc .v6camfoot{padding-top:16px;gap:6px}.bmc .v6camfoot p{min-height:54px}
`;
