// 2. You answer first. After a set the person watches their own clip and says what they saw. Only then does Form say what it
// saw, so the check trains their own eye. A clip Form can't read is not a dead end: their answer simply stands.
// Pattern: study cards. You answer before you turn the card, because deciding first is what makes it stick.
import { useEffect, useReducer, useState, type ReactNode } from 'react';
import { keyMoment, LIFT, reduce, SAMPLE, start, type Clip } from './data';
import { Btn, Changed, Choices, Hill, Icon, Link, Pain, Person, Round, Sample, Scrub, Tabs, Top, useCalm, useFilm, useFlow, usePlay } from './kit';
import { ink } from './tokens';

const STATES = ['set', 'film', 'guess', 'reveal', 'unclear', 'pain', 'next', 'done', 'later'] as const;
const W = LIFT['back-squat'];
type Answer = 'above' | 'level' | 'below' | 'unsure';
const SAID: Record<Answer, string> = { above: 'above my knees', level: 'about level', below: 'below my knees', unsure: 'I couldn’t tell' };

export function V2() {
  const { at, go, back, opened } = useFlow(2, 'set', STATES), later = opened === 'later' || opened === 'next' || opened === 'done';
  const [s, act] = useReducer(reduce, start([], later ? W.short : null)), [answer, setAnswer] = useState<Answer | null>(opened === 'reveal' || opened === 'unclear' ? 'level' : null), [set, setSet] = useState(opened === 'next' || opened === 'unclear' ? 3 : opened === 'later' ? 1 : 2), [reps, setReps] = useState(5), [kg, setKg] = useState(40), [felt, setFelt] = useState<string | null>(null);
  const clip = set === 3 ? SAMPLE.backNext : SAMPLE.backSet;
  const answered = (a: Answer) => { setAnswer(a); go(set === 3 ? 'unclear' : 'reveal'); };
  return (
    <div className="view"><style>{CSS}</style>
      {at === 'set' || at === 'next' || at === 'later' ? (
        <>
          <Person className="v2stage" label="The 3D person shows a back squat" clip={SAMPLE.backGuide} at={keyMoment(SAMPLE.backGuide, 0) - 0.16} room="quiet" framing={{ yaw: 0.8, pitch: 0.1 }}><Hill /></Person>
          <div className="scroll v2set">
            <h1 className={s.cue ? 'soft strong' : 'h1'}>Back squat</h1>
            {s.cue ? <p className="h1 v2cue">{s.cue}</p> : <p className="soft lead">Sit between your feet.</p>}
            <p className="soft num">Set {set} of 3 · aim for 5</p>
            <div className="v2steps">
              <div><Round icon="minus" label="One rep fewer" onClick={() => setReps(Math.max(0, reps - 1))} /><p><b className="num">{reps}</b>reps</p><Round icon="plus" label="One rep more" onClick={() => setReps(reps + 1)} /></div>
              <div><Round icon="minus" label="Less weight" onClick={() => setKg(Math.max(0, kg - 2.5))} /><p><b className="num">{kg}</b>kg</p><Round icon="plus" label="More weight" onClick={() => setKg(kg + 2.5)} /></div>
            </div>
            <Btn icon="check" onClick={() => go('done')}>Log set</Btn>
            {at === 'later' ? <p className="soft v2last">Last time you said about level. The clip showed your hips above your knees on three reps.</p> : null}
            <div className="row v2under"><Link icon="camera" onClick={() => { setAnswer(null); go('film'); }}>Film this set</Link>{s.cue ? <Link onClick={() => act({ type: 'drop-cue' })}>Drop the cue</Link> : null}</div>
            {s.cueBefore && !s.cue ? <Changed onUndo={() => act({ type: 'undo-cue' })}>Cue dropped</Changed> : null}
          </div>
          <Tabs on="workout" />
        </>
      ) : at === 'film' ? <Film key={set} clip={clip} dark={set === 3} onClose={() => go(set === 3 ? 'next' : 'set')} onReps={setReps} onDone={() => go('guess')} />
        : at === 'guess' ? <Guess clip={clip} dark={set === 3} onBack={() => go(set === 3 ? 'next' : 'set')} onAnswer={answered} />
        : at === 'pain' ? <><Top onBack={back} /><div className="scroll"><Pain onDone={() => go('done')} done="End my squats here" /></div></>
        : at === 'reveal' ? (
          <Shown clip={clip} at={3} onClose={() => go('set')}>
            <p className="v2said"><span>You said <b>{SAID[answer ?? 'level']}</b></span><Link onClick={() => { setAnswer(null); go('guess'); }}>Change</Link></p>
            <h1 className="h1">{answer === 'above' ? 'You saw it too.' : 'The clip shows a little higher.'}</h1>
            <p>Level on reps 1 and 2. Above your knees on reps 3, 4 and 5.</p>
            <p className="lead v2try"><b>For set 3:</b> {W.cue.charAt(0).toLowerCase() + W.cue.slice(1)}</p>
            <div className="grow" />
            <Btn onClick={() => { act({ type: 'keep-cue', cue: W.short }); setSet(3); go('next'); }}>Take it into set 3</Btn>
            <div className="v2links"><Link onClick={() => { setSet(3); go('next'); }}>Leave it</Link><Link onClick={() => go('pain')}>Something hurts</Link></div>
          </Shown>
        ) : at === 'unclear' ? (
          <Shown clip={clip} at={1} dark onClose={() => go('next')}>
            <h1 className="h1">Couldn’t see that clearly</h1>
            <p>The light was too low to find your hips. So your own answer stands: <b>{SAID[answer ?? 'level']}</b>.</p>
            <p className="soft">For a clearer clip, have the lamp or window behind the phone, not behind you.</p>
            <div className="grow" />
            <Btn onClick={() => go('done')}>Keep my answer</Btn>
            <div className="v2links"><Link onClick={() => { setAnswer(null); go('guess'); }}>Change it</Link><Link onClick={() => go('done')}>Delete the clip</Link></div>
          </Shown>
        ) : (
          <>
            <Person className="v2stage" label="The 3D person rests" clip={SAMPLE.guide} at={0} room="quiet" framing={{ yaw: 0.6, pitch: 0.08 }}><Hill /><Round className="on v2back" icon="chevron-left" label="Back to the set" onClick={() => go('next')} /></Person>
            <div className="scroll v2done"><p className="soft">Set {set} logged</p>
              <p className="h1">{reps} reps at {kg} kg</p>
              {s.cue ? <><p className="lead">Did your hips get lower than last {set === 1 ? 'time' : 'set'}?</p>
                <Choices label="How it felt" value={felt} onPick={setFelt} options={[{ id: 'yes', text: 'Yes' }, { id: 'same', text: 'About the same' }, { id: 'unsure', text: 'Not sure' }]} />
                {felt ? <Changed onUndo={() => setFelt(null)}>{felt === 'yes' ? 'Noted. The cue stays for next time.' : 'Noted. We’ll ask again next time.'}</Changed> : null}</> : <p className="soft lead">Rest as long as you need.</p>}
              <div className="grow" />
              <Btn onClick={() => { setSet(set === 3 ? 1 : set + 1); setFelt(null); go(set === 3 ? 'later' : 'next'); }}>{set === 3 ? 'See next Tuesday' : `Start set ${set + 1}`}</Btn>
            </div>
            <Tabs on="workout" />
          </>
        )}
    </div>
  );
}

function Film({ clip, dark, onClose, onDone, onReps }: { clip: Clip; dark: boolean; onClose: () => void; onDone: () => void; onReps: (n: number) => void }) {
  const calm = useCalm(), [left, setLeft] = useState(5), [over, setOver] = useState(false), { play, rep } = useFilm(clip, left === 0 && !over, () => setOver(true), 1.6);
  useEffect(() => { if (left < 1) return undefined; const id = window.setTimeout(() => setLeft(left - 1), calm ? 500 : 800); return () => window.clearTimeout(id); }, [left, calm]);
  return (
    <>
      <Person className="fill" label={left ? 'The camera waits for you to walk into place' : 'You, squatting, filmed from the side'} clip={clip} clock={play.clock} room="gym" dim={dark ? 0.6 : 0} empty={left > 2} over={left > 2 ? { clip, at: 0, strength: 0.26 } : undefined}>
        <Round className="on v2x" icon="x" label="Close the camera" onClick={onClose} />
        <Link className="v2off" icon="camera-off" onClick={() => { onReps(Math.max(rep, 1)); onClose(); }}>Camera off, keep my reps</Link>
      </Person>
      <div className="foot v2filmfoot">
        <p className="v2big num" role="status">{left || rep || '1'}</p>
        <p className="mid lead">{left ? 'Put the phone down side on and walk to the bar.' : over ? 'Racked. Pick the phone up to stop.' : 'Counting. It stops when you pick the phone up.'}</p>
        <Btn disabled={left > 0} onClick={() => { onReps(over ? clip.reach.length : Math.max(1, rep)); onDone(); }}>Pick the phone up</Btn>
      </div>
    </>
  );
}

function Guess({ clip, dark, onBack, onAnswer }: { clip: Clip; dark: boolean; onBack: () => void; onAnswer: (a: Answer) => void }) {
  const play = usePlay(clip, { auto: true, speed: 0.8 });
  return (
    <>
      <Person className="v2clip" label="Your clip, from the side" clip={clip} clock={play.clock} room="gym" dim={dark ? 0.6 : 0}><Round className="on v2x" icon="x" label="Close" onClick={onBack} /></Person>
      <div className="scroll v2guess">
        <Scrub play={play} clip={clip} />
        <h1 className="h1">At the lowest point, where are your hips?</h1>
        <div className="grow" />
        <Choices className="v2answers" label="Where your hips are" value={null} onPick={onAnswer} options={[{ id: 'above', text: 'Above my knees' }, { id: 'level', text: 'About level' }, { id: 'below', text: 'Below my knees' }, { id: 'unsure', text: 'I can’t tell' }]} />
        <p className="soft mid">You first. Then I’ll show you what I see.</p>
      </div>
    </>
  );
}

function Shown({ clip, at, dark, onClose, children }: { clip: Clip; at: number; dark?: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <>
      <Person className="v2clip" label={dark ? 'Your clip, too dark to read' : 'Rep 4 at its lowest point, with a line at knee height'} clip={clip} at={keyMoment(clip, at)} room="gym" dim={dark ? 0.6 : 0} framing={{ zoom: 1.12, up: -0.12 }} marks={dark ? [] : [{ kind: 'level', at: 'knee', color: ink.line, dash: true }, { kind: 'dot', at: 'hip', color: ink.line }]}>
        <Round className="on v2x" icon="x" label="Close" onClick={onClose} />{dark ? null : <span className="v2rep"><Icon name="pause" size={16} /> Rep {at + 1}</span>}
      </Person>
      <div className="scroll v2shown">{children}<Sample className="mid" /></div>
    </>
  );
}

const CSS = `
.bmc .v2stage{flex:0 0 42%}.bmc .v2set{padding-top:2px;gap:2px}.bmc .v2cue{color:var(--accent)}
.bmc .v2steps{display:flex;gap:10px;margin:10px 0 14px}.bmc .v2steps>div{flex:1;display:flex;align-items:center;justify-content:space-between}.bmc .v2steps p{text-align:center;line-height:1.1}.bmc .v2steps p b{display:block;font:700 28px/1.07 Bricolage700;letter-spacing:-.02em}
.bmc .v2under{justify-content:center;margin-top:4px}.bmc .v2last{margin-top:10px}
.bmc .v2x{position:absolute;right:14px;top:max(26px,env(safe-area-inset-top))}.bmc .v2off{position:absolute;left:50%;transform:translateX(-50%);bottom:14px;background:#fffffff0;border-radius:24px;padding:6px 18px;white-space:nowrap}.bmc.big .v2off{width:calc(100% - 28px);white-space:normal;text-align:center}
.bmc .v2filmfoot{align-items:center;gap:6px}.bmc .v2big{font:700 72px/1 Bricolage700}
.bmc .v2clip{flex:0 0 44%}.bmc .v2guess,.bmc .v2shown{padding-top:10px;gap:8px}.bmc .v2answers{display:grid;grid-template-columns:1fr 1fr}.bmc .v2answers .choice{min-height:60px;text-align:center;padding:10px}
@media (max-height:720px){.bmc .v2clip{flex-basis:36%}.bmc .v2stage{flex-basis:34%}}
.bmc .v2said{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:-4px}.bmc .v2links{display:flex;justify-content:space-between}.bmc .v2try{margin-top:2px}
.bmc .v2rep{position:absolute;left:16px;bottom:14px;display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border-radius:18px;background:#fffffff0;font-family:AtkinsonNext600}
.bmc .v2done{gap:10px;padding-top:4px}.bmc .v2back{position:absolute;left:14px;top:max(26px,env(safe-area-inset-top))}
`;
