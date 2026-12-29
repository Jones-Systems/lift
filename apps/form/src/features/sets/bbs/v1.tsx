// 1. Asked at the squat. Nothing in the app asks to scan anyone. During a set there is one quiet line, "Feels wrong?".
// Saying what feels wrong leads to two photos that answer that one question, and the answer lands on the same squat.
// Pattern: permission asked at the moment it is useful, as good maps ask for a location only when you tap "near me".
import { useReducer, useState, type ReactNode } from 'react';
import { CHANGE, inWords, offered, reduce, verdict, SAMPLE, start, type Built } from './data';
import { Btn, Changed, Choices, Icon, Link, Pain, Round, Sample, Tabs, Top, useFlow } from './kit';
import { Cant, Forget, Pair, Pose, Ratio, Shoot, Tape } from './parts';

const STATES = ['set', 'ask', 'offer', 'shoot', 'cut', 'answer', 'unsure', 'after', 'later', 'mine', 'tape', 'pain'] as const;
type Wrong = 'tip' | 'heels' | 'cramped' | 'hurts';
const C = CHANGE.squat;

export function V1() {
  const { at, go, back, opened } = useFlow(1, 'set', STATES), has = ['answer', 'after', 'later', 'mine'].includes(opened);
  const [s, act] = useReducer(reduce, start(opened === 'unsure' ? SAMPLE.front : has ? SAMPLE.both : null, has && opened !== 'answer' ? ['squat'] : [])), on = s.using.includes('squat');
  const [felt, setFelt] = useState<'better' | 'same' | 'worse' | null>(null), [sets, setSets] = useState(opened === 'after' ? 2 : 1), [reps, setReps] = useState(8), [kg, setKg] = useState(20);
  const measured = (built: Built, keepPhotos = false) => { act({ type: 'measure', built, keepPhotos }); go(offered(built).includes('squat') ? 'answer' : 'unsure'); };
  if (at === 'shoot' || at === 'cut') return <Shoot first={opened === 'cut' ? 'cut' : 'place'} onClose={back} onType={() => go('tape')} onDone={measured} />;
  if (at === 'tape') return <><Top onBack={back}>Two lengths, by tape</Top><div className="scroll v1page"><p className="soft">All your squat needs is your leg and your torso. Easier with someone helping.</p><Tape only={['legs']} onDone={measured} action="See what it says" /></div></>;
  if (at === 'pain') return <><Top onBack={back} /><div className="scroll"><Pain onDone={() => go('set')} done="Leave squats out today" /></div></>;
  if (at === 'later' || at === 'mine') return <Later mine={at === 'mine'} on={on} kept={s.keepPhotos} built={s.built} gone={!!s.before} onOpen={() => go('mine')} onBack={() => go('later')} onAgain={() => go('shoot')} onType={() => go('tape')} onStop={() => act({ type: 'stop', id: 'squat' })} onUse={() => act({ type: 'use', id: 'squat' })} onDelete={(settings) => act({ type: 'delete', settings })} onUndo={() => act({ type: 'undo-delete' })} />;

  const log = () => { setSets(Math.min(3, sets + 1)); if (sets >= 3) go('later'); else if (on) go('after'); };
  let body: ReactNode;
  if (at === 'ask') body = <Asked title="What feels wrong?" onClose={() => go('set')}><Choices<Wrong> label="What feels wrong" value={null} onPick={(w) => go(w === 'hurts' ? 'pain' : 'offer')} options={[{ id: 'tip', text: 'I tip forward' }, { id: 'cramped', text: 'Cramped at the bottom' }, { id: 'heels', text: 'My heels lift' }, { id: 'hurts', text: 'Something hurts' }]} /></Asked>;
  else if (at === 'offer') body = <Asked title="It may be how you’re built, not how you squat" onClose={() => go('set')}><p>Long legs and a shorter torso need a different stance. Two photos can tell Form roughly which you have.</p><Btn onClick={() => go('shoot')}>Take two photos</Btn><div className="spread"><Link className="left" onClick={() => { act({ type: 'use', id: 'squat' }); go('answer'); }}>Just try a wider stance</Link><Link onClick={() => go('tape')}>Use a tape</Link></div></Asked>;
  else if (at === 'answer') body = <Asked title={on ? 'Next set: feet a hand wider' : 'Try your feet a hand wider'} onClose={() => go('set')}>{s.built?.ratios.legs ? <><p>{C.why}</p><Pair id="legs" range={s.built.ratios.legs} /><p className="soft small">{inWords('legs', s.built.ratios.legs)}</p></> : <p>Toes turned out a little. No photos needed: if it feels better, keep it.</p>}{on ? <Changed onUndo={() => act({ type: 'stop', id: 'squat' })}>Your squat has changed</Changed> : <Btn onClick={() => act({ type: 'use', id: 'squat' })}>Use it for this set</Btn>}{s.built ? <div className="spread"><Sample /><Cant /></div> : null}</Asked>;
  else if (at === 'unsure') body = <Asked title={verdict(s.built, 'legs') === 'fine' ? 'Your stance suits you as it is' : 'Can’t tell from this one'} onClose={() => go('set')}><p>{s.built?.ratios.legs ? inWords('legs', s.built.ratios.legs) : 'Those points weren’t clear.'} {verdict(s.built, 'legs') === 'fine' ? 'That doesn’t point to a different one.' : 'That’s too wide to suggest a stance.'} You can still go by feel.</p>{on ? <Changed onUndo={() => act({ type: 'stop', id: 'squat' })}>Feet a hand wider</Changed> : <Btn onClick={() => act({ type: 'use', id: 'squat' })}>Try a hand wider anyway</Btn>}<div className="spread"><Link className="left" onClick={() => go('shoot')}>Take photos again</Link><Sample /></div></Asked>;
  else if (at === 'after') body = <Asked title={felt === 'better' ? 'Then it stays' : felt ? 'Back to how it was' : C.feel} onClose={() => go('set')}>{felt ? <><Changed onUndo={() => { act({ type: 'use', id: 'squat' }); setFelt(null); }}>{on ? 'Feet a hand wider from now on' : C.before}</Changed><Link className="left" onClick={() => go('later')}>See your squat next week</Link></> : <Choices label="How it felt" value={felt} onPick={(f) => { setFelt(f); if (f !== 'better') act({ type: 'stop', id: 'squat' }); }} options={[{ id: 'better', text: 'Yes, better' }, { id: 'same', text: 'No different' }, { id: 'worse', text: 'Worse' }]} />}</Asked>;
  else body = <button type="button" className="v1ask" onClick={() => go('ask')}><Icon name="message-circle" size={20} />Feels wrong?</button>;

  return (
    <div className="view"><style>{CSS}</style>
      <Pose className={`v1stage ${at === 'set' ? '' : 'less'}`} key={on ? 'w' : 'n'} moving lift={on ? 'squat-4' : 'squat-1'} label={on ? 'The 3D person squats with feet a hand wider' : 'The 3D person squats with feet under the hips'} zoom={1.08} />
      <div className="scroll v1mid">
        <div className="spread"><h1 className="h1">Squat</h1><p className="soft">Set {sets} of 3</p></div>
        {at === 'set' || on ? <p className="lead">{on ? C.after : 'Sit between your feet.'}{on ? <span className="v1new">New</span> : null}</p> : null}
        {body}
      </div>
      <div className="v1dock">
        <Step label="Reps" value={reps} onChange={setReps} by={1} /><Step label="Weight, kg" value={kg} onChange={setKg} by={2} />
        <Btn className="half" onClick={log}>Log set</Btn>
      </div>
    </div>
  );
}
const Asked = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => <section className="v1asked in"><div className="v1head"><h2 className="h2">{title}</h2><Round icon="x" label="Close this" onClick={onClose} /></div>{children}</section>;
const Step = ({ label, value, onChange, by }: { label: string; value: number; onChange: (n: number) => void; by: number }) => (
  <div className="v1step"><span className="soft small">{label}</span><div><button type="button" aria-label={`${label}, less`} onClick={() => onChange(Math.max(by, value - by))}><Icon name="minus" size={20} /></button><b className="num">{value}</b><button type="button" aria-label={`${label}, more`} onClick={() => onChange(value + by)}><Icon name="plus" size={20} /></button></div></div>
);

/** Next week: the squat remembers, and everything Form knows about how you're built sits under it. */
function Later({ mine, on, kept, built, gone, onOpen, onBack, onAgain, onType, onStop, onUse, onDelete, onUndo }: { mine: boolean; on: boolean; kept: boolean; built: Built | null; gone: boolean; onOpen: () => void; onBack: () => void; onAgain: () => void; onType: () => void; onStop: () => void; onUse: () => void; onDelete: (settings: boolean) => void; onUndo: () => void }) {
  return (
    <div className="view"><style>{CSS}</style>
      <Pose className={`v1stage ${mine ? 'less' : ''}`} lift={on ? 'squat-4' : 'squat-1'} label="Your squat, at the bottom" />
      <div className="scroll v1mid">
        <div className="spread"><h1 className="h1">Squat</h1><p className="soft">Tuesday, 5 January</p></div>
        <p className="lead">{on ? C.after : C.before}</p>
        {on ? <Link className="left" onClick={onStop}>Go back to feet under your hips</Link> : <Link className="left" onClick={onUse}>Use a hand wider again</Link>}
        {mine ? <section className="v1asked in"><div className="v1head"><h2 className="h2">Why this stance</h2><Round icon="x" label="Close this" onClick={onBack} /></div>
          {built ? <><p>{C.why}</p><Ratio id="legs" built={built} onType={onType} /><p className="soft small">Measured {built.when}. {kept ? 'Your two photos are on this phone.' : 'The photos were deleted.'}</p></> : <p>Form knows nothing about how you’re built. Your stance is your own choice.</p>}
          <div className="spread"><Link className="left" onClick={onAgain}>{built ? 'Take new photos' : 'Take two photos'}</Link><Link onClick={onType}>Type lengths</Link></div>
          {built || gone ? <Forget using={on ? 1 : 0} gone={gone} kept={kept} onDelete={onDelete} onUndo={onUndo} /> : null}{built ? <Sample /> : null}</section>
          : <button type="button" className="v1ask" onClick={onOpen}><Icon name="info" size={20} />Why this stance</button>}
      </div>
      <Tabs on="workout" />
    </div>
  );
}

const CSS = `
.bbs .v1stage{flex:0 0 52%;transition:flex-basis .3s ease-out}.bbs .v1stage.less{flex-basis:27%}
.bbs .v1mid{padding-top:14px;gap:8px}.bbs .v1page{gap:16px;padding-top:8px}
.bbs .v1ask{display:inline-flex;align-items:center;gap:10px;align-self:flex-start;min-height:48px;padding:8px 20px;margin-top:8px;border-radius:24px;background:var(--quiet);font-family:AtkinsonNext600,sans-serif}
.bbs .v1asked{display:flex;flex-direction:column;gap:12px}.bbs .v1head{display:flex;align-items:flex-start;gap:12px}.bbs .v1head .h2{flex:1;padding-top:8px}
.bbs .v1new{display:inline-block;margin-left:10px;padding:1px 10px;border-radius:12px;background:var(--tint);color:var(--accent);font:400 calc(16px*var(--fs))/1.4 AtkinsonNext700,sans-serif}
.bbs .v1dock{display:flex;align-items:flex-end;gap:12px;padding:10px 16px max(18px,env(safe-area-inset-bottom));background:var(--paper)}
.bbs .v1step>div{display:flex;align-items:center;height:56px;border-radius:28px;background:var(--quiet)}.bbs .v1step>span{display:block;text-align:center}.bbs .v1step button{width:44px;height:56px;display:grid;place-items:center}.bbs .v1step b{min-width:26px;text-align:center;font-size:20px}
@media (max-height:720px){.bbs .v1stage{flex-basis:40%}.bbs .v1stage.less{flex-basis:19%}.bbs .v1asked{gap:8px}}
.bbs.big .v1dock{flex-wrap:wrap}.bbs.big .v1dock .btn{flex-basis:100%}
`;
