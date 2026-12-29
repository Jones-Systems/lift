// 9. There is no editor. You look closer at your own training until you see what you need, then keep exactly that view.
// Learned from maps and saved mail searches: move around first, save the spot you ended up in.
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ALL_TABS, FOCUS_NAMES, NORMAL, R, SPAN_NAMES, TAB_NAMES, WEEKS, WHAT_NAMES, canFocus, fmt, nameOf, plotOf, questionFor, reportId, reportOf, sessionsOf, tell, tidyReport, weekLabel, without, type Focus, type PieceId, type Report, type Span, type TabId, type VersionProps, type What, type Where } from './shared';
import { Btn, Chart, Frame, IconButton, Numbers, OtherTab, SignedOut, Top, Undo, WhereLine, css, useRoomy, useSite, useTrail } from './kit';
import { gaps, texts } from './tokens';

type Kept = { views: readonly PieceId[]; first: PieceId; pinned: readonly PieceId[]; tabs: readonly TabId[]; where: Where };
const FIRST: Kept = { views: [R.lifted, R.strength, R.sets], first: R.lifted, pinned: [], tabs: NORMAL.tabs, where: 'web' };
const OLD: readonly PieceId[] = ['r:lifted:press:26', 'r:lifted:legs:26', 'r:sets:press:12', 'r:minutes:all:4'];
const QUIET = 7;
const SHEET = `
.v9 .lay{display:grid;gap:1.5rem;padding:.25rem 1.25rem 4rem}
.v9.wide .lay{grid-template-columns:15.5rem minmax(0,1fr);gap:0 3.5rem;padding:.5rem 3rem 2rem;max-width:96rem;margin:0 auto}
.v9.slim .rail{order:2;padding-top:1rem}
.v9 .rail{display:flex;flex-direction:column;gap:1.25rem}
.v9 .v{display:block;width:calc(100% + 1.5rem);margin-inline:-.75rem;padding:.5rem .75rem;border-radius:.875rem;min-height:3rem;line-height:1.3}
.v9 .v:hover{background:var(--tint)}
.v9 .v.on{background:var(--quiet)}
.v9 .see{min-width:0;display:flex;flex-direction:column;gap:1rem}
.v9 .sentence label{display:inline-block;max-width:100%}
.v9 .sentence{flex:1 1 0;min-width:0;font-family:var(--title);font-size:1.375rem;line-height:1.9;letter-spacing:-.01em}
.v9.wide .sentence{font-size:1.75rem;line-height:1.5}
.v9 .sentence select{font:inherit;letter-spacing:inherit;color:var(--go);border:0;background:var(--quiet);border-radius:.75rem;padding:.125rem 2rem .125rem .75rem;min-height:2.75rem;cursor:pointer;appearance:none;max-width:100%;background-image:linear-gradient(45deg,transparent 50%,var(--go) 50%),linear-gradient(135deg,var(--go) 50%,transparent 50%);background-size:.4375rem .4375rem;background-position:right 1.1875rem center,right .75rem center;background-repeat:no-repeat;field-sizing:content}
.v9 .top3{display:flex;flex-wrap:wrap;gap:.5rem 3rem;align-items:flex-end;min-height:4.25rem}
.v9 .huge{font-family:var(--num);font-size:2.75rem;line-height:1;letter-spacing:-.03em}
.v9.wide .huge{font-size:3.5rem}
.v9 .wide-bars{display:flex;align-items:flex-end;gap:2px;height:11rem;touch-action:pan-y;cursor:crosshair;user-select:none}
.v9.wide .wide-bars{height:max(11rem,min(17rem,calc(100vh - 34rem)))}
.v9 .wide-bars i{position:relative;flex:1;height:100%;display:flex;align-items:flex-end;padding-inline:min(1%,.5rem)}
.v9 .wide-bars i::before{content:"";width:100%;height:max(2px,var(--v));background:var(--mid);border-radius:4px 4px 0 0;transition:height .35s ease-out,background .12s}
.v9 .wide-bars i:hover::before{background:color-mix(in srgb,var(--mid),var(--ink) 35%)}
.v9 .wide-bars i.in::before{background:var(--go)}
.v9 .wide-bars i u{position:absolute;left:0;right:0;bottom:var(--was);height:3px;border-radius:2px;background:var(--ink)}
.v9 .under{display:flex;flex-wrap:wrap;gap:.75rem 3rem;align-items:flex-start;min-height:5.5rem}
.v9 .keepbar{display:flex;flex-wrap:wrap;gap:.625rem 1.25rem;align-items:center;background:var(--quiet);border-radius:1.25rem;padding:.75rem 1.25rem;min-height:4.25rem}
.v9 .keepbar .btn:not(.go):not(.bare):not(.on){background:var(--bg)}
.v9 .mark{display:inline-block;width:1rem;height:3px;border-radius:2px;background:var(--ink);vertical-align:middle;margin-right:.5rem}
`;
type Look = { report: Report; range: readonly [number, number] | null; against: boolean };
const at = (id: PieceId): Look => ({ report: reportOf(id)!, range: null, against: false });

export function V9({ state }: VersionProps) {
  const wide = useRoomy(), site = useSite(9), [empty, setEmpty] = useState(state === 'empty');
  const kept = useTrail<Kept>(state === 'many' ? { ...FIRST, views: [...FIRST.views, R.pressing, R.alignment, ...OLD] } : state === 'later' ? { ...FIRST, views: [R.pressing, ...FIRST.views], first: R.pressing, pinned: [R.pressing] } : FIRST);
  const [steps, setSteps] = useState<readonly Look[]>([]), [look, setLook] = useState<Look>(state === 'change' ? { report: { what: 'lifted', focus: 'all', span: 12 }, range: [8, 10], against: true } : at(state === 'report' ? R.pressing : kept.now.first));
  const [tools, setTools] = useState<'tabs' | null>(null), box = useRef<HTMLDivElement>(null), anchor = useRef<number | null>(null);
  const { views, first, pinned, tabs, where } = kept.now, { report, range, against } = look, id = reportId(report), isKept = views.includes(id), plot = plotOf(report), said = tell(report);
  const go = (next: Look, step = true) => { if (step) setSteps([...steps.slice(-19), look]); setLook(next); };
  const open = (view: PieceId) => { setSteps([]); setLook(at(view)); setTools(null); site.go('start'); };
  const set = (patch: Partial<Report>) => go({ report: tidyReport({ ...report, ...patch }), range: null, against: patch.what || patch.span === 26 ? false : against });
  const bars = plot.form === 'bars' || plot.form === 'dots' ? plot : null, start = WEEKS.length - report.span, canAgainst = !!bars && start - report.span >= 0;
  const values = bars?.values ?? [], older = canAgainst ? plotOf({ ...report, span: 26 }) : null, before = older && (older.form === 'bars' || older.form === 'dots') ? older.values.slice(start - report.span, start) : [];
  const top = Math.max(1, ...values, ...(against ? before : [])), [from, to] = range ?? [0, values.length - 1], chosen = values.slice(from, to + 1), total = chosen.reduce((a, b) => a + b, 0), beforeTotal = before.slice(from, to + 1).reduce((a, b) => a + b, 0);
  const sessions = bars && range ? chosen.flatMap((_, i) => sessionsOf(start + from + i)) : [];
  const where_ = (e: PointerEvent) => { const rect = box.current!.getBoundingClientRect(); return Math.max(0, Math.min(values.length - 1, Math.floor(((e.clientX - rect.left) / rect.width) * values.length))); };
  const down = (e: PointerEvent) => { const i = where_(e); anchor.current = i; if (range && range[0] === i && range[1] === i) go({ ...look, range: null }); else go({ ...look, range: [i, i] }); };
  const drag = (e: PointerEvent) => { if (anchor.current === null || !(e.buttons & 1)) return; const i = where_(e), a = anchor.current, next: [number, number] = [Math.min(a, i), Math.max(a, i)]; if (!range || next[0] !== range[0] || next[1] !== range[1]) setLook({ ...look, range: next }); };
  const key = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (e.key === 'Escape' && range) { go({ ...look, range: null }); return; } if (!by) return; e.preventDefault();
    const [a, b] = range ?? [values.length, values.length], max = values.length - 1;
    if (e.shiftKey && range) setLook({ ...look, range: by > 0 ? [a, Math.min(max, b + 1)] : [Math.max(0, a - 1), b] }); else { const i = Math.max(0, Math.min(max, (by > 0 && !range ? 0 : a + by))); setLook({ ...look, range: [i, i] }); }
  };
  const keep = (as: 'first' | 'tab' | 'list') => kept.change({ ...kept.now, views: isKept ? views : [id, ...views], first: as === 'first' ? id : first, pinned: as === 'tab' && !pinned.includes(id) ? [...pinned, id] : pinned }, 'keep', as === 'first' ? 'This opens first now.' : as === 'tab' ? `${said.title} has its own tab.` : 'Kept in your views.');
  if (site.out) return <Frame v={9} skin="cli" sheet={SHEET}><SignedOut onIn={() => { site.enter(); setLook(at(first)); setSteps([]); }} kept="Your views are kept. The one you chose opens first." /></Frame>;
  const unit = bars?.unit ?? '';
  return (
    <Frame v={9} skin="cli" sheet={SHEET}>
      <Top tabs={tabs} tab={site.tab} onTab={site.go} sample={!empty} onOut={site.leave} menu={[{ label: 'Choose my tabs', act: () => { site.go('start'); setTools('tabs'); } }]}>
        <nav className="tabs" aria-label="Main">{tabs.map((tab) => <button type="button" key={tab} className="tab" aria-current={site.tab === tab && !(tab === 'start' && pinned.includes(id)) ? 'page' : undefined} onClick={() => (tab === 'start' ? open(first) : site.go(tab))}>{TAB_NAMES[tab]}</button>)}
          {pinned.map((view) => <button type="button" key={view} className="tab" aria-current={site.tab === 'start' && id === view ? 'page' : undefined} onClick={() => open(view)}>{nameOf(view)}</button>)}</nav>
      </Top>
      {site.tab !== 'start' ? <OtherTab tab={site.tab} empty={empty} /> : (
        <div className="lay">
          <aside className="rail" aria-label="Your views">
            <div><h2 className="h" style={{ paddingBottom: gaps.s8 }}>Your views</h2>
              {views.slice(0, QUIET + 2).map((view) => <button type="button" key={view} className={`v ${view === id ? 'on' : ''}`} aria-current={view === id ? 'true' : undefined} onClick={() => open(view)}><b>{nameOf(view)}</b>{reportOf(view)!.what !== 'strength' ? <span className="soft">, {reportOf(view)!.span === 26 ? '6 months' : `${reportOf(view)!.span} weeks`}</span> : null}{view === first ? <><br /><span className="soft small">Opens first</span></> : null}</button>)}</div>
            {views.length > QUIET ? <div className="stack" style={{ gap: gaps.s8, alignItems: 'flex-start' }}><p>Four of these haven’t been opened since October.</p><Btn kind="sm" onClick={() => kept.change({ ...kept.now, views: views.filter((view) => !OLD.includes(view)) }, 'rail', 'Four views are put away.')}>Put those away</Btn></div> : null}
            <Undo at="rail" of={kept} />
            <div className="stack" style={{ gap: gaps.s12, alignItems: 'flex-start' }}><Btn kind="bare sm" aria-expanded={tools === 'tabs'} onClick={() => setTools(tools ? null : 'tabs')}>Tabs and phone</Btn>
              {tools ? <><div className="row" style={{ gap: gaps.s6 }}>{ALL_TABS.filter((tab) => tab !== 'start').map((tab) => <Btn key={tab} kind="sm" on={tabs.includes(tab)} onClick={() => kept.change({ ...kept.now, tabs: tabs.includes(tab) ? without(tabs, tab) : [...tabs, tab] }, 'rail', tabs.includes(tab) ? `${TAB_NAMES[tab]} is put away.` : `${TAB_NAMES[tab]} is at the top.`)}>{TAB_NAMES[tab]}</Btn>)}</div>
                <WhereLine where={where} onWhere={(next) => kept.change({ ...kept.now, where: next }, 'rail', next === 'both' ? 'Your phone shows these views too.' : 'Only this website now.')} /><Btn kind="bare sm" onClick={() => { kept.change(FIRST, 'rail', 'Back to how Form set it.'); setLook(at(FIRST.first)); }}>Back to how Form set it</Btn></> : null}</div>
          </aside>
          <section className="see">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <h1 className="sentence"><label><span className="vh">Show</span><select value={report.what} onChange={(e) => set({ what: e.target.value as What })}>{(Object.keys(WHAT_NAMES) as What[]).map((what) => <option key={what} value={what}>{WHAT_NAMES[what]}</option>)}</select></label>
                {canFocus(report.what) ? <>{' '}for <label><span className="vh">Which movements</span><select value={report.focus} onChange={(e) => set({ focus: e.target.value as Focus })}>{(Object.keys(FOCUS_NAMES) as Focus[]).map((focus) => <option key={focus} value={focus}>{FOCUS_NAMES[focus]}</option>)}</select></label></> : null}
                {report.what === 'strength' ? ' by month' : <>{' '}over <label><span className="vh">How far back</span><select value={report.span} onChange={(e) => set({ span: Number(e.target.value) as Span })}>{([4, 12, 26] as Span[]).map((span) => <option key={span} value={span}>{SPAN_NAMES[span]}</option>)}</select></label></>}</h1>
              <IconButton name="toLeft" label="Back one step" disabled={steps.length === 0} onClick={() => { setLook(steps[steps.length - 1]); setSteps(steps.slice(0, -1)); }} />
            </div>
            {empty ? <div className="stack" style={{ alignItems: 'flex-start', padding: `${gaps.s48} 0` }}><p className="huge">0</p><p className="say">Your first session draws the first bar here, a minute after you save it. You can keep views before then.</p><Btn onClick={() => setEmpty(false)}>See it with sample numbers</Btn></div> : bars ? (
              <>
                <div className="top3">
                  <p><span className="huge">{fmt(total)}</span> {unit}<br /><span className="soft">{range ? (from === to ? `week of ${weekLabel(start + from)}` : `${to - from + 1} weeks, ${weekLabel(start + from)} to the week of ${weekLabel(start + to)}`) : `in ${SPAN_NAMES[report.span]}`}</span></p>
                  {against ? <p><span className="huge soft">{fmt(beforeTotal)}</span> {unit}<br /><span className="soft"><i className="mark" />{report.span} weeks earlier</span></p> : null}
                  {range ? <Btn kind="sm" onClick={() => go({ ...look, range: null })}>Show all of it</Btn> : null}
                </div>
                <div>
                  <div ref={box} className="wide-bars" role="slider" tabIndex={0} aria-label={`${said.title} by week. Arrow keys choose a week, Shift with an arrow key takes in more.`} aria-valuemin={0} aria-valuemax={values.length - 1} aria-valuenow={from} aria-valuetext={range ? `${weekLabel(start + from)}${from === to ? '' : ` to ${weekLabel(start + to)}`}: ${fmt(total)} ${unit}` : `All weeks: ${fmt(total)} ${unit}`}
                    onPointerDown={down} onPointerMove={drag} onPointerUp={() => { anchor.current = null; }} onKeyDown={key}>
                    {values.map((value, i) => <i key={i} className={range && i >= from && i <= to ? 'in' : ''} style={css({ '--v': `${(value / top) * 100}%`, '--was': `${((before[i] ?? 0) / top) * 100}%` })}>{against ? <u /> : null}</i>)}
                  </div>
                  <div className="axis" aria-hidden="true"><span>{weekLabel(start)}</span><span>{weekLabel(start + Math.floor(values.length / 2))}</span><span>{weekLabel(25)}</span></div>
                </div>
                <div className="under">{range ? (sessions.length === 0 ? <p>No sessions were logged {from === to ? 'that week' : 'in those weeks'}.</p> : sessions.length > 4 ? <p className="say">{sessions.length} sessions, {fmt(sessions.reduce((a, s) => a + s.minutes, 0))} minutes. The longest was {(() => { const s = [...sessions].sort((a, b) => b.minutes - a.minutes)[0]; return `${s.title.toLowerCase()} on ${s.date}, ${s.minutes} minutes`; })()}.</p>
                  : sessions.map((s) => <p key={s.id}><b>{s.title}</b><br />{s.day}, {s.date}<br /><span className="soft">{s.minutes} min, {fmt(s.lifted)} lb</span></p>)) : <p className="soft">{wide ? 'Click a week to look inside it. Drag across several to add them up.' : 'Tap a week to look inside it. Slide across to add several up.'}</p>}</div>
                <div className="row"><Btn kind="sm" on={against} disabled={!canAgainst} onClick={() => go({ ...look, against: !against })}>{canAgainst ? `Against the ${report.span} weeks before` : 'Nothing earlier to compare with'}</Btn></div>
              </>
            ) : <><p className="say" style={{ fontSize: texts.s19 }}>{said.say}</p><Chart report={report} tall={wide ? '16rem' : '10rem'} />{said.care ? <p className="soft">{said.care}</p> : null}<Numbers report={report} /></>}
            <div className="keepbar">
              {isKept && id === first ? <span className="grow">This is the view that opens first.{pinned.includes(id) ? ' It has its own tab too.' : ''}</span> : <span className="grow" style={{ flexBasis: '14rem' }}>{isKept ? <b>{said.title}</b> : <><b>You’re just looking.</b> Nothing has changed yet.</>}<br /><span className="soft">It answers “{questionFor(report)}”</span></span>}
              {id === first ? null : <Btn kind="go" onClick={() => keep('first')}>Open to this</Btn>}
              {pinned.includes(id) ? <Btn onClick={() => kept.change({ ...kept.now, pinned: without(pinned, id) }, 'keep', 'Its tab is gone. The view is still kept.')}>Remove its tab</Btn> : <Btn onClick={() => keep('tab')}>Give it a tab</Btn>}
              {isKept ? (id === first ? null : <Btn kind="bare" onClick={() => kept.change({ ...kept.now, views: without(views, id), pinned: without(pinned, id) }, 'keep', 'No longer kept.')}>Stop keeping</Btn>) : <Btn onClick={() => keep('list')}>Just keep it</Btn>}
              <Undo at="keep" of={kept} />
            </div>
          </section>
        </div>
      )}
    </Frame>
  );
}
