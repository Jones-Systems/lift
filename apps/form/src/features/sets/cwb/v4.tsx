// 4. You never build anything. You walk past finished pages that already hold your numbers, take one home for a week,
// and it goes back by itself unless you keep it. Learned from shops that lend things out: the trial has an end date.
import { useEffect, useRef, useState } from 'react';
import { COMING, LIFTS, LIFT_NAMES, NORMAL, R, TAB_NAMES, nameOf, reportOf, tell, type Lift, type PieceId, type TabId, type VersionProps, type Where } from './shared';
import { Btn, Chart, Frame, IconButton, NextUp, OtherTab, Piece, SignedOut, Top, Undo, WeekAhead, WhereLine, useRoomy, useSite, useTrail } from './kit';
import { gaps, texts } from './tokens';

type FinishedId = 'week' | 'strength' | 'one' | 'all' | 'align';
type Swap = PieceId;
type Home = { page: FinishedId; swap: Record<FinishedId, Swap>; tabs: readonly TabId[]; trial: FinishedId | null; before: FinishedId; where: Where; kept: readonly FinishedId[] };
const PAGES: Record<FinishedId, { name: string; for: string; tabs: readonly TabId[]; options: readonly Swap[] }> = {
  week: { name: 'The week ahead', for: 'For people who open Form to see what’s next.', tabs: ['start', 'plan', 'progress', 'coach'], options: [R.minutes, R.sets, R.lifted] },
  strength: { name: 'Strength over months', for: 'For people who want to see the long run.', tabs: ['start', 'progress', 'plan', 'coach'], options: [R.sets, R.lifted, R.minutes] },
  one: { name: 'One number', for: 'For people who want an answer, not a page.', tabs: ['start', 'plan', 'coach'], options: [R.lifted, R.minutes, R.alignment] },
  all: { name: 'All of it at once', for: 'For people who like the whole picture.', tabs: ['start', 'plan', 'progress', 'body', 'coach'], options: [R.pressing, R.legs, R.strength] },
  align: { name: 'Alignment first', for: 'For people working on how they move.', tabs: ['start', 'body', 'plan', 'coach'], options: [R.minutes, R.strength, R.sets] },
};
const ORDER: readonly FinishedId[] = ['strength', 'week', 'one', 'all', 'align'];
const WANTS: readonly { say: string; page: FinishedId }[] = [
  { say: 'What’s next?', page: 'week' }, { say: 'Am I getting stronger?', page: 'strength' }, { say: 'How was this week?', page: 'one' }, { say: 'How do I move?', page: 'align' }, { say: 'Show me everything', page: 'all' },
];
const firstSwaps = Object.fromEntries(ORDER.map((id) => [id, PAGES[id].options[0]])) as Record<FinishedId, Swap>;
const FIRST: Home = { page: 'strength', swap: firstSwaps, tabs: NORMAL.tabs, trial: null, before: 'strength', where: 'web', kept: ['strength'] };
const SHEET = `
.v4 .home{padding:.5rem 1.25rem 4rem;max-width:90rem;margin:0 auto}
.v4.wide .home{padding:.75rem 3rem 3rem}
.v4 .trial{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem 2rem;padding:.875rem 1.25rem;border-radius:1.5rem;background:var(--quiet);margin-bottom:1.5rem}
.v4 .fin{display:flex;flex-direction:column;gap:2rem}
.v4 .fin .part{display:flex;flex-direction:column;gap:.5rem;min-width:0}
.v4 .two{display:grid;gap:2.25rem}
.v4 .big-room .two{grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:2rem 5rem}
.v4 .big-room .two.even{grid-template-columns:1fr 1fr}
.v4 .three{display:grid;gap:2.25rem}
.v4 .big-room .three{grid-template-columns:1.2fr 1fr 1fr;gap:2.25rem 3.5rem}
.v4 .field{background:var(--quiet);border-radius:1.75rem;padding:1.5rem 1.75rem}
.v4 .huge{font-family:var(--num);font-size:4rem;line-height:1;letter-spacing:-.035em}
.v4 .big-room .huge{font-size:8.5rem}
.v4 .long{display:flex;flex-wrap:wrap;gap:1rem 3rem}
.v4 .hall{padding:.5rem 0 3rem}
.v4 .hall .intro{padding:0 1.25rem 1rem;display:flex;flex-direction:column;gap:.75rem}
.v4.wide .hall .intro{padding:0 3rem 1.25rem}
.v4 .walk{display:flex;gap:1.5rem;overflow-x:auto;scroll-snap-type:x mandatory;padding:.5rem 1.25rem 1rem;scrollbar-width:none;scroll-padding-inline:1.25rem}
.v4.wide .walk{gap:2.5rem;padding:.5rem 14vw 1rem;scroll-padding-inline:14vw}
.v4 .show{flex:0 0 100%;scroll-snap-align:center;display:flex;flex-direction:column;gap:1rem}
.v4.wide .show{flex-basis:min(52rem,72vw)}
.v4 .pane{position:relative;height:23rem;overflow:hidden;border-radius:1.5rem;background:var(--bg);box-shadow:0 .5rem 2.5rem color-mix(in srgb,var(--ink),transparent 86%),0 0 0 1px color-mix(in srgb,var(--ink),transparent 90%);display:block;width:100%;text-align:left}
.v4.wide .pane{height:min(25rem,48vh)}
.v4 .pane .inner{zoom:.62;padding:2rem 2.5rem}
.v4.slim .pane .inner{zoom:.72;padding:1.5rem}
.v4 .cap{display:flex;flex-wrap:wrap;gap:.75rem 1.5rem;align-items:center;justify-content:space-between}
.v4 .versus{display:grid;gap:2rem}
.v4.wide .versus{grid-template-columns:1fr 1fr;gap:2.5rem}
.v4 .versus .show{flex:none}
.v4 .swapper{display:flex;flex-wrap:wrap;align-items:center;gap:.25rem .5rem}
`;

/** A finished page. Only one part of each can be swapped, so it can't be put together badly. */
function Finished({ id, swap, room, empty, still, onSwap, onPlan }: { id: FinishedId; swap: Swap; room: boolean; empty?: boolean; still?: boolean; onSwap?: () => void; onPlan?: () => void }) {
  const part = (piece: PieceId, tall?: string, brief = false) => <section className="part" aria-label={nameOf(piece)}><h2 className="h">{nameOf(piece)}</h2><Piece id={piece} empty={empty} tall={tall} brief={brief} plain={still} onPlan={onPlan} /></section>;
  const mine = (tall?: string, brief = false) => <div className="part">{part(swap, tall, brief)}{onSwap ? <div><Btn kind="bare sm" onClick={onSwap}>Show something else here</Btn></div> : null}</div>;
  const lifts: readonly Lift[] = ['squat', 'deadlift', 'bench', 'row', 'overhead'], said = tell(reportOf(swap)!);
  return (
    <div className={`fin ${room ? 'big-room' : ''}`}>
      {id === 'week' ? <><h1 className="title">{empty ? 'Your week starts here.' : `${COMING[0].title} tomorrow, then alignment.`}</h1><WeekAhead empty={empty} /><div className="two"><section className="part"><h2 className="h">Tomorrow</h2><NextUp empty={empty} long={!empty} onOpen={onPlan} /></section>{mine()}</div></> : null}
      {id === 'strength' ? <><h1 className="title">{empty ? 'Strength takes a few months to show.' : 'Since July, on five lifts.'}</h1>{empty ? null : <div className="long">{lifts.map((lift) => <p key={lift}><span className="soft">{LIFT_NAMES[lift]}</span><br /><span className="big">{LIFTS[lift].best[5]}</span> <span className="soft">lb, from {LIFTS[lift].best[0]}</span></p>)}</div>}<div className="two"><div className="field">{part(R.strength, '10rem')}</div>{mine()}</div></> : null}
      {id === 'one' ? <><p className="h">{nameOf(swap)}, {said.bigNote}</p><h1 className="huge">{empty ? 'Soon' : said.big}</h1><p className="say" style={{ fontSize: texts.s20 }}>{empty ? 'Your first session puts a number here.' : said.say}</p>{empty ? null : <Chart report={reportOf(swap)!} tall="7rem" plain={still} />}{onSwap ? <div><Btn kind="bare sm" onClick={onSwap}>Show another number</Btn></div> : null}</> : null}
      {id === 'all' ? <><h1 className="title">{empty ? 'Everything fills in as you train.' : '3 sessions, 118 minutes, 14,200 lb.'}</h1><div className="three">{part(R.lifted, '7rem', true)}{part(R.sets, undefined, true)}{part(R.alignment, '5rem', true)}{part(R.strength, '7rem', true)}{mine('7rem', true)}<section className="part"><h2 className="h">Next session</h2><NextUp empty={empty} onOpen={onPlan} /></section></div></> : null}
      {id === 'align' ? <><h1 className="title">{empty ? 'Ten quiet minutes is a start.' : 'Next: ten minutes on Tuesday.'}</h1><div className="field">{part(R.alignment, '7rem')}</div><div className="two even">{mine()}<section className="part"><h2 className="h">Next session</h2><NextUp empty={empty} onOpen={onPlan} /></section></div></> : null}
    </div>
  );
}

export function V4({ state }: VersionProps) {
  const wide = useRoomy(), site = useSite(4), [empty, setEmpty] = useState(state === 'empty');
  const home = useTrail<Home>(state === 'later' ? { ...FIRST, page: 'week', trial: 'week' } : state === 'many' ? { ...FIRST, kept: ['strength', 'week', 'all'] } : FIRST);
  const [hall, setHall] = useState(state === 'change' || state === 'many'), [ended, setEnded] = useState(state === 'later'), [want, setWant] = useState<FinishedId | null>(null), [full, setFull] = useState<FinishedId | null>(state === 'many' ? 'align' : null);
  const [asking, setAsking] = useState(state === 'report');
  const walk = useRef<HTMLDivElement>(null), { page, swap, tabs, trial, where, before, kept } = home.now;
  const at = (id: FinishedId) => { const box = walk.current, item = box?.children[ORDER.indexOf(id)] as HTMLElement | undefined; if (box && item) box.scrollTo({ left: item.offsetLeft - (box.clientWidth - item.clientWidth) / 2, behavior: 'smooth' }); };
  const step = (by: number) => { const box = walk.current; if (!box) return; const first = box.children[0] as HTMLElement; box.scrollBy({ left: by * (first.clientWidth + 40), behavior: 'smooth' }); };
  useEffect(() => { if (hall && want) at(want); }, [hall, want]);
  const swapNext = (next: Swap) => { home.change({ ...home.now, swap: { ...swap, [page]: next } }, 'swap', `Now showing ${nameOf(next).toLowerCase()}.`); setAsking(false); };
  const borrow = (id: FinishedId) => { home.change({ ...home.now, page: id, trial: id, before: trial ? before : page }, 'trial', `Trying ${PAGES[id].name}.`); setHall(false); setWant(null); };
  const keep = () => {
    if (!trial) return;
    if (kept.length >= 3 && !kept.includes(trial)) { setFull(trial); setHall(true); setEnded(false); return; }
    home.change({ ...home.now, trial: null, kept: kept.includes(trial) ? kept : [...kept, trial] }, 'page', `${PAGES[trial].name} is your page now.`); setEnded(false);
  };
  const back = () => { home.change({ ...home.now, page: before, trial: null }, 'page', `${PAGES[before].name} is back.`); setEnded(false); };
  if (site.out) return <Frame v={4} skin="std" sheet={SHEET}><SignedOut onIn={() => { site.enter(); if (trial) setEnded(true); }} kept={trial ? `You’re trying ${PAGES[trial].name}. Sign in again to see how the week with it ends.` : 'Your page is kept as it is.'} /></Frame>;
  const pane = (id: FinishedId, label: string, act: () => void) => <button type="button" className="pane" aria-label={label} onClick={act}><div className="inner" inert><Finished id={id} swap={swap[id]} room={wide} still /></div></button>;
  return (
    <Frame v={4} skin="std" sheet={SHEET}>
      <Top tabs={tabs} tab={site.tab} onTab={(tab) => { site.go(tab); setHall(false); }} sample={!empty || hall} onOut={site.leave} menu={[{ label: 'Try another start page', act: () => { site.go('start'); setHall(true); } }]} />
      {site.tab !== 'start' ? <OtherTab tab={site.tab} empty={empty} /> : hall ? (
        <section className="hall arrive">
          <div className="intro">
            <div className="cap"><h1 className="title">{full ? 'Three pages is enough to choose from.' : 'What do you open Form to find out?'}</h1><Btn onClick={() => { setHall(false); setFull(null); }}>Back to my page</Btn></div>
            {full ? <div className="row"><span>To keep {PAGES[full].name}, let one go:</span>{kept.map((id) => <Btn key={id} kind="sm" onClick={() => { home.change({ ...home.now, page: full, trial: null, before: full, kept: [...kept.filter((k) => k !== id), full] }, 'page', `${PAGES[full].name} is your page. ${PAGES[id].name} went back.`); setFull(null); setHall(false); }}>{PAGES[id].name}</Btn>)}</div>
              : <div className="row">{WANTS.map((item) => <Btn key={item.page} kind="sm" on={want === item.page} onClick={() => { setWant(item.page); at(item.page); }}>{item.say}</Btn>)}</div>}
          </div>
          <div className="walk" ref={walk} tabIndex={0} role="group" aria-label="Finished pages. Slide sideways.">
            {ORDER.map((id) => (
              <article key={id} className="show">
                {pane(id, `See ${PAGES[id].name}`, () => { setWant(id); at(id); })}
                <div className="cap"><div className="grow"><h2 className="h">{PAGES[id].name}{want === id ? <span className="soft"> answers that</span> : null}</h2><p className="soft">{PAGES[id].for}</p></div>
                  {id === page && !trial ? <p><b>Your page now</b></p> : <Btn kind="go" onClick={() => borrow(id)}>Try it for a week</Btn>}</div>
              </article>
            ))}
          </div>
          <div className="intro" style={{ paddingTop: gaps.s8 }}><div className="row"><IconButton name="toLeft" label="Earlier pages" onClick={() => step(-1)} /><IconButton name="toRight" label="More pages" onClick={() => step(1)} /><span className="soft">{empty ? 'These show sample numbers until you have your own.' : 'Each one holds your own numbers already.'}</span></div></div>
        </section>
      ) : ended && trial ? (
        <section className="home stack arrive" style={{ gap: gaps.s24 }}>
          <h1 className="title">Your week with {PAGES[trial].name} is up.</h1><p className="say">Unless you keep it, {PAGES[before].name} comes back tomorrow.</p>
          <div className="versus">
            <div className="show">{pane(trial, `Keep ${PAGES[trial].name}`, keep)}<div className="cap"><h2 className="h">{PAGES[trial].name}</h2><Btn kind="go" onClick={keep}>Keep this one</Btn></div></div>
            <div className="show">{pane(before, `Go back to ${PAGES[before].name}`, back)}<div className="cap"><h2 className="h">{PAGES[before].name}</h2><Btn onClick={back}>Go back to this one</Btn></div></div>
          </div>
        </section>
      ) : (
        <div className="home">
          {trial ? (
            <div className="trial arrive"><span className="grow" style={{ flexBasis: '18rem' }}><b>You’re trying {PAGES[trial].name}</b> until Sunday, January 3. Then {PAGES[before].name} comes back, unless you keep this one.</span><span className="row"><Btn kind="go sm" onClick={keep}>Keep it</Btn><Btn kind="sm" onClick={back}>Go back now</Btn></span>
              <div className="row" style={{ flexBasis: '100%' }}>
                {tabs.join() === PAGES[trial].tabs.join() ? <span className="soft">Tabs: {tabs.map((id) => TAB_NAMES[id]).join(', ')}</span> : <><span>It comes with its own tabs: {PAGES[trial].tabs.map((id) => TAB_NAMES[id]).join(', ')}.</span><Btn kind="sm" onClick={() => home.change({ ...home.now, tabs: PAGES[trial].tabs }, 'tabs', 'These tabs are at the top now.')}>Use those tabs</Btn></>}<Undo at="tabs" of={home} />
              </div>
              <WhereLine where={where} onWhere={(next) => home.change({ ...home.now, where: next }, 'tabs', next === 'both' ? 'Trying it on your phone too.' : 'Trying it on this website only.')} />
            </div>
          ) : <div className="row ends" style={{ marginBottom: gaps.s8 }}><Undo at="page" of={home} />{page !== 'strength' || tabs !== NORMAL.tabs ? <Btn kind="bare" onClick={() => home.change({ ...FIRST, kept }, 'page', 'Back to how Form set it.')}>Back to how Form set it</Btn> : null}{empty ? <Btn onClick={() => setEmpty(false)}>See it with sample numbers</Btn> : null}<Btn onClick={() => setHall(true)}>Try another page</Btn></div>}
          {asking ? <div className="trial"><b>What would you rather see in that place?</b><div className="row">{PAGES[page].options.map((id) => <Btn key={id} kind="sm" on={swap[page] === id} onClick={() => (swap[page] === id ? setAsking(false) : swapNext(id))}>{nameOf(id)}</Btn>)}{PAGES[page].options.includes(R.pressing) ? null : <Btn kind="sm" onClick={() => swapNext(R.pressing)}>Am I getting stronger at pressing?</Btn>}</div></div> : null}
          <div><Undo at="swap" of={home} /></div>
          <div className="arrive" key={page}><Finished id={page} swap={swap[page]} room={wide} empty={empty} onSwap={() => { setAsking(true); document.querySelector('.v4')?.scrollTo({ top: 0, behavior: 'smooth' }); }} onPlan={() => site.go('coach')} /></div>
        </div>
      )}
    </Frame>
  );
}
