// 1. The start page is set like a front page: one lead, two beside it, and everything else as a single line. Nothing is
// added or removed. You only make a thing bigger or smaller, right where it is. A new report starts as one line.
import { useState } from 'react';
import {
  ALL_TABS, COMING, CROWDED, LIFTS, NEXT, NORMAL, QUESTIONS, R, TAB_NAMES, WEEKS, ask, bigger, fmt, nameOf, plotOf, questionFor, reportId, reportOf, smaller, tell, without,
  type Front, type PieceId, type TabId, type VersionProps, type Where,
} from './shared';
import { Btn, CareNote, Frame, Icon, OtherTab, Piece, SignedOut, Top, Undo, WhereLine, cantSay, useSite, useTrail, useWide } from './kit';
import { gaps } from './tokens';

const SHEET = `
.v1 .sheet{padding:.75rem 1.25rem 4rem;max-width:92rem;margin:0 auto;display:flex;flex-direction:column;gap:2.5rem}
.v1.wide .sheet{padding:.75rem 3rem 4rem;gap:3rem}
.v1 .front{display:grid;gap:2.5rem}
.v1.wide .front{grid-template-columns:minmax(0,1.8fr) minmax(0,1fr);gap:0 4.5rem;align-items:start}
.v1 .story{display:flex;flex-direction:column;gap:.5rem;min-width:0}
.v1 .story .over{display:flex;align-items:center;justify-content:space-between;gap:.25rem 1rem;flex-wrap:wrap;min-height:2.75rem}
.v1 .story.first .head{font-family:var(--title);font-size:2.125rem;line-height:1.08;letter-spacing:-.02em;text-wrap:balance;padding-bottom:.5rem}
.v1.wide .story.first .head{font-size:3.5rem;max-width:15em}
.v1 .beside{display:flex;flex-direction:column;gap:2.25rem;min-width:0}
.v1 .size{display:flex;gap:.25rem;margin-right:-.75rem}
.v1 .size .btn{margin:0;padding-inline:.75rem}
.v1 .trying{padding:.25rem .5rem .25rem 1.125rem;gap:0 .75rem}
.v1 .trying>span:first-child{padding-block:.625rem}
.v1 .trying button:first-child{margin-left:-.75rem}
.v1 .lines{display:grid;gap:.125rem 4.5rem}
.v1.wide .also{columns:2;column-gap:4.5rem}
.v1 .line{break-inside:avoid;border-radius:1rem;margin-inline:-.75rem;padding:.125rem .75rem}
.v1 .line.open{background:var(--tint);padding-bottom:1rem;margin-block:.25rem}
.v1 .line .bar{display:flex;align-items:center;gap:.5rem}
.v1 .line .name{flex:1 1 auto;min-width:0;min-height:3rem;padding:.375rem 0;line-height:1.3;display:flex;flex-wrap:wrap;gap:0 .625rem;align-items:baseline;align-content:center}
.v1 .line .name:hover b{text-decoration:underline;text-underline-offset:.2em}
.v1 .foot{display:grid;gap:2rem;background:var(--tint);border-radius:1.75rem;padding:1.5rem 1.25rem}
.v1.wide .foot{grid-template-columns:1.8fr 1fr;gap:1.5rem 4.5rem;padding:1.75rem 2rem;margin-inline:-2rem}
.v1 .foot .btn:not(.on):not(.bare){background:var(--bg)}
.v1 .asking{display:flex;gap:.625rem;align-items:center;max-width:44rem}
::view-transition-group(*){animation-duration:.32s;animation-timing-function:cubic-bezier(.2,.7,.2,1)}
::view-transition-old(*),::view-transition-new(*){animation-duration:.2s}
@media (prefers-reduced-motion:reduce){::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}
`;
const BASE: Front = { lead: R.lifted, beside: ['next', R.sets], lines: [R.strength, R.alignment, R.minutes, 'week', 'coach'], away: [], tabs: NORMAL.tabs, where: 'web' };
const FOLD = 6;

/** The lead speaks in a full sentence, read straight from the log. */
function headline(id: PieceId, empty: boolean): string {
  if (empty) return 'Ready for a first session.';
  if (id === 'next') return `${NEXT.title} is next, tomorrow.`;
  if (id === 'week') return `${COMING.filter((day) => day.kind === 'train').length} sessions in the week ahead.`;
  if (id === 'coach') return 'Coach has one question for you.';
  const report = reportOf(id)!, plot = plotOf(report), week = WEEKS[WEEKS.length - 1];
  if (plot.form === 'lines') { const [first] = plot.series, from = first.values[0], to = first.values[5]; return from === to ? `${first.name} stayed at ${to} lb.` : `${first.name} is at ${to} lb. In July it was ${from}.`; }
  if (plot.form === 'rows') return `${tell(report).say}`;
  if (plot.form === 'dots') return `Alignment work on ${week.alignment} days this week.`;
  return report.what === 'minutes' ? `${week.minutes} minutes this week, in ${week.sessions} sessions.` : `${tell(report).big} this week, in ${week.sessions} sessions.`;
}
/** What the headline has not said already. */
function under(id: PieceId): string {
  const report = reportOf(id); if (!report || report.what === 'sets') return '';
  const { say } = tell(report);
  return report.what === 'minutes' || report.what === 'alignment' ? say : say.slice(say.indexOf('. ') + 2);
}
function fact(id: PieceId, empty: boolean): string {
  if (empty) return id === 'coach' ? 'has a first question' : id === 'week' ? 'shows once you have a plan' : id === R.strength ? 'needs two months with the same lift' : 'starts with your first session';
  if (id === 'next') return `${NEXT.title}, tomorrow`;
  if (id === 'week') return '3 sessions, 3 days of alignment work';
  if (id === 'coach') return `Stay at ${LIFTS.bench.best[5]} lb tomorrow?`;
  const report = reportOf(id)!, plot = plotOf(report);
  if (plot.form === 'lines') return plot.series.map((s) => `${s.name.toLowerCase()} ${s.values[5]} lb`).join(', ');
  if (plot.form === 'dots') return `${plot.values[plot.values.length - 1]} days this week`;
  if (plot.form === 'rows') return `${tell(report).big} ${tell(report).bigNote}`;
  return report.what === 'minutes' ? `${fmt(plot.values[plot.values.length - 1])} this week` : `${tell(report).big} this week`;
}
/** Things slide to their new size, so it is plain what went where. Browsers without this, or with less motion, just change. */
function slide(update: () => void) {
  const page = document as Document & { startViewTransition?: (run: () => Promise<void>) => unknown };
  if (!page.startViewTransition || window.matchMedia('(prefers-reduced-motion:reduce)').matches) update(); else page.startViewTransition(() => new Promise((done) => { update(); setTimeout(done, 40); }));
}
const slot = (id: string) => ({ viewTransitionName: `v1-${id.replace(/[^a-z0-9]/g, '-')}` });

export function V1({ state }: VersionProps) {
  const start: Front = state === 'many' ? { ...BASE, lines: [...without(CROWDED.pieces, 'next' as PieceId).filter((id) => id !== R.lifted && id !== R.sets), R.pulling, 'r:lifted:legs:26'] }
    : state === 'later' ? { ...BASE, lead: R.pressing, beside: ['next', R.alignment], lines: [R.lifted, R.sets, 'week', 'coach'], away: [R.minutes], tabs: ['start', 'plan', 'body', 'coach'] }
      : state === 'report' ? { ...BASE, lines: [R.pressing, ...BASE.lines] } : BASE;
  const site = useSite(1), page = useTrail<Front>(start), wide = useWide(), [empty, setEmpty] = useState(state === 'empty');
  const [trying, setTrying] = useState<{ front: Front; id: PieceId } | null>(state === 'change' ? { front: bigger(BASE, R.strength), id: R.strength } : null);
  const [open, setOpen] = useState<PieceId | null>(state === 'report' ? R.pressing : null), [all, setAll] = useState(false), [words, setWords] = useState(''), [reply, setReply] = useState<string | null>(null);
  const front = trying?.front ?? page.now, on = [front.lead, ...front.beside, ...front.lines];
  const resize = (id: PieceId, how: typeof bigger) => slide(() => { page.quiet(); setTrying({ front: how(front, id), id }); setOpen(null); });
  const keep = () => { if (!trying) return; page.change(trying.front, trying.id, 'Kept. Your page opens like this now.'); setTrying(null); };
  const change = (next: Front, at: string, say: string) => { page.change(next, at, say); setTrying(null); };
  const hear = (text: string) => {
    if (!text.trim()) return; const said = ask(text);
    if (said.kind === 'care') { setReply('care'); return; }
    if (said.kind === 'tabs') { setReply('Your tabs are set just below.'); return; }
    if (said.kind === 'unknown') { setReply(`${cantSay(said.about)} You can ask about weight, minutes, sets, alignment work or strength.`); return; }
    const id = reportId(said.report); setWords(''); setOpen(id);
    if (on.includes(id)) { setReply(id === front.lead || front.beside.includes(id) ? `${nameOf(id)} is already on the page above.` : null); return; }
    setReply(null); setAll(false); change({ ...front, lines: [id, ...front.lines], away: without(front.away, id) }, id, 'Added as one line.');
  };
  if (site.out) return <Frame v={1} skin="std" sheet={SHEET}><SignedOut onIn={() => { setTrying(null); site.enter(); }} kept="Your page is kept as you left it." /></Frame>;
  const note = (id: PieceId) => trying?.id === id
    ? <div className="undo trying" role="status"><span>Trying it. Nothing is saved yet.</span><span className="row" style={{ gap: 0 }}><button type="button" onClick={keep}>Keep it</button><button type="button" onClick={() => slide(() => setTrying(null))}>Put it back</button></span></div>
    : page.flash?.at === id ? <div><Undo at={id} of={page} /></div> : null;
  const size = (id: PieceId, up: boolean, down: boolean) => empty ? null : (
    <span className="size">{down ? <Btn kind="bare sm" aria-label={`Make ${nameOf(id)} smaller`} onClick={() => resize(id, smaller)}>Smaller</Btn> : null}{up ? <Btn kind="bare sm" aria-label={`Make ${nameOf(id)} bigger`} onClick={() => resize(id, bigger)}>Bigger</Btn> : null}</span>
  );
  const shownLines = all ? front.lines : front.lines.slice(0, FOLD), rest = front.lines.length - shownLines.length, lead = empty ? 'next' : front.lead, beside = empty ? ([R.lifted, R.sets] as PieceId[]) : front.beside;
  const lines = empty ? ([R.strength, R.alignment, R.minutes, 'week', 'coach'] as PieceId[]) : shownLines, gone = page.flash?.undone && page.flash.at !== 'foot' && page.flash.at !== 'ask' && !on.includes(page.flash.at as PieceId);
  return (
    <Frame v={1} skin="std" sheet={SHEET}>
      <Top tabs={front.tabs} tab={site.tab} onTab={site.go} sample={!empty} onOut={site.leave} menu={[{ label: 'Tabs, phone and page', act: () => { site.go('start'); setTimeout(() => document.getElementById('v1-foot')?.scrollIntoView({ block: 'center' }), 60); } }]} />
      {site.tab !== 'start' ? <OtherTab tab={site.tab} empty={empty} /> : (
        <div className="sheet">
          <div className="front">
            <section className="story first" key={lead} style={slot(lead)} aria-label={nameOf(lead)}>
              <div className="over"><p className="soft">{empty ? 'Sunday, December 27' : nameOf(lead)}{state === 'later' && lead === R.pressing && !trying ? ', first on your page since December 6' : ''}</p>{size(lead, false, true)}</div>
              <h1 className="head">{headline(lead, empty).replace(/ lb/g, '\u00a0lb')}</h1>
              {note(lead)}
              {empty ? <p className="say">This page sets itself from your first session on. The biggest place goes to what you want to see first, and you can change that whenever you like.</p> : null}
              {empty || !under(lead) ? null : <p className="say">{under(lead)}</p>}
              <Piece id={lead} empty={empty} quiet brief tall={wide ? '15rem' : '9rem'} onPlan={() => site.go('coach')} />
              {empty ? <div><Btn onClick={() => setEmpty(false)}>See it with sample numbers</Btn></div> : null}
            </section>
            <div className="beside">
              {beside.map((id) => <section className="story" key={id} style={slot(id)} aria-label={nameOf(id)}>
                <div className="over"><h2 className="h">{nameOf(id)}</h2>{size(id, true, true)}</div>{note(id)}
                <Piece id={id} empty={empty} brief onPlan={() => site.go('coach')} />
              </section>)}
            </div>
          </div>
          <section className="stack" style={{ gap: gaps.s12 }} aria-label="Also here">
            <h2 className="h">Also here</h2>
            {gone ? <div><Undo at={page.flash!.at} of={page} /></div> : null}
            <div className="also">
              {lines.map((id) => { const opened = open === id && !empty; return (
                <div className={`line ${opened ? 'open' : ''}`} key={id} style={slot(id)}>
                  <div className="bar"><button type="button" className="name" aria-expanded={opened} disabled={empty} onClick={() => setOpen(opened ? null : id)}><b>{nameOf(id)}</b> <span className="soft">{fact(id, empty)}</span></button>{size(id, true, false)}</div>
                  {note(id)}
                  {opened ? <div className="stack arrive" style={{ gap: gaps.s8 }}><Piece id={id} onPlan={() => site.go('coach')} /><div><Btn kind="bare sm" onClick={() => change({ ...front, lines: without(front.lines, id), away: [...front.away, id] }, 'away', `${nameOf(id)} is put away.`)}>Put it away</Btn></div></div> : null}
                </div>); })}
            </div>
            <div className="row">
              {rest > 0 && !empty ? <Btn kind="sm" onClick={() => setAll(true)}>{rest} more lines</Btn> : all && front.lines.length > FOLD ? <Btn kind="sm" onClick={() => setAll(false)}>Show six</Btn> : null}
              <Undo at="away" of={page} />
              {front.away.length && !empty ? <><span className="soft">Put away:</span>{front.away.map((id) => <Btn key={id} kind="sm" aria-label={`Bring back ${nameOf(id)}`} onClick={() => change({ ...front, away: without(front.away, id), lines: [id, ...front.lines] }, id, 'Back as one line.')}><Icon name="plus" />{nameOf(id)}</Btn>)}</> : null}
            </div>
            {empty ? null : <form className="stack" style={{ gap: gaps.s8, paddingTop: gaps.s12 }} onSubmit={(e) => { e.preventDefault(); hear(words); }}>
              <label className="h" htmlFor="v1-ask">Ask for a line of your own</label>
              <div className="asking"><input id="v1-ask" className="field" value={words} placeholder={QUESTIONS[0]} onChange={(e) => setWords(e.target.value)} /><Btn type="submit" kind="go" disabled={!words.trim()}>Add</Btn></div>
              {reply === 'care' ? <CareNote /> : reply ? <p role="status">{reply}</p> : null}
              <div className="row" style={{ gap: `0 ${gaps.s28}`, paddingLeft: gaps.s12 }}>{QUESTIONS.filter((q) => { const said = ask(q); return said.kind === 'report' && !on.includes(reportId(said.report)); }).concat(on.includes('r:lifted:legs:12') ? [] : [questionFor({ what: 'lifted', focus: 'legs', span: 12 }) as (typeof QUESTIONS)[number]]).slice(0, wide ? 3 : 2).map((q) => <Btn key={q} kind="bare sm" onClick={() => hear(q)}>{q}</Btn>)}</div>
            </form>}
          </section>
          <section className="foot" id="v1-foot" aria-label="Tabs and phone">
            <div className="stack" style={{ gap: gaps.s12, alignItems: 'flex-start' }}>
              <h2 className="h">Tabs along the top</h2>
              <div className="row">{ALL_TABS.filter((id) => id !== 'start').map((id) => { const has = front.tabs.includes(id); return <Btn key={id} kind="sm" on={has} onClick={() => change({ ...front, tabs: has ? without(front.tabs, id) : [...front.tabs, id] }, 'foot', has ? `${TAB_NAMES[id]} is off the top.` : `${TAB_NAMES[id]} is at the top.`)}>{TAB_NAMES[id]}</Btn>; })}</div>
              <Undo at="foot" of={page} />
            </div>
            <div className="stack" style={{ gap: gaps.s12, alignItems: 'flex-start' }}>
              <WhereLine where={front.where} onWhere={(where) => change({ ...front, where }, 'foot', where === 'both' ? 'Your phone will match.' : 'Only this website now.')} />
              <Btn kind="bare" onClick={() => slide(() => { change({ ...BASE, lines: [...BASE.lines, ...on.filter((id) => ![BASE.lead, ...BASE.beside, ...BASE.lines].includes(id))] }, 'foot', 'Back to how Form set it. Your own lines are kept.'); setOpen(null); })}>Back to how Form set it</Btn>
            </div>
          </section>
        </div>
      )}
    </Frame>
  );
}
