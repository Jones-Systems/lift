// 6. No settings at all. Two pages that differ in one thing, and you say which is better, a few times over. Learned from
// an eye test: "this one, or this one?" gets a better answer than a list of options.
import { useEffect, useState } from 'react';
import { LAST_SESSION, NORMAL, QUESTIONS, R, TAB_NAMES, ask, plotOf, questionFor, reportId, reportOf, tell, type PieceId, type TabId, type VersionProps, type Where } from './shared';
import { Btn, Chart, Frame, NextUp, OtherTab, Piece, SignedOut, Top, Undo, WeekAhead, WhereLine, useRoomy, useSite, useTrail } from './kit';
import { gaps } from './tokens';

type Fit = { first: 'next' | 'done'; tone: 'words' | 'charts'; asks: PieceId; shows: 'line' | 'thennow'; amount: 'few' | 'more'; tabs: readonly TabId[] };
type Kept = { fit: Fit; where: Where };
const START: Fit = { first: 'next', tone: 'charts', asks: R.strength, shows: 'line', amount: 'few', tabs: NORMAL.tabs };
const BODY_TABS: readonly TabId[] = ['start', 'plan', 'body', 'coach'];
type Round = { id: 'first' | 'tone' | 'shows' | 'amount' | 'tabs'; differ: string; a: Partial<Fit>; b: Partial<Fit>; sayA: string; sayB: string };
const ROUNDS: readonly Round[] = [
  { id: 'first', differ: 'What comes first', a: { first: 'next' }, b: { first: 'done' }, sayA: 'What’s next comes first', sayB: 'What you did comes first' },
  { id: 'tone', differ: 'Words or charts', a: { tone: 'words' }, b: { tone: 'charts' }, sayA: 'Told in words', sayB: 'Drawn as charts' },
  { id: 'shows', differ: 'How your question is answered', a: { shows: 'thennow' }, b: { shows: 'line' }, sayA: 'Then and now', sayB: 'Every month between' },
  { id: 'amount', differ: 'How much is on the page', a: { amount: 'few' }, b: { amount: 'more' }, sayA: 'Three things', sayB: 'Five things' },
  { id: 'tabs', differ: 'The tabs along the top', a: { tabs: NORMAL.tabs }, b: { tabs: BODY_TABS }, sayA: 'Plan, Progress, Coach', sayB: 'Plan, Body, Coach' },
];
const SHEET = `
.v6 .home{padding:.5rem 1.25rem 4rem;max-width:80rem;margin:0 auto}
.v6.wide .home{padding:1rem 3rem 4rem}
.v6 .fit{display:flex;flex-direction:column;gap:2.5rem}
.v6 .fit .part{display:flex;flex-direction:column;gap:.625rem;min-width:0}
.v6 .duo{display:grid;gap:2.5rem}
.v6 .room .duo{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:2.5rem 5rem}
.v6 .then{display:flex;flex-wrap:wrap;gap:1rem 3rem;align-items:baseline}
.v6 .then .big{font-size:3.5rem}
.v6 .fakebar{display:flex;gap:1.75rem;color:var(--soft);font-family:var(--t6);padding-bottom:1.5rem}
.v6 .test{min-height:calc(100% - 5rem);display:flex;flex-direction:column;padding:0 1.25rem 2rem}
.v6.wide .test{padding:0 3rem 2rem}
.v6 .test .ask{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:.75rem 2rem;padding:0 0 1.25rem}
.v6.wide .wonder{display:grid;grid-template-columns:auto minmax(0,1fr);gap:5rem;padding-top:1rem}
.v6 .pair{display:grid;gap:1rem;flex:1}
.v6.wide .pair{grid-template-columns:1fr 1fr;gap:2.5rem}
.v6 .lens{display:flex;flex-direction:column;gap:1rem}
.v6 .view{position:relative;flex:1;height:25.5rem;overflow:hidden;border-radius:1.25rem;background:#fffdf9;box-shadow:0 .5rem 2.5rem color-mix(in srgb,var(--ink),transparent 88%),0 0 0 1px color-mix(in srgb,var(--ink),transparent 90%);text-align:left;width:100%;transition:box-shadow .2s}
.v6.wide .view{height:max(20rem,calc(100vh - 21rem));flex:none}
.v6 .view:hover{box-shadow:0 .5rem 2.5rem color-mix(in srgb,var(--ink),transparent 82%),0 0 0 3px var(--go)}
.v6 .view .in{zoom:.58;padding:2rem 2.5rem}
.v6.slim .view .in{zoom:.72;padding:1.25rem 1.5rem}
.v6 .say2{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap}
.v6 .flip{display:flex;gap:.5rem;justify-content:center}
.v6 .flip .btn{flex:1}
.v6 .picked{display:flex;flex-direction:column;gap:.25rem}
.v6 .picked li{display:flex;flex-wrap:wrap;align-items:center;gap:0 1.25rem}
`;

/** The page itself, drawn from the answers so far. It never holds more than five things. */
function Fitted({ fit, room, empty, still, onPlan, again }: { fit: Fit; room: boolean; empty?: boolean; still?: boolean; onPlan?: () => void; again?: (id: Round['id']) => void }) {
  const report = reportOf(fit.asks)!, plot = plotOf(report), said = tell(report), charts = fit.tone === 'charts';
  const redo = (id: Round['id']) => (again ? <div><Btn kind="bare sm" onClick={() => again(id)}>Compare again</Btn></div> : null);
  const next = <section className="part" key="next"><h2 className="h">Next</h2><NextUp empty={empty} onOpen={onPlan} />{redo('first')}</section>;
  const done = <section className="part" key="done"><h2 className="h">What you did</h2>{empty ? <p className="soft">Your first session shows here.</p> : charts ? <Piece id={R.lifted} plain={still} brief /> : <p className="say">Three sessions and 118 minutes this week. The last was {LAST_SESSION.title.toLowerCase()} on {LAST_SESSION.day}, {LAST_SESSION.minutes} minutes.</p>}</section>;
  const lines = plot.form === 'lines' ? plot.series.map((s) => ({ name: s.name, was: `${s.values[0]} lb`, now: `${s.values[5]} lb` })) : plot.form === 'rows' ? null : [{ name: said.title, was: `${plot.values[0]}`, now: `${plot.values[plot.values.length - 1]}` }];
  return (
    <div className={`fit ${room ? 'room' : ''}`}>
      <h1 className="title">{empty ? 'Your page starts here.' : fit.first === 'next' ? 'Upper body is next, tomorrow.' : 'Three sessions done this week.'}</h1>
      <div className="duo">{fit.first === 'next' ? [next, done] : [done, next]}</div>
      <section className="part">
        <h2 className="h">{questionFor(report)}</h2>
        {empty ? <p className="soft">This answers itself once you have logged a few weeks.</p> : fit.shows === 'thennow' && lines ? <div className="then">{lines.map((line) => <p key={line.name}><span className="soft">{line.name}</span><br /><span className="big soft">{line.was}</span> <span className="soft">then,</span> <span className="big">{line.now}</span> now</p>)}</div>
          : <>{charts && !still ? null : <p className="say">{said.say}</p>}<Chart report={report} tall="9rem" plain={still} /></>}
        {redo('shows')}
      </section>
      {fit.amount === 'more' ? <div className="duo"><section className="part"><h2 className="h">Alignment work</h2>{charts || empty ? <Piece id={R.alignment} empty={empty} plain={still} brief /> : <p className="say">{tell(reportOf(R.alignment)!).say}</p>}</section><section className="part"><h2 className="h">Sets by muscle</h2>{charts || empty ? <Piece id={R.sets} empty={empty} plain={still} brief /> : <p className="say">{tell(reportOf(R.sets)!).say}</p>}</section></div> : <WeekAhead empty={empty} />}
    </div>
  );
}

export function V6({ state }: VersionProps) {
  const wide = useRoomy(), site = useSite(6), [empty, setEmpty] = useState(state === 'empty');
  const later: Fit = { ...START, first: 'done', asks: R.pressing, shows: 'thennow', tabs: BODY_TABS };
  const page = useTrail<Kept>({ fit: state === 'later' ? later : START, where: 'web' });
  const draft = useTrail<Fit>(page.now.fit), [round, setRound] = useState<number | null>(state === 'change' ? 0 : state === 'report' ? 2 : state === 'many' ? 3 : null), [only, setOnly] = useState(false), [asked, setAsked] = useState(state === 'many'), [side, setSide] = useState<'a' | 'b'>('a'), [ending, setEnding] = useState(false), [peek, setPeek] = useState<string>(QUESTIONS[0]);
  const { fit, where } = page.now, now = round === null ? null : ROUNDS[round], needsQuestion = now?.id === 'shows' && !asked;
  const begin = (at: number, single: boolean) => { draft.change(fit, 'quiet', ''); setRound(at); setOnly(single); setAsked(false); setEnding(false); setSide('a'); };
  const advance = () => { setSide('a'); if (round === null) return; if (only || round === ROUNDS.length - 1) { setRound(null); setEnding(true); } else setRound(round + 1); };
  const choose = (which: 'a' | 'b') => { if (!now) return; draft.change({ ...draft.now, ...now[which] }, 'choice', `${which === 'a' ? now.sayA : now.sayB}.`); advance(); };
  const stepBack = () => { if (round === 0 && !ending) { setRound(null); return; } draft.undo(); if (ending) { setEnding(false); setRound(only ? ROUNDS.findIndex((r) => r.id === ROUNDS[round ?? 4].id) : ROUNDS.length - 1); } else if (round !== null) { setAsked(true); setRound(round - 1); } };
  const settle = (keep: boolean) => { if (keep) page.change({ ...page.now, fit: draft.now }, 'page', 'This is your page now.'); setEnding(false); setRound(null); };
  useEffect(() => {
    if ((round === null && !ending) || needsQuestion) return undefined;
    const key = (e: globalThis.KeyboardEvent) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); if (ending) settle(e.key === 'ArrowRight'); else choose(e.key === 'ArrowLeft' ? 'a' : 'b'); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });
  if (site.out) return <Frame v={6} skin="ref" sheet={SHEET}><SignedOut onIn={site.enter} kept="The page you chose is kept." /></Frame>;
  const lens = (shown: Fit, say: string, act: () => void, button: string, main = false) => (
    <div className="lens" key={say}>
      <button type="button" className="view" aria-label={`${button}: ${say}`} onClick={act}><div className="in" inert><div className="fakebar">{shown.tabs.map((id) => <span key={id}>{TAB_NAMES[id]}</span>)}</div><Fitted fit={shown} room={wide} still /></div></button>
      <div className="say2"><p className="h">{say}</p><Btn kind={main ? 'go' : ''} onClick={act}>{button}</Btn></div>
    </div>
  );
  const pair = now ? [lens({ ...draft.now, ...now.a }, now.sayA, () => choose('a'), 'This one'), lens({ ...draft.now, ...now.b }, now.sayB, () => choose('b'), 'This one')]
    : [lens(fit, 'The page you have', () => settle(false), 'Stay with this'), lens(draft.now, 'The page you chose', () => settle(true), 'Use this one', true)];
  return (
    <Frame v={6} skin="ref" sheet={SHEET}>
      <Top tabs={fit.tabs} tab={site.tab} onTab={(tab) => { site.go(tab); setRound(null); setEnding(false); }} sample={!empty || round !== null || ending} onOut={site.leave} menu={[{ label: 'Fit this page to me', act: () => { site.go('start'); begin(0, false); } }]} />
      {site.tab !== 'start' ? <OtherTab tab={site.tab} empty={empty} /> : needsQuestion ? (
        <section className="test arrive"><div className="ask"><div className="stack" style={{ gap: gaps.s8 }}><h1 className="title">What do you most want to know?</h1><p className="soft">Pick one. Then you’ll see two ways to answer it.</p></div><Btn kind="bare" onClick={() => setRound(null)}>Stop here</Btn></div>
          <div className="wonder"><div className="stack" style={{ alignItems: 'flex-start', gap: gaps.s8 }}>{QUESTIONS.map((q) => { const a = ask(q); return a.kind === 'report' ? <span key={q} onMouseEnter={() => setPeek(q)} onFocus={() => setPeek(q)}><Btn onClick={() => { draft.change({ ...draft.now, asks: reportId(a.report) }, 'choice', 'Question chosen.'); if (a.report.what === 'sets') advance(); setAsked(true); }}>{q}</Btn></span> : null; })}</div>
          {wide ? (() => { const a = ask(peek); return a.kind === 'report' ? <div className="part arrive" key={peek} aria-hidden="true"><Piece id={reportId(a.report)} tall="13rem" plain /></div> : null; })() : null}</div></section>
      ) : now || ending ? (
        <section className="test arrive" key={ending ? 'end' : now?.id}>
          <div className="ask"><div className="stack" style={{ gap: gaps.s4 }}><p className="soft">{ending ? 'Last one' : `${round! + 1} of ${ROUNDS.length}. Only one thing differs: ${now!.differ.toLowerCase()}.`}</p><h1 className="title">This one, or this one?</h1></div>
            <div className="row"><Undo at="choice" of={{ flash: draft.flash?.say ? draft.flash : null, undo: stepBack }} />{ending ? null : <Btn onClick={advance}>No difference to me</Btn>}<Btn kind="bare" onClick={() => { setRound(null); setEnding(false); }}>Stop here</Btn></div></div>
          {empty ? <p className="soft" style={{ paddingBottom: gaps.s16 }}>These show sample numbers, so you can choose before you have your own.</p> : null}
          {wide ? <div className="pair">{pair}</div> : <><div className="flip" role="group" aria-label="Switch between the two"><Btn on={side === 'a'} onClick={() => setSide('a')}>First</Btn><Btn on={side === 'b'} onClick={() => setSide('b')}>Second</Btn></div><div className="pair" style={{ paddingTop: gaps.s16 }}>{pair[side === 'a' ? 0 : 1]}</div></>}
          {now?.id === 'amount' ? <p className="soft" style={{ paddingTop: gaps.s16 }}>Five things is the most this page ever shows, so it can’t fill up.</p> : wide ? <p className="soft" style={{ paddingTop: gaps.s16 }}>The left and right arrow keys choose too.</p> : null}
        </section>
      ) : (
        <div className="home arrive">
          <div className="row ends" style={{ paddingBottom: gaps.s12 }}><Undo at="page" of={page} />{empty ? <Btn onClick={() => setEmpty(false)}>See it with sample numbers</Btn> : null}<Btn onClick={() => begin(0, false)}>Fit this page to me</Btn></div>
          <Fitted fit={fit} room={wide} empty={empty} onPlan={() => site.go('coach')} again={(id) => begin(ROUNDS.findIndex((r) => r.id === id), true)} />
          <div className="stack" style={{ paddingTop: gaps.s48, alignItems: 'flex-start' }}>
            <WhereLine where={where} onWhere={(next) => page.change({ ...page.now, where: next }, 'where', next === 'both' ? 'Your phone matches now.' : 'Only this website now.')} /><Undo at="where" of={page} />
            <Btn kind="bare" onClick={() => page.change({ fit: START, where }, 'where', 'Back to how Form set it.')}>Back to how Form set it</Btn>
          </div>
        </div>
      )}
    </Frame>
  );
}
