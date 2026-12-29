// 6. A page with blanks. The app keeps one page of plain sentences about how someone is built, with gaps. Gaps can be filled
// by photos, by tape, or left alone for good. Each filled sentence says what it would change, and can be crossed out.
// Pattern: a form letter with blanks. The person holds the pen, and an empty blank is not an error.
import { useReducer, useState, type ReactNode } from 'react';
import { CHANGE, inWords, offered, reduce, SAMPLE, start, verdict, WORDS, type Built, type ChangeId, type Range, type RatioId } from './data';
import { Btn, Changed, Icon, Link, Sample, Tabs, Top, useFlow } from './kit';
import { Forget, Pair, Shoot, Tape } from './parts';

const STATES = ['coach', 'page', 'fill', 'shoot', 'cut', 'filled', 'again', 'later'] as const;
const pct = (r: Range) => { const lo = Math.round(r[0] * 100), hi = Math.round(r[1] * 100); return lo === hi ? `${lo}%` : `${lo} to ${hi}%`; };
const LINES: readonly { id: RatioId; before: string; after: string; blank: string; then: readonly ChangeId[]; none: string }[] = [
  { id: 'legs', before: 'My torso is about', after: 'as long as my legs', blank: 'how long', then: ['squat', 'legpress'], none: 'Your stance suits you as it is.' },
  { id: 'arm', before: 'My upper arm is about', after: 'as long as my forearm', blank: 'how long', then: ['press', 'bench'], none: 'Your grip suits you as it is.' },
  { id: 'span', before: 'My arms reach', after: 'of my height', blank: 'how far', then: [], none: 'The floor is a good place to start a deadlift. Nothing to change.' },
  { id: 'frame', before: 'My shoulders are', after: 'as wide as my hips', blank: 'how wide', then: [], none: 'Nothing to change.' },
];

export function V6() {
  const { at, go, back, opened } = useFlow(6, 'coach', STATES), full = ['filled', 'again', 'later'].includes(opened);
  const [s, act] = useReducer(reduce, start(full ? (opened === 'later' ? SAMPLE.again : SAMPLE.both) : null, opened === 'later' ? ['squat', 'press'] : [])), [out, setOut] = useState<readonly RatioId[]>([]), [open, setOpen] = useState<RatioId | null>(opened === 'fill' ? 'legs' : null);
  const [told, setTold] = useState(false);
  const measured = (built: Built, keepPhotos = false) => { act({ type: 'measure', built, keepPhotos }); setOut([]); setOpen(null); go(s.built || opened === 'later' ? 'later' : 'filled'); };
  const typed = (id: RatioId, built: Built) => { const old = s.built; act({ type: 'measure', built: { source: old?.source ?? 'tape', when: '29 December', ratios: { ...(old?.ratios ?? { legs: null, arm: null, span: null, frame: null }), [id]: built.ratios[id] } }, keepPhotos: s.keepPhotos }); setOut(out.filter((x) => x !== id)); setOpen(null); };
  if (at === 'shoot' || at === 'cut') return <Shoot look="card" first={opened === 'cut' ? 'cut' : 'place'} onClose={back} onType={() => { setOpen('legs'); go('page'); }} onDone={(b, k) => measured(s.built ? SAMPLE.again : b, k)} />;
  if (at === 'coach') return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v6coach">
        <h1 className="h1">Coach</h1>
        <p className="v6you">Why do squats feel so awkward for me? Other people make them look easy.</p>
        <p className="lead">Often it’s how you’re built. A long leg and a short torso fold differently from the other way round, so the same stance can’t suit everyone.</p>
        <p className="lead">There’s a page for that. You fill in as much as you like, and it says what would change.</p>
        <Btn onClick={() => go('page')}>Open my page</Btn>
        {told ? <p className="in">Your squat stance, your grip overhead, the leg press seat, and whether a bar or two dumbbells suit you on the bench. Only what you say yes to.</p> : <Link onClick={() => setTold(true)}>What would it change?</Link>}
        <div className="grow" />
        <label className="v6write"><span className="soft small">Ask something else</span><input type="text" placeholder="Type to Coach" /></label>
      </div>
      <Tabs on="coach" onHome={() => go('coach')} />
    </div>
  );
  const filled = !!s.built, later = at === 'later', b = s.built, can = offered(b);
  const line = (l: (typeof LINES)[number]): ReactNode => {
    const r = b?.ratios[l.id] ?? null, crossed = out.includes(l.id), isOpen = open === l.id, canType = l.id !== 'frame';
    const suits = l.then.length > 0 && l.then.every((id) => can.includes(id));
    return (
      <section key={l.id} className={`v6line ${crossed ? 'out' : ''}`}>
        <p className="v6say"><span>{l.before} </span><button type="button" aria-expanded={isOpen} className={r && !crossed ? 'val' : 'gap'} onClick={() => setOpen(isOpen ? null : l.id)}>{r && !crossed ? pct(r) : filled && !crossed && !r ? 'can’t tell' : l.blank}</button><span> {l.after}.</span></p>
        {isOpen ? <div className="v6open in">
          {r && !crossed ? <><Pair id={l.id} range={r} /><p className="soft">{inWords(l.id, r)}</p><Link className="left" onClick={() => { setOut([...out, l.id]); setOpen(null); l.then.forEach((c) => act({ type: 'stop', id: c })); }}>That’s not right, cross it out</Link></>
            : canType ? <Tape only={[l.id]} action="Fill in the blank" onDone={(x) => typed(l.id, x)} />
            : <p className="soft">{filled ? 'Loose clothes hid these points, and that’s fine. Nothing waits for it.' : 'Only a front photo can say this. Nothing important waits for it.'}</p>}
        </div> : null}
        {crossed ? <Changed onUndo={() => setOut(out.filter((x) => x !== l.id))}>Crossed out</Changed> : r ? (suits ? l.then.map((id) => <So key={id} id={id} on={s.using.includes(id)} onUse={() => act({ type: 'use', id })} onStop={() => act({ type: 'stop', id })} />) : <p className="v6none soft">{verdict(b, l.id) === 'unknown' ? 'Too wide a range to suggest anything.' : l.none}</p>) : null}
      </section>
    );
  };
  return (
    <div className="view"><style>{CSS}</style><Top onBack={() => go('coach')} right={<span className="roundgap" />} />
      <div className="scroll v6page">
        <h1 className="h1">How I’m built</h1>
        {later ? <p className="soft">Looked at again on 29 June. Much the same as December, so nothing new to change.</p> : filled ? <p className="soft">As far as {b!.source === 'tape' ? 'your tape' : 'two photos'} can tell. Tap anything underlined.</p> : <p className="soft">Fill in what you like. Blanks can stay blank.</p>}
        {LINES.map(line)}
        <p className="v6cant soft">{WORDS.cant} {WORDS.never}</p>
        {!filled ? <><Btn onClick={() => go('shoot')}>Fill it in with two photos</Btn><p className="soft small mid">Or tap a blank to type it from a tape measure.</p></>
          : <Link className="left" onClick={() => go('shoot')}>Look again with new photos</Link>}
        {filled || s.before ? <Forget using={s.using.length} gone={!!s.before} kept={s.keepPhotos} onDelete={(settings) => { act({ type: 'delete', settings }); setOut([]); setOpen(null); }} onUndo={() => act({ type: 'undo-delete' })} /> : null}
        {filled ? <Sample /> : null}
      </div>
    </div>
  );
}
/** What a sentence leads to, in the margin of the sentence itself. */
function So({ id, on, onUse, onStop }: { id: ChangeId; on: boolean; onUse: () => void; onStop: () => void }) {
  const c = CHANGE[id];
  return <div className={`v6so ${on ? 'on' : ''}`}><p><b>{c.exercise}:</b> {c.after.charAt(0).toLowerCase() + c.after.slice(1)}{on ? '' : '?'}</p><button type="button" onClick={on ? onStop : onUse}>{on ? <><Icon name="undo-2" size={18} />Undo</> : 'Use it'}</button></div>;
}

const CSS = `
.bbs .v6coach{padding-top:max(38px,env(safe-area-inset-top));gap:16px}.bbs .v6you{align-self:flex-end;max-width:86%;padding:14px 20px;border-radius:24px 24px 6px 24px;background:var(--quiet)}.bbs .v6write{display:flex;flex-direction:column;gap:4px}
.bbs .v6page{gap:22px;padding-top:4px}.bbs .v6page>.h1+p{margin-top:-14px}
.bbs .v6say{font:500 calc(23px*var(--fs))/1.5 Newsreader,serif}.bbs .v6say button{display:inline-block;min-height:44px;padding:5px 4px 0;vertical-align:baseline;border-bottom:2px solid var(--accent);color:var(--accent);font:inherit;line-height:1.2}.bbs .v6say .gap{padding:5px 18px 0;color:var(--soft);border-bottom:2px dashed var(--soft)}
.bbs .v6line.out .v6say{color:var(--soft)}.bbs .v6open{display:flex;flex-direction:column;gap:10px;margin-top:10px;padding:18px;border-radius:var(--r);background:var(--panel)}
.bbs .v6line .changed{margin-top:8px}.bbs .v6none{margin-top:2px}
.bbs .v6so{display:flex;align-items:center;gap:10px;min-height:52px;margin-top:4px}.bbs .v6so p{flex:1}.bbs .v6so button{display:inline-flex;align-items:center;gap:6px;min-height:46px;padding:6px 18px;border-radius:23px;background:var(--quiet);font-family:AtkinsonNext700,sans-serif}
.bbs .v6so.on{padding:0 6px 0 16px;border-radius:26px;background:var(--tint)}.bbs .v6so.on button{background:none;color:var(--accent);padding:6px 12px}
`;
