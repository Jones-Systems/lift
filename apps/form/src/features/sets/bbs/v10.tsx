// 10. A range that tightens. The number leads, and so does how sure it is. One wide band narrows with each thing the person
// adds, a photo, another photo, a tape, and Form says when it's narrow enough to matter, so nobody measures more than they need.
// Pattern: a map's location circle, which shrinks as more signals arrive and is useful before it is exact.
import { useReducer, useState } from 'react';
import { RULES } from '../../../pose/thresholds';
import { CHANGE, reduce, SAMPLE, start, WORDS, type Range } from './data';
import { Btn, Changed, Icon, Sample, Tabs, Top, useFlow, type IconName } from './kit';
import { Cant, Forget, Pose, Shoot, Tape } from './parts';

const STATES = ['squat', 'fit', 'one', 'cut', 'two', 'tape', 'three', 'using', 'later'] as const;
type Add = 'front' | 'side' | 'tape';
/** What the sample's photos say together. With nothing added yet, the band is simply as wide as it can be. */
const AFTER: Record<string, Range> = { '': [0.42, 0.8], front: [0.5, 0.61], side: [0.5, 0.6], 'front+side': SAMPLE.both.ratios.legs };
const NAME: Record<Add, { name: string; adds: string; icon: IconName }> = {
  front: { name: 'Front photo', adds: 'Torso and legs, from ahead', icon: 'camera' }, side: { name: 'Side photo', adds: 'The same two, seen another way', icon: 'camera' }, tape: { name: 'Tape measure', adds: 'Two lengths, the tightest range', icon: 'plus' },
};
const LINE = RULES.longLegsTorsoToLegBelow, LO = 0.4, HI = 0.82, share = (n: number) => ((Math.min(HI, Math.max(LO, n)) - LO) / (HI - LO)) * 100;
const span = (r: Range) => ({ left: `${share(r[0])}%`, right: `${100 - share(r[1])}%` });

export function V10() {
  const { at, go, opened } = useFlow(10, 'squat', STATES), begun: readonly Add[] = opened === 'one' ? ['front'] : ['two', 'using', 'later'].includes(opened) ? ['front', 'side'] : opened === 'three' ? ['front', 'side', 'tape'] : [];
  const [have, setHave] = useState(begun), [taped, setTaped] = useState<Range | null>(opened === 'three' ? [0.53, 0.56] : null), [gone, setGone] = useState<{ add: Add; have: readonly Add[]; taped: Range | null } | null>(null), [been, setBeen] = useState<readonly Add[]>([]);
  const [snap, setSnap] = useState<'front' | 'side' | null>(opened === 'cut' ? 'side' : null);
  const [s, act] = useReducer(reduce, start(begun.length ? SAMPLE.both : null, opened === 'using' || opened === 'later' ? ['squat'] : [])), on = s.using.includes('squat');
  const photos = have.filter((x) => x !== 'tape').sort().join('+'), range = have.includes('tape') && taped ? taped : AFTER[photos], some = have.length > 0, enough = some && range[1] < LINE, other = some && range[0] >= LINE;
  const add = (a: Add, keepPhotos = s.keepPhotos) => { setHave([...have.filter((x) => x !== a), a]); setGone(null); act({ type: 'measure', built: SAMPLE.both, keepPhotos }); };
  const drop = (a: Add) => { setGone({ add: a, have, taped }); setHave(have.filter((x) => x !== a)); if (a === 'tape') setTaped(null); };
  if (snap) return <Shoot key={snap} look="checks" first={opened === 'cut' && !some ? 'cut' : 'place'} only={snap} onClose={() => setSnap(null)} onType={() => { setSnap(null); go('tape'); }} onDone={(_, keep) => { add(snap, keep); setSnap(null); }} />;
  if (at === 'tape') return <><Top onBack={() => go('fit')}>Two lengths by tape</Top><div className="scroll v10pad"><style>{CSS}</style><p className="soft">Leg and torso, in either unit.</p><Tape only={['legs']} action="Add to the range" onDone={(b) => { setTaped(b.ratios.legs); add('tape'); go('fit'); }} /></div></>;
  if (at === 'squat' || at === 'later' || at === 'using') return (
    <div className="view"><style>{CSS}</style>
      <Pose key={on ? 'w' : 'n'} className="v10pose" lift={on ? 'squat-4' : 'squat-1'} moving={at !== 'later'} label="The 3D person squats" room="steel" />
      <div className="scroll v10pad">
        <div className="spread"><h1 className="h1">Squat</h1><p className="soft num">{at === 'later' ? '29 June' : '3 × 8, 20 kg'}</p></div>
        <button type="button" className="v10fit" onClick={() => go('fit')}><span><span className="soft small">Fit to you</span><b>{some ? (enough || other ? 'Narrow enough' : 'Rough') : 'Unknown'}</b></span><i className="v10mini" aria-hidden="true"><b className={some ? '' : 'blank'} style={span(range)} /></i><Icon name="chevron-right" /></button>
        <div><p className="soft small">Stance</p><p className="lead strong">{on ? CHANGE.squat.after : CHANGE.squat.before}</p></div>
        {on ? <><Changed onUndo={() => act({ type: 'stop', id: 'squat' })}>In your plan</Changed><p className="soft">{at === 'later' ? 'Measured six months ago. There’s nothing to redo unless squats start to feel off.' : CHANGE.squat.feel}</p></>
          : enough ? <Btn tone="quiet" onClick={() => act({ type: 'use', id: 'squat' })}>Use a hand wider</Btn>
          : <p className="soft">If this feels wrong while it looks easy for others, how you’re built may be why. See what Form knows, and what it doesn’t.</p>}
      </div>
      <Tabs on="workout" onHome={() => go('squat')} />
    </div>
  );
  return (
    <div className="view"><style>{CSS}</style><Top onBack={() => go(on ? 'using' : 'squat')}>Squat, fit to you</Top>
      <div className="scroll v10pad">
        <div><p className="soft">Torso to legs</p><p className="v10big num" role="status">{some ? <>{range[0].toFixed(2)}<span> to </span>{range[1].toFixed(2)}</> : 'Unknown'}</p></div>
        <div className="v10band" role="img" aria-label={some ? `From ${range[0].toFixed(2)} to ${range[1].toFixed(2)}. The stance suggestion changes at ${LINE.toFixed(2)}.` : 'Not measured yet'}>
          <i className="track"><b className={some ? '' : 'blank'} style={span(range)} /><em style={{ left: `${share(LINE)}%` }} /></i>
          <span className="soft small" style={{ width: `${share(LINE)}%` }}>Wider stance</span><span className="soft small">Stance you have</span>
        </div>
        <p className="v10says">{!some ? 'It could be anywhere along here. One photo narrows it a lot.' : enough ? <><b>Narrow enough.</b> All of it falls on the wider side of the line, so you can stop here.</> : other ? <><b>Narrow enough.</b> It points to the stance you have.</> : <><b>Not yet.</b> It still reaches both sides of the line, so Form can’t tell which stance suits you.</>}</p>
        {on ? <Changed onUndo={() => act({ type: 'stop', id: 'squat' })}>Feet a hand wider</Changed> : enough ? <Btn onClick={() => { act({ type: 'use', id: 'squat' }); go('using'); }}>Try feet a hand wider</Btn> : null}
        <section className="v10adds"><h2 className="soft">What it’s based on</h2>{(['front', 'side', 'tape'] as const).map((a) => { const got = have.includes(a); return (
          <div key={a}><i className={got ? 'got' : ''}><Icon name={got ? 'check' : NAME[a].icon} size={20} /></i><span><b>{NAME[a].name}</b><span className="soft small">{NAME[a].adds}</span></span><button type="button" className="undo" onClick={() => (got ? drop(a) : a === 'tape' ? go('tape') : setSnap(a))}>{got ? 'Remove' : 'Add'}</button></div>); })}</section>
        {gone ? <Changed onUndo={() => { setHave(gone.have); setTaped(gone.taped); setGone(null); }}>{NAME[gone.add].name} removed</Changed> : null}
        <p className="soft small">{WORDS.photos}</p><div className="spread"><Cant />{some ? <Sample /> : null}</div>
        {some || s.before ? <Forget using={on ? 1 : 0} gone={!!s.before && !some} kept={s.keepPhotos} onDelete={(settings) => { act({ type: 'delete', settings }); setBeen(have); setHave([]); setGone(null); }} onUndo={() => { act({ type: 'undo-delete' }); setHave(been); }} /> : null}
      </div>
    </div>
  );
}

const CSS = `
.bbs .v10pad{padding-top:12px;gap:14px}.bbs .v10pose{flex:0 0 42%}
.bbs .v10fit{display:flex;align-items:center;gap:14px;min-height:66px;padding:10px 16px;border-radius:20px;background:var(--panel)}.bbs .v10fit>span{flex:none}.bbs .v10fit>span span,.bbs .v10fit>span b{display:block}
.bbs .v10mini{position:relative;flex:1;height:12px;border-radius:6px;background:var(--quiet)}.bbs .v10mini b,.bbs .v10band b{position:absolute;top:0;bottom:0;border-radius:inherit;background:var(--accent);transition:left .5s ease-out,right .5s ease-out}.bbs .v10mini .blank,.bbs .v10band .blank{background:var(--quietLip)}
.bbs .v10big{font:400 calc(46px*var(--fs))/1.1 AtkinsonNext700,sans-serif;letter-spacing:-.01em}.bbs .v10big span{font:400 calc(20px*var(--fs))/1 AtkinsonNext400,sans-serif;color:var(--soft);letter-spacing:0}.bbs.big .v10big{font-size:calc(32px*var(--fs))}
.bbs .v10band{display:flex;flex-wrap:wrap}.bbs .v10band .track{position:relative;flex:0 0 100%;height:34px;border-radius:12px;background:var(--quiet);margin-bottom:6px}.bbs .v10band em{position:absolute;top:-6px;bottom:-6px;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--ink)}.bbs .v10band>span+span{flex:1;padding-left:8px}
.bbs .v10says{min-height:48px}.bbs .v10adds{display:flex;flex-direction:column;gap:4px}.bbs .v10adds h2{font-family:AtkinsonNext600,sans-serif}.bbs .v10adds>div{display:flex;align-items:center;gap:12px;min-height:58px}.bbs .v10adds>div>span{flex:1}.bbs .v10adds span span,.bbs .v10adds span b{display:block}
.bbs .v10adds i{width:40px;height:40px;border-radius:20px;display:grid;place-items:center;background:var(--quiet)}.bbs .v10adds i.got{background:var(--accent);color:var(--on)}
@media (max-height:720px){.bbs .v10pose{flex-basis:32%}}
`;
