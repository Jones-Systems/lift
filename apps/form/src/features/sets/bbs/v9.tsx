// 9. Edits to your plan. It starts and ends in the plan the person already has. Measuring turns into proposed edits on the
// exact lines they concern: the old setting struck through, the new one beside it, each taken or turned down on its own.
// Pattern: suggested edits in a shared document. Nothing is applied until the owner of the document says so.
import { useReducer, useState } from 'react';
import { CHANGE, num, offered, RATIO, reduce, SAMPLE, start, verdict, WORDS, type Built, type ChangeId } from './data';
import { Btn, Changed, Choices, Icon, Link, Sample, Tabs, Top, useFlow } from './kit';
import { Cant, Forget, Pair, Pose, Ratio, Shoot, Tape } from './parts';

const STATES = ['plan', 'why', 'shoot', 'cut', 'tape', 'edits', 'unsure', 'done', 'later'] as const;
type Row = { id: string; name: string; dose: string; setting: string; change?: ChangeId };
const DAYS: readonly { day: string; rows: readonly Row[] }[] = [
  { day: 'Tuesday', rows: [{ id: 'sq', name: 'Squat', dose: '3 × 8, 20 kg', setting: 'Feet under your hips', change: 'squat' }, { id: 'op', name: 'Overhead press', dose: '3 × 8, 15 kg', setting: 'Hands at your shoulders', change: 'press' }, { id: 'dl', name: 'Deadlift', dose: '3 × 6, 40 kg', setting: 'From the floor' }] },
  { day: 'Friday', rows: [{ id: 'lp', name: 'Leg press', dose: '3 × 10, 70 kg', setting: 'Seat at 4', change: 'legpress' }, { id: 'bp', name: 'Bench press', dose: '3 × 8, 30 kg', setting: 'Bar', change: 'bench' }, { id: 'cr', name: 'Calf raise', dose: '2 × 12', setting: 'Flat floor' }] },
];

export function V9() {
  const { at, go, back, opened } = useFlow(9, 'plan', STATES), first = opened === 'unsure' ? SAMPLE.front : ['edits', 'done', 'later'].includes(opened) ? SAMPLE.both : null;
  const [s, act] = useReducer(reduce, start(first, opened === 'done' || opened === 'later' ? ['squat', 'legpress', 'press'] : [])), [no, setNo] = useState<readonly ChangeId[]>(opened === 'done' || opened === 'later' ? ['bench'] : []), [open, setOpen] = useState<string | null>(opened === 'edits' ? 'sq' : null), [about, setAbout] = useState(false);
  const measured = (built: Built, keepPhotos = false) => { act({ type: 'measure', built, keepPhotos }); setNo([]); setOpen(null); go('edits'); };
  if (at === 'shoot' || at === 'cut') return <Shoot look="checks" first={opened === 'cut' ? 'cut' : 'place'} onClose={back} onType={() => go('tape')} onDone={measured} />;
  if (at === 'tape') return <><Top onBack={back}>Lengths by tape</Top><div className="scroll v9pad"><Tape onDone={measured} action="Show me the edits" /></div></>;
  const ids = offered(s.built), waiting = ids.filter((id) => !s.using.includes(id) && !no.includes(id)), editing = at === 'edits' || at === 'unsure' || at === 'done';
  const none = !!s.built && !ids.length, later = at === 'later';
  const answer = (id: ChangeId, yes: boolean) => { if (yes) act({ type: 'use', id }); else setNo([...no, id]); };
  const undo = (id: ChangeId) => { act({ type: 'stop', id }); setNo(no.filter((x) => x !== id)); };
  return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v9pad v9plan">
        <div className="spread"><h1 className="h1">Your plan</h1><p className="soft">{later ? 'Week of 28 June' : 'Two days a week'}</p></div>
        {!s.built ? <section className="v9top">
          {s.before ? <Changed onUndo={() => act({ type: 'undo-delete' })}>Your measurements are deleted</Changed> : null}
          <p>{s.using.length ? <><b>{s.using.length} of these {s.using.length === 1 ? 'is' : 'are'} set for you.</b> Tap one to change it back.</> : <><b>These settings are everybody’s.</b> Stance, grip and seat should follow your legs, torso and arms.</>}</p>
          {at === 'why' ? <div className="in v9how"><p className="soft">{WORDS.wear} {WORDS.photos}</p><Btn onClick={() => go('shoot')}>Take two photos</Btn><div className="spread"><Link className="left" onClick={() => go('tape')}>Type lengths instead</Link><Cant /></div></div> : <Btn onClick={() => go('why')}>Fit them to me</Btn>}
        </section> : <section className="v9top" role="status">
          {none ? <><p><b>No edits this time.</b> {verdict(s.built, 'legs') === 'unknown' && s.built.ratios.legs ? `Torso to legs came out ${num(s.built.ratios.legs)}, too wide to suggest from.` : 'Nothing here points to a change.'}</p><div className="spread"><Link className="left" onClick={() => go('shoot')}>Take the photos again</Link><Link onClick={() => go('tape')}>Type lengths</Link></div></>
            : waiting.length ? <><p><b>{waiting.length} suggested {waiting.length === 1 ? 'edit' : 'edits'}.</b> Nothing changes until you say so.</p><Btn onClick={() => ids.forEach((id) => { if (!no.includes(id)) act({ type: 'use', id }); })}>{waiting.length === 1 ? 'Use it' : `Use all ${waiting.length}`}</Btn></>
            : <p><b>{s.using.length ? `${s.using.length} of ${ids.length} in use.` : 'Your plan stays as it was.'}</b> {later ? 'Measured six months ago. Nothing to redo unless something feels off.' : 'Try each one for a week.'}</p>}
        </section>}
        {DAYS.map((d) => <section key={d.day} className="v9day"><h2 className="soft">{d.day}</h2>{d.rows.map((r) => {
          const c = r.change && (ids.includes(r.change) || s.using.includes(r.change) || no.includes(r.change)) ? CHANGE[r.change] : null, on = !!c && s.using.includes(c.id), off = !!c && no.includes(c.id), fresh = !!c && !on && !off, isOpen = open === r.id, said = editing && !c && s.built ? verdict(s.built, r.change ? CHANGE[r.change].from : r.id === 'dl' ? 'span' : 'frame') : null, checked = said === 'fine' && r.id !== 'cr', unsure = said === 'unknown' && !!r.change;
          return (
            <div key={r.id} className={`v9row ${fresh ? 'fresh' : ''}`}>
              <button type="button" className="v9line" aria-expanded={isOpen} disabled={!c && !(checked && r.id === 'dl')} onClick={() => setOpen(isOpen ? null : r.id)}>
                <span className="v9name"><b>{r.name}</b><span className="soft num">{r.dose}</span></span>
                <span className="v9set">{c && !off ? <><s>{r.setting}</s> <strong>{c.after}</strong></> : <>{r.setting}{checked ? <em>suits you as it is</em> : unsure ? <em>can’t tell, so left alone</em> : null}</>}</span>
              </button>
              {isOpen && c ? <div className="in v9open">
                {c.lifts ? <div className="v9two"><Pose className="v9fig" lift={c.lifts[0]} label={c.before} room="cool" yaw={c.id === 'press' ? 0 : 0.7}><span>Now</span></Pose><Pose className="v9fig" lift={c.lifts[1]} label={c.after} room="steel" yaw={c.id === 'press' ? 0 : 0.7}><span>Suggested</span></Pose></div> : null}
                <p>{c.why}</p>{s.built?.ratios[c.from] ? <><Pair id={c.from} range={s.built.ratios[c.from]!} /><p className="soft small num">{RATIO[c.from].name}: {num(s.built.ratios[c.from]!)}</p></> : null}</div> : null}
              {isOpen && checked && r.id === 'dl' && s.built ? <div className="in v9open"><p>Your arm span and height came out about the same, so the floor is a good place to start.</p><Pair id="span" range={s.built.ratios.span!} /></div> : null}
              {fresh ? <div className="v9ask"><button type="button" className="yes" onClick={() => answer(c.id, true)}>Use</button><button type="button" onClick={() => answer(c.id, false)}>Keep mine</button></div> : null}
              {editing && c && (on || off) ? <div className="v9was"><span className="soft">{on ? 'In your plan' : 'Kept as it was'}</span><button type="button" className="undo" onClick={() => undo(c.id)}><Icon name="undo-2" size={18} />Undo</button></div> : null}
              {!editing && c && isOpen ? <Choices label={`${r.name} setting`} value={on ? 'new' : 'old'} onPick={(p) => (p === 'new' ? answer(c.id, true) : (act({ type: 'stop', id: c.id }), setNo([...no, c.id])))} options={[{ id: 'old', text: c.before }, { id: 'new', text: c.short }]} /> : null}
            </div>);
        })}</section>)}
        {s.built ? <section className="v9about"><button type="button" className="v9sum" aria-expanded={about} onClick={() => setAbout(!about)}><b>What Form measured</b><span className="soft">{s.built.when}</span><Icon name={about ? 'chevron-up' : 'chevron-down'} size={18} /></button>
          {about ? <div className="in">{(['legs', 'arm', 'span', 'frame'] as const).map((id) => <Ratio key={id} id={id} built={s.built!} numbers onType={() => go('tape')} />)}<Cant /><div className="spread"><Link className="left" onClick={() => go('shoot')}>Measure again</Link><Link onClick={() => go('tape')}>Type lengths</Link></div><Forget using={s.using.length} gone={false} kept={s.keepPhotos} onDelete={(settings) => { act({ type: 'delete', settings }); setAbout(false); go('plan'); }} onUndo={() => undefined} /></div> : null}
          <Sample /></section> : null}
      </div>
      <Tabs on="plan" onHome={() => go(s.built ? 'later' : 'plan')} />
    </div>
  );
}

const CSS = `
.bbs .v9pad{padding-top:10px;gap:14px}.bbs .v9plan{padding-top:max(36px,env(safe-area-inset-top))}
.bbs .v9top{display:flex;flex-direction:column;gap:12px;padding:18px;border-radius:24px;background:var(--panel)}.bbs .v9how{display:flex;flex-direction:column;gap:10px}
.bbs .v9day{display:flex;flex-direction:column;gap:2px}.bbs .v9day h2{font-family:AtkinsonNext600,sans-serif;padding-top:6px}
.bbs .v9row{margin:0 -12px;padding:4px 12px;border-radius:20px;transition:background .25s}.bbs .v9row.fresh{background:var(--tint);margin-bottom:6px}
.bbs .v9line{display:block;width:100%;min-height:58px;padding:6px 0}.bbs .v9line:disabled{cursor:default}.bbs .v9name{display:flex;justify-content:space-between;gap:12px;align-items:baseline}.bbs .v9set{display:block}.bbs .v9set s{color:var(--soft)}.bbs .v9set strong{color:var(--accent)}.bbs .v9set em{font-style:normal;color:var(--soft)}.bbs .v9set em:before{content:' · '}
.bbs .v9open{display:flex;flex-direction:column;gap:10px;padding:4px 0 12px}.bbs .v9two{display:flex;gap:8px}.bbs .v9fig{flex:1;height:190px;border-radius:18px;background:var(--panel)}.bbs .v9fig span{position:absolute;left:10px;top:8px;padding:2px 12px;border-radius:14px;background:#fffffff0;font-size:calc(16px*var(--fs))}
.bbs .v9ask{display:flex;gap:8px;padding:2px 0 10px}.bbs .v9ask button{min-height:46px;padding:8px 22px;border-radius:18px;background:var(--panel);font-family:AtkinsonNext700,sans-serif}.bbs .v9ask .yes{background:var(--accent);color:var(--on)}
.bbs .v9was{display:flex;align-items:center;justify-content:space-between}.bbs .v9row .choices{padding-bottom:12px}
.bbs .v9sum{display:flex;align-items:center;gap:10px;width:100%;min-height:52px}.bbs .v9sum b{flex:1}
`;
