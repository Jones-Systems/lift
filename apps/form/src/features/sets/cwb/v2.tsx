// 2. The start page is a set of questions you care about. You ask in your own words, read the answer, and keep it or
// not. Learned from search engines and their saved searches: the question is the name, the answer stays fresh.
import { useState } from 'react';
import {
  ALL_TABS, NORMAL, QUESTIONS, R, SPAN_NAMES, TAB_NAMES, WHERE_SAYS, ask, canFocus, moved, questionFor, reportId, reportOf, tell, without,
  type Focus, type PieceId, type Report, type Span, type TabId, type VersionProps, type Where,
} from './shared';
import { Btn, CareNote, Chart, Frame, IconButton, NextUp, Numbers, OtherTab, SignedOut, Top, Undo, UndoGone, WhereLine, cantSay, useRoomy, useSite, useTrail } from './kit';
import { gaps } from './tokens';

type Kept = { asked: readonly PieceId[]; tabs: readonly TabId[]; where: Where };
const SHEET = `
.v2 .askbar{padding:.25rem 1.25rem 1.25rem}
.v2.wide .askbar{padding:.5rem 3rem 1.75rem;display:grid;grid-template-columns:minmax(0,1fr);justify-items:center}
.v2 .askbar form{display:flex;gap:.625rem;width:100%;max-width:56rem}
.v2.wide .askbar input.field{min-height:4rem;font-size:1.375rem;padding-inline:1.75rem;border-radius:2rem}
.v2.wide .askbar .btn.go{min-height:4rem;border-radius:2rem;padding-inline:2rem}
.v2 .askbar .hints{display:flex;flex-wrap:wrap;gap:0 1.75rem;padding:.375rem 0 0 .75rem;max-width:56rem;width:100%}
.v2 .cols{padding:0 1.25rem 4rem;display:grid;gap:2.5rem}
.v2.wide .cols{padding:0 3rem 3rem;grid-template-columns:22rem minmax(0,1fr);gap:0 4.5rem;max-width:88rem;margin:0 auto;align-items:start}
.v2.slim .list{order:2}
.v2 .q{display:flex;align-items:center;border-radius:1.25rem;margin-inline:-1rem}
.v2 .q>button:first-child{flex:1;padding:.625rem 1rem;min-height:3.25rem;border-radius:1.25rem;line-height:1.3}
.v2 .q:hover{background:var(--tint)}
.v2 .q.on{background:var(--quiet)}
.v2 .q .fresh{display:block;font-size:1rem;color:var(--soft)}
.v2 .answer{min-width:0;display:flex;flex-direction:column;gap:1rem}
.v2 .answer .lede{font-size:1.25rem;line-height:1.45;max-width:38em;text-wrap:pretty}
.v2 .hold{background:var(--quiet);border-radius:1.5rem;padding:1rem 1.25rem;display:flex;flex-wrap:wrap;gap:.75rem 1.25rem;align-items:center;justify-content:space-between}
.v2 .foot{padding-top:1.25rem;display:flex;flex-direction:column;gap:.75rem;align-items:flex-start}
.v2 .older summary{cursor:pointer;min-height:2.75rem;display:flex;align-items:center;color:var(--go);font-family:var(--t6)}
`;
const FIRST: Kept = { asked: [R.strength, R.sets, R.lifted, 'next'], tabs: NORMAL.tabs, where: 'web' };
const MANY: Kept = { ...FIRST, asked: [R.pressing, R.sets, 'next', R.lifted, R.minutes, R.alignment, R.strength, R.legs, R.pulling, 'r:lifted:press:26', 'r:lifted:legs:12'] };
const SHOWN = 5;
const FOCUS_TURNS: readonly (readonly [Focus, string])[] = [['all', 'Everything'], ['press', 'Pressing'], ['pull', 'Pulling'], ['legs', 'Legs']];
const named = (id: PieceId) => { const report = reportOf(id); return report ? questionFor(report) : 'What’s my next session?'; };
type View = { kind: 'kept'; id: PieceId } | { kind: 'new'; report: Report } | { kind: 'tabs' } | { kind: 'care' } | { kind: 'unknown'; about: string };

export function V2({ state }: VersionProps) {
  const wide = useRoomy(), [empty, setEmpty] = useState(state === 'empty'), site = useSite(2);
  const kept = useTrail<Kept>(state === 'many' ? MANY : state === 'later' ? { ...FIRST, asked: [R.pressing, ...FIRST.asked] } : FIRST);
  const [text, setText] = useState<string>(state === 'report' ? QUESTIONS[0] : ''), [view, setView] = useState<View | null>(state === 'report' ? { kind: 'new', report: reportOf(R.pressing)! } : state === 'change' ? { kind: 'tabs' } : null);
  const { asked, tabs, where } = kept.now, open: View = view ?? (asked[0] ? { kind: 'kept', id: asked[0] } : { kind: 'tabs' });
  const turn = (report: Report) => { const id = reportId(report); setView(asked.includes(id) ? { kind: 'kept', id } : { kind: 'new', report }); };
  const put = (words: string) => { const said = ask(words); setText(words); if (said.kind === 'report') turn(said.report); else setView(said); };
  const keep = (id: PieceId) => { kept.change({ ...kept.now, asked: [id, ...asked] }, id, 'Kept. It opens first now.'); setView({ kind: 'kept', id }); setText(''); };
  const drop = (id: PieceId) => { kept.change({ ...kept.now, asked: without(asked, id) }, 'list', 'Taken off your list.'); setView(null); };
  if (site.out) return <Frame v={2} skin="std" sheet={SHEET}><SignedOut onIn={site.enter} kept="Your questions are kept. The first one opens when you’re back." /></Frame>;
  const report = open.kind === 'new' ? open.report : open.kind === 'kept' ? reportOf(open.id) : null, said = report ? tell(report) : null;
  const row = (id: PieceId, i: number) => {
    const on = open.kind === 'kept' && open.id === id;
    return (
      <li key={id}>
        <div className={`q ${on ? 'on' : ''}`}>
          <button type="button" aria-current={on ? 'true' : undefined} onClick={() => { setView({ kind: 'kept', id }); setText(''); }}>
            <b>{named(id)}</b>{i === 0 ? <span className="fresh">Opens first</span> : state === 'later' && id === R.lifted ? <span className="fresh">New since last Sunday</span> : null}
          </button>
          {i > 0 ? <IconButton name="up" label={`Move up: ${named(id)}`} onClick={() => kept.change({ ...kept.now, asked: moved(asked, id, -1) }, id, 'Moved up.')} /> : null}
        </div>
        <Undo at={id} of={kept} />
      </li>
    );
  };
  const hints = QUESTIONS.filter((q) => { const a = ask(q); return a.kind === 'report' && q !== text && !asked.includes(reportId(a.report)); }).slice(0, wide ? 2 : 1);
  return (
    <Frame v={2} skin="std" sheet={SHEET}>
      <Top tabs={tabs} tab={site.tab} onTab={site.go} sample={!empty} onOut={site.leave} menu={[{ label: 'Choose my tabs', act: () => { site.go('start'); setView({ kind: 'tabs' }); } }]} />
      {site.tab !== 'start' ? <OtherTab tab={site.tab} empty={empty} /> : (
        <>
          <div className="askbar">
            <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) put(text); }}>
              <input className="field" aria-label="Ask about your training" placeholder={wide ? 'What would you like to know about your training?' : 'Ask about your training'} value={text} onChange={(e) => setText(e.target.value)} />
              <Btn type="submit" kind="go" disabled={!text.trim()}>Ask</Btn>
            </form>
            <div className="hints">{hints.map((q) => <Btn key={q} kind="bare sm" onClick={() => put(q)}>{q}</Btn>)}<Btn kind="bare sm" onClick={() => setView({ kind: 'tabs' })}>Which tabs do I see?</Btn></div>
          </div>
          <div className="cols">
            <nav className="list" aria-label="Your questions">
              <h2 className="h" style={{ paddingBottom: gaps.s8 }}>Your questions</h2>
              <ul>{asked.slice(0, SHOWN).map(row)}</ul>
              {asked.length > SHOWN ? <details className="older"><summary>{asked.length - SHOWN} you haven’t opened in a while</summary><ul>{asked.slice(SHOWN).map((id, i) => row(id, i + SHOWN))}</ul></details> : null}
              <Undo at="list" of={kept} /><UndoGone here={asked} of={kept} />
              <div className="foot"><WhereLine where={where} onWhere={(next) => kept.change({ ...kept.now, where: next }, 'where', next === 'both' ? 'Your phone will show these too.' : 'Only on this website.')} /><Undo at="where" of={kept} />
                <Btn kind="bare" onClick={() => { kept.change(FIRST, 'list', 'Back to Form’s own questions.'); setView(null); }}>Back to Form’s own questions</Btn></div>
            </nav>
            <section className="answer arrive" key={open.kind === 'kept' ? open.id : open.kind === 'new' ? reportId(open.report) : open.kind}>
              {report && said ? (
                <>
                  <h1 className="title">{questionFor(report)}</h1>
                  {empty ? <><p className="lede">There’s nothing to answer from yet. {report.what === 'strength' ? 'This one needs two months with the same lift.' : 'It fills in after your first session.'} The question can wait here for you.</p><div><Btn onClick={() => setEmpty(false)}>See an answer with sample numbers</Btn></div></> : (
                    <><p className="lede">{said.say}</p><Chart report={report} tall={wide ? '10.5rem' : '9rem'} />{said.care ? <p className="soft">{said.care}</p> : null}</>
                  )}
                  {open.kind === 'new' ? <div className="hold"><span><b>Not kept yet.</b> Keep it and it opens first when you come here.</span><span className="row"><Btn kind="go" onClick={() => keep(reportId(report))}>Keep this answer</Btn><Btn kind="bare" onClick={() => { setView(null); setText(''); }}>No thanks</Btn></span></div> : null}
                  {empty ? null : <div className="row"><span className="soft">Look again at</span>
                    {canFocus(report.what) ? FOCUS_TURNS.filter(([focus]) => focus !== report.focus).map(([focus, name]) => <Btn key={focus} kind="sm" onClick={() => turn({ ...report, focus })}>{name}</Btn>) : null}
                    {report.what === 'strength' ? null : ([4, 12, 26] as Span[]).filter((span) => span !== report.span).map((span) => <Btn key={span} kind="sm" onClick={() => turn({ ...report, span })}>{SPAN_NAMES[span][0].toUpperCase() + SPAN_NAMES[span].slice(1)}</Btn>)}</div>}
                  {empty ? null : <div className="row" style={{ gap: `0 ${gaps.s32}`, alignItems: 'flex-start' }}><Numbers report={report} />{open.kind === 'kept' ? <Btn kind="bare sm" onClick={() => drop(open.id)}>Stop keeping this question</Btn> : null}</div>}
                </>
              ) : open.kind === 'kept' ? <><h1 className="title">What’s my next session?</h1><p className="lede">Tomorrow, Monday, December 28.</p><NextUp empty={empty} long={!empty} onOpen={() => site.go('coach')} /></> : null}
              {open.kind === 'care' ? <><h1 className="title">Please ask a person about that.</h1><CareNote /><div className="row"><Btn onClick={() => site.go('coach')}>Tell Coach what to leave out</Btn><Btn kind="bare" onClick={() => setView(null)}>Back to my questions</Btn></div></> : null}
              {open.kind === 'unknown' ? <><h1 className="title">I can’t answer that one.</h1><p className="lede">{cantSay(open.about)} You could ask one of these instead.</p><div className="stack" style={{ gap: gaps.s4, alignItems: 'flex-start' }}>{QUESTIONS.slice(0, 3).map((q) => <Btn key={q} kind="bare" onClick={() => put(q)}>{q}</Btn>)}</div></> : null}
              {open.kind === 'tabs' ? (
                <><h1 className="title">Which tabs do I see?</h1><p className="lede">You see {tabs.length} along the top. Tap one to add it or put it away. Today always stays.</p>
                  <div className="row">{ALL_TABS.map((id) => <Btn key={id} on={tabs.includes(id)} disabled={id === 'start'} onClick={() => kept.change({ ...kept.now, tabs: tabs.includes(id) ? without(tabs, id) : [...tabs, id] }, 'tabs', tabs.includes(id) ? `${TAB_NAMES[id]} is put away.` : `${TAB_NAMES[id]} is at the top.`)}>{TAB_NAMES[id]}</Btn>)}</div>
                  <div><Undo at="tabs" of={kept} /></div><p className="soft">{WHERE_SAYS[where]}</p></>
              ) : null}
            </section>
          </div>
        </>
      )}
    </Frame>
  );
}
