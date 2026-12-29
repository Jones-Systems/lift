// 2. This way or that way. No photo, no tape, no numbers. The person tries two ways of standing and says which felt better;
// after three rounds Form has a setup that suits them, and "can't tell" leaves things as they are.
// Pattern: the eye test, where two lenses are swapped and "about the same" is a perfectly good answer.
import { useEffect, useMemo, useReducer, useState } from 'react';
import { clipOf, reduce, SAMPLE, start, type ChangeId, type LiftId } from './data';
import { Btn, Changed, Icon, Link, Pain, Sample, Tabs, Top, usePlay, useFlow } from './kit';
import { Cant, Forget, Pose, Ratio, Shoot, Take, Tape } from './parts';

const STATES = ['home', 'try', 'round2', 'round3', 'yours', 'later', 'head', 'shoot', 'tape', 'pain'] as const;
type Pick = 'a' | 'b' | 'same';
type Round3 = { move: string; ask: string; lifts: readonly [LiftId, LiftId]; names: readonly [string, string]; keep: readonly [string, string, string]; yaw: number };
const ROUNDS: readonly Round3[] = [
  { move: 'Two slow squats each way', ask: 'Which let you sit down more easily?', lifts: ['squat-1', 'squat-4'], names: ['Feet under hips', 'A hand wider'], keep: ['Feet under your hips', 'Feet a hand wider', 'Feet as you had them'], yaw: 0.5 },
  { move: 'Two more, from the side', ask: 'Which kept your chest higher?', lifts: ['squat-2', 'squat-5'], names: ['Toes ahead', 'Toes turned out'], keep: ['Toes straight ahead', 'Toes turned out', 'Toes as you had them'], yaw: 1.35 },
  { move: 'Now two presses with a light bar', ask: 'Which felt stronger overhead?', lifts: ['press-1', 'press-5'], names: ['At your shoulders', 'A thumb wider'], keep: ['Hands at your shoulders', 'Hands a thumb wider', 'Hands as you had them'], yaw: 0 },
];

export function V2() {
  const { at, go, back, opened } = useFlow(2, 'home', STATES), done = ['yours', 'later', 'head'].includes(opened);
  const [picks, setPicks] = useState<readonly Pick[]>(done ? ['b', 'b', 'same'] : []), [undone, setUndone] = useState<readonly Pick[] | null>(null);
  const [s, act] = useReducer(reduce, start(opened === 'head' ? SAMPLE.both : null)), n = at === 'round2' ? 1 : at === 'round3' ? 2 : 0;
  const pick = (p: Pick) => { const next = [...picks.slice(0, n), p]; setPicks(next); go(n === 0 ? 'round2' : n === 1 ? 'round3' : 'yours'); };
  if (at === 'try' || at === 'round2' || at === 'round3') return <div className="view"><style>{CSS}</style><Two key={n} n={n} r={ROUNDS[n]} onBack={back} onPick={pick} onPain={() => go('pain')} /></div>;
  if (at === 'pain') return <><Top onBack={back} /><div className="scroll"><Pain onDone={() => go('home')} done="Stop here for today" /></div></>;
  if (at === 'shoot') return <Shoot look="card" onClose={back} onType={() => go('tape')} onDone={(built, keepPhotos) => { act({ type: 'measure', built, keepPhotos }); go('head'); }} />;
  if (at === 'tape') return <><Top onBack={back}>Lengths by tape</Top><div className="scroll v2pad"><Tape onDone={(built) => { act({ type: 'measure', built }); go('head'); }} /></div></>;
  if (at === 'head') {
    const ids: readonly ChangeId[] = ['legpress', 'bench'];
    return (
      <div className="view"><style>{CSS}</style><Top onBack={() => go('later')} />
        <div className="scroll v2pad">
          <h1 className="h1">{s.built ? 'A head start on two more' : 'Back to going by feel'}</h1>
          {s.built ? <><p className="soft">Your own answers about squats and presses stay as they are.</p>{ids.map((id) => <Take key={id} id={id} on={s.using.includes(id)} use="Start here" onUse={() => act({ type: 'use', id })} onStop={() => act({ type: 'stop', id })} />)}
            <div><Ratio id="legs" built={s.built} /><Ratio id="arm" built={s.built} /><Ratio id="frame" built={s.built} onType={() => go('tape')} /></div><Cant /></> : null}
          <Forget using={s.using.length} gone={!!s.before} kept={s.keepPhotos} onDelete={(settings) => act({ type: 'delete', settings })} onUndo={() => act({ type: 'undo-delete' })} />
          <div className="grow" /><Btn onClick={() => go('later')}>Done</Btn>{s.built ? <Sample className="mid" /> : null}
        </div>
      </div>
    );
  }
  const later = at === 'later', set = picks.length === 3;
  if (at === 'yours') return (
    <div className="view"><style>{CSS}</style>
      <Pose className="v2won" moving lift={picks[0] === 'b' ? 'squat-4' : 'squat-2'} label="The 3D person squats the way you chose" yaw={0.6}><button type="button" className="round on x" aria-label="Close" onClick={() => go('later')}><Icon name="x" /></button></Pose>
      <div className="scroll v2pad">
        <h1 className="h1">This is how you squat</h1>
        <Kept picks={picks} onChange={(i) => go((['try', 'round2', 'round3'] as const)[i])} />
        <p className="soft">Every workout starts this way now. Change one any time.</p>
        <div className="grow" /><Btn onClick={() => go('later')}>Done</Btn>
      </div>
    </div>
  );
  return (
    <div className="view"><style>{CSS}</style>
      <Pose className="v2won" moving={!later} lift={set && picks[0] === 'b' ? 'squat-4' : 'squat-1'} label="The 3D person squats" yaw={0.6} />
      <div className="scroll v2pad">
        <h1 className="h1">Squat</h1>
        {undone ? <Changed onUndo={() => { setPicks(undone); setUndone(null); }}>Your answers are deleted</Changed> : null}
        {set ? <><Kept picks={picks} onChange={(i) => go((['try', 'round2', 'round3'] as const)[i])} />
          <button type="button" className="v2more" onClick={() => go(s.built ? 'head' : 'shoot')}><span><b>{s.built ? 'Leg press and bench press' : 'Want a head start on other exercises?'}</b><span className="soft">{s.built ? 'From your two photos' : 'Two photos can suggest a seat and a grip. Optional.'}</span></span><Icon name="chevron-right" /></button>
          <div className="spread"><Link className="left" onClick={() => go('try')}>Try the three again</Link><Link icon="trash" onClick={() => { setUndone(picks); setPicks([]); }}>Delete answers</Link></div></>
          : <><p className="lead">Looks easy for some people and awkward for others. Often it’s only how they stand.</p><p className="soft">Try two ways, say which felt better. Three short rounds. No photo, nothing measured.</p><div className="grow" /><Btn onClick={() => { setUndone(null); go('try'); }}>Find how I squat</Btn></>}
      </div>
      <Tabs on="workout" onHome={() => go('home')} />
    </div>
  );
}

function Two({ n, r, onBack, onPick, onPain }: { n: number; r: Round3; onBack: () => void; onPick: (p: Pick) => void; onPain: () => void }) {
  const [on, setOn] = useState<0 | 1>(0), [tried, setTried] = useState<readonly number[]>([]), clip = useMemo(() => clipOf(r.lifts[0]), [r]), play = usePlay(clip, { auto: true, speed: 0.75 });
  useEffect(() => { setTried((t) => (t.includes(on) ? t : [...t, on])); }, [on]);
  const both = tried.length === 2;
  return (
    <>
      <Top onBack={onBack}>Round {n + 1} of 3</Top>
      <p className="mid soft pad">{r.move}</p>
      <div className="v2two">{r.lifts.map((lift, i) => (
        <button type="button" key={lift} aria-label={`Show ${i ? 'that way' : 'this way'}: ${r.names[i]}`} aria-pressed={on === i} className={on === i ? 'on' : ''} onClick={() => setOn(i as 0 | 1)}>
          <Pose className="v2fig" lift={lift} clock={play.clock} room={on === i ? 'tint' : 'paper'} label={`${i ? 'That way' : 'This way'}: ${r.names[i]}`} yaw={r.yaw} zoom={1.62} />
          <span className="v2name"><b>{i ? 'That way' : 'This way'}</b><span>{r.names[i]}</span></span>
        </button>
      ))}</div>
      <div className="foot v2foot">
        {both ? <><h1 className="h2 mid">{r.ask}</h1><div className="row"><Btn className="half" onClick={() => onPick('a')}>This way</Btn><Btn className="half" onClick={() => onPick('b')}>That way</Btn></div><Link onClick={() => onPick('same')}>About the same</Link></>
          : <><h1 className="h2 mid">Try this way first</h1><Btn onClick={() => setOn(1)}>Done, now that way</Btn><Link onClick={onPain}>Something hurts</Link></>}
      </div>
    </>
  );
}
const Kept = ({ picks, onChange }: { picks: readonly Pick[]; onChange: (i: number) => void }) => <div className="v2kept">{ROUNDS.map((r, i) => <button type="button" key={r.ask} onClick={() => onChange(i)}><span><b>{r.keep[picks[i] === 'a' ? 0 : picks[i] === 'b' ? 1 : 2]}</b><span className="soft">{picks[i] === 'same' ? 'Both felt the same' : i === 2 ? 'When you press overhead' : 'You chose this'}</span></span><Icon name="undo-2" size={20} /><em>Redo</em></button>)}</div>;

const CSS = `
.bbs .v2won{flex:0 0 42%}.bbs .v2pad{padding-top:16px;gap:14px}
.bbs .v2two{flex:1;min-height:0;display:flex;gap:4px;padding:10px 12px 0}.bbs .v2two>button{flex:1;min-width:0;display:flex;flex-direction:column;border-radius:var(--r);overflow:hidden;transition:background .25s}.bbs .v2two>button.on{background:var(--tint)}
.bbs .v2fig{flex:1;min-height:0}.bbs .v2name{display:block;padding:8px 8px 14px;text-align:center}.bbs .v2name b,.bbs .v2name span{display:block}.bbs .v2name span{color:var(--soft);font-size:calc(16px*var(--fs))}
.bbs .v2foot{gap:10px;min-height:178px}
.bbs .v2kept{display:flex;flex-direction:column}.bbs .v2kept button,.bbs .v2more{display:flex;align-items:center;gap:8px;min-height:60px;width:100%}.bbs .v2kept button>span,.bbs .v2more>span{flex:1}.bbs .v2kept span span,.bbs .v2kept b,.bbs .v2more b,.bbs .v2more span span{display:block}
.bbs .v2kept em{font-style:normal;color:var(--accent);font-family:AtkinsonNext600,sans-serif}.bbs .v2kept svg{color:var(--accent)}
.bbs .v2more{padding:14px 18px;border-radius:var(--r);background:var(--quiet)}
@media (max-height:720px){.bbs .v2won{flex-basis:32%}}
`;
