// 7. The start page is one sheet of paper. The sheet is the limit: what doesn't fit has to wait. The same sheet can be
// made for a coach or a physio, checked line by line, and handed over. Learned from the one-page letter you bring along.
import { useState } from 'react';
import { ALL_TABS, NORMAL, QUESTIONS, R, TAB_NAMES, WEEKS, ask, moved, nameOf, questionFor, reportId, reportOf, tell, without, type PieceId, type TabId, type VersionProps, type Where } from './shared';
import { Btn, Chart, Frame, Icon, IconButton, NextUp, OtherTab, SignedOut, Top, Undo, UndoGone, WeekAhead, WhereLine, css, useSite, useTrail } from './kit';
import { gaps, texts } from './tokens';

type SheetId = 'me' | 'coach' | 'physio';
type Item = { id: PieceId; small: boolean };
type Share = { days: 1 | 14 | 30 } | null;
type Desk = { items: Record<SheetId, readonly Item[]>; notes: Record<SheetId, string>; share: Record<SheetId, Share>; tabs: readonly TabId[]; where: Where };
const SHEETS: Record<SheetId, { name: string; title: string; ask: string }> = {
  me: { name: 'For me', title: 'My training', ask: 'What do you want to see when you sit down?' }, coach: { name: 'For a coach', title: 'My training, for my coach', ask: 'What will they ask you?' }, physio: { name: 'For a physio', title: 'What I’ve been doing', ask: 'What will they ask you?' },
};
/** Room a piece takes, in twelfths of the sheet. Small means the sentence without the chart. */
const ROOM = 12;
const takes = ({ id, small }: Item) => (small ? 1 : id === 'next' || id === 'week' ? 2 : reportOf(id)?.what === 'strength' ? 4 : 3);
const used = (items: readonly Item[]) => items.reduce((sum, item) => sum + takes(item), 0);
const big = (...ids: PieceId[]): Item[] => ids.map((id) => ({ id, small: false }));
const FIRST: Desk = {
  items: { me: [...big('next', R.strength, R.lifted), { id: R.alignment, small: true }], coach: big(R.pressing, R.sets, R.minutes), physio: big(R.alignment, R.minutes) },
  notes: { me: '', coach: 'I’d like to press more without rushing it.', physio: 'I’d like to go over my alignment work.' }, share: { me: null, coach: null, physio: null }, tabs: NORMAL.tabs, where: 'web',
};
const SESSIONS = WEEKS.reduce((sum, week) => sum + week.sessions, 0);
const EXTRA: readonly PieceId[] = ['next', 'week', R.minutes, R.lifted, R.sets, R.alignment, R.strength, R.pressing];
const ENDS = { 1: 'tomorrow', 14: 'on January 10', 30: 'on January 26' } as const;
const SHEET = `
.v7 .desk{padding:.25rem 1.25rem 4rem;display:grid;gap:1.5rem}
.v7.wide .desk{padding:.5rem 3rem 3rem;grid-template-columns:minmax(0,1fr) 23rem;gap:0 4rem;align-items:start;max-width:88rem;margin:0 auto}
.v7 .table{background:var(--quiet);border-radius:1.5rem;padding:1rem;display:flex;flex-direction:column;align-items:center;gap:1rem}
.v7.wide .table{padding:1.5rem 2rem 2.5rem}
.v7 .which{display:flex;gap:.375rem;flex-wrap:wrap;align-self:stretch;align-items:center}
.v7 .which .btn:not(.on){background:none}
.v7 .paper{width:100%;max-width:44rem;background:#fffefb;border-radius:.375rem;box-shadow:0 .75rem 2.5rem color-mix(in srgb,var(--ink),transparent 86%);padding:1.5rem 1.25rem;display:flex;flex-direction:column;gap:1.5rem}
.v7.wide .paper{padding:2.75rem 3.25rem;min-height:56rem}
.v7 .paper .title{font-size:2.125rem}
.v7 .item{display:flex;flex-direction:column;gap:.375rem;position:relative}
.v7 .item .tools{display:flex;flex-wrap:wrap;align-items:center;gap:0 .25rem;margin-left:-.75rem}
.v7 .free{flex:1;border-radius:.75rem;min-height:calc(var(--left)*2.6rem);display:flex;align-items:center;justify-content:center;text-align:center;color:var(--soft);background:color-mix(in srgb,var(--quiet),transparent 55%);padding:.75rem}
.v7 textarea.own{width:100%;border:0;background:color-mix(in srgb,var(--quiet),transparent 55%);border-radius:.75rem;padding:.75rem 1rem;min-height:3.25rem;resize:vertical;font-size:1.125rem;field-sizing:content}
.v7 .side{display:flex;flex-direction:column;gap:1.5rem}
.v7.wide .side{position:sticky;top:1rem;padding-top:.5rem}
.v7 .side .line{display:flex;align-items:center;gap:.5rem;min-height:2.75rem;width:calc(100% + 1.25rem);margin-inline:-.625rem;padding:.25rem .625rem;border-radius:.75rem;line-height:1.3}
.v7 .side .line:hover{background:var(--quiet)}
.v7 .side .line .end{margin-left:auto;color:var(--go);font-family:var(--t6);white-space:nowrap}
.v7 .onlink .btn:not(.on):not(.go):not(.bare){background:#fffefb}
.v7 .check li{padding:.25rem 0 .25rem 1.75rem;position:relative}
.v7 .check li svg{position:absolute;left:0;top:.5rem;color:var(--go)}
.v7 .onlink{background:var(--quiet);border-radius:1.25rem;padding:1.25rem;display:flex;flex-direction:column;gap:.75rem;align-items:flex-start}
@media print{@page{margin:14mm}html{font-size:12px!important}.v7 .paper,.v7 .paper *{print-color-adjust:exact;-webkit-print-color-adjust:exact}.v7 .paper .plot{--tall:5.5rem!important}.v7 .paper .btn{display:none!important}body *{visibility:hidden!important}.v7 .paper,.v7 .paper *{visibility:visible!important}.v7 .paper{position:fixed;inset:0;max-width:none;box-shadow:none;padding:0!important}.v7 .paper .tools,.v7 .paper .free,.v7 .paper .undo{display:none!important}}
`;

export function V7({ state }: VersionProps) {
  const site = useSite(7), [empty, setEmpty] = useState(state === 'empty');
  const desk = useTrail<Desk>(state === 'later' ? { ...FIRST, share: { ...FIRST.share, physio: { days: 14 } } } : FIRST);
  const [sheet, setSheet] = useState<SheetId>(state === 'report' ? 'coach' : state === 'later' ? 'physio' : 'me'), [changing, setChanging] = useState(state === 'change' || state === 'report' || state === 'many'), [handing, setHanding] = useState(false), [days, setDays] = useState<1 | 14 | 30>(14), [tight, setTight] = useState<PieceId | null>(state === 'many' ? R.sets : null), [tabsOpen, setTabsOpen] = useState(false), [copied, setCopied] = useState(false);
  const { items: all, notes, share, tabs, where } = desk.now, items = all[sheet], left = ROOM - used(items) - (notes[sheet] || sheet !== 'me' ? 1 : 0), about = SHEETS[sheet], shared = share[sheet];
  const setItems = (next: readonly Item[], at: string, say: string) => desk.change({ ...desk.now, items: { ...all, [sheet]: next } }, at, say);
  const add = (id: PieceId, small = false) => { const item = { id, small }; if (takes(item) > left) { setTight(id); return; } setItems([...items, item], id, `${nameOf(id)} is on the sheet.`); setTight(null); };
  const open = (id: SheetId) => { setSheet(id); setHanding(false); setTight(null); setCopied(false); };
  if (site.out) return <Frame v={7} skin="ref" sheet={SHEET}><SignedOut onIn={() => { site.enter(); open('me'); }} kept="Your sheets are kept. A link you’ve shared still ends when you said it would." /></Frame>;
  const offers = EXTRA.filter((id) => !items.some((item) => item.id === id)), asks = QUESTIONS.map((q) => { const a = ask(q); return a.kind === 'report' ? reportId(a.report) : null; }).filter((id): id is PieceId => !!id && !items.some((item) => item.id === id));
  const link = 'form.example/s/7k2m';
  return (
    <Frame v={7} skin="ref" sheet={SHEET}>
      <Top tabs={tabs} tab={site.tab} onTab={site.go} sample={!empty} onOut={site.leave} menu={[{ label: 'Change my sheet', act: () => { site.go('start'); open('me'); setChanging(true); } }, { label: 'Make a sheet for someone', act: () => { site.go('start'); open('physio'); setChanging(true); } }]} />
      {site.tab !== 'start' ? <OtherTab tab={site.tab} empty={empty} /> : (
        <div className="desk">
          <div className="table">
            <div className="which" role="group" aria-label="Your sheets">{(Object.keys(SHEETS) as SheetId[]).map((id) => <Btn key={id} kind="sm" on={sheet === id} onClick={() => open(id)}>{SHEETS[id].name}{share[id] ? ', shared' : ''}</Btn>)}</div>
            <article className="paper arrive" key={sheet} aria-label={about.title}>
              <header className="stack" style={{ gap: gaps.s4 }}><h1 className="title">{about.title}</h1><p className="soft">{sheet === 'me' ? 'Sunday, December 27' : 'July to December 2026'}. {empty ? 'Fills in as you train.' : `${SESSIONS} sessions since July.`}{!empty ? ' Sample numbers.' : ''}</p></header>
              {sheet !== 'me' ? (changing ? <textarea className="own" aria-label="In your own words" value={notes[sheet]} placeholder="Say something in your own words" onChange={(e) => desk.change({ ...desk.now, notes: { ...notes, [sheet]: e.target.value } }, 'quiet', '')} /> : notes[sheet] ? <p style={{ fontSize: texts.s20 }}>{notes[sheet]}</p> : null) : null}
              {items.map((item, i) => {
                const report = reportOf(item.id), said = report ? tell(report) : null, name = nameOf(item.id);
                return (
                  <section key={item.id} className="item" aria-label={name}>
                    <h2 className="h">{report ? questionFor(report) : name}</h2>
                    {report ? (empty ? <p className="soft">Fills in after your first weeks of training.</p> : <><p className="say">{said!.say}</p>{item.small ? null : <Chart report={report} tall="6rem" plain={!changing && sheet !== 'me'} />}</>) : item.id === 'week' ? <WeekAhead empty={empty} /> : <NextUp empty={empty} onOpen={() => site.go('coach')} />}
                    {changing ? <div className="tools"><IconButton name="up" label={`Move ${name} up`} disabled={i === 0} onClick={() => setItems(moved(items, item, -1), item.id, 'Moved up.')} /><IconButton name="down" label={`Move ${name} down`} disabled={i === items.length - 1} onClick={() => setItems(moved(items, item, 1), item.id, 'Moved down.')} />
                      {report ? <Btn kind="bare sm" onClick={() => { const next = { ...item, small: !item.small }; if (takes(next) - takes(item) > left) { setTight(item.id); return; } setItems(items.map((it) => (it === item ? next : it)), item.id, next.small ? 'Only the sentence now.' : 'With its chart.'); }}>{item.small ? 'Add the chart' : 'Only the sentence'}</Btn> : null}<Btn kind="bare sm" onClick={() => { setItems(without(items, item), 'side', `${name} is off the sheet.`); setTight(null); }}>Take off</Btn></div> : null}
                    <div><Undo at={item.id} of={desk} /></div>
                  </section>
                );
              })}
              {changing && left > 0 ? <div className="free" style={css({ '--left': left })}>{left > 5 ? 'About half the sheet is free' : left > 2 ? 'Room for one more with its chart' : 'Room for one more sentence'}</div> : null}
            </article>
          </div>
          <aside className="side" aria-label="About this sheet">
            {handing ? (
              <>
                <h2 className="h">Everything they’ll see</h2>
                <ul className="check">{notes[sheet] ? <li><Icon name="check" />Your own words at the top</li> : null}{items.map((item) => <li key={item.id}><Icon name="check" />{nameOf(item.id)}{item.small ? ', in a sentence' : ''}</li>)}</ul>
                <p><b>What stays with you:</b> notes about pain, photos, body measurements, food, and every other page. A sheet can’t carry those. Say them yourself if you want to.</p>
                <div className="stack" style={{ gap: gaps.s8 }}><b>A link that ends by itself</b><div className="row">{([1, 14, 30] as const).map((n) => <Btn key={n} kind="sm" on={days === n} onClick={() => setDays(n)}>{n === 1 ? '1 day' : `${n} days`}</Btn>)}</div></div>
                <div className="row"><Btn kind="go" disabled={empty} onClick={() => { desk.change({ ...desk.now, share: { ...share, [sheet]: { days } } }, 'share', `The link works until it ends ${ENDS[days]}.`); setHanding(false); }}>Make the link</Btn><Btn onClick={() => window.print()}><Icon name="print" />Print it instead</Btn><Btn kind="bare" onClick={() => setHanding(false)}>Not now</Btn></div>
                {empty ? <p className="soft">There’s nothing to hand over yet. It’s ready once you have trained a few weeks.</p> : null}
              </>
            ) : changing ? (
              <>
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start' }}><h2 className="h">{about.ask}</h2><Btn kind="go sm" onClick={() => { setChanging(false); setTight(null); }}>Done</Btn></div>
                <Undo at="side" of={desk} /><UndoGone here={items.map((item) => item.id)} of={desk} />
                {tight ? <div className="onlink"><p><b>{nameOf(tight)} doesn’t fit.</b> One sheet is all there is, so something has to give.</p><div className="row">{left >= 1 && !items.some((it) => it.id === tight) ? <Btn kind="sm" onClick={() => add(tight, true)}>Add it as a sentence</Btn> : null}{items.filter((it) => !it.small && reportOf(it.id)).slice(0, 2).map((it) => <Btn key={it.id} kind="sm" onClick={() => { const shrunk = items.map((x) => (x === it ? { ...it, small: true } : x)), fits = ROOM - used(shrunk) >= takes({ id: tight, small: false }); setItems([...shrunk.filter((x) => x.id !== tight), { id: tight, small: !fits }], tight, `${nameOf(it.id)} is a sentence now.`); setTight(null); }}>Make {nameOf(it.id).toLowerCase()} smaller</Btn>)}<Btn kind="bare sm" onClick={() => setTight(null)}>Leave it off</Btn></div></div> : null}
                <div>{asks.map((id) => <button type="button" key={id} className="line" onClick={() => add(id)}><span>{questionFor(reportOf(id)!)}</span><span className="end">Add</span></button>)}
                  {offers.filter((id) => !reportOf(id)).map((id) => <button type="button" key={id} className="line" onClick={() => add(id)}><span>{id === 'next' ? 'What’s my next session?' : 'What does my week look like?'}</span><span className="end">Add</span></button>)}</div>
                {sheet === 'me' ? <><WhereLine where={where} onWhere={(next) => desk.change({ ...desk.now, where: next }, 'where', next === 'both' ? 'Your phone shows this sheet too.' : 'Only this website now.')} /><Undo at="where" of={desk} /></> : <p className="soft">Only you see this sheet until you hand it over.</p>}
                <div><Btn kind="bare" onClick={() => { setItems(FIRST.items[sheet], 'side', 'Back to how Form set it.'); setTight(null); }}>Back to how Form set it</Btn></div>
              </>
            ) : (
              <>
                {shared ? <div className="onlink"><p><b>This sheet is shared.</b> Anyone with the link can read it until it ends {ENDS[shared.days]}. Nobody has your other pages.</p><p className="soft">{link}</p><div className="row"><Btn kind="sm" onClick={() => { void navigator.clipboard?.writeText(link).catch(() => undefined); setCopied(true); }}>{copied ? 'Copied' : 'Copy the link'}</Btn><Btn kind="sm" onClick={() => desk.change({ ...desk.now, share: { ...share, [sheet]: null } }, 'share', 'The link no longer opens.')}>Stop sharing</Btn></div></div>
                  : sheet === 'me' ? <p className="say">{state === 'later' || site.back ? 'Your sheet, as you left it.' : 'This is the page that opens first. One sheet, so it stays short.'}</p> : <p className="say">Nobody has seen this. You decide if and when to hand it over.</p>}
                <Undo at="share" of={desk} />
                <div className="stack" style={{ alignItems: 'flex-start', gap: gaps.s10 }}><Btn onClick={() => { setChanging(true); desk.quiet(); }}>Change this sheet</Btn>{shared ? null : <Btn onClick={() => setHanding(true)}>{sheet === 'me' ? 'Print or share this sheet' : 'Hand it over'}</Btn>}{empty ? <Btn onClick={() => setEmpty(false)}>See it with sample numbers</Btn> : null}</div>
                <div className="stack" style={{ gap: gaps.s10, alignItems: 'flex-start' }}><Btn kind="bare" aria-expanded={tabsOpen} onClick={() => setTabsOpen(!tabsOpen)}>Tabs along the top</Btn>
                  {tabsOpen ? <><div className="row">{ALL_TABS.filter((id) => id !== 'start').map((id) => <Btn key={id} kind="sm" on={tabs.includes(id)} onClick={() => desk.change({ ...desk.now, tabs: tabs.includes(id) ? without(tabs, id) : [...tabs, id] }, 'tabs', tabs.includes(id) ? `${TAB_NAMES[id]} is put away.` : `${TAB_NAMES[id]} is at the top.`)}>{TAB_NAMES[id]}</Btn>)}</div><p className="soft">{where === 'both' ? 'For this website and your phone.' : 'For this website. Your phone keeps its own.'}</p></> : null}<Undo at="tabs" of={desk} /></div>
              </>
            )}
          </aside>
        </div>
      )}
    </Frame>
  );
}
