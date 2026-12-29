// 8. You place the points. Form puts its dots on the photo and the person corrects them, like dragging the corners of a
// scanned page. Every number moves with the dots, and a dot nobody can be sure of is switched off instead of guessed.
// Pattern: a document scanner's draggable corners. The machine's guess is visible, so it can be fixed.
import { useEffect, useMemo, useReducer, useRef, useState, type PointerEvent } from 'react';
import { CHANGE, clipOf, num, offered, RATIO, reduce, SAMPLE, start, verdict, WORDS, type Action, type Built, type Range, type RatioId, type State } from './data';
import { Btn, Changed, Icon, Link, Person, Round, Sample, Tabs, Top, useFlow } from './kit';
import { Cant, Forget, Pair, Pose, Shoot, Tape } from './parts';
import { FRONT, studio, type Joint } from './person';

const STATES = ['progress', 'shoot', 'cut', 'points', 'result', 'tape', 'later'] as const;
type XY = readonly [number, number];
type Points = Partial<Record<Joint, XY>>;
const DOTS: readonly { id: Joint; name: string }[] = [
  { id: 'rshoulder', name: 'Shoulder' }, { id: 'shoulder', name: 'Other shoulder' }, { id: 'relbow', name: 'Elbow' }, { id: 'elbow', name: 'Other elbow' }, { id: 'rwrist', name: 'Wrist' }, { id: 'wrist', name: 'Other wrist' },
  { id: 'rhip', name: 'Hip' }, { id: 'hip', name: 'Other hip' }, { id: 'rankle', name: 'Ankle' }, { id: 'ankle', name: 'Other ankle' },
];
const LINES: readonly (readonly [Joint, Joint])[] = [['rwrist', 'relbow'], ['relbow', 'rshoulder'], ['rshoulder', 'shoulder'], ['shoulder', 'elbow'], ['elbow', 'wrist'], ['rshoulder', 'rhip'], ['shoulder', 'hip'], ['rhip', 'rankle'], ['hip', 'ankle']];
const NEEDS: Record<RatioId, readonly Joint[]> = { legs: ['rshoulder', 'shoulder', 'rhip', 'hip', 'rankle', 'ankle'], arm: ['rshoulder', 'shoulder', 'relbow', 'elbow', 'rwrist', 'wrist'], span: ['rwrist', 'wrist'], frame: ['rshoulder', 'shoulder', 'rhip', 'hip'] };
const far = (p: Points, a: Joint, b: Joint) => Math.hypot(p[a]![0] - p[b]![0], p[a]![1] - p[b]![1]);
const RAW: Record<RatioId, (p: Points) => number> = {
  legs: (p) => (far(p, 'rshoulder', 'rhip') + far(p, 'shoulder', 'hip')) / (far(p, 'rhip', 'rankle') + far(p, 'hip', 'ankle')),
  arm: (p) => (far(p, 'rshoulder', 'relbow') + far(p, 'shoulder', 'elbow')) / (far(p, 'relbow', 'rwrist') + far(p, 'elbow', 'wrist')),
  span: (p) => far(p, 'rwrist', 'wrist'), frame: (p) => far(p, 'rshoulder', 'shoulder') / far(p, 'rhip', 'hip'),
};
/** One hip is hidden by a loose shirt in the sample, so its dot starts as a guess the person can fix or switch off. */
const GUESS: Joint = 'hip';
const FROM: Record<RatioId, Range> = { legs: SAMPLE.both.ratios.legs, arm: SAMPLE.both.ratios.arm, span: SAMPLE.both.ratios.span, frame: SAMPLE.again.ratios.frame };
/** The sample's ranges, moved by exactly as much as the dots were. */
function read(first: Points, now: Points, off: readonly Joint[], sure: boolean): Built['ratios'] {
  const one = (id: RatioId): Range | null => {
    if (NEEDS[id].some((j) => off.includes(j))) { if (id !== 'legs') return null; const [lo, hi] = FROM.legs; return [lo - 0.02, hi + 0.04]; }
    const k = RAW[id](now) / RAW[id](first), wide = !sure && NEEDS[id].includes(GUESS) ? 0.02 : 0, [lo, hi] = FROM[id];
    return [Math.round((lo * k - wide) * 100) / 100, Math.round((hi * k + wide) * 100) / 100];
  };
  return { legs: one('legs'), arm: one('arm'), span: one('span'), frame: one('frame') };
}

export function V8() {
  const { at, go, back, opened } = useFlow(8, 'progress', STATES), has = opened === 'result' || opened === 'later';
  const [s, act] = useReducer(reduce, start(has ? SAMPLE.both : null, opened === 'later' ? ['squat', 'legpress'] : [])), [keep, setKeep] = useState(false);
  if (at === 'shoot' || at === 'cut') return <Shoot look="checks" first={opened === 'cut' ? 'cut' : 'place'} onClose={back} onType={() => go('tape')} onDone={(_, k) => { setKeep(k); go('points'); }} />;
  if (at === 'points') return <div className="view"><style>{CSS}</style><Place onBack={back} onDone={(ratios) => { act({ type: 'measure', built: { source: 'photos', when: '29 December', ratios }, keepPhotos: keep }); go('result'); }} /></div>;
  if (at === 'tape') return <><Top onBack={back}>Lengths by tape</Top><div className="scroll v8pad"><Tape onDone={(built) => { act({ type: 'measure', built }); go('result'); }} /></div></>;
  if (at === 'result') return <div className="view"><style>{CSS}</style><Result s={s} act={act} go={go} /></div>;
  const using = s.using.length;
  return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v8pad v8home">
        <div className="spread"><h1 className="h1">Progress</h1><p className="soft">{at === 'later' ? '29 June' : '29 December'}</p></div>
        <section className="v8week"><div><b className="num">3</b><span className="soft small">workouts this week</span></div><div><b className="num">42</b><span className="soft small">sets</span></div><div><b className="num">4</b><span className="soft small">exercises</span></div></section>
        <section className="v8card">
          <h2 className="h2">Proportions</h2>
          {s.built ? <><div className="v8quick">{(['legs', 'arm', 'span', 'frame'] as const).map((id) => <div key={id}><span className="soft small">{RATIO[id].name}</span><b className="num">{s.built!.ratios[id] ? num(s.built!.ratios[id]!) : 'Can’t tell'}</b></div>)}</div>
            <p className="soft">Measured {s.built.when}. {using ? `${using} ${using === 1 ? 'setting comes' : 'settings come'} from it.` : 'No settings use it yet.'}</p><Btn onClick={() => go('result')}>See what it changes</Btn><Link onClick={() => go('shoot')}>Measure again</Link></>
            : <><Pose className="clip v8pic" lift="front" label="The 3D person, facing you with arms out" yaw={0} zoom={0.95} room="steel" /><p>Torso, legs and arms differ from person to person, and stance, grip and seat height should follow. Two photos give a rough range for each.</p><Btn onClick={() => go('shoot')}>Measure from two photos</Btn><Link onClick={() => go('tape')}>I have a tape measure</Link></>}
          {s.before ? <Forget using={0} gone onDelete={() => undefined} onUndo={() => act({ type: 'undo-delete' })} /> : null}
        </section>
      </div>
      <Tabs on="progress" onHome={() => go('progress')} />
    </div>
  );

}

/** The four ranges, each opening to what it would change. */
function Result({ s, act, go }: { s: State; act: (a: Action) => void; go: (to: 'progress' | 'later' | 'tape') => void }) {
  const [open, setOpen] = useState<RatioId | null>('legs'), b = s.built, ids = offered(b);
  if (!b) return <><Top onBack={() => go('progress')} back="Close" /><div className="scroll v8pad"><h1 className="h1">Nothing measured</h1><Forget using={0} gone={!!s.before} onDelete={() => undefined} onUndo={() => act({ type: 'undo-delete' })} /><Btn onClick={() => go('progress')}>Done</Btn></div></>;
  return (
    <><Top onBack={() => go('later')} back="Close">Proportions</Top>
      <div className="scroll v8pad">
        <div className="v8rows">{(['legs', 'arm', 'span', 'frame'] as const).map((id) => { const r = b.ratios[id], mine = ids.filter((c) => CHANGE[c].from === id), isOpen = open === id; return (
          <section key={id} className={isOpen ? 'open' : ''}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : id)}><span>{RATIO[id].name}<em className="soft small">{r ? (mine.length ? `${mine.length} to try` : verdict(b, id) === 'unknown' ? 'Too wide to suggest from' : 'Nothing to change') : 'Points hidden'}</em></span><b className="num">{r ? num(r) : 'Can’t tell'}</b></button>
            {isOpen ? <div className="in v8open">{r ? <Pair id={id} range={r} /> : <p className="soft">That’s a fine answer. Nothing waits for it.</p>}
              {mine.map((c) => { const on = s.using.includes(c), ch = CHANGE[c]; return <div key={c} className="v8try"><p><b>{ch.exercise}</b> {ch.after}<span className="soft small">{on ? `Was: ${ch.before.toLowerCase()}` : ch.feel}</span></p><button type="button" className={on ? 'undo' : 'use'} onClick={() => act({ type: on ? 'stop' : 'use', id: c })}>{on ? <><Icon name="undo-2" size={18} />Undo</> : 'Try it'}</button></div>; })}</div> : null}
          </section>); })}</div>
        <p className="soft small">{WORDS.starting} {b.source === 'photos' ? (s.keepPhotos ? 'Both photos are on this phone.' : 'Both photos are deleted.') : ''}</p>
        <div className="spread"><Cant /><Sample /></div>
        {b.source === 'photos' ? <Link className="left" onClick={() => go('tape')}>Use a tape for a tighter range</Link> : null}
        <Forget using={s.using.length} gone={false} kept={s.keepPhotos} onDelete={(settings) => { act({ type: 'delete', settings }); go('progress'); }} onUndo={() => undefined} />
        <div className="grow" /><Btn onClick={() => go('later')}>Done</Btn>
      </div></>
  );
}

/** The photo with its dots. Drag or nudge one, or leave it out when nobody can tell. */
function Place({ onBack, onDone }: { onBack: () => void; onDone: (r: Built['ratios']) => void }) {
  const box = useRef<HTMLDivElement | null>(null), clip = useMemo(() => clipOf('front'), []), [first, setFirst] = useState<Points | null>(null), [now, setNow] = useState<Points>({}), [off, setOff] = useState<readonly Joint[]>([]), [on, setOn] = useState<Joint>(GUESS), [moved, setMoved] = useState<{ id: Joint; from: XY } | null>(null), drag = useRef<{ id: Joint; from: XY; x: number; y: number } | null>(null), [sure, setSure] = useState(false);
  useEffect(() => { let gone = false; void studio().then((st) => { const el = box.current; if (gone || !el) return; const p = st.points({ clip, at: 0, room: 'gym', framing: FRONT }, el.clientWidth, el.clientHeight) as Points; setFirst(p); const low = far(p, 'shoulder', GUESS) * 0.09; setNow({ ...p, [GUESS]: [p[GUESS]![0] + low / 4, p[GUESS]![1] + low] }); }, () => undefined); return () => { gone = true; }; }, [clip]);
  /** Close to the joint counts as on it: a fingertip is wider than the difference. */
  const settle = (id: Joint, p: XY): XY => (id === GUESS && first && Math.hypot(p[0] - first[id]![0], p[1] - first[id]![1]) < 9 ? first[id]! : p);
  const start = (id: Joint) => (e: PointerEvent) => { setOn(id); drag.current = { id, from: now[id]!, x: e.clientX, y: e.clientY }; box.current?.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { const d = drag.current; if (!d) return; setNow((n) => ({ ...n, [d.id]: [d.from[0] + e.clientX - d.x, d.from[1] + e.clientY - d.y] })); };
  const end = () => { const d = drag.current; drag.current = null; if (!d) return; const p = now[d.id]!; if (Math.hypot(p[0] - d.from[0], p[1] - d.from[1]) > 3) { setMoved({ id: d.id, from: d.from }); setNow((n) => ({ ...n, [d.id]: settle(d.id, p) })); if (d.id === GUESS) setSure(true); } };
  const nudge = (x: number, y: number) => { setMoved({ id: on, from: now[on]! }); if (on === GUESS) setSure(true); setNow({ ...now, [on]: [now[on]![0] + x, now[on]![1] + y] }); };
  const ratios = first ? read(first, now, off, sure) : null, dark = off.includes(on), name = DOTS.find((d) => d.id === on)!.name;
  return (
    <>
      <div className="v8photo" ref={box} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <Person className="v8fill" label="Your front photo, with a dot on each joint" clip={clip} at={0} room="gym" framing={FRONT} />
        {first ? <><svg aria-hidden="true">{LINES.map(([a, b]) => (off.includes(a) || off.includes(b) ? null : <line key={a + b} x1={now[a]![0]} y1={now[a]![1]} x2={now[b]![0]} y2={now[b]![1]} />))}</svg>
          {DOTS.map((d) => <button type="button" key={d.id} aria-label={`${d.name}${off.includes(d.id) ? ', can’t tell' : ''}`} aria-pressed={on === d.id} className={`v8dot ${off.includes(d.id) ? 'off' : ''} ${d.id === GUESS && !sure ? 'guess' : ''}`} style={{ left: now[d.id]![0], top: now[d.id]![1] }} onPointerDown={start(d.id)} onClick={() => setOn(d.id)}><i /></button>)}</> : null}
        <Round className="on x" icon="x" label="Close" onClick={onBack} />
      </div>
      <div className="scroll v8side">
        <div className="spread"><h1 className="h2">{on === GUESS && !sure && !dark ? 'This hip is a guess' : dark ? 'Left out' : name}</h1><div className="v8nudge">{([['up', 0, -4, 'chevron-up'], ['down', 0, 4, 'chevron-down'], ['left', -4, 0, 'chevron-left'], ['right', 4, 0, 'chevron-right']] as const).map(([n, x, y, icon]) => <button type="button" key={n} aria-label={`Move ${n}`} disabled={dark} onClick={() => nudge(x, y)}><Icon name={icon} size={20} /></button>)}</div></div>
        {moved && !dark && (on !== GUESS || sure) ? null : <p className="soft">{dark ? 'What needs it gets a wider range, or none.' : on === GUESS && !sure ? 'A loose shirt covers it. Drag the dot to where your leg folds, or leave it out.' : 'Drag any dot that looks wrong.'}</p>}
        {ratios ? <div className="v8live">{(['legs', 'arm', 'span', 'frame'] as const).map((id) => <div key={id} className={NEEDS[id].includes(on) ? 'hot' : ''}><span className="soft small">{RATIO[id].name}</span><b className="num">{ratios[id] ? num(ratios[id]!) : 'Can’t tell'}</b></div>)}</div> : null}
        {moved ? <Changed onUndo={() => { setNow({ ...now, [moved.id]: moved.from }); if (moved.id === GUESS) setSure(false); setMoved(null); }}>{DOTS.find((d) => d.id === moved.id)!.name} moved</Changed> : null}
        <Link className="left" onClick={() => setOff(dark ? off.filter((x) => x !== on) : [...off, on])}>{dark ? 'Use this point again' : 'Can’t tell, leave this point out'}</Link>
        <div className="grow" /><Btn disabled={!ratios} onClick={() => ratios && onDone(ratios)}>The points look right</Btn>
      </div>
    </>
  );
}

const CSS = `
.bbs .v8pad{padding-top:10px;gap:14px}.bbs .v8home{padding-top:max(36px,env(safe-area-inset-top))}
.bbs .v8week{display:flex;gap:26px}.bbs .v8week b,.bbs .v8week span{display:block}.bbs .v8week b{font-size:28px;line-height:1.2}
.bbs .v8card{display:flex;flex-direction:column;gap:12px;padding:20px;border-radius:24px;background:var(--panel)}.bbs .v8pic{height:clamp(150px,30vh,290px)}
.bbs .v8quick,.bbs .v8live{display:grid;grid-template-columns:1fr 1fr;gap:10px 16px}.bbs .v8quick span,.bbs .v8live span{display:block}.bbs .v8quick b,.bbs .v8live b{font-size:calc(19px*var(--fs))}.bbs .v8live>div{padding:7px 12px;border-radius:14px}.bbs .v8live .hot{background:var(--tint)}
.bbs .v8photo{position:relative;flex:0 0 50%;touch-action:none;overflow:hidden;border-radius:0 0 24px 24px}.bbs .v8fill{position:absolute;inset:0}.bbs .v8photo svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.bbs .v8photo .x svg{position:static;width:22px;height:22px}.bbs .v8photo line{stroke:#fff;stroke-width:2.5;opacity:.85}
.bbs .v8dot{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;display:grid;place-items:center;touch-action:none;cursor:grab}.bbs .v8dot i{width:16px;height:16px;border-radius:8px;background:var(--accent);border:2.5px solid #fff}.bbs .v8dot[aria-pressed=true] i{width:24px;height:24px;border-radius:12px}.bbs .v8dot.guess i{background:#fff;border-color:var(--note);border-style:dashed}.bbs .v8dot.off i{background:none;border-color:var(--soft);opacity:.7}
.bbs .v8side{padding-top:12px;gap:8px}.bbs .v8side .spread{flex-wrap:nowrap}.bbs .v8nudge{display:flex;gap:2px;border-radius:23px;background:var(--quiet)}.bbs .v8nudge button{width:44px;height:46px;display:grid;place-items:center}.bbs .v8nudge button:disabled{opacity:.3}
.bbs .v8rows{display:flex;flex-direction:column;gap:6px}.bbs .v8rows section{padding:4px 16px;border-radius:20px}.bbs .v8rows section.open{background:var(--panel)}.bbs .v8rows section>button{display:flex;align-items:center;gap:12px;width:100%;min-height:62px}.bbs .v8rows section>button>span{flex:1}.bbs .v8rows em{display:block;font-style:normal}.bbs .v8rows section>button b{font-size:calc(20px*var(--fs))}
.bbs .v8open{display:flex;flex-direction:column;gap:12px;padding:6px 0 14px}.bbs .v8try{display:flex;align-items:center;gap:10px}.bbs .v8try p{flex:1}.bbs .v8try p b,.bbs .v8try p span{display:block}.bbs .v8try .use{min-height:46px;padding:8px 18px;border-radius:18px;background:var(--quiet);color:var(--accent);font-family:AtkinsonNext700,sans-serif}
@media (max-height:720px){.bbs .v8photo{flex-basis:39%}.bbs .v8live>div{padding:3px 10px}}
`;
