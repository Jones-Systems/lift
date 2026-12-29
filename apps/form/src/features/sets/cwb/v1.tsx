// 1. The start page is its own editor. A drawer beside it holds what is not on the page; anything you point at appears
// on the page first, and stays only if you keep it.
import { useState } from 'react';
import {
  ALL_TABS, CATALOG, CROWDED, FOCUS_NAMES, NORMAL, R, SPAN_NAMES, TAB_NAMES, WHAT_NAMES, canFocus, moved, nameOf, placed, reportId, reportOf, tell, tidyReport, without,
  type Focus, type Page, type PieceId, type Report, type Span, type TabId, type VersionProps, type What,
} from './shared';
import { Btn, Frame, Icon, IconButton, OtherTab, Piece, SignedOut, Stacks, Top, Undo, UndoGone, WhereLine, useArrive, useEscape, useRoomy, useSite, useTrail, useWide, type Changes } from './kit';

const LIMIT = 6;
const SHEET = `
.v1 .stage{display:flex;align-items:flex-start}
.v1 .page{flex:1 1 auto;min-width:0;padding:1rem 1.25rem 5rem;max-width:84rem;margin:0 auto}
.v1.wide .page{padding:1.25rem 3rem 4rem}
.v1 .lead{display:flex;flex-wrap:wrap;gap:.75rem 2rem;align-items:flex-end;justify-content:space-between;margin-bottom:2rem}
.v1 .part{position:relative;min-width:0;display:flex;flex-direction:column;gap:.5rem}
.v1 .part.full{margin-bottom:2.5rem}
.v1 .part.field{background:var(--quiet);border-radius:1.75rem;padding:1.5rem}
.v1.wide .part.field{padding:1.5rem 2rem}
.v1 .editing .part{outline:1.5px dashed color-mix(in srgb,var(--ink),transparent 60%);outline-offset:.75rem;border-radius:1rem}
.v1 .editing .part.field{outline-offset:0;border-radius:1.75rem}
.v1 .editing .part.over{outline:3px solid var(--go)}
.v1 .page .part.ghost{outline:2.5px dashed var(--go);outline-offset:.75rem;border-radius:1rem;animation:cwb-in .24s ease-out}
.v1 .page .part.ghost.field{outline-offset:0}
.v1 .tools{display:flex;flex-wrap:wrap;align-items:center;margin:-.375rem 0 0 -.75rem}
.v1 .tools .btn.bare{margin:0}
.v1 .tools .hold{cursor:grab;color:var(--soft);display:inline-flex;padding:.75rem}
.v1.slim .tools .hold{display:none}
.v1 .drawer{background:var(--tint);display:flex;flex-direction:column;gap:1.25rem;animation:v1-in .28s ease-out}
.v1.wide .drawer{flex:none;width:23.5rem;position:sticky;top:0;height:calc(100vh - 5rem);overflow:auto;padding:1.5rem 1.75rem 2rem;border-radius:1.75rem 0 0 0}
.v1.slim .drawer{position:fixed;inset:auto 0 0 0;max-height:54%;overflow:auto;padding:1rem 1.25rem 1.5rem;border-radius:1.5rem 1.5rem 0 0;z-index:20;box-shadow:0 -1rem 3rem color-mix(in srgb,var(--ink),transparent 82%)}
.v1.slim .editing{padding-bottom:62vh}
@keyframes v1-in{from{opacity:0;transform:translateX(1.5rem)}to{opacity:1;transform:none}}
.v1 .offer{display:flex;align-items:center;gap:.75rem;padding:.5rem .75rem;margin-inline:-.75rem;width:calc(100% + 1.5rem);border-radius:1rem;min-height:3.25rem;text-align:left;line-height:1.3}
.v1 .offer:hover,.v1 .offer:focus-visible{background:var(--bg)}
.v1 .offer .plus{margin-left:auto;color:var(--go);display:inline-flex;font-family:var(--t6)}
.v1 .tabset{display:flex;flex-wrap:wrap;gap:.375rem;order:3;flex:1 0 100%}
.v1.wide .tabset{order:0;flex:1 1 auto}
.v1 .tabset .edit{display:inline-flex;align-items:center;background:var(--quiet);border-radius:1.5rem;padding-left:1rem;font-family:var(--t6)}
.v1 .tabset .add{border:1.5px dashed color-mix(in srgb,var(--ink),transparent 55%);background:none}
.v1 .set{display:flex;flex-direction:column;gap:.5rem}
.v1 .set .row{gap:.375rem}
.v1 .set .btn{min-height:2.75rem;padding-inline:.875rem;font-size:1rem;background:var(--bg)}
.v1 .set .btn.on{background:var(--ink)}
`;
const FIELD: readonly PieceId[] = [R.lifted, R.pressing];
const NARROW: readonly PieceId[] = ['next', R.sets, 'coach'];
/** The page has a wide side and a narrow side. Charts start on the wide one, short lists on the narrow one. */
const startsWide = (id: PieceId) => !(NARROW.includes(id) || id === R.minutes || id === R.alignment);
type Mine = Page & { flipped: readonly PieceId[] };

export function V1({ state }: VersionProps) {
  const base: Mine = { ...NORMAL, flipped: [] }, start: Mine = state === 'many' ? { ...base, pieces: CROWDED.pieces } : state === 'later' ? { ...base, pieces: ['next', R.pressing, R.strength, R.sets], tabs: ['start', 'plan', 'body', 'coach'] } : base;
  const [empty, setEmpty] = useState(state === 'empty'), wide = useRoomy();
  const page = useTrail<Mine>(start), site = useSite(1);
  const [editing, setEditing] = useState(state === 'change' || state === 'report' || state === 'many'), [ghost, setGhost] = useState<PieceId | null>(null);
  const [making, setMaking] = useState<Report | null>(state === 'report' ? { what: 'strength', focus: 'press', span: 26 } : null);
  const [drag, setDrag] = useState<PieceId | null>(null), [over, setOver] = useState<PieceId | null>(null), [full, setFull] = useState<PieceId | null>(null);
  const { pieces, tabs, flipped } = page.now, isWide = (id: PieceId) => startsWide(id) !== flipped.includes(id);
  const step = (id: PieceId, by: 1 | -1) => { const peers = pieces.filter((other) => other !== 'week' && isWide(other) === isWide(id)), next = peers[peers.indexOf(id) + by]; return next === undefined ? null : moved(pieces, id, pieces.indexOf(next) - pieces.indexOf(id)); };
  const close = () => { setEditing(false); setMaking(null); setGhost(null); setFull(null); };
  useEscape(editing, () => { if (making) setMaking(null); else close(); });
  const add = (id: PieceId) => {
    if (pieces.includes(id)) return;
    if (pieces.length >= LIMIT) { setFull(id); return; }
    page.change({ ...page.now, pieces: [id, ...pieces] }, id, `${nameOf(id)} is on your page.`); setMaking(null); setGhost(null);
  };
  const takeOff = (id: PieceId) => page.change({ ...page.now, pieces: without(pieces, id) }, 'drawer', `${nameOf(id)} is off the page.`);
  const swapIn = (out: PieceId) => { if (!full) return; page.change({ ...page.now, pieces: pieces.map((id) => (id === out ? full : id)) }, full, `In place of ${nameOf(out).toLowerCase()}.`); setFull(null); setMaking(null); setGhost(null); };
  const trying = making ? reportId(making) : ghost, shown: PieceId[] = trying && !pieces.includes(trying) ? [trying, ...pieces] : [...pieces];
  if (site.out) return <Frame v={1} skin="std" sheet={SHEET}><SignedOut onIn={site.enter} kept="Your page is kept as you left it." /></Frame>;
  const heading = empty ? 'Ready for a first session.' : site.back || state === 'later' ? 'Your page, as you left it.' : 'Three sessions done this week.';
  return (
    <Frame v={1} skin="std" sheet={SHEET}>
      <Top tabs={tabs} tab={site.tab} onTab={(tab) => { site.go(tab); close(); }} sample={!empty} onOut={site.leave} menu={[{ label: 'Change my page and tabs', act: () => { site.go('start'); setEditing(true); } }]}>
        {editing ? <TabSet tabs={tabs} onTabs={(next, say) => page.change({ ...page.now, tabs: next }, 'tabs', say)} /> : undefined}
      </Top>
      {editing && page.flash?.at === 'tabs' ? <div style={{ padding: '0 1.25rem .5rem 7.5rem' }}><Undo at="tabs" of={page} /></div> : null}
      {site.tab !== 'start' ? <OtherTab tab={site.tab} empty={empty} /> : (
        <div className="stage">
          <div className={`page ${editing ? 'editing' : ''}`}>
            <div className="lead">
              <div className="stack" style={{ gap: '.25rem' }}><p className="soft">Sunday, December 27</p><h1 className="title">{heading}</h1><div><UndoGone here={pieces} of={page} /></div></div>
              {editing ? null : <div className="row">{empty ? <Btn onClick={() => setEmpty(false)}>See it with sample numbers</Btn> : null}<Btn onClick={() => { setEditing(true); page.quiet(); }}>Change this page</Btn></div>}
            </div>
            {(() => {
              const draw = (id: PieceId) => {
                const isGhost = id === trying && !pieces.includes(id), name = nameOf(id), full = id === 'week', up = step(id, -1), down = step(id, 1);
                return (
                  <section key={id} aria-label={name} className={`part ${full ? 'full' : ''} ${FIELD.includes(id) ? 'field' : ''} ${isGhost ? 'ghost' : ''} ${over === id && drag !== id ? 'over' : ''}`}
                    draggable={editing && !isGhost} onDragStart={(e) => { setDrag(id); e.dataTransfer.effectAllowed = 'move'; }} onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(id); } }}
                    onDragEnd={() => { setDrag(null); setOver(null); }}
                    onDrop={(e) => { e.preventDefault(); if (drag && drag !== id) page.change({ ...page.now, pieces: placed(pieces, drag, id) }, drag, 'Moved.'); setDrag(null); setOver(null); }}>
                    {isGhost ? <p><b>Trying it here.</b> It isn’t on your page yet.</p> : null}
                    {editing && !isGhost ? <div className="tools"><span className="hold"><Icon name="grip" /></span>
                      {full ? null : <><IconButton name="up" label={`Move ${name} up`} disabled={!up} onClick={() => { if (up) page.change({ ...page.now, pieces: up }, id, 'Moved up.'); }} />
                        <IconButton name="down" label={`Move ${name} down`} disabled={!down} onClick={() => { if (down) page.change({ ...page.now, pieces: down }, id, 'Moved down.'); }} />
                        {wide ? <IconButton name={isWide(id) ? 'narrow' : 'wide'} label={`Make ${name} ${isWide(id) ? 'narrower' : 'wider'}`} onClick={() => page.change({ ...page.now, flipped: flipped.includes(id) ? without(flipped, id) : [...flipped, id] }, id, isWide(id) ? 'Narrower now.' : 'Wider now.')} /> : null}</>}
                      <Btn kind="bare sm" onClick={() => takeOff(id)}>Take off</Btn></div> : null}
                    <div><Undo at={id} of={page} /></div>
                    <h2 className="h">{name}</h2>
                    <Piece id={id} empty={empty} tall={FIELD.includes(id) ? '9.5rem' : undefined} onPlan={() => site.go('coach')} />
                  </section>
                );
              };
              return <>{shown.includes('week') ? draw('week') : null}<Stacks ids={without(shown, 'week' as PieceId)} split="minmax(0,5fr) minmax(0,7fr)" side={(id) => (isWide(id) ? 1 : 0)}>{draw}</Stacks></>;
            })()}
            {shown.length === 0 ? <p className="say">Nothing is on the page. Add a piece from the list, or go back to how Form set it.</p> : null}
          </div>
          {editing ? (
            <Drawer page={page.now} making={making} full={full} count={pieces.length} onMake={setMaking} onGhost={setGhost} onAdd={add} onSwap={swapIn} onCancelFull={() => setFull(null)} onClose={close}
              onWhere={(next) => page.change({ ...page.now, where: next }, 'where', next === 'both' ? 'Your phone will match.' : 'Only this website now.')}
              onNormal={() => page.change(base, 'drawer', 'Back to how Form set it.')} undo={page} />
          ) : null}
        </div>
      )}
    </Frame>
  );
}

function TabSet({ tabs, onTabs }: { tabs: readonly TabId[]; onTabs: (tabs: TabId[], say: string) => void }) {
  return (
    <div className="tabset" role="group" aria-label="Tabs on this website">
      {tabs.map((id, i) => (
        <span key={id} className="edit" style={id === 'start' ? { paddingRight: '1rem', minHeight: '2.75rem' } : undefined}>{TAB_NAMES[id]}
          {id === 'start' ? null : <>{i > 1 ? <IconButton name="left" label={`Move ${TAB_NAMES[id]} left`} onClick={() => onTabs(moved(tabs, id, -1), `${TAB_NAMES[id]} moved.`)} /> : null}<IconButton name="close" label={`Take ${TAB_NAMES[id]} off the top`} onClick={() => onTabs(without(tabs, id), `${TAB_NAMES[id]} is off the top.`)} /></>}
        </span>
      ))}
      {ALL_TABS.filter((id) => !tabs.includes(id)).map((id) => <Btn key={id} kind="sm add" onClick={() => onTabs([...tabs, id], `${TAB_NAMES[id]} is at the top.`)}><Icon name="plus" />{TAB_NAMES[id]}</Btn>)}
    </div>
  );
}

function Drawer({ page, making, full, count, onMake, onGhost, onAdd, onSwap, onCancelFull, onClose, onWhere, onNormal, undo }: {
  page: Page; making: Report | null; full: PieceId | null; count: number; onMake: (report: Report | null) => void; onGhost: (id: PieceId | null) => void; onAdd: (id: PieceId) => void; onSwap: (id: PieceId) => void;
  onCancelFull: () => void; onClose: () => void; onWhere: (where: Page['where']) => void; onNormal: () => void; undo: Changes;
}) {
  const wide = useWide(), heading = useArrive<HTMLHeadingElement>(`${!!making}${full}`), offers = CATALOG.filter((id) => !page.pieces.includes(id));
  const set = (patch: Partial<Report>) => { if (making) onMake(tidyReport({ ...making, ...patch })); };
  return (
    <aside className="drawer" aria-label="Change this page">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <h2 className="h" ref={heading} tabIndex={-1}>{full ? 'Six pieces is a full page' : making ? 'Make a report' : 'Put on this page'}</h2>
        {making || full ? <Btn kind="bare" onClick={() => { onMake(null); onCancelFull(); }}>Back</Btn> : <Btn kind="go sm" onClick={onClose}>Done</Btn>}
      </div>
      {full ? (
        <><p>Which one can rest while {nameOf(full).toLowerCase()} is here? You can bring it back any time.</p>
          <div>{page.pieces.map((id) => <button type="button" key={id} className="offer" onClick={() => onSwap(id)}>{nameOf(id)}<span className="plus">Rest</span></button>)}</div></>
      ) : making ? (
        <>
          <p>It’s on the page now, with your numbers in it. Change it until it answers you.</p>
          <div className="set"><b>Show</b><div className="row">{(Object.keys(WHAT_NAMES) as What[]).map((what) => <Btn key={what} on={making.what === what} onClick={() => set({ what })}>{WHAT_NAMES[what]}</Btn>)}</div></div>
          {canFocus(making.what) ? <div className="set"><b>For</b><div className="row">{(Object.keys(FOCUS_NAMES) as Focus[]).map((focus) => <Btn key={focus} on={making.focus === focus} onClick={() => set({ focus })}>{FOCUS_NAMES[focus]}</Btn>)}</div></div> : null}
          {making.what === 'strength' ? <p className="small soft">Strength is read month by month, so it always shows six months.</p>
            : <div className="set"><b>Over</b><div className="row">{([4, 12, 26] as Span[]).map((span) => <Btn key={span} on={making.span === span} onClick={() => set({ span })}>{SPAN_NAMES[span]}</Btn>)}</div></div>}
          {page.pieces.includes(reportId(making)) ? <p>This one is already on your page.</p> : <Btn kind="go" onClick={() => onAdd(reportId(making))}>Keep it on my page</Btn>}
        </>
      ) : (
        <>
          <Undo at="drawer" of={undo} />
          {count > LIMIT ? <p><b>{count} pieces is a lot to read.</b> Take off what you skip. Six fit well.</p> : <p className="soft">{wide ? 'Point at one to see it on the page. Click to keep it.' : 'Tap one to add it.'}</p>}
          <div>{offers.map((id) => { const report = reportOf(id), said = report ? tell(report) : null; return (
            <button type="button" key={id} className="offer" onMouseEnter={() => onGhost(id)} onMouseLeave={() => onGhost(null)} onFocus={() => onGhost(id)} onBlur={() => onGhost(null)} onClick={() => onAdd(id)}>
              <span><b>{nameOf(id)}</b><br /><span className="soft small">{said ? `${said.big}, ${said.bigNote}` : id === 'week' ? 'Seven days, side by side' : id === 'coach' ? 'One question, two quick answers' : 'Tomorrow, 42 minutes'}</span></span><span className="plus"><Icon name="plus" /></span>
            </button>); })}</div>
          <div><Btn onClick={() => { onGhost(null); onMake({ what: 'strength', focus: 'press', span: 26 }); }}>Make a report of my own</Btn></div>
          <div className="stack" style={{ gap: '.75rem', alignItems: 'flex-start' }}><WhereLine where={page.where} onWhere={onWhere} /><Undo at="where" of={undo} /></div>
          <div><Btn kind="bare" onClick={onNormal}>Back to how Form set it</Btn></div>
        </>
      )}
    </aside>
  );
}
