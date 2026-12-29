// 7. One change a week. There is no result screen. After the photos Form says thank you and holds on to what it found, then
// brings one small change each Monday and asks on Sunday whether it stays. The numbers wait behind a link.
// Pattern: how a careful gardener or cook adjusts, one thing at a time, so it's clear which one helped.
import { useReducer, useState } from 'react';
import { CHANGE, CHANGES, reduce, SAMPLE, start, WORDS, type Built, type ChangeId } from './data';
import { Btn, Changed, Choices, Icon, Link, Pain, Sample, Tabs, Top, useFlow } from './kit';
import { Cant, Forget, Pose, Ratio, Shoot, Tape } from './parts';

const STATES = ['today', 'shoot', 'cut', 'tape', 'thanks', 'monday', 'sunday', 'second', 'all', 'later', 'pain'] as const;
const WEEK: readonly ChangeId[] = ['squat', 'press', 'legpress', 'bench'], DATE = ['Monday, 4 January', 'Monday, 11 January', 'Monday, 18 January', 'Monday, 25 January'];
type Verdict = 'keep' | 'back';

export function V7() {
  const { at, go, back, opened } = useFlow(7, 'today', STATES), has = ['thanks', 'monday', 'sunday', 'second', 'all', 'later'].includes(opened), late = opened === 'later';
  const [s, act] = useReducer(reduce, start(has ? SAMPLE.both : null, late ? ['squat', 'press', 'legpress'] : opened === 'second' ? ['squat', 'press'] : opened === 'monday' || opened === 'sunday' || opened === 'all' ? ['squat'] : []));
  const [said, setSaid] = useState<Partial<Record<ChangeId, Verdict>>>(late ? { squat: 'keep', press: 'keep', legpress: 'keep', bench: 'back' } : opened === 'second' || opened === 'all' ? { squat: 'keep' } : {}), [paused, setPaused] = useState(false);
  const n = at === 'second' ? 1 : Math.min(3, at === 'monday' || at === 'sunday' ? 0 : WEEK.findIndex((id) => !said[id]) < 0 ? 3 : WEEK.findIndex((id) => !said[id])), id = WEEK[n], c = CHANGE[id], on = s.using.includes(id);
  const measured = (built: Built, keepPhotos = false) => { act({ type: 'measure', built, keepPhotos }); setSaid({}); go('thanks'); };
  const say = (v: Verdict) => { setSaid({ ...said, [id]: v }); if (v === 'back') act({ type: 'stop', id }); };
  if (at === 'shoot' || at === 'cut') return <Shoot look="card" first={opened === 'cut' ? 'cut' : 'place'} onClose={back} onType={() => go('tape')} onDone={measured} />;
  if (at === 'tape') return <><Top onBack={back} /><div className="scroll v7pad"><h1 className="h1">By tape measure</h1><Tape only={['legs', 'arm']} onDone={measured} action="That’s all of them" /></div></>;
  if (at === 'pain') return <><Top onBack={back} /><div className="scroll"><Pain onDone={() => { act({ type: 'stop', id: 'squat' }); go('all'); }} done="Leave squats out this week" /></div></>;
  if (at === 'thanks') return (
    <div className="view v7calm"><style>{CSS}</style><div className="scroll v7mid"><div className="grow" />
      <h1 className="h1">Thank you. That’s everything</h1><p className="lead">Nothing changes today. From Monday, Form brings one small change a week, so you can tell which one helped.</p>
      <p className="soft">First: your squat.</p><div className="grow" /><Btn onClick={() => { act({ type: 'use', id: 'squat' }); go('monday'); }}>Skip ahead to Monday</Btn><Link onClick={() => go('all')}>See everything now</Link><Sample className="mid" /></div></div>
  );
  if (at === 'monday' || at === 'second') return (
    <div className="view"><style>{CSS}</style>
      <Pose key={id} className="v7fig" moving lift={c.lifts?.[1] ?? 'side'} label={c.after} room="moss" yaw={id === 'press' ? 0.25 : 0.6} />
      <div className="scroll v7pad"><p className="soft">{DATE[n]}</p><h1 className="h1">This week, {c.after.charAt(0).toLowerCase() + c.after.slice(1)}</h1><p>{c.why}</p>
        {on ? <Changed onUndo={() => act({ type: 'stop', id })}>{c.exercise}, all week</Changed> : <Link className="left" onClick={() => act({ type: 'use', id })}>Try it this week after all</Link>}
        <div className="grow" /><Btn onClick={() => go(at === 'monday' ? 'sunday' : 'all')}>{at === 'monday' ? 'Skip ahead to Sunday' : 'Good'}</Btn><div className="spread"><Link className="left" onClick={() => go('all')}>All four</Link><Link onClick={() => go('pain')}>Something hurts</Link></div></div>
    </div>
  );
  if (at === 'sunday') return (
    <div className="view v7calm"><style>{CSS}</style><Pose className="v7fig" lift={said.squat === 'back' ? 'squat-1' : 'squat-4'} label="Your squat this week" room="moss" yaw={0.6} /><div className="scroll v7mid"><p className="soft">Sunday, 10 January</p><h1 className="h1">Your squat, with feet a hand wider</h1><p className="lead">You did it twice this week. Does it stay?</p>
      {said.squat ? <Changed onUndo={() => { setSaid({ ...said, squat: undefined }); act({ type: 'use', id: 'squat' }); }}>{said.squat === 'keep' ? 'It stays' : 'Back to how it was'}</Changed> : <Choices label="Does it stay" value={null} onPick={(v: 'keep' | 'back' | 'more') => (v === 'more' ? go('monday') : say(v))} options={[{ id: 'keep', text: 'Yes, it stays' }, { id: 'back', text: 'No, put it back' }, { id: 'more', text: 'One more week' }]} />}
      <div className="grow" />{said.squat ? <Btn onClick={() => { act({ type: 'use', id: 'press' }); go('second'); }}>Skip ahead to Monday</Btn> : null}</div></div>
  );
  if (at === 'all' || at === 'later') return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v7list"><h1 className="h1">{!s.built ? 'Nothing measured' : at === 'later' ? 'Three of four stayed' : 'One at a time'}</h1>
        {s.built ? <><p className="soft">{at === 'later' ? '29 June. There’s nothing left to try. If something stops feeling right, look again.' : paused ? 'Paused. What you’ve kept stays.' : 'A new one each Monday.'}</p>
          <div className="v7four">{CHANGES.slice().sort((a, b) => WEEK.indexOf(a) - WEEK.indexOf(b)).map((k, i) => { const v = said[k], x = CHANGE[k], now = s.using.includes(k); return <div key={k}><span><b>{x.exercise}</b><span>{v === 'back' || (!now && v) ? x.before : x.after}</span><span className="soft small">{v === 'keep' && now ? 'You kept it' : v ? 'You put it back' : now ? 'This week' : paused ? 'Waiting' : DATE[i]}</span></span>{v ? <button type="button" className="undo" onClick={() => { act({ type: now ? 'stop' : 'use', id: k }); setSaid({ ...said, [k]: now ? 'back' : 'keep' }); }}>{now ? 'Put back' : 'Use it'}</button> : !now ? <button type="button" className="undo" onClick={() => act({ type: 'use', id: k })}>Start now</button> : null}</div>; })}</div>
          {at === 'all' ? <Link className="left" onClick={() => setPaused(!paused)}>{paused ? 'Carry on' : 'Pause the weekly change'}</Link> : null}
          <details className="v7how"><summary>The ranges behind it<Icon name="chevron-down" size={18} /></summary><Ratio id="legs" built={s.built} /><Ratio id="arm" built={s.built} /><Ratio id="span" built={s.built} /><Ratio id="frame" built={s.built} onType={() => go('tape')} /><Cant /></details>
          <div className="spread"><Link className="left" onClick={() => go('shoot')}>Take new photos</Link><Link onClick={() => go('tape')}>Type lengths</Link></div></> : null}
        <Forget using={s.using.length} gone={!!s.before} kept={s.keepPhotos} onDelete={(settings) => act({ type: 'delete', settings })} onUndo={() => act({ type: 'undo-delete' })} />{s.built ? <Sample /> : null}</div>
      <Tabs on="plan" onHome={() => go('all')} />
    </div>
  );
  return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v7list"><p className="soft">Tuesday, 29 December</p><h1 className="h1">Small changes, one a week</h1>
        <Pose className="clip v7hero" lift="squat-1" label="The 3D person squats" moving room="moss" />
        <p className="lead">A squat that’s easy for one person can feel wrong for another, because people are built differently.</p><p className="soft">Take two photos once. After that Form suggests one small change each Monday. {WORDS.photos}</p>
        <Btn onClick={() => go('shoot')}>Take the two photos</Btn><Link onClick={() => go('tape')}>Use a tape measure instead</Link></div>
      <Tabs on="today" onHome={() => go('today')} />
    </div>
  );
}

const CSS = `
.bbs .v7pad{padding-top:16px;gap:12px}.bbs .v7list{padding-top:max(36px,env(safe-area-inset-top));gap:14px}.bbs .v7list>p:first-child{margin-bottom:-10px}
.bbs .v7calm{background:var(--tint)}.bbs .v7mid{gap:16px;padding-top:40px;padding-bottom:26px}.bbs .v7calm .choice{background:var(--panel)}.bbs .v7calm .changed{background:var(--panel)}
.bbs .v7fig{flex:0 0 44%}.bbs .v7hero{flex:1 1 180px;min-height:180px}
.bbs .v7four{display:flex;flex-direction:column;gap:16px}.bbs .v7four>div{display:flex;align-items:center;gap:8px}.bbs .v7four>div>span{flex:1}.bbs .v7four span span{display:block}.bbs .v7four b{font:500 calc(23px*var(--fs))/1.2 Newsreader,serif}
.bbs .v7how summary{display:flex;align-items:center;gap:8px;min-height:46px;color:var(--accent);font-family:AtkinsonNext600,sans-serif;cursor:pointer;list-style:none}.bbs .v7how summary::-webkit-details-marker{display:none}
@media (max-height:720px){.bbs .v7fig{flex-basis:32%}.bbs .v7hero{flex-basis:120px;min-height:120px}}
`;
