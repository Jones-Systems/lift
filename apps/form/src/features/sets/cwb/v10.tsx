// 10. One row for each thing you follow, with the same twelve weeks lined up down the page. Form keeps it tidy, but only
// by asking: each suggestion sits in the margin beside the row it is about, with its reason, until you say yes or no.
import { useState } from 'react';
import { ALL_TABS, CROWDED, NORMAL, R, TAB_NAMES, ask, nameOf, reportId, reportOf, tell, without, type PieceId, type TabId, type VersionProps, type Where } from './shared';
import { Btn, CareNote, Chart, Frame, OtherTab, Piece, SameWeeks, SignedOut, Top, WhereLine, cantSay, useSite } from './kit';
import { gaps, sizes } from './tokens';

type Op = { do: 'add' | 'remove' | 'first'; piece: PieceId } | { do: 'tab-add'; tab: TabId } | { do: 'tab-remove'; tab: TabId };
type Idea = { id: string; op: Op; why: string };
type Done = { id: string; op: Op; say: string; when: string; at: number };
type Now = { pieces: readonly PieceId[]; tabs: readonly TabId[] };
const same = (a: Op, b: Op) => JSON.stringify(a) === JSON.stringify(b);
const apply = (now: Now, op: Op, at = -1): Now => {
  if (op.do === 'tab-add') return { ...now, tabs: now.tabs.includes(op.tab) ? now.tabs : [...now.tabs, op.tab] };
  if (op.do === 'tab-remove') return { ...now, tabs: without(now.tabs, op.tab) };
  const rest = without(now.pieces, op.piece);
  if (op.do === 'remove') return { ...now, pieces: rest };
  const to = op.do === 'first' ? 0 : at < 0 ? rest.length : at;
  return { ...now, pieces: [...rest.slice(0, to), op.piece, ...rest.slice(to)] };
};
/** The opposite of one change, so any of them can be put back later without touching the others. */
const reverse = (now: Now, done: Done): Now => {
  const { op, at } = done;
  if (op.do === 'tab-add') return apply(now, { do: 'tab-remove', tab: op.tab });
  if (op.do === 'tab-remove') return apply(now, { do: 'tab-add', tab: op.tab });
  if (op.do === 'add' || at < 0) return apply(now, { do: 'remove', piece: op.piece });
  return apply(now, { do: 'add', piece: op.piece }, at);
};
const sayOf = (op: Op, done = false) => {
  if (op.do === 'tab-add') return `${done ? 'Added' : 'Add'} the ${TAB_NAMES[op.tab]} tab`;
  if (op.do === 'tab-remove') return `Put away the ${TAB_NAMES[op.tab]} tab`;
  const name = nameOf(op.piece).toLowerCase();
  return op.do === 'add' ? `${done ? 'Added' : 'Add'} ${name}` : op.do === 'remove' ? `${done ? 'Took off' : 'Take off'} ${name}` : `Put ${name} at the top`;
};
const IDEAS: readonly Idea[] = [
  { id: 'i1', op: { do: 'add', piece: R.pressing }, why: 'You’ve looked up bench press on five Sundays in a row.' },
  { id: 'i2', op: { do: 'remove', piece: R.minutes }, why: 'You’ve scrolled past it since October.' },
  { id: 'i3', op: { do: 'tab-remove', tab: 'community' }, why: 'You haven’t opened it since you joined.' },
];
const TIDY: readonly Idea[] = [R.minutes, R.strength, R.legs, 'coach', 'week'].map((piece, i) => ({ id: `t${i}`, op: { do: 'remove', piece: piece as PieceId }, why: ['You’ve scrolled past it since October.', 'Pressing and legs already show most of it.', 'Opened once since you added it.', 'You talk to Coach on your phone.', 'You open Plan for this.'][i] }));
const OLD: readonly Done[] = [{ id: 'd1', op: { do: 'add', piece: R.minutes }, say: 'You added minutes', when: 'September 6', at: 2 }];
const PIECE_WORDS: readonly (readonly [RegExp, PieceId])[] = [[/next|session/, 'next'], [/week ahead|days/, 'week'], [/coach/, 'coach'], [/press|bench/, R.pressing], [/leg|squat|deadlift/, R.legs], [/align|posture/, R.alignment], [/minute|time/, R.minutes], [/muscle|sets/, R.sets], [/strength|strong/, R.strength], [/lift|weight/, R.lifted]];
/** A row is a piece, or a note that holds the place of one that has just gone, with its Undo. */
type Row = PieceId | { note: string; done?: Done };
const SHEET = `
.v10 .lay{display:flex;flex-direction:column;gap:2rem;padding:.25rem 1.25rem 3rem}
.v10.wide .lay{gap:0;padding:.25rem 3rem 3rem;max-width:96rem;margin:0 auto}
.v10 .call{display:grid;gap:1.75rem}
.v10.wide .call{grid-template-columns:minmax(0,1fr) 27rem;gap:0 3rem;align-items:start;padding-bottom:1rem}
.v10 .tell{gap:.5rem}
.v10 .tell .btn{white-space:nowrap}
.v10 .part{display:flex;flex-direction:column;gap:.75rem;min-width:0;position:relative}
.v10.wide .part{display:grid;grid-template-columns:17rem minmax(0,1fr) 18rem;gap:0 3rem;align-items:start;padding:1rem 0}
.v10 .part>*{min-width:0}
.v10.wide .part>.across{grid-column:2}
.v10.wide .part>.margin{grid-column:3;grid-row:1}
.v10 .part .lab1{display:flex;flex-direction:column;gap:.25rem}
.v10 .part .lines{margin-top:1.25rem}
.v10.wide .part.adding,.v10.wide .part.marked{background:var(--tint);border-radius:1.5rem;margin-inline:-1.5rem;padding-inline:1.5rem;grid-template-columns:17rem minmax(0,1fr) 18rem}
.v10 .margin .past{font-size:1rem;line-height:1.35;display:flex;flex-direction:column;align-items:flex-start;gap:.25rem}
.v10 .moves{display:flex;flex-wrap:wrap;gap:.25rem 2.5rem}
.v10 .moves li{min-width:12rem}
.v10.slim .part.adding,.v10.slim .part.marked{background:var(--tint);border-radius:1.25rem;margin-inline:-.75rem;padding:.75rem}
.v10.slim .part>.margin{order:-1}
.v10 .part.leaving :is(.across,.big,.fact){opacity:.45}
.v10 .part.leaving .h{text-decoration:line-through;text-decoration-thickness:1.5px;color:var(--soft)}
.v10 .idea{display:flex;flex-direction:column;gap:.5rem;background:var(--quiet);border-radius:1rem;padding:.75rem 1rem;align-items:flex-start;animation:cwb-in .24s ease-out}
.v10 .idea .btn:not(.go){background:var(--bg)}
.v10 .side{display:grid;gap:2rem}
.v10.wide .side{grid-template-columns:1.2fr 1fr 1fr;gap:0 3rem;padding-top:1.75rem;margin-top:1rem}
.v10 .log li{display:flex;gap:.75rem;align-items:center;justify-content:space-between;padding:.25rem 0;line-height:1.3}
.v10 .tabidea{margin:0 1.25rem 1.25rem}
.v10.wide .tabidea{margin:0 3rem 1.25rem;flex-direction:row;align-items:center;flex-wrap:wrap;width:fit-content}
.v10.slim .tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-block:.25rem;margin-block:-.25rem}
.v10.slim .tab{flex:none}
.v10.slim .tabs:has(.tab:nth-child(5)) .tab{padding-inline:.4375rem}
.v10 .tabnote{padding:0 1.25rem 1rem}
.v10.wide .tabnote{padding:0 3rem 1rem}
.v10 .tab.leaving{text-decoration:line-through;box-shadow:inset 0 0 0 1.5px var(--go)}
.v10 .tab.adding{box-shadow:inset 0 0 0 1.5px var(--go);color:var(--go)}
`;

function Note({ say, onUndo }: { say: string; onUndo?: () => void }) {
  return <p className="undo" role="status">{say}{onUndo ? <button type="button" onClick={onUndo}>Undo</button> : <span style={{ width: sizes.s10 }} />}</p>;
}
export function V10({ state }: VersionProps) {
  const site = useSite(10), many = state === 'many', [empty, setEmpty] = useState(state === 'empty');
  const [now, setNow] = useState<Now>(many ? { pieces: CROWDED.pieces, tabs: NORMAL.tabs } : state === 'empty' ? { pieces: NORMAL.pieces, tabs: NORMAL.tabs } : { pieces: ['next', R.lifted, R.minutes, R.sets], tabs: [...NORMAL.tabs, 'community'] });
  const [ideas, setIdeas] = useState<readonly Idea[]>(state === 'empty' || state === 'later' ? [] : many ? TIDY : state === 'report' ? [{ id: 'you0', op: { do: 'add', piece: R.pressing }, why: 'You asked: am I getting stronger at pressing?' }] : IDEAS);
  const [log, setLog] = useState<readonly Done[]>(state === 'later' ? [{ id: 'd2', op: { do: 'add', piece: R.sets }, say: 'You said yes to sets by muscle', when: 'December 6', at: 3 }, ...OLD] : state === 'empty' ? [] : OLD), [marked, setMarked] = useState(state === 'change' || state === 'report' || many), [ahead, setAhead] = useState(false);
  const [words, setWords] = useState(''), [reply, setReply] = useState<'care' | string | null>(null), [often, setOften] = useState<'month' | 'asked'>('month'), [where, setWhere] = useState<Where>('web'), [undone, setUndone] = useState<string | null>(null), [undoneAt, setUndoneAt] = useState<{ piece: PieceId; index: number } | null>(null), [recent, setRecent] = useState<string | null>(null), [week, setWeek] = useState<number | null>(null), [batch, setBatch] = useState<readonly string[]>([]), [tabBack, setTabBack] = useState(false), [prev, setPrev] = useState<{ now: Now; log: readonly Done[]; ideas: readonly Idea[] } | null>(null);
  const yes = (list: readonly Idea[]) => {
    let next = now; const done: Done[] = [];
    for (const idea of list) { const at = 'piece' in idea.op ? next.pieces.indexOf(idea.op.piece) : -1; next = apply(next, idea.op); done.unshift({ id: idea.id, op: idea.op, say: sayOf(idea.op, true), when: 'Just now', at }); }
    setNow(next); setLog([...done, ...log]); setIdeas(ideas.filter((idea) => !list.includes(idea))); setRecent(done[0]?.id ?? null); setBatch(done.map((one) => one.id)); setUndone(null); setPrev(null); setAhead(false);
  };
  const no = (idea: Idea) => { setIdeas(ideas.filter((other) => other !== idea)); setRecent(null); setUndone(null); };
  const back = (done: Done) => { setTabBack('tab' in done.op); setUndoneAt('piece' in done.op ? { piece: done.op.piece, index: now.pieces.indexOf(done.op.piece) } : null); setNow(reverse(now, done)); setLog(log.filter((other) => other !== done)); setRecent(null); setPrev(null); setUndone('Put back as it was.'); };
  const suggest = (op: Op, why: string) => {
    const known = ideas.find((idea) => same(idea.op, op)), id = known?.id ?? `you${Date.now()}`;
    if (!known) setIdeas([{ id, op, why }, ...ideas]);
    setMarked(true); setWords(''); setReply(null); setUndone(null); setBatch([]);
    setTimeout(() => document.getElementById(`idea-${id}`)?.scrollIntoView({ block: 'center' }), 60);
  };
  const hear = () => {
    const text = words.toLowerCase().trim(); if (!text) return; const said = ask(text), why = `You asked: ${words.trim()}`;
    if (said.kind === 'care') { setReply('care'); return; }
    const off = /\b(hide|remove|take off|drop|without|no more|get rid)\b/.test(text), top = /\b(first|top)\b/.test(text), tab = ALL_TABS.find((id) => id !== 'start' && /\btabs?\b/.test(text) && text.includes(TAB_NAMES[id].toLowerCase()));
    if (tab) { suggest({ do: off ? 'tab-remove' : 'tab-add', tab }, why); return; }
    const named = PIECE_WORDS.find(([pattern]) => pattern.test(text))?.[1], piece = named && (off || top) ? (now.pieces.includes(named) ? named : now.pieces.find((id) => reportOf(id)?.what === reportOf(named)?.what)) ?? named : said.kind === 'report' ? reportId(said.report) : named;
    if (!piece) { setReply(`${said.kind === 'unknown' ? cantSay(said.about) : 'Name a tab, such as Body or Learn.'} You could say “put alignment work first” or “hide minutes”.`); return; }
    if (off && !now.pieces.includes(piece)) { setReply(`${nameOf(piece)} isn’t on your page.`); return; }
    if (!off && !top && now.pieces.includes(piece)) { setReply(`${nameOf(piece)} is already on your page.`); return; }
    suggest({ do: off ? 'remove' : top ? 'first' : 'add', piece }, why);
  };
  if (site.out) return <Frame v={10} skin="cli" sheet={SHEET}><SignedOut onIn={site.enter} kept="Your page is kept. Form won’t change it while you’re away." /></Frame>;
  const tried = ideas.reduce((page, idea) => apply(page, idea.op), now), shown = ahead ? tried : now;
  const ideaFor = (piece: PieceId) => (marked && !ahead ? ideas.find((idea) => 'piece' in idea.op && idea.op.piece === piece) : undefined), tabIdeas = marked && !ahead ? ideas.filter((idea) => 'tab' in idea.op) : [];
  const additions = marked && !ahead ? ideas.filter((idea) => (idea.op.do === 'add' || idea.op.do === 'first') && !now.pieces.includes(idea.op.piece)).map((idea) => (idea.op as { piece: PieceId }).piece) : [];
  const card = (idea: Idea) => <div className="idea" key={idea.id} id={`idea-${idea.id}`}><p><b>{sayOf(idea.op)}?</b><br />{idea.why}</p><div className="row"><Btn kind="go sm" onClick={() => yes([idea])}>Yes</Btn><Btn kind="sm" onClick={() => no(idea)}>Leave it</Btn></div></div>;
  const listed: PieceId[] = [...additions, ...shown.pieces], gone = undone && undoneAt && !listed.includes(undoneAt.piece) ? undoneAt.index : -1;
  const rows: Row[] = gone < 0 ? [...listed] : [...listed.slice(0, gone), { note: undone! }, ...listed.slice(gone)];
  const fresh = log.filter((done) => batch.includes(done.id));
  for (const done of fresh) if (done.op.do === 'remove' && !listed.includes(done.op.piece)) rows.splice(Math.max(0, done.at), 0, { note: `${done.say}.`, done });
  const freshTabs = fresh.filter((done) => 'tab' in done.op);
  const count = ideas.length, noun = count === 1 ? 'suggestion' : 'suggestions';
  return (
    <Frame v={10} skin="cli" sheet={SHEET}>
      <Top tabs={now.tabs} tab={site.tab} onTab={site.go} sample={!empty} onOut={site.leave} menu={[{ label: 'Suggestions for my page', act: () => { site.go('start'); setMarked(true); } }]}>
        <nav className="tabs" aria-label="Main">{shown.tabs.map((id) => <button type="button" key={id} className={`tab ${tabIdeas.some((idea) => 'tab' in idea.op && idea.op.tab === id) ? 'leaving' : ''}`} aria-current={site.tab === id ? 'page' : undefined} onClick={() => site.go(id)}>{TAB_NAMES[id]}</button>)}
          {tabIdeas.filter((idea) => idea.op.do === 'tab-add').map((idea) => <span key={idea.id} className="tab adding">{TAB_NAMES[(idea.op as { tab: TabId }).tab]}</span>)}</nav>
      </Top>
      {site.tab !== 'start' ? <OtherTab tab={site.tab} empty={empty} /> : (
        <>
          {tabIdeas.map((idea) => <div key={idea.id} id={`idea-${idea.id}`} className="idea tabidea"><p><b>{sayOf(idea.op)}?</b> {idea.why}</p><div className="row"><Btn kind="go sm" onClick={() => yes([idea])}>Yes</Btn><Btn kind="sm" onClick={() => no(idea)}>Leave it</Btn></div></div>)}
          {freshTabs.map((done) => <div key={done.id} className="tabnote"><Note say={`${done.say}.`} onUndo={() => back(done)} /></div>)}
          {undone && tabBack ? <div className="tabnote"><Note say={undone} /></div> : null}
          <SameWeeks.Provider value={{ count: 12, at: week, set: setWeek }}><div className="lay">
              <div className="call"><div className="stack" style={{ alignItems: 'flex-start' }}>
                <h1 className="title">{empty ? 'Your page starts simple.' : many && count === TIDY.length ? 'Ten pieces here. You open five.' : ahead ? 'This is how it would look.' : '3 sessions, 118 minutes, 14,200 lb.'}</h1>
                {count ? <div className="row">{marked ? <><Btn on={ahead} onClick={() => setAhead(!ahead)}>{count === 1 ? 'See it that way' : `See it with all ${count}`}</Btn><Btn kind={ahead ? 'go' : ''} onClick={() => yes(ideas)}>{count === 1 ? 'Yes' : 'Yes to all'}</Btn><Btn kind="bare" onClick={() => { setMarked(false); setAhead(false); }}>Not now</Btn></> : <Btn onClick={() => setMarked(true)}>{count} {noun} for this page</Btn>}</div> : empty ? <Btn onClick={() => { setEmpty(false); setIdeas(IDEAS.slice(0, 1)); }}>See it with sample numbers</Btn> : null}
              </div>
              <form className="stack tell" onSubmit={(e) => { e.preventDefault(); hear(); }}>
                <label className="h" htmlFor="cwb-tell">Tell Form what to change</label>
                <div className="row" style={{ flexWrap: 'nowrap' }}><input id="cwb-tell" className="field" value={words} placeholder="Put alignment first" onChange={(e) => setWords(e.target.value)} /><Btn type="submit" kind="go" disabled={!words.trim()}>Show me</Btn></div>
                {reply === 'care' ? <CareNote /> : reply ? <p role="status">{reply}</p> : <p className="soft">Nothing moves until you say yes.</p>}
              </form></div>
              {rows.map((id) => {
                if (typeof id === 'object') return <Note key={id.done?.id ?? 'gone'} say={id.note} onUndo={id.done ? () => back(id.done!) : undefined} />;
                const idea = ideaFor(id), adding = additions.includes(id), leaving = idea?.op.do === 'remove', report = reportOf(id), said = report ? tell(report) : null, short = leaving && many;
                const past = idea ? undefined : log.find((done) => 'piece' in done.op && done.op.piece === id), told = undone && undoneAt?.piece === id && !idea;
                return (
                  <section key={id} className={`part ${adding ? 'adding' : ''} ${idea && !adding ? 'marked' : ''} ${leaving ? 'leaving' : ''}`} aria-label={nameOf(id)}>
                    <div className="lab1"><h2 className="h">{nameOf(id)}</h2>{adding ? <p className="soft">Not on your page yet.</p> : null}
                      {said && !empty ? <><p><span className="big">{said.big}</span> <span className="soft">{said.bigNote}</span></p>{report?.what === 'strength' && !short ? <p className="fact small soft">Heaviest sets of 8, by month.</p> : null}</> : null}</div>
                    <div className="across">{short ? null : report && !empty ? <><Chart report={report} tall="5.5rem" />{said?.care ? <p className="small soft">{said.care}</p> : null}</> : <Piece id={id} empty={empty} onPlan={() => site.go('coach')} />}</div>
                    <div className="margin">{told ? <Note say={undone} /> : null}{idea ? card(idea) : past ? <div className={`past ${recent === past.id ? 'arrive' : ''}`}><span>{past.say}. <span className="soft">{past.when}</span></span><Btn kind="sm" onClick={() => back(past)}>{past.when === 'Just now' ? 'Undo' : 'Put back'}</Btn></div> : null}</div>
                  </section>
                );
              })}
            <aside className="side" aria-label="Changes to this page">
              <div className="stack" style={{ gap: gaps.s6 }}>
                <h2 className="h">What changed here</h2>
                {undone && !undoneAt && !tabBack ? <p role="status" className="row">{undone}{prev ? <Btn kind="sm" onClick={() => { setNow(prev.now); setLog(prev.log); setIdeas(prev.ideas); setPrev(null); setUndoneAt(null); setUndone('Your own page is back.'); }}>Undo</Btn> : null}</p> : null}
                {log.length ? <ul className="log">{log.map((done) => <li key={done.id} className={recent === done.id ? 'arrive' : ''}><span>{done.say}<br /><span className="soft">{done.when}</span></span><Btn kind="sm" onClick={() => back(done)}>{done.when === 'Just now' ? 'Undo' : 'Put back'}</Btn></li>)}</ul> : <p className="soft">Nothing yet. {empty ? 'After four weeks Form looks at which parts you open and asks before it changes any.' : 'This is the page Form set up.'}</p>}
                <div><Btn kind="bare sm" onClick={() => { setPrev({ now, log, ideas }); setNow({ pieces: NORMAL.pieces, tabs: NORMAL.tabs }); setLog([]); setIdeas([]); setAhead(false); setUndoneAt(null); setTabBack(false); setBatch([]); setUndone('Back to how Form set it.'); }}>Back to how Form set it</Btn></div>
              </div>
              <div className="stack" style={{ gap: gaps.s12 }}>
                <h2 className="h">When Form suggests</h2><div className="row" role="group" aria-label="When Form suggests changes"><Btn kind="sm" on={often === 'month'} onClick={() => setOften('month')}>Look once a month</Btn><Btn kind="sm" on={often === 'asked'} onClick={() => setOften('asked')}>Only when I ask</Btn></div>
                </div>
              <div className="stack" style={{ gap: gaps.s12 }}><h2 className="h">Where it shows</h2><WhereLine where={where} onWhere={setWhere} />
              </div>
            </aside>
          </div></SameWeeks.Provider>
        </>
      )}
    </Frame>
  );
}
