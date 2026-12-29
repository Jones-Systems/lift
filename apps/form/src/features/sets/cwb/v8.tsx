// 8. Website and phone lie side by side, both live, and you move things from one to the other. Learned from arranging two
// monitors: you see both screens, so there is never a question about which one a change is for.
import { useState } from 'react';
import { ALL_TABS, CATALOG, NEXT, NORMAL, QUESTIONS, R, TAB_NAMES, ask, moved, nameOf, placed, reportId, reportOf, tell, without, type PieceId, type TabId, type VersionProps } from './shared';
import { Btn, CareNote, Chart, Frame, IconButton, OtherTab, Piece, SignedOut, Stacks, Top, Undo, cantSay, useRoomy, useSite, useTrail } from './kit';
import { gaps } from './tokens';

type Screen = 'web' | 'phone';
type Both = { web: readonly PieceId[]; phone: readonly PieceId[]; webTabs: readonly TabId[]; phoneTabs: readonly TabId[] };
const FIRST: Both = { web: [R.lifted, R.strength, R.sets, 'next'], phone: ['next', R.alignment], webTabs: NORMAL.tabs, phoneTabs: ['start', 'plan', 'coach'] };
const HOLDS: Record<Screen, number> = { web: 6, phone: 3 }, TABS_HOLD: Record<Screen, number> = { web: 7, phone: 5 };
const NAMES: Record<Screen, string> = { web: 'This website', phone: 'Your phone' };
const SHEET = `
.v8 .home{padding:.5rem 1.25rem 4rem;max-width:92rem;margin:0 auto}
.v8.wide .home{padding:.5rem 3rem 3rem}
.v8 .strip{display:flex;flex-wrap:wrap;gap:1.25rem 3.5rem;align-items:flex-end;padding-bottom:2rem}
.v8 .strip .act{margin-left:auto}
.v8.slim .strip .act{margin-left:0}
.v8 .flow{display:grid;gap:2.25rem}
.v8.wide .flow{grid-template-columns:minmax(0,1fr) 17rem;gap:3.5rem;align-items:start}
.v8 .mini{border-radius:2rem;min-height:26rem;padding:1.5rem 1.25rem;gap:1.25rem;background:#fff}
.v8 .mini.new{min-height:20rem}
.v8 .mini .foot{margin-top:auto;display:flex;justify-content:space-around;color:var(--soft);font-family:var(--t6);font-size:1rem}
.v8 .part{display:flex;flex-direction:column;gap:.375rem;min-width:0}
.v8 .arr{display:grid;gap:1.25rem}
.v8.wide .arr{grid-template-columns:minmax(0,1fr) 19rem;gap:1.25rem 3rem;align-items:start}
.v8 .scr{background:#fff;display:flex;flex-direction:column;min-width:0;box-shadow:0 .5rem 2rem color-mix(in srgb,var(--ink),transparent 90%),0 0 0 1.5px color-mix(in srgb,var(--ink),transparent 78%);transition:box-shadow .16s}
.v8 .scr.web{border-radius:1rem;min-height:27rem}
.v8 .scr.phone{border-radius:2.25rem;min-height:27rem}
.v8 .scr.drop{box-shadow:0 0 0 3px var(--go)}
.v8 .bar{display:flex;flex-wrap:wrap;gap:.125rem;padding:.625rem .75rem}
.v8 .scr.phone .bar{order:2;margin-top:auto;justify-content:space-around;padding:.5rem .75rem .875rem}
.v8 .bar .t{min-height:2.75rem;padding:.25rem .75rem;border-radius:1.25rem;font-size:1rem;font-family:var(--t6);color:var(--soft)}
.v8 .bar .t:hover{background:var(--tint)}
.v8 .bar .t.on{background:var(--quiet);color:var(--ink)}
.v8 .it>*{min-width:0}
.v8 .holds{grid-template-columns:minmax(0,1fr);flex:1;padding:.375rem .625rem .75rem;display:grid;gap:.375rem;align-content:start}
.v8.wide .scr.web .holds{grid-template-columns:1fr 1fr}
.v8 .it{display:grid;gap:.25rem;padding:.75rem;border-radius:.875rem;text-align:left;width:100%;align-content:start;min-height:4rem;transition:background .16s}
.v8 .it:hover,.v8 .it.twin{background:var(--tint)}
.v8 .it.sel{background:var(--quiet);box-shadow:inset 0 0 0 2px var(--go)}
.v8 .it .top2{display:flex;justify-content:space-between;gap:.5rem;align-items:baseline;flex-wrap:wrap}
.v8 .it .big{font-size:1.5rem}
.v8 .moves span{display:block}
.v8 .mini .plot{margin-top:.5rem}
.v8 .fixedgo{margin:.75rem .75rem 0;padding:.625rem 1rem;border-radius:1.25rem;background:var(--tint);font-size:1rem;color:var(--soft)}
.v8 .panel{background:var(--quiet);border-radius:1.25rem;padding:1rem 1.25rem;display:flex;flex-wrap:wrap;gap:.625rem 1.5rem;align-items:center;min-height:4.75rem}
.v8 .panel .btn:not(.on):not(.go):not(.bare){background:var(--bg)}
.v8.wide .panel{grid-column:1/-1}
.v8.slim .panel{position:sticky;bottom:0;z-index:10;border-radius:1.25rem 1.25rem 0 0;margin-inline:-1.25rem;box-shadow:0 -.75rem 2rem color-mix(in srgb,var(--ink),transparent 86%)}
.v8 .shelf{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}
.v8.wide .shelf{grid-column:1/-1}
.v8 .wait{display:flex;flex-wrap:wrap;gap:.75rem 1.5rem;align-items:center;justify-content:space-between}
.v8 .big2{font-family:var(--num);font-size:2.75rem;line-height:1;letter-spacing:-.03em}
`;
/** What the phone has room for under a piece's own words: the movements of the next session, or the chart. */
function PhoneMore({ id, small }: { id: PieceId; small?: boolean }) {
  const report = reportOf(id);
  if (report) return <Chart report={report} tall={report.what === 'strength' ? '6.5rem' : '4.5rem'} plain />;
  return id === 'next' ? <span className="moves soft small">{NEXT.moves.map((move, i) => <span key={move}>{small ? move : `${move}, ${NEXT.sets[i]}`}</span>)}</span> : null;
}
/** What a new account's phone says, until there is something to show. */
const waiting = (id: PieceId) => (id === 'next' ? 'No session is planned yet. Coach can suggest a first one.' : id === 'coach' ? 'One question to start with' : id === 'week' ? 'Shows once you have a plan' : reportOf(id)?.what === 'alignment' ? 'Marks each day you do ten minutes of it.' : 'Fills in as you train');
const same = (a: readonly string[], b: readonly string[]) => a.join() === b.join();

export function V8({ state }: VersionProps) {
  const wide = useRoomy(), site = useSite(8), [empty, setEmpty] = useState(state === 'empty');
  const full: Both = { ...FIRST, phone: ['next', R.alignment, R.minutes], web: [...FIRST.web, R.pressing, R.minutes] };
  const kept = useTrail<Both>(state === 'later' ? { ...FIRST, phone: ['next', R.alignment, R.minutes] } : state === 'many' ? full : FIRST);
  const draft = useTrail<Both>(kept.now), [arranging, setArranging] = useState(state === 'change' || state === 'report' || state === 'many'), [sel, setSel] = useState<PieceId | null>(state === 'change' ? R.sets : state === 'many' ? R.sets : null), [drag, setDrag] = useState<{ id: PieceId } | null>(null), [over, setOver] = useState<Screen | null>(null), [side, setSide] = useState<Screen>(state === 'many' ? 'phone' : 'web');
  const [tabFor, setTabFor] = useState<Screen | null>(null), [asking, setAsking] = useState(state === 'report'), [words, setWords] = useState(''), [reply, setReply] = useState<'care' | string | null>(null), [full_, setFull] = useState<{ on: Screen; id: PieceId } | null>(state === 'many' ? { on: 'phone', id: R.sets } : null), [merged, setMerged] = useState(state === 'later');
  const now = draft.now, webNew = !same(now.web, kept.now.web) || !same(now.webTabs, kept.now.webTabs), phoneNew = !same(now.phone, kept.now.phone) || !same(now.phoneTabs, kept.now.phoneTabs);
  const show = () => { draft.change(kept.now, 'quiet', ''); setArranging(true); };
  const set = (next: Both, say: string) => { draft.change(next, 'panel', say); setFull(null); };
  const toggle = (on: Screen, id: PieceId) => {
    if (now[on].includes(id)) { set({ ...now, [on]: without(now[on], id) }, `${nameOf(id)} is off ${NAMES[on].toLowerCase()}.`); return; }
    if (now[on].length >= HOLDS[on]) { setFull({ on, id }); return; }
    set({ ...now, [on]: [...now[on], id] }, `${nameOf(id)} is on ${NAMES[on].toLowerCase()} too.`);
  };
  const drop = (on: Screen, before: PieceId | null) => {
    setOver(null); if (!drag) return; const { id } = drag; setDrag(null); setSel(id); if (before === id) return;
    if (!now[on].includes(id) && now[on].length >= HOLDS[on]) { setFull({ on, id }); return; }
    set({ ...now, [on]: placed(now[on], id, before) }, now[on].includes(id) ? 'Moved.' : `${nameOf(id)} is on ${NAMES[on].toLowerCase()} too.`);
  };
  const put = (text: string) => {
    const said = ask(text); setReply(null);
    if (said.kind !== 'report') { if (said.kind === 'tabs') { setAsking(false); setTabFor('web'); } else setReply(said.kind === 'care' ? 'care' : cantSay(said.about)); return; }
    const id = reportId(said.report); setAsking(false); setWords(''); setSel(id);
    if (!now.web.includes(id)) { if (now.web.length >= HOLDS.web) setFull({ on: 'web', id }); else set({ ...now, web: [id, ...now.web] }, `${nameOf(id)} is on this website.`); }
  };
  const save = () => { kept.change(now, 'saved', phoneNew ? 'Saved. Your phone changes the next time you open Form on it.' : 'Saved on this website.'); setArranging(false); setSel(null); setTabFor(null); setMerged(false); };
  if (site.out) return <Frame v={8} skin="cli" sheet={SHEET}><SignedOut onIn={site.enter} kept="Both screens are kept as you saved them." /></Frame>;
  const both = (id: PieceId) => now.web.includes(id) && now.phone.includes(id), shelf = [...CATALOG, ...[sel].filter((id): id is PieceId => !!id && !CATALOG.includes(id))].filter((id) => !now.web.includes(id) && !now.phone.includes(id));
  const item = (id: PieceId, on: Screen) => {
    const report = reportOf(id), said = report ? tell(report) : null;
    return (
      <button type="button" key={id} className={`it ${sel === id ? 'sel' : ''}`} aria-pressed={sel === id} draggable onDragStart={(e) => { setDrag({ id }); e.dataTransfer.effectAllowed = 'copyMove'; }} onDragEnd={() => { setDrag(null); setOver(null); }}
        onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(on); } }} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); drop(on, id); }} onClick={() => { setSel(sel === id ? null : id); setTabFor(null); setFull(null); }}>
        <span className="top2"><b>{nameOf(id)}</b>{both(id) ? <span className="soft small">On both</span> : null}</span>
        {said && report && !empty ? <><span><span className="big">{said.big}</span> <span className="soft small">{said.bigNote}</span></span>{on === 'phone' ? <PhoneMore id={id} /> : report.what !== 'sets' ? <Chart report={report} tall={report.what === 'strength' ? '6.5rem' : '3.5rem'} plain /> : null}</> : <span className="soft small">{empty ? waiting(id) : id === 'week' ? 'Seven days, side by side' : id === 'coach' ? 'One question, two answers' : 'Upper body tomorrow, 42 min'}</span>}
        {on === 'phone' && !said && !empty ? <PhoneMore id={id} /> : null}
      </button>
    );
  };
  const screen = (on: Screen) => (
    <section key={on} aria-label={NAMES[on]} className="stack" style={{ gap: gaps.s8 }}>
      {wide ? <p className="row" style={{ justifyContent: 'space-between' }}><b>{NAMES[on]}</b><span className="soft">{now[on].length} of {HOLDS[on]}</span></p> : null}
      <div className={`scr ${on} ${over === on ? 'drop' : ''}`} onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(on); } }} onDragLeave={() => setOver(null)} onDrop={(e) => { e.preventDefault(); drop(on, null); }}>
        <div className="bar">{now[on === 'web' ? 'webTabs' : 'phoneTabs'].map((id) => <button type="button" key={id} className={`t ${id === 'start' ? 'on' : ''}`} onClick={() => { setTabFor(on); setSel(null); }}>{TAB_NAMES[id]}</button>)}</div>
        <p className="fixedgo">The Start button always stays here</p>
        <div className="holds">{now[on].map((id) => item(id, on))}{now[on].length === 0 ? <p className="soft" style={{ padding: gaps.s12 }}>Nothing but Start. {wide ? 'Drag something here.' : 'Choose something below.'}</p> : null}</div>
      </div>
    </section>
  );
  return (
    <Frame v={8} skin="cli" sheet={SHEET}>
      <Top tabs={kept.now.webTabs} tab={site.tab} onTab={(tab) => { site.go(tab); setArranging(false); }} sample={!empty} onOut={site.leave} menu={[{ label: 'Website and phone', act: () => { site.go('start'); show(); } }]} />
      {site.tab !== 'start' ? <OtherTab tab={site.tab} empty={empty} /> : arranging ? (
        <div className="home stack arrive">
          <div className="wait"><h1 className="title">What shows where</h1>
            <div className="row">{webNew || phoneNew ? <><span className="soft">Not saved yet: {[webNew ? 'website' : '', phoneNew ? 'phone' : ''].filter(Boolean).join(' and ')}</span><Btn kind="go" onClick={save}>Save</Btn><Btn onClick={() => { setArranging(false); setSel(null); }}>Leave it as it was</Btn></> : <Btn onClick={() => setArranging(false)}>Back to my page</Btn>}</div></div>
          {merged ? <div className="panel"><span className="grow">On Friday you added <b>Minutes</b> on your phone, while this page was open here. Nothing was lost: it’s on your phone, and this website is as you left it.</span><Btn kind="sm" onClick={() => { setSel(R.minutes); setMerged(false); }}>Show me</Btn></div> : null}
          {wide ? null : <div className="row" role="group" aria-label="Which screen">{(['web', 'phone'] as Screen[]).map((on) => <Btn key={on} on={side === on} onClick={() => setSide(on)}>{NAMES[on]}, {now[on].length} of {HOLDS[on]}</Btn>)}</div>}
          <div className="arr">
            {wide ? [screen('web'), screen('phone')] : screen(side)}
            <div className="shelf"><span className="soft">On neither:</span>{shelf.map((id) => <span key={id} draggable onDragStart={() => setDrag({ id })} onDragEnd={() => { setDrag(null); setOver(null); }}><Btn kind="sm" on={sel === id} onClick={() => { setSel(sel === id ? null : id); setTabFor(null); setFull(null); setAsking(false); }}>{nameOf(id)}</Btn></span>)}<Btn kind="bare sm" onClick={() => { setAsking(true); setSel(null); setTabFor(null); }}>Ask for a new report</Btn></div>
            <div className="panel">
              {full_ ? <><span>{NAMES[full_.on]} holds {HOLDS[full_.on]}, so it stays quick to read. {nameOf(full_.id)} can take the place of</span>{now[full_.on].map((id) => <Btn key={id} kind="sm" onClick={() => set({ ...now, [full_.on]: now[full_.on].map((x) => (x === id ? full_.id : x)) }, `${nameOf(full_.id)} took the place of ${nameOf(id).toLowerCase()}.`)}>{nameOf(id)}</Btn>)}<Btn kind="bare sm" onClick={() => setFull(null)}>Leave it</Btn></>
                : asking ? <><form className="row grow" style={{ flexBasis: '24rem' }} onSubmit={(e) => { e.preventDefault(); if (words.trim()) put(words); }}><input className="field grow" style={{ width: 'auto' }} autoFocus aria-label="What do you want to know?" placeholder="What do you want to know?" value={words} onChange={(e) => setWords(e.target.value)} /><Btn type="submit" kind="go sm" disabled={!words.trim()}>Make it</Btn></form>{QUESTIONS.slice(0, wide ? 2 : 1).map((q) => <Btn key={q} kind="sm" onClick={() => put(q)}>{q}</Btn>)}{reply === 'care' ? <CareNote /> : reply ? <span>{reply} Try one of the questions here.</span> : null}</>
                  : tabFor ? <><b>Tabs on {NAMES[tabFor].toLowerCase()}</b>{ALL_TABS.filter((id) => id !== 'start').map((id) => { const key = tabFor === 'web' ? 'webTabs' : 'phoneTabs', has = now[key].includes(id); return <Btn key={id} kind="sm" on={has} disabled={!has && now[key].length >= TABS_HOLD[tabFor]} onClick={() => set({ ...now, [key]: has ? without(now[key], id) : [...now[key], id] }, has ? `${TAB_NAMES[id]} is off ${NAMES[tabFor].toLowerCase()}.` : `${TAB_NAMES[id]} is on ${NAMES[tabFor].toLowerCase()}.`)}>{TAB_NAMES[id]}</Btn>; })}</>
                    : sel ? <><b>{nameOf(sel)} shows on</b>{(['web', 'phone'] as Screen[]).map((on) => <Btn key={on} kind="sm" on={now[on].includes(sel)} onClick={() => toggle(on, sel)}>{NAMES[on]}</Btn>)}{(wide ? (now.web.includes(sel) ? 'web' : 'phone') : side) && now[wide ? (now.web.includes(sel) ? 'web' : 'phone') : side].includes(sel) ? (() => { const on: Screen = wide ? (now.web.includes(sel) ? 'web' : 'phone') : side; return <span className="row" style={{ gap: 0 }}><IconButton name="up" label="Move earlier" onClick={() => set({ ...now, [on]: moved(now[on], sel, -1) }, 'Moved earlier.')} /><IconButton name="down" label="Move later" onClick={() => set({ ...now, [on]: moved(now[on], sel, 1) }, 'Moved later.')} /></span>; })() : null}</>
                      : <span className="soft">{wide ? 'Drag something from one screen to the other, or click it to choose where it shows. Click a tab to change the tabs.' : 'Tap something to choose where it shows. Tap a tab to change the tabs.'}</span>}
              <Undo at="panel" of={draft} />
            </div>
          </div>
          <div><Btn kind="bare" onClick={() => set(FIRST, 'Both screens are how Form set them.')}>Put both back to how Form set them</Btn></div>
        </div>
      ) : (
        <div className="home arrive">
          <div className="strip">
            {empty ? <h1 className="title">Numbers start with your first session.</h1> : <><p><span className="big2">14,200</span> lb<br /><span className="soft">this week</span></p><p><span className="big2">118</span> min<br /><span className="soft">in 3 sessions</span></p><p><span className="big2">3</span> days<br /><span className="soft">of alignment work</span></p></>}
            <div className="row act"><Undo at="saved" of={kept} />{empty ? <Btn onClick={() => setEmpty(false)}>See it with sample numbers</Btn> : null}</div>
          </div>
          {merged ? <div className="panel" style={{ marginBottom: gaps.s32 }}><span className="grow">On Friday you added <b>Minutes</b> on your phone. This website is as you left it.</span><Btn kind="sm" onClick={show}>Look at both</Btn><Btn kind="bare sm" onClick={() => setMerged(false)}>All right</Btn></div> : null}
          <div className="flow"><Stacks ids={kept.now.web} gap="3rem">{(id) => <section key={id} className="part" aria-label={nameOf(id)}><h2 className="h">{nameOf(id)}</h2><Piece id={id} empty={empty} quiet onPlan={() => site.go('coach')} /></section>}</Stacks>
            <aside className="stack" style={{ gap: gaps.s12 }} aria-label="What your phone shows"><p className="soft">On your phone now</p>
              <div className={`scr mini ${empty ? 'new' : ''}`}>{kept.now.phone.map((id) => { const report = reportOf(id), said = report ? tell(report) : null; return <div key={id}><b>{nameOf(id)}</b><br />{said && !empty ? <><span className="big">{said.big}</span><br /><span className="soft">{said.bigNote}</span></> : <span className="soft">{empty ? waiting(id) : id === 'week' ? 'Seven days, side by side' : id === 'coach' ? 'One question, two answers' : 'Upper body tomorrow, 42 min'}</span>}{empty ? null : <PhoneMore id={id} small />}</div>; })}<p className="foot">{kept.now.phoneTabs.slice(0, 3).map((id) => <span key={id}>{TAB_NAMES[id]}</span>)}</p></div>
              <Btn onClick={show}>Change what shows where</Btn></aside></div>
        </div>
      )}
    </Frame>
  );
}
