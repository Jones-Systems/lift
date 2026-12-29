// 1. Three reps together. The 3D person leads three slow reps and the person follows, so there is nothing to start or stop:
// filming lasts exactly as long as the reps they do together. The result is the two of them side by side, at one moment.
// Pattern: shadowing, from language learning. You speak along with someone, then hear yourself beside them.
import { useReducer, useState, type ReactNode } from 'react';
import { FULL, keyMoment, LIFT, peakOf, reduce, SAMPLE, seen, start, type Clip } from './data';
import { Btn, Changed, Choices, Hill, Link, Pain, Person, Round, Sample, Scrub, Tabs, Top, useFilm, useFlow, useMoment, usePlay } from './kit';
import { ink } from './tokens';

const STATES = ['home', 'room', 'setup', 'follow', 'result', 'again', 'compare', 'pain', 'later'] as const;
const W = LIFT.squat, peak = peakOf('squat').peak;

export function V1() {
  const { at, go, back, opened } = useFlow(1, 'home', STATES);
  const [s, act] = useReducer(reduce, start(opened === 'later' ? [SAMPLE.squatSecond, SAMPLE.squatFirst] : [], opened === 'later' ? W.short : null));
  const film = (clip: Clip, to: 'result' | 'compare') => { act({ type: 'film', clip }); go(to); };
  return (
    <div className="view"><style>{CSS}</style>
      {at === 'home' || at === 'later' ? <Home cue={s.cue} seenBefore={s.clips.length > 0} undo={s.cueBefore !== undefined && s.cue === null} onUndo={() => act({ type: 'undo-cue' })} onDrop={() => act({ type: 'drop-cue' })} onStart={() => go(s.cue ? 'again' : 'room')} onSee={() => go(s.clips.length > 1 ? 'compare' : 'result')} />
        : at === 'room' ? <Room onBack={back} onNext={() => go('setup')} />
        : at === 'setup' ? <Setup onBack={back} onNext={() => go('follow')} />
        : at === 'follow' ? <Follow key="a" clip={SAMPLE.squatFirst} onStop={() => go('home')} onDone={() => film(SAMPLE.squatFirst, 'result')} />
        : at === 'again' ? <Follow key="b" clip={SAMPLE.squatSecond} cue={W.short} onStop={() => go('home')} onDone={() => film(SAMPLE.squatSecond, 'compare')} />
        : at === 'pain' ? <><Top onBack={back} /><div className="scroll"><Pain onDone={() => go('home')} done="Leave squats out today" /></div></>
        : at === 'result' ? (
          <Pair key="r" left={SAMPLE.squatFirst} right={SAMPLE.guide} names={['You', 'With me']} onClose={() => go('home')} title={seen(SAMPLE.squatFirst)}>
            <p className="lead">Next three: sit until your hips are level with your knees.</p>
            <div className="grow" />
            <Btn onClick={() => go('again')}>Three more with me</Btn>
            <div className="v1links"><Link onClick={() => { act({ type: 'keep-cue', cue: W.short }); go('home'); }}>Save for next time</Link><Link onClick={() => go('pain')}>Something hurts</Link></div>
          </Pair>
        ) : (
          <Pair key="c" left={SAMPLE.squatFirst} right={SAMPLE.squatSecond} names={['First three', 'Second three']} onClose={() => go('home')} title="Lower on all three reps.">
            <p className="soft">{seen(SAMPLE.squatSecond)}</p>
            <div className="grow" />
            {s.removed.length ? <Changed onUndo={() => act({ type: 'undo-delete' })}>Both clips deleted</Changed>
              : <Link className="left" icon="trash" onClick={() => act({ type: 'delete', ids: s.clips.map((c) => c.id) })}>Delete both clips</Link>}
            <Btn onClick={() => { act({ type: 'keep-cue', cue: W.short }); go('later'); }}>Keep this cue</Btn>
          </Pair>
        )}
    </div>
  );
}

function Home({ cue, seenBefore, undo, onUndo, onDrop, onStart, onSee }: { cue: string | null; seenBefore: boolean; undo: boolean; onUndo: () => void; onDrop: () => void; onStart: () => void; onSee: () => void }) {
  const play = usePlay(SAMPLE.guide, { auto: true, to: 1, speed: 0.7 });
  return (
    <>
      <Person className="v1stage" label="The 3D person shows a squat" clip={SAMPLE.guide} clock={play.clock} room="quiet" framing={{ yaw: 1.1, pitch: 0.1 }}><Hill />
        <Round className="on v1play" icon={play.playing ? 'pause' : 'play'} label={play.playing ? 'Pause' : 'Play'} onClick={() => play.setPlaying(!play.playing)} /></Person>
      <div className="scroll v1home">
        <h1 className="h1">Squat</h1>
        {cue ? <><p className="lead">{cue}</p><p className="soft">You’re working on this. {seenBefore ? <Link onClick={onSee}>See today’s check</Link> : null}</p></> : <p className="soft lead">Sit between your feet.</p>}
        <div className="grow" />
        {undo ? <Changed onUndo={onUndo}>Cue removed</Changed> : null}
        <Btn onClick={onStart}>{cue ? 'Three more with me' : 'Do three with me'}</Btn>
        {cue ? <Link onClick={onDrop}>Stop working on this</Link> : <p className="soft mid v1why">Your phone films from the side while you follow. Then one thing to try.</p>}
      </div>
      <Tabs on="workout" />
    </>
  );
}

function Room({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const [how, setHow] = useState<'free' | 'hold'>('free');
  return (
    <>
      <Top onBack={onBack} />
      <div className="scroll">
        <h1 className="h1">Room for squats</h1>
        <Person className="clip v1room" label="The phone stands three big steps to one side of the 3D person, so it sees their side" clip={SAMPLE.squatFirst} at={0} room="home" framing={{ yaw: 0, pitch: 0.06, side: 0.62 }}>
          <i className="v1phone" /><span className="v1steps">3 big steps</span>
        </Person>
        <p className="v1need"><b>Phone</b> on its side edge, about hip height, against something steady.</p>
        <p className="v1need"><b>Floor</b> clear for one step around you. You stay side on, so there’s no turning round.</p>
        <p className="strong v1ask">How would you like to do it?</p>
        <Choices label="How to do it" value={how} onPick={setHow} options={[{ id: 'free', text: 'Standing free' }, { id: 'hold', text: 'Holding on' }]} />
        {how === 'hold' ? <p className="soft in v1hold">Rest the hand farther from the phone on a worktop or a heavy chair, so the phone still sees you.</p> : null}
      </div>
      <div className="foot"><Btn onClick={onNext}>Stand the phone up</Btn></div>
    </>
  );
}

function Setup({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const [ok, setOk] = useState(false);
  return (
    <>
      <Top onBack={onBack}>Check the picture</Top>
      <div className="fill v1cam">
        <Person className="clip v1full" label={ok ? 'You are in the picture from head to feet' : 'Your feet are out of the picture'} clip={SAMPLE.squatFirst} at={0} room="home" framing={ok ? {} : { zoom: 1.5, up: 0.36 }}>
          <div className="oncam v1say" role="status"><b>{ok ? 'Head to feet. Good.' : 'Your feet are out of view'}</b></div>
        </Person>
      </div>
      <div className="foot">
        <p className="mid v1tip">{ok ? 'I’ll do three slow reps. Go down when I go down.' : 'Move the phone back one big step, or tilt it down.'}</p>
        {ok ? <Btn onClick={onNext}>Start with me</Btn> : <Btn onClick={() => setOk(true)}>I’ve moved it</Btn>}
      </div>
    </>
  );
}

function Follow({ clip, cue, onDone, onStop }: { clip: Clip; cue?: string; onDone: () => void; onStop: () => void }) {
  const [camera, setCamera] = useState(true), { play, rep } = useFilm(clip, true, () => (camera ? onDone() : onStop()), 1);
  const down = useMoment(play.clock, (t) => { const x = t % 1; return x > 0.06 && x < peak; });
  return (
    <>
      <Person className="v1half" label="The 3D person leads" clip={SAMPLE.guide} clock={play.clock} room="quiet"><Round className="on v1x" icon="x" label="Stop" onClick={onStop} /></Person>
      <div className="v1count" role="status"><b className="h1">{down ? 'Down' : 'And up'}</b><span className="soft">{cue ?? `Rep ${Math.min(3, rep + 1)} of 3`}</span></div>
      {camera ? <Person className="v1half" label="You, filmed from the side" clip={clip} clock={play.clock} room="home"><Round className="on v1x" icon="camera-off" label="Turn the camera off and keep going" onClick={() => setCamera(false)} /></Person>
        : <div className="v1half v1off in"><p className="strong">Camera off. Keep going, your reps still count.</p><Link icon="camera" onClick={() => setCamera(true)}>Turn it back on</Link></div>}
    </>
  );
}

function Pair({ left, right, names, title, onClose, children }: { left: Clip; right: Clip; names: [string, string]; title: string; onClose: () => void; children: ReactNode }) {
  const play = usePlay(left, { at: keyMoment(left, 0), speed: 0.6 }), guide = right.id === 'guide', low = right.reach[0] >= FULL;
  const marks = [{ kind: 'level', at: 'knee', color: ink.line, dash: true }, { kind: 'dot', at: 'hip', color: ink.line }] as const;
  return (
    <>
      <div className="v1pair">
        <Person label={`${names[0]}, from the side`} clip={left} clock={play.clock} room="home" marks={marks}><span className="v1name">{names[0]}</span></Person>
        <Person label={`${names[1]}, from the side`} clip={right} clock={play.clock} room={guide ? 'quiet' : 'home'} marks={marks}><span className="v1name">{names[1]}</span></Person>
        <Round className="on v1x" icon="x" label="Close" onClick={onClose} />
      </div>
      <div className="scroll v1res"><Scrub play={play} clip={left} label="Move both through the reps" />
        <h1 className="h1" data-low={low}>{title}</h1>{children}<Sample className="mid" /></div>
    </>
  );
}

const CSS = `
.bmc .v1stage{flex:0 0 54%}.bmc .v1play{position:absolute;right:16px;bottom:34px}.bmc .v1home{padding-top:6px;gap:4px}.bmc .v1home .lnk{padding:0;min-height:44px}.bmc .v1why{padding:8px 6px 0}
.bmc .v1room{flex:1 0 210px;max-height:330px;margin:14px 0 14px}.bmc .v1phone{position:absolute;left:9%;bottom:22%;width:11px;height:34px;border-radius:4px;background:var(--ink)}.bmc .v1steps{position:absolute;left:14%;bottom:7%;width:44%;padding-top:4px;text-align:center;font-family:AtkinsonNext600;color:var(--ink);border-top:2.5px dotted var(--ink)}
.bmc .v1need{margin-bottom:8px}.bmc .v1ask{margin:10px 0 8px}.bmc .v1hold{margin-top:12px}
.bmc .v1cam{padding:4px 14px 0;display:flex}.bmc .v1full{flex:1}.bmc .v1say{top:12px}.bmc .v1tip{min-height:48px}
.bmc .v1half{flex:1;min-height:0}.bmc .v1x{position:absolute;right:14px;top:max(26px,env(safe-area-inset-top))}.bmc .v1half+.v1count+.v1half .v1x{top:12px}
.bmc .v1count{display:flex;align-items:baseline;justify-content:center;gap:14px;padding:10px 16px 12px;flex-wrap:wrap}.bmc .v1off{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:var(--quiet);padding:20px;text-align:center}
.bmc .v1pair{flex:0 0 44%;display:flex;gap:3px;position:relative}.bmc .v1pair .person{flex:1}.bmc .v1name{position:absolute;left:16px;top:max(36px,env(safe-area-inset-top));font-family:AtkinsonNext600}
@media (max-height:720px){.bmc .v1pair{flex-basis:37%}}
.bmc .v1res{padding-top:8px;gap:8px}.bmc .v1links{display:flex;justify-content:space-between}
`;
