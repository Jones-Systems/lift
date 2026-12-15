// Theme Studio (web: ?gallery=1&page=themes): flip between Core Open Mat and the ten Form Lab themes on live, clickable
// screens without a rebuild. Each (theme, view) is this same export opened in its own frame with `?theme=NN`, because a
// theme is resolved once when a bundle loads; frames are kept alive, so a theme you have seen switches instantly, and the
// neighbours of the current theme load quietly in the background so the arrow keys are instant too.
//
// Address: `?gallery=1&page=themes&theme=04&view=today&text=ax2&fit=fill&chrome=0`. `chrome=0` leaves only the frame at
// full window size, with the keyboard still working. Keys: ←/→ or [ ] change theme, 1–7 change view, T toggles text size.
// The chrome is deliberately neutral development chrome (plain CSS, outside the product tokens), because a theme can only
// be applied to a page at load, not to the page that hosts the frames.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { usePreviewParams } from './GalleryPreview';
import {
  CORE_ID, frameAddress, frameKey, neighbourThemes, stepTheme, STUDIO_KEEP_ALIVE, STUDIO_NOTES, STUDIO_TEXT, STUDIO_TEXT_LABEL,
  STUDIO_THEME_IDS, STUDIO_VIEW_IDS, STUDIO_VIEWS, studioChecks, studioSwatches, studioThemeAppearance, studioThemeName, touchFrames,
  type StudioChoice, type StudioText, type StudioThemeId, type StudioViewId,
} from './themeStudioModel';

type Params = { theme: string; view: string; text: string; fit: string; chrome: string };
const DEFAULTS: Params = { theme: CORE_ID, view: 'today', text: 'standard', fit: 'auto', chrome: '1' };
const ALLOWED: { [K in keyof Params]: readonly string[] } = {
  theme: STUDIO_THEME_IDS, view: STUDIO_VIEW_IDS, text: STUDIO_TEXT, fit: ['auto', 'fill'], chrome: ['1', '0'],
};

/** The device the frames render at: an iPhone 17 in points. Frames are scaled down to fit, never up. */
const DEVICE_W = 402;
const DEVICE_H = 874;
/** Windows narrower than this give the frame the whole window and fold the rail into a row above it. */
const NARROW = 760;
/** At this width the side panel appears beside the device. */
const PANEL_MIN = 1180;

type Frames = { mounted: string[]; recent: string[] };
type FrameAction = { type: 'show'; key: string } | { type: 'warm'; key: string };
function framesReducer(state: Frames, action: FrameAction): Frames {
  if (action.type === 'show') {
    const { order, evicted } = touchFrames(state.recent, action.key, STUDIO_KEEP_ALIVE);
    const mounted = state.mounted.includes(action.key) ? state.mounted : [...state.mounted, action.key];
    return { recent: order, mounted: mounted.filter((key) => !evicted.includes(key)) };
  }
  if (state.recent.includes(action.key) || state.recent.length >= STUDIO_KEEP_ALIVE) return state;
  // A warmed frame joins at the cold end, so it can never push out the one in view.
  return { recent: [...state.recent, action.key], mounted: [...state.mounted, action.key] };
}

function parseKey(key: string): StudioChoice {
  const [theme, view, text] = key.split(':');
  return { theme: theme as StudioThemeId, view: view as StudioViewId, text: text as StudioText };
}

export function ThemeStudio() {
  if (Platform.OS !== 'web') {
    return (
      <View testID="themes-gallery">
        <Text testID="themes-gallery-note">The Theme Studio runs on web: open ?gallery=1&amp;page=themes in a browser.</Text>
      </View>
    );
  }
  return <StudioWeb />;
}

function useWindowSize() {
  const read = () => ({ width: window.innerWidth, height: window.innerHeight });
  const [size, setSize] = useState(read);
  useEffect(() => {
    const onResize = () => setSize(read());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
}

function StudioWeb() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED);
  const choice: StudioChoice = { theme: params.theme as StudioThemeId, view: params.view as StudioViewId, text: params.text as StudioText };
  const activeKey = frameKey(choice);
  const window_ = useWindowSize();
  const narrow = window_.width < NARROW;
  const chrome = params.chrome === '1';
  const fill = params.fit === 'fill' || narrow || !chrome;
  const panel = chrome && !narrow && window_.width >= PANEL_MIN;
  const base = useMemo(() => window.location.pathname, []);

  const [frames, dispatch] = useReducer(framesReducer, { mounted: [activeKey], recent: [activeKey] });
  const [loaded, setLoaded] = useState<Record<string, number>>({});
  useEffect(() => { dispatch({ type: 'show', key: activeKey }); }, [activeKey]);
  const mounted = frames.mounted.includes(activeKey) ? frames.mounted : [...frames.mounted, activeKey];

  // Once the frame in view has loaded, quietly bring in its two neighbouring themes for the same view.
  const activeLoaded = loaded[activeKey] !== undefined;
  useEffect(() => {
    if (!activeLoaded) return undefined;
    const timer = setTimeout(() => {
      for (const theme of neighbourThemes(choice.theme)) dispatch({ type: 'warm', key: frameKey({ ...choice, theme }) });
    }, 900);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLoaded, activeKey]);

  const setTheme = useCallback((theme: StudioThemeId) => setParams({ theme }), [setParams]);
  const setView = useCallback((view: StudioViewId) => setParams({ view }), [setParams]);
  const current = useRef(choice);
  current.current = choice;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const now = current.current;
      if (event.key === 'ArrowRight' || event.key === ']') setTheme(stepTheme(now.theme, 1));
      else if (event.key === 'ArrowLeft' || event.key === '[') setTheme(stepTheme(now.theme, -1));
      else if (event.key.toLowerCase() === 't') setParams({ text: now.text === 'standard' ? 'ax2' : 'standard' });
      else {
        const view = STUDIO_VIEWS.find((candidate) => candidate.key === event.key);
        if (view) setView(view.id);
        else return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setParams, setTheme, setView]);

  // Scale the device to the room it has: never up, and never so small it cannot be read.
  const stage = useRef<HTMLDivElement | null>(null);
  const [room, setRoom] = useState({ width: DEVICE_W, height: DEVICE_H });
  useEffect(() => {
    const node = stage.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => setRoom({ width: node.clientWidth, height: node.clientHeight }));
    observer.observe(node);
    setRoom({ width: node.clientWidth, height: node.clientHeight });
    return () => observer.disconnect();
  }, [chrome, narrow, panel]);
  const scale = fill ? 1 : Math.max(0.5, Math.min(1, (room.width - 32) / DEVICE_W, (room.height - 32) / DEVICE_H));
  const deviceStyle = fill ? undefined : { width: DEVICE_W * scale, height: DEVICE_H * scale };
  const innerStyle = fill ? undefined : { width: DEVICE_W, height: DEVICE_H, transform: `scale(${scale})` };

  const name = studioThemeName(choice.theme);
  const view = STUDIO_VIEWS.find((candidate) => candidate.id === choice.view) ?? STUDIO_VIEWS[0];
  const swatches = useMemo(() => studioSwatches(choice.theme), [choice.theme]);
  const checks = useMemo(() => studioChecks(choice.theme), [choice.theme]);

  const stack = (
    <div className={`ts-device${fill ? ' is-fill' : ''}`} style={deviceStyle} data-testid="themes-device">
      <div className="ts-inner" style={innerStyle}>
        {!loaded[activeKey] ? <div className="ts-loading" role="status">Loading {name}…</div> : null}
        {mounted.map((key) => {
          const frame = parseKey(key);
          const active = key === activeKey;
          return (
            <iframe key={key} className={`ts-frame${active ? ' is-active' : ''}`} data-theme={frame.theme} data-view={frame.view}
              title={`${studioThemeName(frame.theme)}, ${STUDIO_VIEWS.find((v) => v.id === frame.view)?.label ?? frame.view}`}
              src={frameAddress(base, frame)} aria-hidden={active ? undefined : true} tabIndex={active ? 0 : -1}
              onLoad={() => setLoaded((state) => (state[key] === undefined ? { ...state, [key]: Date.now() } : state))} />
          );
        })}
      </div>
    </div>
  );

  if (!chrome) {
    return (
      <div className="ts-root is-bare" data-testid="themes-gallery">
        <style>{STYLE}</style>
        <div className="ts-stage" ref={stage}>{stack}</div>
      </div>
    );
  }

  return (
    <div className={`ts-root${narrow ? ' is-narrow' : ''}${panel ? ' has-panel' : ''}`} data-testid="themes-gallery">
      <style>{STYLE}</style>
      <header className="ts-bar">
        <h1 className="ts-title">Theme Studio</h1>
        <div className="ts-group" role="group" aria-label="Screen">
          {STUDIO_VIEWS.map((item) => (
            <button key={item.id} type="button" className="ts-chip" aria-pressed={item.id === choice.view} data-testid={`themes-view-${item.id}`}
              onClick={() => setView(item.id)}><kbd>{item.key}</kbd>{item.label}</button>
          ))}
        </div>
        <div className="ts-group" role="group" aria-label="Text size">
          {STUDIO_TEXT.map((value) => (
            <button key={value} type="button" className="ts-chip" aria-pressed={value === choice.text} data-testid={`themes-text-${value}`}
              onClick={() => setParams({ text: value })}>{STUDIO_TEXT_LABEL[value]}</button>
          ))}
        </div>
        {narrow ? null : (
          <div className="ts-group" role="group" aria-label="Size">
            <button type="button" className="ts-chip" aria-pressed={!fill} onClick={() => setParams({ fit: 'auto' })}>Device</button>
            <button type="button" className="ts-chip" aria-pressed={fill} onClick={() => setParams({ fit: 'fill' })}>Fill</button>
          </div>
        )}
        <a className="ts-link" href={frameAddress(base, choice)} target="_blank" rel="noreferrer">Open frame</a>
      </header>
      <nav className="ts-rail" aria-label="Themes">
        {STUDIO_THEME_IDS.map((id) => {
          const colors = studioSwatches(id);
          return (
            <button key={id} type="button" className="ts-theme" aria-pressed={id === choice.theme} data-testid={`themes-theme-${id}`}
              onClick={() => setTheme(id)}>
              <span className="ts-dots" aria-hidden="true">
                <i style={{ background: colors[0].color }} /><i style={{ background: colors[2].color }} /><i style={{ background: colors[3].color }} />
              </span>
              <span className="ts-name">{studioThemeName(id)}</span>
            </button>
          );
        })}
      </nav>
      <main className="ts-stage" ref={stage}>{stack}</main>
      {panel ? (
        <aside className="ts-panel" aria-label="About this theme">
          <h2>{name}</h2>
          <p className="ts-muted">{studioThemeAppearance(choice.theme) === 'dark' ? 'Dark' : 'Light'} · {view.label} · {STUDIO_TEXT_LABEL[choice.text]} text</p>
          <p>{STUDIO_NOTES[choice.theme]}</p>
          <div className="ts-swatches">
            {swatches.map((swatch) => (
              <span key={swatch.name} className="ts-swatch"><i style={{ background: swatch.color }} />{swatch.name}<code>{swatch.color}</code></span>
            ))}
          </div>
          <table className="ts-checks">
            <tbody>
              {checks.map((check) => (
                <tr key={check.label} className={check.pass ? 'is-pass' : 'is-fail'}>
                  <td>{check.label}</td><td>{check.ratio.toFixed(2)}:1</td><td>{check.pass ? 'AA' : `needs ${check.need}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="ts-muted">←/→ theme · 1–7 screen · T text size</p>
        </aside>
      ) : null}
    </div>
  );
}

/** Neutral development chrome, written as CSS so it never reaches for a product token. */
const STYLE = `
.ts-root{position:fixed;inset:0;z-index:5;display:grid;grid-template-columns:248px minmax(0,1fr) 340px;grid-template-rows:auto minmax(0,1fr);
  grid-template-areas:"bar bar bar" "rail stage panel";background:#14161a;color:#e9ecf1;font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}
.ts-root:not(.has-panel){grid-template-columns:248px minmax(0,1fr);grid-template-areas:"bar bar" "rail stage"}
.ts-root.is-bare{display:block}
.ts-root.is-narrow{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr);grid-template-areas:"bar" "rail" "stage"}
.ts-bar{grid-area:bar;display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:10px 16px;border-bottom:1px solid #2a2f38;background:#1a1d23}
.ts-title{margin:0 8px 0 0;font-size:16px;font-weight:650;letter-spacing:.01em}
.ts-group{display:flex;flex-wrap:wrap;gap:4px}
.ts-chip,.ts-theme{appearance:none;font:inherit;color:inherit;cursor:pointer;border:1px solid #343a45;background:#20242b;border-radius:8px;min-height:36px;padding:6px 12px;display:inline-flex;align-items:center;gap:6px}
.ts-chip:hover,.ts-theme:hover{background:#292e37}
.ts-chip[aria-pressed=true],.ts-theme[aria-pressed=true]{background:#2b3f66;border-color:#8ab4ff;color:#fff}
.ts-chip:focus-visible,.ts-theme:focus-visible,.ts-link:focus-visible{outline:2px solid #ffd166;outline-offset:2px}
.ts-chip kbd{font:600 11px/1 ui-monospace,Menlo,monospace;color:#9aa3b2;border:1px solid #3a414d;border-radius:4px;padding:2px 4px}
.ts-link{margin-left:auto;color:#8ab4ff;text-decoration:none;padding:6px 4px}
.ts-link:hover{text-decoration:underline}
.ts-rail{grid-area:rail;display:flex;flex-direction:column;gap:4px;padding:12px;overflow:auto;border-right:1px solid #2a2f38;background:#171a1f}
.ts-theme{width:100%;justify-content:flex-start;text-align:left;min-height:44px}
.ts-name{flex:1}
.ts-dots{display:inline-flex}
.ts-dots i{width:14px;height:14px;border-radius:50%;border:1px solid #00000066;margin-left:-4px}
.ts-dots i:first-child{margin-left:0}
.is-narrow .ts-rail{flex-direction:row;overflow-x:auto;border-right:0;border-bottom:1px solid #2a2f38;padding:8px}
.is-narrow .ts-theme{width:auto;white-space:nowrap;flex:none}
.is-narrow .ts-bar{padding:8px 12px;gap:6px 10px}
.is-narrow .ts-title{display:none}
.ts-stage{grid-area:stage;position:relative;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;overflow:hidden}
.ts-root.is-bare .ts-stage{position:absolute;inset:0}
.ts-device{position:relative;flex:none;overflow:hidden;border-radius:44px;background:#fff;box-shadow:0 0 0 1px #3a414d,0 24px 60px #000a}
.ts-device.is-fill{width:100%;height:100%;border-radius:0;box-shadow:none}
.ts-inner{position:relative;transform-origin:0 0}
.ts-device.is-fill .ts-inner{width:100%;height:100%;transform:none}
.ts-frame{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff;visibility:hidden;pointer-events:none}
.ts-frame.is-active{visibility:visible;pointer-events:auto;z-index:1}
.ts-loading{position:absolute;inset:0;z-index:2;display:grid;place-items:center;background:#f3f4f6;color:#4b5563;pointer-events:none}
.ts-panel{grid-area:panel;overflow:auto;padding:16px 20px;border-left:1px solid #2a2f38;background:#171a1f}
.ts-panel h2{margin:0 0 4px;font-size:18px}
.ts-muted{color:#9aa3b2;margin:4px 0 12px}
.ts-swatches{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin:12px 0}
.ts-swatch{display:flex;align-items:center;gap:6px;font-size:12px;color:#c9ced8}
.ts-swatch i{width:18px;height:18px;border-radius:5px;border:1px solid #ffffff33;flex:none}
.ts-swatch code{margin-left:auto;color:#8b94a4;font-size:11px}
.ts-checks{width:100%;border-collapse:collapse;font-size:12px;margin:8px 0 12px}
.ts-checks td{padding:5px 4px;border-top:1px solid #2a2f38}
.ts-checks td:nth-child(2),.ts-checks td:nth-child(3){text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.ts-checks .is-pass td:nth-child(3){color:#7ddba3}
.ts-checks .is-fail td{color:#ff9f9f}
`;
