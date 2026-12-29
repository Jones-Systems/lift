// Parts every version shares on the web: the frame, the site's top row, charts, one piece of a page, Undo, and the other
// tabs. Web only (see index.web.tsx).
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type Dispatch, type KeyboardEvent, type PointerEvent, type ReactNode, type SetStateAction } from 'react';
import {
  COMING, NEXT, PIECE_NAMES, R, TAB_NAMES, VERSION_TITLES, WEEKS, WHERE_SAYS, ask, fmt, plotOf, reportOf, sessionsOf, tell, trail,
  type Change, type PieceId, type Plot, type Report, type TabId, type Trail, type Where,
} from './shared';
import { BASE_CSS } from './style';
import { gaps, leading, sizes, texts } from './tokens';

export type Skin = 'std' | 'ref' | 'cli';
type Frame = Readonly<{ wide: boolean }>;
const FrameContext = createContext<Frame>({ wide: true });
/** When several charts cover the same weeks, pointing at a week in one reads it out in all of them. */
export const SameWeeks = createContext<null | { count: number; at: number | null; set: Dispatch<SetStateAction<number | null>> }>(null);
export const useWide = () => useContext(FrameContext).wide;
export const css = (vars: Record<string, string | number>) => vars as CSSProperties;

/** Wide means room for two columns at the reader's own text size, not only a wide window. */
const roomy = () => window.innerWidth / (parseFloat(getComputedStyle(document.documentElement).fontSize) / 16) >= 960;
export function useRoomy() {
  const [wide, setWide] = useState(roomy);
  useEffect(() => { const on = () => setWide(roomy()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return wide;
}
export function Frame({ v, skin, sheet, children }: { v: number; skin: Skin; sheet: string; children: ReactNode }) {
  const wide = useRoomy();
  const frame = useMemo(() => ({ wide }), [wide]);
  return (
    <FrameContext.Provider value={frame}>
      <style>{BASE_CSS + sheet}</style>
      <main className={`cwb ${skin} v${v} ${wide ? 'wide' : 'slim'}`} data-testid={`cwb-v${v}`}>{children}</main>
    </FrameContext.Provider>
  );
}
/** Tells the page around this one which version shows. It runs after the gallery's own message, so this title stands. */
export function useAnnounce(v: number, screen: string) {
  useEffect(() => {
    const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: VERSION_TITLES[v - 1] }, '*'), 0);
    return () => clearTimeout(id);
  }, [v, screen]);
}

/* ---------------- state ---------------- */

export function useTrail<T>(initial: T, seed: Trail<T>['past'] = []) {
  const [state, dispatch] = useReducer(trail<T>, { now: initial, past: seed, flash: null });
  const change = useCallback((next: T, at: string, say: string) => dispatch({ type: 'do', next, change: { at, say } }), []);
  const undo = useCallback(() => dispatch({ type: 'undo' }), []);
  const undoTo = useCallback((index: number) => dispatch({ type: 'undo-to', index }), []);
  const quiet = useCallback(() => dispatch({ type: 'quiet' }), []);
  return { now: state.now, past: state.past, flash: state.flash, change, undo, undoTo, quiet };
}
export type Changes = { flash: (Change & { undone?: boolean }) | null; undo: () => void };
/** The note beside whatever just changed. It stays until the next change, so nobody has to hurry. */
export function Undo({ at, of }: { at: string; of: Changes }) {
  if (of.flash?.at !== at) return null;
  return (
    <span className="undo" role="status">
      {of.flash.say}{of.flash.undone ? <span style={{ width: sizes.s10 }} /> : <button type="button" onClick={of.undo}>Undo</button>}
    </span>
  );
}
/** Undoing an addition removes the very thing the note would sit beside. The note shows here instead. */
export function UndoGone({ here, of }: { here: readonly string[]; of: Changes }) {
  const at = of.flash?.undone ? of.flash.at : null;
  return at && /^(r:|next$|week$|coach$|b\d)/.test(at) && !here.includes(at) ? <Undo at={at} of={of} /> : null;
}
export function useEscape(on: boolean, close: () => void) {
  const latest = useRef(close); latest.current = close;
  useEffect(() => {
    if (!on) return undefined;
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') latest.current(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [on]);
}
/** Moves reading and keyboard focus to something that has just opened. */
export function useArrive<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } ref.current?.focus({ preventScroll: true }); }, [key]);
  return ref;
}

/* ---------------- icons ---------------- */

const PATHS = {
  up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', toLeft: 'M19 12H5M11 6l-6 6 6 6', toRight: 'M5 12h14M13 6l6 6-6 6', close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', wide: 'M8 7l-5 5 5 5M16 7l5 5-5 5M3 12h18', narrow: 'M3 7l5 5-5 5M21 7l-5 5 5 5M8 12H3M21 12h-5',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', print: 'M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z', open: 'M9 6l6 6-6 6',
} as const;
export type IconName = keyof typeof PATHS;
export const Icon = ({ name }: { name: IconName }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'grip' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ width: sizes.s20, height: sizes.s20, flex: 'none' }}><path d={PATHS[name]} /></svg>
);
export function IconButton({ name, label, onClick, disabled }: { name: IconName; label: string; onClick: () => void; disabled?: boolean }) {
  return <button type="button" className="iconb" aria-label={label} title={label} onClick={onClick} disabled={disabled}><Icon name={name} /></button>;
}
export function Btn({ kind = '', on, children, ...rest }: { kind?: string; on?: boolean; children: ReactNode; onClick?: () => void; disabled?: boolean; type?: 'button' | 'submit'; title?: string; 'aria-label'?: string; 'aria-expanded'?: boolean }) {
  return <button type="button" className={`btn ${kind} ${on ? 'on' : ''}`} {...(on === undefined ? {} : { 'aria-pressed': on })} {...rest}>{children}</button>;
}

/* ---------------- charts ---------------- */

/** One reading at a time, by mouse, finger or arrow keys. */
function useReading(count: number) {
  const [own, setOwn] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), same = useContext(SameWeeks), shared = same?.count === count ? same : null;
  const at = shared ? shared.at : own, setAt = shared ? shared.set : setOwn;
  const point = (e: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect(); if (!rect || !rect.width) return;
    setAt(Math.max(0, Math.min(count - 1, Math.floor(((e.clientX - rect.left) / rect.width) * count))));
  };
  const props = {
    ref: box, tabIndex: 0, onPointerMove: point, onPointerDown: point, onPointerLeave: () => setAt(null), onBlur: () => setAt(null),
    onKeyDown: (e: KeyboardEvent) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!step) return;
      e.preventDefault(); setAt((was) => Math.max(0, Math.min(count - 1, (was === null ? (step > 0 ? -1 : count) : was) + step)));
    },
  };
  return { at: at !== null && at < count ? at : null, props };
}
const Axis = ({ labels }: { labels: readonly string[] }) => {
  const mid = labels[Math.floor(labels.length / 2)];
  return <div className="axis" aria-hidden="true"><span>{labels[0]}</span>{labels.length > 5 ? <span>{mid}</span> : null}<span>{labels[labels.length - 1]}</span></div>;
};
const LINE_COLORS = ['var(--go)', 'var(--soft)'];
export function Chart({ report, tall, plain, name }: { report: Report; tall?: string; plain?: boolean; name?: string }) {
  const plot = useMemo(() => plotOf(report), [report.what, report.focus, report.span]); // eslint-disable-line react-hooks/exhaustive-deps
  const said = tell(report), style = tall ? css({ '--tall': tall }) : undefined, label = `${name ?? said.title}. ${said.say}`;
  if (plot.form === 'rows') {
    const top = Math.max(...plot.items.map((item) => item.value));
    return (
      <div className="rows" role="img" aria-label={label}>
        {plot.items.map((item) => [<span key={item.name}>{item.name}</span>, <span key={`${item.name}-v`} className={`fill ${item.value === top ? 'first' : ''}`} style={css({ '--v': item.value / top })}>{item.value}</span>])}
      </div>
    );
  }
  return <Reading plot={plot} label={label} style={style} plain={plain} />;
}
function Reading({ plot, label, style, plain }: { plot: Exclude<Plot, { form: 'rows' }>; label: string; style?: CSSProperties; plain?: boolean }) {
  const count = plot.labels.length, { at, props } = useReading(count);
  const said = at === null ? null : plot.form === 'lines'
    ? <><b>{plot.labels[at]}</b>: {plot.series.map((s) => `${s.name.toLowerCase()} ${s.values[at]} lb, ${s.days[at]} ${s.days[at] === 1 ? 'day' : 'days'}`).join('; ')}</>
    : <><b>{plot.values[at] === 0 && plot.form === 'bars' ? 'No sessions' : `${fmt(plot.values[at])} ${plot.unit}`}</b>, week of {plot.labels[at]}</>;
  const reach = plain ? {} : props, few = !useWide() && parseFloat(getComputedStyle(document.documentElement).fontSize) > 24;
  return (
    <div className="plot" style={style}>
      {plain ? null : <div className="read" aria-live="polite">{said}</div>}
      <div role="img" aria-label={label} {...reach} style={{ touchAction: 'pan-y' }}>
        {plot.form === 'bars' ? <Bars values={plot.values} at={at} /> : plot.form === 'dots' ? (
          <div className="dots">{plot.values.map((value, i) => (
            <i key={i} className={`${i === count - 1 ? 'now' : ''} ${i === at ? 'at' : ''}`}>{value ? Array.from({ length: value }, (_, n) => <u key={n} />) : <u className="none" />}</i>
          ))}</div>
        ) : <Lines plot={plot} at={at} few={few} />}
        {plot.form === 'lines' ? <div className="axis" aria-hidden="true" style={{ marginInline: gaps.s8 }}>{plot.labels.filter((_, i) => !few || i === 0 || i === count - 1).map((month) => <span key={month}>{month}</span>)}</div> : <Axis labels={plot.labels} />}
      </div>
    </div>
  );
}
function Bars({ values, at }: { values: readonly number[]; at: number | null }) {
  const top = Math.max(...values, 1);
  return <div className="bars">{values.map((value, i) => <i key={i} className={`${i === values.length - 1 ? 'now' : ''} ${i === at ? 'at' : ''}`} style={css({ '--v': `${(value / top) * 100}%` })} />)}</div>;
}
function Lines({ plot, at, few }: { plot: Extract<Plot, { form: 'lines' }>; at: number | null; few?: boolean }) {
  const all = plot.series.flatMap((s) => s.values), low = Math.min(...all), high = Math.max(...all), pad = (high - low) * 0.12 || 5;
  const x = (i: number) => (i / (plot.labels.length - 1)) * 100, y = (value: number) => 100 - ((value - low + pad) / (high - low + pad * 2)) * 100;
  return (
    <div className="lines">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {plot.series.map((s, n) => <polyline key={s.name} points={s.values.map((value, i) => `${x(i)},${y(value)}`).join(' ')} fill="none" stroke={LINE_COLORS[n]} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={n ? "7 6" : undefined} vectorEffect="non-scaling-stroke" />)}
      </svg>
      {plot.series.map((s, n) => s.values.map((value, i) => {
        const end = i === 0 || i === s.values.length - 1;
        return (
          <span key={`${s.name}-${i}`}>
            {end || i === at ? <span className={`pt ${n ? 'open' : ''}`} style={{ left: `${x(i)}%`, top: `${y(value)}%`, background: LINE_COLORS[n] }} /> : null}
            {end ? <span className={`lab ${i ? 'end' : ''}`} style={{ left: `${x(i)}%`, top: `${y(value)}%` }}>{i ? `${value} lb` : few ? s.name : `${s.name}, ${value} lb`}</span> : null}
          </span>
        );
      }))}
    </div>
  );
}
export function Numbers({ report }: { report: Report }) {
  const plot = plotOf(report);
  return (
    <details className="numbers">
      <summary>Show the numbers</summary>
      {plot.form === 'rows' ? <div className="nums">{plot.items.map((item) => <span key={item.name}>{item.name} <b>{item.value}</b></span>)}</div>
        : plot.form === 'lines' ? plot.series.map((s) => <div key={s.name} className="nums"><span>{s.name}</span>{s.values.map((value, i) => <span key={i} className="soft">{plot.labels[i]} <b>{value} lb</b></span>)}</div>)
          : <div className="nums">{plot.values.map((value, i) => <span key={i} className="soft">{plot.labels[i]} <b>{fmt(value)}</b></span>)}</div>}
    </details>
  );
}

/* ---------------- one piece of a page ---------------- */

const EMPTY: Record<string, string> = {
  lifted: 'Fills in when you log your first set.', minutes: 'Starts counting with your first session.', sets: 'Shows which muscles you have worked after your first session.',
  alignment: 'Marks each day you do ten minutes of alignment work.', strength: 'Needs two months with the same lift before it says anything.',
};
export function NextUp({ empty, onOpen, long }: { empty?: boolean; onOpen?: () => void; long?: boolean }) {
  const [asked, setAsked] = useState(false), wide = useWide(), full = long || wide, open = asked || full;
  if (empty) return <div className="stack" style={{ alignItems: 'flex-start' }}><p>No session is planned yet. Coach can suggest a first one of about 20 minutes.</p><Btn kind="go" onClick={onOpen}>Plan a first session</Btn></div>;
  return (
    <div className="stack" style={{ gap: gaps.s12, alignItems: 'flex-start' }}>
      <p><b>{NEXT.title}</b>, about {NEXT.minutes} minutes. {full ? '' : `Starts with ${NEXT.moves[0].toLowerCase()}.`}</p>
      {open ? <ul className="small soft" style={{ lineHeight: leading.open }}>{NEXT.moves.map((move, i) => <li key={move}>{move}, {NEXT.sets[i]}</li>)}</ul> : null}
      {full ? null : <Btn kind="sm" onClick={() => setAsked(!asked)} aria-expanded={open}>{open ? 'Close the list' : 'See what is in it'}</Btn>}
    </div>
  );
}
export function WeekAhead({ empty }: { empty?: boolean }) {
  if (empty) return <p className="soft">Your week shows here once you have a plan.</p>;
  return (
    <div className="days">{COMING.map((day) => (
      <div key={day.day} className={day.kind}><span className="bar" /><span className="soft">{day.day} {day.date}</span><b>{day.title}</b>{day.minutes ? <span className="soft">{day.minutes} min</span> : null}</div>
    ))}</div>
  );
}
export function CoachNote({ empty }: { empty?: boolean }) {
  const [log, setLog] = useState<{ mine: boolean; text: string }[]>([]), [text, setText] = useState('');
  const say = (mine: string, reply: string) => { setLog([...log, { mine: true, text: mine }, { mine: false, text: reply }]); setText(''); };
  const send = () => {
    const words = text.trim(); if (!words) return; const asked = ask(words);
    say(words, asked.kind === 'care' ? 'That one is for a person. Please leave out what hurts and speak with a doctor or physio, soon if it is new or getting worse.'
      : asked.kind === 'report' ? tell(asked.report).say : 'I can answer from your training log: weight, minutes, sets, alignment work and strength. Which would help?');
  };
  return (
    <div className="stack" style={{ gap: gaps.s12 }}>
      <p>{empty ? 'Welcome. Do you already train, or are you starting fresh?' : 'Bench press went up 5 lb on Saturday. Stay at 90 lb tomorrow, or go back to 85?'}</p>
      {log.map((line, i) => <p key={i} className={`bubble ${line.mine ? 'mine' : ''}`}>{line.text}</p>)}
      <div className="row">
        {empty ? <><Btn kind="sm" onClick={() => say('I already train', 'Good. Log a session when you next train and this page starts to fill in.')}>I already train</Btn><Btn kind="sm" onClick={() => say('Starting fresh', 'Then we start with one short session. You can change any part of it.')}>Starting fresh</Btn></>
          : <><Btn kind="sm" onClick={() => say('Stay at 90', 'Tomorrow stays at 90 lb. You can lower it from the first set.')}>Stay at 90</Btn><Btn kind="sm" onClick={() => say('Go back to 85', 'Tomorrow starts at 85 lb. Nothing else changes.')}>Go back to 85</Btn></>}
      </div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input className="field grow" style={{ width: 'auto' }} aria-label="Write to Coach" placeholder="Or write to Coach" value={text} onChange={(e) => setText(e.target.value)} />
        <Btn type="submit" kind="sm" disabled={!text.trim()}>Send</Btn>
      </form>
    </div>
  );
}
/** A piece's inside, without a heading or a box: each version decides how a page is built from these. */
export function Piece({ id, empty, tall, brief, plain, quiet, onPlan }: { id: PieceId; empty?: boolean; tall?: string; brief?: boolean; plain?: boolean; quiet?: boolean; onPlan?: () => void }) {
  if (id === 'next') return <NextUp empty={empty} onOpen={onPlan} />;
  if (id === 'week') return <WeekAhead empty={empty} />;
  if (id === 'coach') return <CoachNote empty={empty} />;
  const report = reportOf(id)!; if (empty) return <p className="empty">{EMPTY[report.what]}</p>;
  const said = tell(report);
  return (
    <div className="stack" style={{ gap: gaps.s8 }}>
      {quiet ? null : <p><span className="big">{said.big}</span> <span className="soft">{said.bigNote}</span></p>}
      {brief ? null : <p className="say">{said.say}</p>}
      <Chart report={report} tall={tall} plain={plain} />
      {said.care && !brief ? <p className="small soft say">{said.care}</p> : null}
    </div>
  );
}

/** Pieces in two columns that each fill from the top, so a short piece never leaves a hole beside a tall one. */
export function Stacks({ ids, split, gap, side, children }: { ids: readonly PieceId[]; split?: string; gap?: string; side?: (id: PieceId, index: number) => 0 | 1; children: (id: PieceId) => ReactNode }) {
  const wide = useWide(), of = side ?? ((_id: PieceId, index: number) => (index % 2) as 0 | 1);
  const style = css({ ...(split ? { '--split': split } : {}), ...(gap ? { '--gap': gap } : {}) });
  if (!wide) return <div className="stacks"><div>{ids.map(children)}</div></div>;
  return <div className="stacks" style={style}>{([0, 1] as const).map((column) => <div key={column}>{ids.filter((id, i) => of(id, i) === column).map(children)}</div>)}</div>;
}

/* ---------------- the site around a page ---------------- */

/** Start, or Resume, always in the same place: no change to a page can move it. Nothing begins until Begin is pressed. */
function StartHere({ empty }: { empty?: boolean }) {
  const [open, setOpen] = useState(false), [going, setGoing] = useState(false), [set, setSet] = useState(0), [weight, setWeight] = useState<number>(90);
  useEscape(open, () => setOpen(false));
  const move = NEXT.moves[Math.min(3, Math.floor(set / 3))], over = set >= 11;
  return (
    <div className="go-now">
      <Btn kind="go" aria-expanded={open} onClick={() => setOpen(!open)}>{going ? 'Resume' : 'Start'}</Btn>
      {open ? (
        <section className="gopanel" aria-label="Your next session">
          {empty ? <><h2 className="h">A first session</h2><p>About 20 minutes, four easy movements, no weights needed. You can stop at any point.</p></>
            : <><h2 className="h">{going ? (over ? 'That was the last set.' : move) : `${NEXT.title}, about ${NEXT.minutes} minutes`}</h2>
              {going ? <p className="soft">{over ? 'Save it when you’re ready.' : `Set ${(set % 3) + 1} of ${set >= 9 ? 2 : 3}, ${set >= 9 ? 12 : 8} reps`}</p> : <ul className="soft">{NEXT.moves.map((name, i) => <li key={name}>{name}, {NEXT.sets[i]}</li>)}</ul>}</>}
          {going && !over ? <div className="fix"><IconButton name="down" label="Less weight" onClick={() => setWeight(Math.max(5, weight - 5))} /><b>{weight} lb</b><IconButton name="up" label="More weight" onClick={() => setWeight(weight + 5)} /></div> : null}
          <div className="row">{going ? <Btn kind="go" onClick={() => { if (over) { setGoing(false); setSet(0); setOpen(false); } else { const next = set + 1; setSet(next); if (next % 3 === 0 && next < 11) setWeight([90, 85, 50, 20][next / 3] ?? 20); } }}>{over ? 'Save session' : 'Log this set'}</Btn> : <Btn kind="go" onClick={() => setGoing(true)}>Begin</Btn>}
            <Btn onClick={() => setOpen(false)}>{going ? 'Leave it for now' : 'Not now'}</Btn></div>
        </section>
      ) : null}
    </div>
  );
}
export function Top({ tabs, tab, onTab, sample = true, menu = [], children, onOut }: {
  tabs: readonly TabId[]; tab: TabId; onTab: (tab: TabId) => void; sample?: boolean; menu?: { label: string; act: () => void }[]; children?: ReactNode; onOut?: () => void;
}) {
  const [open, setOpen] = useState(false), wide = useWide(); useEscape(open, () => setOpen(false));
  const label = sample ? <span className="samp">Sample numbers</span> : null;
  return (
    <header className="top">
      <button type="button" className="brand" onClick={() => onTab('start')} aria-label="Form, go to Today">Form</button>
      {children ?? <nav className="tabs" aria-label="Main">{tabs.map((id) => <button type="button" key={id} className="tab" aria-current={id === tab ? 'page' : undefined} onClick={() => onTab(id)}>{TAB_NAMES[id]}</button>)}</nav>}
      {wide ? null : label}
      <div className="me">
        {wide ? label : null}<StartHere empty={!sample} />
        <button type="button" className="face" aria-label="Your account" aria-expanded={open} onClick={() => setOpen(!open)}>PR</button>
        {open ? <div className="menu">{menu.map((item) => <button type="button" key={item.label} onClick={() => { setOpen(false); item.act(); }}>{item.label}</button>)}<button type="button" onClick={() => { setOpen(false); onOut?.(); }}>Sign out</button></div> : null}
      </div>
    </header>
  );
}
/** Signing out and in again, so coming back later can be tried. */
export function SignedOut({ onIn, kept }: { onIn: () => void; kept: string }) {
  return <div className="out arrive"><h1 className="title">You’re signed out.</h1><p>{kept}</p><Btn kind="go" onClick={onIn}>Sign in again</Btn></div>;
}
export function useSite(v: number, screen = '') {
  const [tab, setTab] = useState<TabId>('start'), [out, setOut] = useState(false), [back, setBack] = useState(false);
  useAnnounce(v, `${tab}:${out}:${screen}`);
  return { tab, go: setTab, out, back, leave: () => setOut(true), enter: () => { setOut(false); setBack(true); setTab('start'); } };
}

const TOPICS = [
  ['Choosing a first weight', 'Pick one you could lift about ten times, then stop at eight. If the last two felt easy, add a little next time.'],
  ['What alignment work is', 'Ten quiet minutes for the shoulders, hips and back. It sits between training days and never needs weights.'],
  ['When to rest longer', 'If a set felt hard, wait two or three minutes before the next. There is no prize for hurrying.'],
] as const;
export function OtherTab({ tab, empty }: { tab: TabId; empty?: boolean }) {
  const [topic, setTopic] = useState(0), [group, setGroup] = useState(false);
  return (
    <section className="other arrive" key={tab}>
      <h1 className="title">{TAB_NAMES[tab]}</h1>
      {tab === 'plan' ? <><WeekAhead empty={empty} /><div className="stack"><h2 className="h">Tomorrow</h2><NextUp empty={empty} long={!empty} /></div></> : null}
      {tab === 'progress' ? <div className="twoup"><div className="stack"><h2 className="h">Steady strength</h2><Piece id={R.strength} empty={empty} tall="14rem" /></div><div className="stack"><h2 className="h">Sets by muscle</h2><Piece id={R.sets} empty={empty} /></div></div> : null}
      {tab === 'coach' ? <CoachNote empty={empty} /> : null}
      {tab === 'body' ? <div className="stack"><h2 className="h">Alignment work</h2><Piece id={R.alignment} empty={empty} /></div> : null}
      {tab === 'learn' ? <div className="twoup"><div className="stack" style={{ gap: gaps.s4, alignItems: 'flex-start' }}>{TOPICS.map(([name], i) => <Btn key={name} kind={i === topic ? '' : 'bare'} onClick={() => setTopic(i)}>{name}</Btn>)}</div><p className="say" style={{ fontSize: texts.s20 }}>{TOPICS[topic][1]}</p></div> : null}
      {tab === 'community' ? <div className="stack" style={{ alignItems: 'flex-start' }}><p className="say">{group ? 'Groups open here once you join one. Your numbers are never shown to a group.' : 'You haven’t joined a group. Nothing about your training is shared until you choose to.'}</p><Btn onClick={() => setGroup(!group)}>{group ? 'Close' : 'What do groups see?'}</Btn></div> : null}
    </section>
  );
}
/** Which screens a change reaches, in words, with the choice beside it. */
export function WhereLine({ where, onWhere, brief }: { where: Where; onWhere: (where: Where) => void; brief?: boolean }) {
  return (
    <div className="stack" style={{ gap: gaps.s8 }}>
      {brief ? null : <p className="small soft">{WHERE_SAYS[where]}</p>}
      <div className="row" role="group" aria-label="Where changes show">
        <Btn kind="sm" on={where === 'web'} onClick={() => onWhere('web')}>This website</Btn><Btn kind="sm" on={where === 'both'} onClick={() => onWhere('both')}>Website and phone</Btn>
      </div>
    </div>
  );
}
export const CareNote = () => <p className="say">Pain is one for a person, not a chart. Leave out what hurts, and speak with a doctor or physio, soon if it is new, sharp or getting worse.</p>;
export const cantSay = (about: string) => (about ? `Form doesn’t keep ${about}, so there is nothing honest to show.` : 'I couldn’t match that to your training log.');
export const pieceName = (id: PieceId) => { const report = reportOf(id); return report ? tell(report).title : PIECE_NAMES[id as 'next']; };
export { WEEKS, sessionsOf };
