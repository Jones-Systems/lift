// 3. Hand someone the phone. A second pair of hands takes better photos than a shelf does. The phone turns to face the helper
// and tells them what to do in large words; they see a camera, never a result. Alone is always one tap away.
// Pattern: asking a passer-by to take your picture, with the framing already set so they only have to press.
import { useReducer, useState } from 'react';
import { CHANGE, clipOf, offered, reduce, SAMPLE, start, verdict, WORDS, type Built, type ChangeId } from './data';
import { Btn, Changed, Choices, Icon, Link, Person, Sample, Tabs, Top, useFlow } from './kit';
import { Cant, Forget, Pose, Ratio, Shoot, Take, Tape } from './parts';
import { FRONT } from './person';

const STATES = ['you', 'who', 'helper', 'cut', 'side', 'back', 'result', 'alone', 'tape', 'later'] as const;

export function V3() {
  const { at, go, back, opened } = useFlow(3, 'you', STATES), has = opened === 'result' || opened === 'later';
  const [s, act] = useReducer(reduce, start(has ? SAMPLE.both : null, opened === 'later' ? ['squat', 'press'] : [])), [keep, setKeep] = useState<'no' | 'yes'>('no'), [tried, setTried] = useState(false), [i, setI] = useState(0);
  const measured = (built: Built, keepPhotos = false) => { act({ type: 'measure', built, keepPhotos }); setI(0); go('result'); }, ids = offered(s.built);
  if (at === 'alone') return <Shoot onClose={back} onType={() => go('tape')} onDone={measured} />;
  if (at === 'tape') return <><Top onBack={back}>Lengths by tape</Top><div className="scroll v3pad"><p className="soft">Your helper can hold the other end.</p><Tape onDone={measured} /></div></>;
  if (at === 'helper' || at === 'cut' || at === 'side') {
    const front = at === 'helper', cut = at === 'cut', clip = clipOf(front ? 'front' : 'side');
    return (
      <div className="view v3cam"><style>{CSS}</style>
        <div className="v3tell"><h1 className="h1" role="status">{front ? 'Step back until you see all of them' : cut ? 'Their feet are cut off' : tried ? 'That’s it. Once more' : 'Now from the side'}</h1><p>{front ? 'Head to feet, arms straight out. Then press the button.' : cut ? 'Take one step back and press again.' : 'Ask them to turn and let their arms hang.'}</p></div>
        <Person className="fill" label={cut ? 'The camera picture, with the feet out of the picture' : 'The camera picture, whole body in view'} clip={clip} at={0} room="home" framing={{ ...(front ? FRONT : { zoom: 0.94 }), ...(cut ? { zoom: 1.3, up: 0.3 } : {}) }} />
        <div className="v3press"><Link onClick={() => go('you')}>Give it back</Link><button type="button" className="v3shutter" aria-label="Take the photo" onClick={() => { if (front) go('side'); else if (cut) go('back'); else if (!tried) { setTried(true); go('cut'); } else go('back'); }}><i /></button><span className="soft small">{front ? 'Photo 1 of 2' : 'Photo 2 of 2'}</span></div>
      </div>
    );
  }
  if (at === 'back') return (
    <div className="view"><style>{CSS}</style><div className="scroll v3hand"><div className="grow" /><h1 className="h1">Hand it back. Thank you</h1><p className="lead">Both photos are clear. The person holding the phone doesn’t see what comes next.</p><div className="grow" />
      <p className="strong">After measuring, the photos should be</p><Choices label="After measuring" value={keep} onPick={setKeep} options={[{ id: 'no', text: 'Deleted' }, { id: 'yes', text: 'Kept on this phone' }]} /><Btn onClick={() => measured(SAMPLE.both, keep === 'yes')}>It’s me again</Btn></div></div>
  );
  if (at === 'who') return (
    <div className="view"><style>{CSS}</style><Top onBack={back} /><div className="scroll v3pad"><h1 className="h1">Is anyone with you?</h1><p className="lead">It’s easier with someone holding the phone. They only see the camera, never your result.</p>
      <Btn onClick={() => go('helper')}>Yes, I’ll hand them the phone</Btn><Btn tone="quiet" onClick={() => go('alone')}>No, I’ll prop it up</Btn><Link onClick={() => go('tape')}>I’d rather use a tape measure</Link><div className="grow" /><p className="soft">{WORDS.wear} {WORDS.photos}</p><Cant /></div></div>
  );
  if (at === 'result' && s.built) {
    const id = ids[Math.min(i, ids.length - 1)] as ChangeId | undefined, on = !!id && s.using.includes(id), c = id ? CHANGE[id] : null;
    return (
      <div className="view"><style>{CSS}</style>
        {c?.lifts ? <Pose key={`${id}${on}`} className="v3pose" moving lift={c.lifts[1]} label={c.after} yaw={id === 'press' ? 0.2 : 0.6} /> : <Top onBack={() => go('later')} back="Close" />}
        <div className="scroll v3pad"><p className="soft">{id ? `${i + 1} of ${ids.length} to try` : 'Two photos, no changes'}</p>
          {id ? <Take id={id} on={on} onUse={() => act({ type: 'use', id })} onStop={() => act({ type: 'stop', id })} use="Try this" tone="main" /> : <><h1 className="h1">Nothing to change</h1><p>{verdict(s.built, 'legs') === 'fine' ? 'What you have now suits how you’re built.' : 'The range is too wide to suggest anything from. That’s a fine answer.'}</p></>}
          {s.built ? <Ratio id={c?.from ?? 'legs'} built={s.built} onType={() => go('tape')} /> : null}
          <div className="grow" /><Btn tone={id && !on ? 'quiet' : 'main'} onClick={() => (i < ids.length - 1 ? setI(i + 1) : go('later'))}>{i < ids.length - 1 ? 'Next one' : 'Done'}</Btn><Sample className="mid" /></div>
      </div>
    );
  }
  const later = !!s.built;
  return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v3you">
        <h1 className="h1">You</h1>
        {s.before ? <Changed onUndo={() => act({ type: 'undo-delete' })}>Your measurements are deleted</Changed> : null}
        <Pose className="clip v3hero" lift={s.using.includes('squat') ? 'squat-4' : 'front'} yaw={s.using.includes('squat') ? 0.6 : 0} label="The 3D person" zoom={0.96} />
        {later ? <><p className="lead">Set up for how you’re built since {s.built!.when}.</p>{s.using.length ? s.using.map((id) => <div key={id} className="v3line"><span><b>{CHANGE[id].exercise}</b><span className="soft">{CHANGE[id].after}</span></span><button type="button" className="undo" onClick={() => act({ type: 'stop', id })}><Icon name="undo-2" size={18} />Undo</button></div>) : <p className="soft">You’re not using any suggestions.</p>}
          <div className="spread"><Link className="left" onClick={() => { setI(0); go('result'); }}>See all {ids.length}</Link><Link onClick={() => go('who')}>Measure again</Link></div><Forget using={s.using.length} gone={false} kept={s.keepPhotos} onDelete={(settings) => act({ type: 'delete', settings })} onUndo={() => undefined} /></>
          : <><p className="lead">The same squat doesn’t suit everyone. Two photos tell Form roughly how you’re built, so your stance and grip can start closer.</p><Btn onClick={() => go('who')}>Take two photos</Btn></>}
      </div>
      <Tabs on="progress" onHome={() => go('you')} />
    </div>
  );
}

const CSS = `
.bbs .v3pad{padding-top:12px;gap:14px}.bbs .v3hand{padding-top:40px;padding-bottom:26px;gap:14px;background:var(--quiet)}.bbs .v3hand .choice[aria-checked=false]{background:var(--panel)}
.bbs .v3you{padding-top:max(36px,env(safe-area-inset-top));gap:12px}.bbs .v3hero{flex:1 1 200px;min-height:190px}.bbs .v3pose{flex:0 0 42%}
.bbs .v3tell{padding:max(34px,env(safe-area-inset-top)) var(--g) 14px;min-height:172px}.bbs .v3tell p{margin-top:6px;font-size:calc(19px*var(--fs))}
.bbs .v3press{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:14px 16px max(20px,env(safe-area-inset-bottom))}.bbs .v3press>span{text-align:center}.bbs .v3shutter{width:78px;height:78px;border-radius:39px;border:4px solid var(--accent);display:grid;place-items:center}.bbs .v3shutter i{width:60px;height:60px;border-radius:30px;background:var(--accent)}.bbs .v3shutter:active i{transform:scale(.92)}
.bbs .v3line{display:flex;align-items:center;gap:8px;min-height:56px}.bbs .v3line>span{flex:1}.bbs .v3line b,.bbs .v3line span span{display:block}
@media (max-height:720px){.bbs .v3tell{min-height:150px;padding-top:24px}.bbs .v3pose{flex-basis:32%}}
`;
