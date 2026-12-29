// 3. Three pages instead of one, and the week decides which opens. You slide along the week to see what you would get
// on any day. Learned from phones that switch their home screen by time of day; adds a page that opens by itself.
import { useEffect, useRef, useState } from 'react';
import {
  ALL_TABS, LAST_MOVES, LAST_SESSION, NEXT, NORMAL, QUESTIONS, R, TAB_NAMES, ask, nameOf, questionFor, reportId, reportOf, without,
  type PieceId, type TabId, type VersionProps, type Where,
} from './shared';
import { Btn, Frame, Icon, NextUp, OtherTab, Piece, SignedOut, Top, Undo, UndoGone, WhereLine, useRoomy, useSite, useTrail } from './kit';

type MomentId = 'plan' | 'before' | 'after';
type Setup = { days: Record<string, MomentId>; pages: Record<MomentId, readonly PieceId[]>; tabs: readonly TabId[]; where: Where };
/** A training day has a before and an after; any other day has one page. */
const SLOTS = [
  { id: 'mon-a', day: 'Mon', on: 'Monday before training' }, { id: 'mon-b', day: 'Mon', on: 'Monday after training' }, { id: 'tue', day: 'Tue', on: 'Tuesday' },
  { id: 'wed-a', day: 'Wed', on: 'Wednesday before training' }, { id: 'wed-b', day: 'Wed', on: 'Wednesday after training' }, { id: 'thu', day: 'Thu', on: 'Thursday' },
  { id: 'fri', day: 'Fri', on: 'Friday' }, { id: 'sat-a', day: 'Sat', on: 'Saturday before training' }, { id: 'sat-b', day: 'Sat', on: 'Saturday after training' }, { id: 'sun', day: 'Sun', on: 'Sunday' },
] as const;
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MOMENTS: Record<MomentId, { name: string; short: string; title: string; ask: string }> = {
  plan: { name: 'Planning', short: 'Plan', title: 'Your week is planned.', ask: 'What do you want to know when you plan?' },
  before: { name: 'Before training', short: 'Before', title: 'Next is upper body, about 42 minutes.', ask: 'What helps just before you start?' },
  after: { name: 'After training', short: 'After', title: `${LAST_SESSION.title} is done.`, ask: 'What do you wonder about after training?' },
};
const FIRST: Setup = {
  days: { 'mon-a': 'before', 'mon-b': 'after', tue: 'before', 'wed-a': 'before', 'wed-b': 'after', thu: 'before', fri: 'before', 'sat-a': 'before', 'sat-b': 'after', sun: 'plan' },
  pages: { plan: [R.minutes, R.sets, 'coach'], before: [R.pressing, 'coach'], after: [R.lifted, R.sets, R.strength] }, tabs: NORMAL.tabs, where: 'web',
};
const HOLDS = 4;
const SHEET = `
.v3 .week{padding:.25rem 1.25rem .75rem}
.v3.wide .week{padding:.25rem 3rem .75rem}
.v3 .rail{display:grid;grid-template-columns:repeat(7,1fr);gap:.25rem;max-width:84rem;margin:0 auto}
.v3 .daycol{display:flex;flex-direction:column;gap:.25rem;min-width:0}
.v3 .slots{display:flex;gap:.1875rem}
.v3 .slot{flex:1;min-width:0;min-height:2.75rem;border-radius:.875rem;padding:.375rem .5rem .375rem .75rem;font-size:1rem;line-height:1.2;overflow:hidden;white-space:nowrap;transition:box-shadow .16s,background .2s}
.v3 .slot.at{box-shadow:0 0 0 2px var(--bg),0 0 0 4.5px var(--ink)}
.v3 .plan-c{background:var(--go);color:#fff}
.v3 .before-c{background:var(--quiet)}
.v3 .after-c{background:#c3d5d2}
.v3.slim .rail{display:flex;gap:.375rem;overflow-x:auto;scrollbar-width:none;margin-inline:-1.25rem;padding:.375rem 1.25rem}
.v3.slim .daycol{flex:none}
.v3.slim .daycol:last-child{padding-right:1.25rem}
.v3.slim .slot{flex:none;padding-inline:.875rem}
.v3 .now{font-size:1rem;color:var(--soft);padding-left:.25rem;white-space:nowrap}
.v3 .now b{color:var(--ink)}
.v3 .why{display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center;padding-bottom:1.25rem}
.v3 .body{padding:.75rem 1.25rem 4rem;max-width:90rem;margin:0 auto}
.v3.wide .body{padding:.75rem 3rem 4rem}
.v3 .cols{display:grid;gap:2.5rem}
.v3.wide .cols{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:2.5rem 4.5rem}
.v3 .cols>.across{grid-column:1/-1}
.v3 .part{display:flex;flex-direction:column;gap:.5rem;min-width:0}
.v3 .setup{background:var(--tint);border-radius:1.75rem;padding:1.25rem;display:grid;gap:1.75rem;margin-bottom:1.5rem;animation:cwb-in .28s ease-out}
.v3.wide .setup{padding:1.5rem 2rem;grid-template-columns:1fr 1fr;gap:1.25rem 4rem}
.v3 .setup .btn:not(.on):not(.go):not(.bare){background:var(--bg)}
.v3 .sw{display:inline-block;width:1rem;height:1rem;border-radius:.3125rem;flex:none}
.v3 .add{align-self:start;background:var(--tint);border-radius:1.5rem;padding:1.25rem 1.5rem;display:flex;flex-direction:column;gap:.625rem;align-items:flex-start}
.v3 .did{display:grid;gap:.75rem 2.5rem}
.v3.wide .did{grid-template-columns:repeat(3,1fr)}
.v3.wide .did.four{grid-template-columns:repeat(4,1fr)}
`;

export function V3({ state }: VersionProps) {
  const wide = useRoomy(), site = useSite(3), [empty, setEmpty] = useState(state === 'empty');
  const setup = useTrail<Setup>(state === 'many' ? { ...FIRST, pages: { ...FIRST.pages, plan: [R.minutes, R.sets, R.alignment, 'coach'] } } : state === 'later' ? { ...FIRST, pages: { ...FIRST.pages, before: [R.pressing, R.alignment] } } : FIRST);
  const [at, setAt] = useState<string>(state === 'later' ? 'mon-a' : 'sun'), [setting, setSetting] = useState(state === 'change'), [adding, setAdding] = useState(state === 'report' || state === 'many'), [trying, setTrying] = useState<PieceId | null>(state === 'report' ? R.pressing : null);
  const [day, setDay] = useState(state === 'later' ? 'mon-a' : 'sun');
  const { days, pages, tabs, where } = setup.now, slot = SLOTS.find((s) => s.id === at)!, moment = days[at], page = pages[moment], today = at === day, info = MOMENTS[moment];
  const setPieces = (next: readonly PieceId[], at_: string, say: string) => setup.change({ ...setup.now, pages: { ...pages, [moment]: next } }, at_, say);
  const pick = (id: string) => { setAt(id); setAdding(false); setTrying(null); };
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const settle = () => { const box = rail.current, on = box?.querySelector<HTMLElement>('.at'); if (box && on && box.scrollWidth > box.clientWidth) box.scrollLeft += on.getBoundingClientRect().left - box.getBoundingClientRect().left - (box.clientWidth - on.clientWidth) / 2; };
    settle(); void document.fonts.ready.then(settle);
  }, [at, wide, site.tab]);
  if (site.out) return <Frame v={3} skin="std" sheet={SHEET}><SignedOut onIn={() => { site.enter(); setDay('mon-a'); pick('mon-a'); }} kept="Sign in again tomorrow before you train, and the page for that moment opens." /></Frame>;
  const offers = [...QUESTIONS.map((q) => { const a = ask(q); return a.kind === 'report' ? reportId(a.report) : null; }).filter((id): id is PieceId => !!id), R.strength].filter((id) => !page.includes(id));
  return (
    <Frame v={3} skin="std" sheet={SHEET}>
      <Top tabs={tabs} tab={site.tab} onTab={site.go} sample={!empty} onOut={site.leave} menu={[{ label: 'Set which page opens when', act: () => { site.go('start'); setSetting(true); } }]} />
      {site.tab !== 'start' ? <OtherTab tab={site.tab} empty={empty} /> : (
        <>
          <div className="week" role="group" aria-label="Your week. Choose a day to see the page that opens then.">
            <div className="rail" ref={rail}>{DAYS.map((name) => {
              const here = SLOTS.find((s) => s.id === day)!.day === name;
              return (
                <div key={name} className="daycol"><span className="now">{here ? <b>{wide ? `${name}, today` : name}</b> : name}</span>
                  <div className="slots">{SLOTS.filter((s) => s.day === name).map((s) => <button type="button" key={s.id} className={`slot ${days[s.id]}-c ${s.id === at ? 'at' : ''}`} aria-pressed={s.id === at} aria-label={`${s.on}: ${MOMENTS[days[s.id]].name}`} title={`${s.on}: ${MOMENTS[days[s.id]].name}`} onClick={() => pick(s.id)}><span>{MOMENTS[days[s.id]].short}</span></button>)}</div></div>
              );
            })}</div>
          </div>
          <div className="body">
            <div className="why">
              <span>{today ? <>It’s {slot.on}, so your <b>{info.name.toLowerCase()}</b> page opened.</> : <>On {slot.on} your <b>{info.name.toLowerCase()}</b> page would open.</>}</span>
              {today ? null : <Btn kind="sm" onClick={() => pick(day)}>Back to today</Btn>}{setting ? null : <Btn kind="sm" onClick={() => setSetting(true)}>Set which page opens when</Btn>}
              {empty ? <Btn kind="sm" onClick={() => setEmpty(false)}>See it with sample numbers</Btn> : null}
            </div>
            {setting ? (
              <div className="setup">
                <div className="stack">
                  <h2 className="h">{slot.on} opens</h2>
                  <div className="row">{(Object.keys(MOMENTS) as MomentId[]).map((id) => <Btn key={id} on={moment === id} onClick={() => { if (moment !== id) setup.change({ ...setup.now, days: { ...days, [at]: id } }, 'days', `${slot.on} opens ${MOMENTS[id].name}.`); }}><i className={`sw ${id}-c`} />{MOMENTS[id].name}</Btn>)}</div>
                  <div><Undo at="days" of={setup} /></div>
                  <p className="soft">Choose another day in the week above to set that one. You can always open a different page yourself.</p>
                </div>
                <div className="stack">
                  <h2 className="h">Tabs along the top</h2>
                  <div className="row">{ALL_TABS.filter((id) => id !== 'start').map((id) => <Btn key={id} kind="sm" on={tabs.includes(id)} onClick={() => setup.change({ ...setup.now, tabs: tabs.includes(id) ? without(tabs, id) : [...tabs, id] }, 'tabs', tabs.includes(id) ? `${TAB_NAMES[id]} is put away.` : `${TAB_NAMES[id]} is at the top.`)}>{TAB_NAMES[id]}</Btn>)}</div>
                  <div><Undo at="tabs" of={setup} /></div>
                  <WhereLine where={where} onWhere={(next) => setup.change({ ...setup.now, where: next }, 'tabs', next === 'both' ? 'Your phone opens the same pages.' : 'Only this website now.')} />
                </div>
                <div className="row" style={{ gridColumn: '1/-1' }}><Btn kind="go" onClick={() => setSetting(false)}>Done</Btn><Btn kind="bare" onClick={() => setup.change(FIRST, 'days', 'Back to how Form set it.')}>Back to how Form set it</Btn></div>
              </div>
            ) : null}
            <div className="cols arrive" key={`${at}-${moment}`}>
              <div className="across stack">
                <h1 className="title">{empty ? 'Nothing is planned yet.' : info.title}</h1>
                {empty ? <NextUp empty onOpen={() => site.go('coach')} /> : moment === 'plan' ? <Piece id="week" /> : moment === 'before' ? <div className="did four">{NEXT.moves.map((move, i) => <p key={move}><b>{move}</b><br />{NEXT.sets[i]}</p>)}</div>
                  : <div className="did">{LAST_MOVES.map((move) => <p key={move.name}><b>{move.name}</b><br />{move.done}<br /><span className="soft">{move.before}</span></p>)}</div>}
              </div>
              {page.map((id) => <section key={id} className="part" aria-label={nameOf(id)}><h2 className="h">{nameOf(id)}</h2><div><Undo at={id} of={setup} /></div><Piece id={id} empty={empty} onPlan={() => site.go('coach')} />
                {setting ? <div><Btn kind="bare sm" onClick={() => setPieces(without(page, id), 'page', `${nameOf(id)} is off this page.`)}>Take {nameOf(id).toLowerCase()} off</Btn></div> : null}</section>)}
              {adding ? (
                <section className="add">
                  {page.length >= HOLDS ? <><h2 className="h">{info.name} is full</h2><p>A page holds four, so it stays easy to read. Take one off, or put this on another day’s page.</p><div className="row"><Btn onClick={() => { setAdding(false); setSetting(true); }}>Take one off</Btn><Btn kind="bare" onClick={() => setAdding(false)}>Leave it</Btn></div></>
                    : trying ? <><h2 className="h">{questionFor(reportOf(trying)!)}</h2><p className="soft">Trying it here. It isn’t on the page yet.</p><div style={{ width: '100%' }}><Piece id={trying} empty={empty} /></div><div className="row"><Btn kind="go" onClick={() => { setPieces([...page, trying], trying, `Kept on ${info.name}.`); setAdding(false); setTrying(null); }}>Keep it on {info.name}</Btn><Btn kind="bare" onClick={() => setTrying(null)}>Try another</Btn></div></>
                      : <><h2 className="h">{info.ask}</h2>{offers.slice(0, 4).map((id) => <Btn key={id} kind="bare" onClick={() => setTrying(id)}>{questionFor(reportOf(id)!)}</Btn>)}<Btn kind="sm" onClick={() => setAdding(false)}>Not now</Btn></>}
                </section>
              ) : <div style={{ alignSelf: 'start' }} className="stack"><div><Undo at="page" of={setup} /><UndoGone here={page} of={setup} /></div><div><Btn onClick={() => setAdding(true)}><Icon name="plus" />Add to {info.name}</Btn></div></div>}
            </div>
          </div>
        </>
      )}
    </Frame>
  );
}
