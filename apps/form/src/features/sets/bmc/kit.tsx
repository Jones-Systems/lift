// What the ten versions share: the phone, the app's own buttons, chips and tab bar, the person, and one clock per picture.
// Web only (plain HTML in the browser). Layout belongs to each version's file; nothing here decides a flow.
import { Asset } from 'expo-asset';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import figureHeader from '../../../../assets/figure/figure.json';
import { icons } from '../../../variants/a/assets/generatedicons';
import { keyMoment, peakOf, VERSIONS, WORDS, type Clip } from './data';
import { studio, type Shot, type Studio } from './person';
import { CSS } from './styles';
import { palette, type StyleId } from './tokens';

export const asked = (name: string): string | null => { try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

/* ---------------- the phone ---------------- */

const Calm = createContext(false);
/** True when the person asked for less motion: nothing then plays until it is told to, and films step instead of run. */
export const useCalm = () => useContext(Calm);
const TEXT: Record<string, number> = { ax2: 1.5, large: 1.75 };
const lessMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)');

export function Phone({ v, children }: { v: number; children: ReactNode }) {
  const style = VERSIONS[v - 1].style as StyleId, wish = asked('motion'), [calm, setCalm] = useState(() => wish === 'reduced' || (wish !== 'full' && !!lessMotion()?.matches));
  useEffect(() => { if (wish) return undefined; const m = lessMotion(), on = () => setCalm(m.matches); m?.addEventListener?.('change', on); return () => m?.removeEventListener?.('change', on); }, [wish]);
  const vars = useMemo(() => ({ ...Object.fromEntries(Object.entries(palette[style]).map(([k, c]) => [`--${k}`, c])), '--fs': TEXT[asked('text') ?? ''] ?? 1 }) as CSSProperties, [style]);
  const face = useMemo(() => `@font-face{font-family:Newsreader;font-weight:200 800;src:url(${Asset.fromModule(require('./assets/Newsreader.ttf')).uri})}`, []);
  return <Calm.Provider value={calm}><style>{face + CSS}</style><div data-bmc="" className={`bmc ${style}${calm ? ' calm' : ''}${TEXT[asked('text') ?? ''] ? ' big' : ''}`} style={vars}>{children}</div></Calm.Provider>;
}
/** The screens of one version. `&state=` opens any of them; every change tells the page that frames the app. */
export function useFlow<S extends string>(v: number, first: S, all: readonly S[]): { at: S; go: (to: S) => void; back: () => void; opened: S } {
  const opened = useMemo(() => { const s = asked('state'); return all.includes(s as S) ? s as S : first; }, [all, first]);
  const [trail, setTrail] = useState<S[]>(() => [opened]), at = trail[trail.length - 1];
  useEffect(() => { const id = window.setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: VERSIONS[v - 1].title }, '*'), 0); return () => window.clearTimeout(id); }, [v, at]);
  return { at, opened, go: useCallback((to: S) => setTrail((t) => [...t, to]), []), back: useCallback(() => setTrail((t) => (t.length > 1 ? t.slice(0, -1) : [first])), [first]) };
}

/* ---------------- icons ---------------- */

const EXTRA: Record<string, string[]> = {
  camera: ['M14.500 5H9.500L7.500 7.500H4.500A2 2 0 0 0 2.500 9.500V17.500A2 2 0 0 0 4.500 19.500H19.500A2 2 0 0 0 21.500 17.500V9.500A2 2 0 0 0 19.500 7.500H16.500Z', 'M12 16.500A3.300 3.300 0 1 0 12 9.900A3.300 3.300 0 0 0 12 16.500Z'],
  'camera-off': ['M3 3L21 21', 'M8 7.200L9.500 5H14.500L16.500 7.500H19.500A2 2 0 0 1 21.500 9.500V17.300', 'M18.500 19.500H4.500A2 2 0 0 1 2.500 17.500V9.500A2 2 0 0 1 4.300 7.500', 'M14.800 15A3.300 3.300 0 0 1 9.900 10.600'],
  play: ['M7 4.500V19.500L19 12Z'], pause: ['M8 5V19', 'M16 5V19'], trash: ['M4 7H20', 'M9 7V4.500H15V7', 'M6.500 7L7.500 20H16.500L17.500 7'], share: ['M12 15V3.500', 'M8 7L12 3.500L16 7', 'M6 11H5V20.500H19V11H18'],
  chevrons: ['M8 9L12 5L16 9', 'M8 15L12 19L16 15'], sound: ['M4 9.500V14.500H7.500L12 18.500V5.500L7.500 9.500Z', 'M15.500 9A4.500 4.500 0 0 1 15.500 15', 'M18 6.500A8 8 0 0 1 18 17.500'],
};
export type IconName = keyof typeof icons | 'camera' | 'camera-off' | 'play' | 'pause' | 'trash' | 'share' | 'sound' | 'chevrons';
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const own = EXTRA[name], set = own ? null : (icons as Record<string, { elements: readonly Record<string, unknown>[] }>)[name];
  return (
    <svg style={{ flexShrink: 0 }} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {own ? own.map((d) => <path key={d} d={d} />) : set?.elements.map((e, i) => { const { tag, ...rest } = e, T = tag as 'path'; return <T key={i} {...(rest as object)} />; })}
    </svg>
  );
}

/* ---------------- controls ---------------- */

type Press = { onClick?: () => void; children: ReactNode; className?: string; style?: CSSProperties; label?: string; disabled?: boolean };
export const Btn = ({ children, className = '', label, tone = 'main', icon, ...rest }: Press & { tone?: 'main' | 'quiet'; icon?: IconName }) => <button type="button" aria-label={label} className={`btn ${tone} ${className}`} {...rest}>{icon ? <Icon name={icon} size={20} /> : null}<span>{children}</span></button>;
export const Link = ({ children, className = '', label, icon, ...rest }: Press & { icon?: IconName }) => <button type="button" aria-label={label} className={`lnk ${className}`} {...rest}><span>{children}</span>{icon ? <Icon name={icon} size={18} /> : null}</button>;
export const Round = ({ icon, label, onClick, className = '' }: { icon: IconName; label: string; onClick?: () => void; className?: string }) => <button type="button" aria-label={label} className={`round ${className}`} onClick={onClick}><Icon name={icon} /></button>;
/** A few answers to tap. */
export function Choices<T extends string>({ label, value, options, onPick, className = '' }: { label: string; value: T | null; options: readonly { id: T; text: ReactNode; name?: string }[]; onPick: (id: T) => void; className?: string }) {
  return <div role="radiogroup" aria-label={label} className={`choices ${className}`}>{options.map((o) => <button type="button" role="radio" aria-label={o.name} aria-checked={value === o.id} key={o.id} className="choice" onClick={() => onPick(o.id)}>{o.text}</button>)}</div>;
}
/** What just changed, with the way back beside it. */
export const Changed = ({ children, onUndo, className = '' }: { children: ReactNode; onUndo: () => void; className?: string }) => <div role="status" className={`changed ${className}`}><span>{children}</span><button type="button" className="undo" onClick={onUndo}><Icon name="undo-2" size={18} />Undo</button></div>;

/** Says the result is an example, and opens in place to say why. No result is shown without it. */
export function Sample({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false), h = figureHeader as { body?: string; attribution: string };
  return (
    <div className={`sample ${className}`}>
      <button type="button" aria-expanded={open} className="tag" onClick={() => setOpen(!open)}><span>{WORDS.sample}</span><Icon name={open ? 'chevron-up' : 'info'} size={16} /></button>
      {open ? <p className="samplemore">{WORDS.sampleWhy} <span className="credit">3D body: {h.body}. Muscle map: {h.attribution}, adapted.</span></p> : null}
    </div>
  );
}
/** Pain never gets a tip. It gets a stop, and someone to see. */
export function Pain({ onDone, done = 'Leave it out today', className = '' }: { onDone: () => void; done?: string; className?: string }) {
  return (
    <section className={`pain ${className}`} role="alert">
      <h2 className="h2">{WORDS.pain}</h2><p>{WORDS.painMore}</p><p><strong>{WORDS.urgent}</strong></p>
      <Btn onClick={onDone}>{done}</Btn>
    </section>
  );
}

const TABS = [['today', 'Today', 'house'], ['plan', 'Plan', 'calendar-days'], ['workout', 'Workout', 'dumbbell'], ['coach', 'Coach', 'message-circle'], ['progress', 'Progress', 'chart-no-axes-combined']] as const;
/** The app's tab bar. Only the tab this version lives in leads anywhere. */
export const Tabs = ({ on, onHome }: { on: (typeof TABS)[number][0]; onHome?: () => void }) => <nav className="tabs" aria-label="Main">{TABS.map(([id, name, icon]) => <button type="button" key={id} className="tab" aria-current={id === on ? 'page' : undefined} onClick={id === on ? onHome : undefined}><i><Icon name={icon} /></i><span>{name}</span></button>)}</nav>;
export const Top = ({ onBack, children, right, back = 'Back' }: { onBack?: () => void; children?: ReactNode; right?: ReactNode; back?: string }) => <header className="top">{onBack ? <Round icon={back === 'Close' ? 'x' : 'chevron-left'} label={back} onClick={onBack} /> : <i className="roundgap" />}<div className="topmid">{children}</div>{right ?? <i className="roundgap" />}</header>;
/** The page's soft edge over the stage, as on the app's own screens. */
export const Hill = () => <svg className="hill" viewBox="0 0 400 32" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22C70 2 130 0 206 6C286 12 340 24 400 14V33H0Z" fill="currentColor" /></svg>;

/* ---------------- time ---------------- */

/** One clock for any number of pictures, counted in reps, so clips beside each other are always at the same moment. */
export class Clock {
  t = 0; playing = false; from = 0; to = 1; loop = true; speed = 1; seconds = 4; onEnd?: () => void; readonly subs = new Set<() => void>();
  seek(t: number): void { this.t = t; this.tell(); }
  tell(): void { this.subs.forEach((f) => f()); }
  step(ms: number): void {
    if (!this.playing) return; this.t += ms / 1000 * this.speed / this.seconds;
    if (this.t >= this.to) { if (this.loop) this.t = this.from + ((this.t - this.from) % (this.to - this.from)); else { this.t = this.to - 1e-4; this.playing = false; this.tell(); this.onEnd?.(); return; } }
    this.tell();
  }
}
const running = new Set<Clock>(); let raf = 0, before = 0;
const tick = (now: number) => { const ms = Math.min(120, before ? now - before : 16); before = now; running.forEach((c) => c.step(ms)); raf = running.size ? requestAnimationFrame(tick) : 0; if (!raf) before = 0; };
export type Playing = { clock: Clock; playing: boolean; setPlaying: (on: boolean) => void; hold: (t: number) => void };
/** A clock for this screen. It plays by itself only where motion is welcome. */
export function usePlay(clip: Clip, options: { from?: number; to?: number; loop?: boolean; speed?: number; auto?: boolean; at?: number; onEnd?: () => void } = {}): Playing {
  const calm = useCalm(), clock = useMemo(() => new Clock(), []), [playing, set] = useState(!!options.auto && !calm), end = useRef(options.onEnd); end.current = options.onEnd;
  const { from = 0, to = clip.reach.length, loop = true, speed = 1, at } = options;
  useLayoutEffect(() => { Object.assign(clock, { from, to, loop, speed, seconds: peakOf(clip.lift).seconds }); clock.onEnd = () => { set(false); end.current?.(); }; }, [clock, from, to, loop, speed, clip.lift]);
  // A new clip, or a new starting moment, is shown from there.
  useLayoutEffect(() => { clock.seek(at ?? from); }, [clock, clip.id, at, from]);
  useEffect(() => { clock.playing = playing; if (playing) { running.add(clock); if (!raf) raf = requestAnimationFrame(tick); } return () => { running.delete(clock); clock.playing = false; }; }, [clock, playing]);
  return { clock, playing, setPlaying: set, hold: useCallback((t: number) => { set(false); clock.seek(t); }, [clock]) };
}
/** Re-renders only when what `read` returns changes, not on every frame. */
export function useMoment<T>(clock: Clock, read: (t: number) => T): T {
  const [v, set] = useState(() => read(clock.t)), fn = useRef(read); fn.current = read;
  useEffect(() => { const on = () => set(fn.current(clock.t)); on(); clock.subs.add(on); return () => { clock.subs.delete(on); }; }, [clock]);
  return v;
}
/** Filming, as a sample: the reps run once and it ends by itself. With less motion it steps from rep to rep. */
export function useFilm(clip: Clip, on: boolean, onDone: () => void, speed = 1.35): { play: Playing; rep: number } {
  const calm = useCalm(), play = usePlay(clip, { loop: false, speed, onEnd: onDone }), { clock, setPlaying } = play, done = useRef(onDone), begun = useRef(false); done.current = onDone;
  useEffect(() => {
    if (!on) { setPlaying(false); return undefined; }
    // Turned off and on again, it goes on from the rep it was at.
    if (!begun.current) clock.seek(0); begun.current = true;
    if (!calm) { setPlaying(true); return undefined; }
    let i = Math.min(clip.reach.length - 1, Math.floor(clock.t)); clock.seek(keyMoment(clip, i));
    const id = window.setInterval(() => { i += 1; if (i >= clip.reach.length) { window.clearInterval(id); done.current(); } else clock.seek(keyMoment(clip, i)); }, 1100);
    return () => window.clearInterval(id);
  }, [on, calm, clip, clock, setPlaying]);
  return { play, rep: useMoment(clock, (t) => Math.min(clip.reach.length, Math.floor(t + 1 - peakOf(clip.lift).peak))) };
}

/* ---------------- the person ---------------- */

type PersonProps = Omit<Shot, 'at'> & { at?: number; clock?: Clock; className?: string; style?: CSSProperties; label: string; children?: ReactNode };
/** The 3D person in a box: a sample clip in a room, or a guide on the page. */
export function Person({ at = 0, clock, className = '', style, label, children, ...shot }: PersonProps) {
  const box = useRef<HTMLCanvasElement | null>(null), [ready, setReady] = useState<Studio | null>(null), [none, setNone] = useState(false), latest = useRef(shot); latest.current = shot;
  useEffect(() => { let gone = false; studio().then((s) => { if (!gone) setReady(s); }, () => { if (!gone) setNone(true); }); return () => { gone = true; }; }, []);
  const key = JSON.stringify(shot);
  useLayoutEffect(() => {
    const el = box.current; if (!el || !ready) return undefined;
    const draw = () => { const w = el.clientWidth, h = el.clientHeight; if (w > 1 && h > 1) { ready.draw(el, w, h, Math.min(2, window.devicePixelRatio || 1), { ...latest.current, at: clock ? clock.t : at }); el.dataset.person = 'on'; } };
    draw(); const see = new ResizeObserver(draw); see.observe(el); clock?.subs.add(draw);
    return () => { see.disconnect(); clock?.subs.delete(draw); };
  }, [ready, key, at, clock]);
  return (
    <div className={`person ${className}`} style={style}>
      {none ? <p className="noperson">{label}. This browser can’t show the 3D person.</p> : <canvas ref={box} data-person={ready ? 'on' : 'wait'} role="img" aria-label={label} />}
      {children}
    </div>
  );
}
/** What the pictures measure at the key moment of each rep: hips above the floor and above the knees in centimetres, and the angle of the thigh. */
export type Read = { hip: number; above: number; thigh: number };
export function useReads(clip: Clip): readonly Read[] {
  const [out, set] = useState<readonly Read[]>([]);
  useEffect(() => {
    let gone = false;
    studio().then((s) => { if (!gone) set(clip.reach.map((_, i) => { const j = s.joints(clip, keyMoment(clip, i)), up = j.hip[1] - j.knee[1]; return { hip: Math.round(j.hip[1] * 100), above: Math.round(up * 100), thigh: Math.round(Math.atan2(up, Math.abs(j.hip[2] - j.knee[2])) * 180 / Math.PI) }; })); }, () => undefined);
    return () => { gone = true; };
  }, [clip]);
  return out;
}
/** Play, pause and drag through a clip. */
export function Scrub({ play, clip, label = 'Move through the clip' }: { play: Playing; clip: Clip; label?: string }) {
  const n = clip.reach.length, t = useMoment(play.clock, (x) => Math.round(x * 50) / 50);
  return (
    <div className="scrub"><Round icon={play.playing ? 'pause' : 'play'} label={play.playing ? 'Pause' : 'Play'} onClick={() => play.setPlaying(!play.playing)} />
      <input type="range" aria-label={label} aria-valuetext={`Rep ${Math.min(n, Math.floor(t) + 1)} of ${n}`} min={0} max={n - 0.001} step={0.01} value={t} style={{ '--at': `${(t / n) * 100}%` } as CSSProperties} onChange={(e) => play.hold(Number(e.target.value))} />
    </div>
  );
}
