// 5. The start page is something you write. Numbers live inside your sentences and stay current; a question on a line of
// its own can be answered right under it. Learned from living documents, where text and data share one page.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { ALL_TABS, LIFTS, NEXT, NORMAL, QUESTIONS, R, TAB_NAMES, WEEKS, ask, fmt, nameOf, questionFor, reportId, reportOf, without, type PieceId, type TabId, type VersionProps, type Where } from './shared';
import { Btn, CareNote, Frame, Icon, OtherTab, Piece, SignedOut, Top, Undo, UndoGone, WhereLine, cantSay, useEscape, useRoomy, useSite, useTrail } from './kit';
import { gaps } from './tokens';

type Span = 'week' | 'month' | 'half';
type LiveKey = `${'sessions' | 'minutes' | 'lifted' | 'alignment'}:${Span}` | 'bench:now' | 'bench:july' | 'next:day';
type Seg = string | { live: LiveKey };
type Block = { id: string; kind: 'title' | 'head' | 'text'; segs: readonly Seg[] } | { id: string; kind: 'report'; piece: PieceId };
type Doc = { blocks: readonly Block[]; folded: readonly string[]; tabs: readonly TabId[]; where: Where };

const SPANS: Record<Span, { count: number; name: string }> = { week: { count: 1, name: 'This week' }, month: { count: 4, name: 'Last 4 weeks' }, half: { count: 26, name: 'Since July' } };
function live(key: LiveKey): { value: string; name: string; how: string } {
  const [id, span] = key.split(':') as [string, Span];
  if (id === 'bench') return span === ('july' as Span) ? { value: `${LIFTS.bench.best[0]} lb`, name: 'Bench press in July', how: 'Your heaviest set of 8 in July. This one doesn’t change.' } : { value: `${LIFTS.bench.best[5]} lb`, name: 'Bench press now', how: 'Your heaviest set of 8 this month.' };
  if (id === 'next') return { value: `${NEXT.title.toLowerCase()} tomorrow`, name: 'Next session', how: 'Whatever is next in your plan.' };
  const weeks = WEEKS.slice(-SPANS[span].count), total = weeks.reduce((sum, week) => sum + week[id as 'minutes'], 0), when = SPANS[span].name.toLowerCase();
  if (id === 'sessions') return { value: `${total} ${total === 1 ? 'session' : 'sessions'}`, name: 'Sessions', how: `Sessions you logged, ${when}.` };
  if (id === 'minutes') return { value: `${fmt(total)} minutes`, name: 'Minutes', how: `Minutes in logged sessions, ${when}.` };
  if (id === 'lifted') return { value: `${fmt(total)} lb`, name: 'Weight lifted', how: `Every set’s weight times its reps, added up, ${when}.` };
  return { value: `${total} days`, name: 'Alignment work', how: `Days with alignment work, ${when}.` };
}
const INSERTS: readonly LiveKey[] = ['sessions:week', 'minutes:week', 'lifted:week', 'alignment:week', 'bench:now', 'next:day'];
const REPORT_FOR: Record<string, PieceId> = { minutes: R.minutes, lifted: R.lifted, alignment: R.alignment, bench: R.pressing, sessions: R.minutes };
let made = 0;
const newId = () => `b${(made += 1)}`;
const text = (kind: 'title' | 'head' | 'text', ...segs: Seg[]): Block => ({ id: newId(), kind, segs });
const chart = (piece: PieceId): Block => ({ id: newId(), kind: 'report', piece });
const START: Doc = {
  blocks: [text('title', 'My training'), text('text', 'This week I did ', { live: 'sessions:week' }, ' and ', { live: 'minutes:week' }, '. Next is ', { live: 'next:day' }, '.'),
    text('text', 'I’m trying to press more without rushing it. In July I was at ', { live: 'bench:july' }, ' for eight. Now it’s ', { live: 'bench:now' }, '.'), chart(R.strength)],
  folded: [], tabs: NORMAL.tabs, where: 'web',
};
const LONG: Doc = { ...START, blocks: [...START.blocks, text('head', 'Legs'), text('text', 'Squats feel better with the wider stance.'), chart(R.legs), text('head', 'Alignment work'), text('text', 'I did it on ', { live: 'alignment:month' }, '.'), chart(R.alignment), text('head', 'Summer notes'), text('text', 'Away for a week in August. Came back lighter and it was fine.'), chart(R.lifted), chart(R.minutes)] };
const BLANK: Doc = { ...START, blocks: [text('title', 'My training'), text('text', 'I’ve done ', { live: 'sessions:week' }, ' this week. Next is ', { live: 'next:day' }, '.')] };

const SHEET = `
.v5 .desk{padding:.5rem 1.25rem 6rem}
.v5.wide .desk{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,46rem) 21rem;gap:0 4rem;padding:1.25rem 3rem 6rem;max-width:96rem;margin:0 auto}
.v5 .paper{grid-column:2;display:flex;flex-direction:column;gap:.25rem;min-width:0}
.v5 .line{position:relative;border-radius:.75rem;padding:.375rem .75rem;margin-inline:-.75rem;outline:none;min-height:2.75rem;white-space:pre-wrap;overflow-wrap:anywhere;transition:background .16s}
.v5 .line:hover{background:var(--tint)}
.v5 .line:focus{background:var(--tint);outline:none;box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--go),transparent 60%)}
.v5 .line.text{font-size:1.3125rem;line-height:1.6}
.v5.slim .line.text{font-size:1.1875rem}
.v5 .line.head{font-family:var(--title);font-variation-settings:"wght" 520;font-size:1.625rem;line-height:1.3;flex:1}
.v5 .line:empty::before{content:attr(data-hint);color:var(--soft)}
.v5 .live{font:inherit;font-family:var(--t6);color:var(--go);display:inline;padding:.125rem .375rem;margin:0 -.0625rem;border-radius:.5rem;background:color-mix(in srgb,var(--quiet),transparent 25%);cursor:pointer;user-select:all;white-space:nowrap}
.v5.slim .live{display:inline-block;max-width:100%;white-space:normal}
.v5 .live{position:relative}
.v5 .live::after{content:"";position:absolute;left:0;right:0;top:50%;height:max(100%,2.75rem);transform:translateY(-50%)}
.v5 .live:hover,.v5 .live.on{background:var(--go);color:var(--on)}
.v5 .live.wait{font-family:var(--t4);color:var(--soft);background:none;box-shadow:inset 0 -2px 0 var(--mid)}
.v5 .chartblock{position:relative;padding:.75rem 0 1.25rem;display:flex;flex-direction:column;gap:.5rem}
.v5 .chartblock .acts{display:flex;flex-wrap:wrap;gap:0 1.5rem;align-items:center}
.v5 .offer{display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center;padding:.5rem 0}
.v5 .written{position:relative}
.v5 .written>.line+.undo:last-child{position:absolute;right:0;top:calc(100% - .75rem);z-index:5}
.v5 .headrow{display:flex;align-items:center;padding-top:1.25rem}
.v5 .margin{display:flex;flex-direction:column;gap:1.25rem}
.v5.wide .margin{grid-column:3;position:sticky;top:1.5rem;align-self:start}
.v5.slim .margin{padding-top:2rem}
.v5 .note{background:var(--quiet);border-radius:1.25rem;padding:1.25rem 1.5rem;display:flex;flex-direction:column;gap:.875rem;animation:cwb-in .22s ease-out}
.v5 .note .btn:not(.on):not(.go):not(.bare){background:var(--bg)}
.v5.slim .note{position:fixed;inset:auto 0 0 0;z-index:20;border-radius:1.5rem 1.5rem 0 0;max-height:60%;overflow:auto;box-shadow:0 -1rem 3rem color-mix(in srgb,var(--ink),transparent 82%)}
.v5 .ins{display:flex;align-items:center;justify-content:space-between;gap:.75rem;width:100%;min-height:2.75rem;border-radius:.75rem;padding:.25rem .625rem;margin-inline:-.625rem;width:calc(100% + 1.25rem)}
.v5 .ins:hover{background:var(--tint)}
.v5 .ins b{color:var(--go)}
.v5 .settle{padding-top:2.5rem;font-size:1.125rem;line-height:2}
.v5 .word{font-family:var(--t6);color:var(--go);padding:.25rem .375rem;border-radius:.5rem;min-height:2.75rem;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.25em}
.v5 .word:hover{background:var(--quiet)}
`;
type Note = { kind: 'live'; block: string; index: number } | { kind: 'tabs' } | { kind: 'where' } | { kind: 'past' } | null;

function readSegs(el: HTMLElement): Seg[] {
  const out: Seg[] = [];
  el.childNodes.forEach((node) => {
    const key = node instanceof HTMLElement ? node.dataset.live : undefined;
    if (key) out.push({ live: key as LiveKey });
    else { const words = node.textContent ?? ''; if (!words) return; const before = out[out.length - 1]; if (typeof before === 'string') out[out.length - 1] = before + words; else out.push(words); }
  });
  return out;
}
const plainOf = (segs: readonly Seg[]) => segs.map((seg) => (typeof seg === 'string' ? seg : live(seg.live).value)).join('');

/** One line of the page. The browser owns the typing; the line is read back when you leave it. */
function Line({ block, empty, active, focus, onCommit, onLive, onEnter, onRemove, onFocused, onQuestion }: {
  block: Extract<Block, { segs: readonly Seg[] }>; empty: boolean; active: number | null; focus: boolean; onCommit: (segs: Seg[]) => void; onLive: (index: number) => void; onEnter: () => void; onRemove: () => void; onFocused: (el: HTMLElement) => void; onQuestion: (words: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return; let n = -1;
    el.replaceChildren(...block.segs.map((seg) => {
      if (typeof seg === 'string') return document.createTextNode(seg);
      n += 1; const chip = document.createElement('span'), said = live(seg.live);
      chip.dataset.live = seg.live; chip.dataset.n = String(n); chip.contentEditable = 'false'; chip.tabIndex = 0; chip.setAttribute('role', 'button'); chip.setAttribute('aria-label', `${said.value}. ${said.name}. Open to change.`);
      chip.className = `live ${n === active ? 'on' : ''} ${empty ? 'wait' : ''}`; chip.textContent = empty ? `your ${said.name.toLowerCase()}` : said.value; return chip;
    }));
  }, [block.segs, empty, active]);
  useEffect(() => { if (focus) ref.current?.focus(); }, [focus]);
  const commit = () => { const el = ref.current; if (!el) return; const segs = readSegs(el); if (JSON.stringify(segs) !== JSON.stringify(block.segs)) onCommit(segs); };
  const chipOf = (target: EventTarget) => (target instanceof HTMLElement ? target.closest<HTMLElement>('[data-live]') : null);
  /** A number can be pressed a little above and below itself. Where two of those areas meet, the number really under the finger wins. */
  const pressed = (e: MouseEvent<HTMLDivElement>) => {
    const near = chipOf(e.target); if (!near) return null;
    const under = [...(ref.current?.querySelectorAll<HTMLElement>('[data-live]') ?? [])].find((chip) => { const box = chip.getBoundingClientRect(); return e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom; });
    return under ?? near;
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const chip = chipOf(e.target);
    if (chip && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); commit(); onLive(Number(chip.dataset.n)); return; }
    if (e.key === 'Enter') { e.preventDefault(); commit(); onEnter(); }
    if (e.key === 'Backspace' && !ref.current?.textContent) { e.preventDefault(); onRemove(); }
  };
  return (
    <div ref={ref} className={`line ${block.kind === 'title' ? 'title' : block.kind}`} role="textbox" aria-multiline="false" aria-label={block.kind === 'title' ? 'Page title' : block.kind === 'head' ? 'Heading' : 'Line of your page'} contentEditable suppressContentEditableWarning spellCheck={false}
      data-hint="Write something, or ask a question" onBlur={commit} onFocus={() => { if (ref.current) onFocused(ref.current); }} onKeyDown={key} onInput={() => onQuestion(ref.current?.textContent ?? '')}
      onClick={(e) => { const chip = pressed(e); if (chip) { commit(); onLive(Number(chip.dataset.n)); } }} />
  );
}

export function V5({ state }: VersionProps) {
  const wide = useRoomy(), site = useSite(5), [empty, setEmpty] = useState(state === 'empty');
  const asked = text('text', QUESTIONS[0]);
  const doc = useTrail<Doc>(state === 'many' ? LONG : state === 'empty' ? BLANK : state === 'report' ? { ...START, blocks: [...START.blocks.slice(0, 2), asked] } : state === 'later' ? { ...START, blocks: [...START.blocks.slice(0, 3), chart(R.pressing)] } : START);
  const { blocks, folded, tabs, where } = doc.now;
  const [note, setNote] = useState<Note>(state === 'change' ? { kind: 'live', block: START.blocks[1].id, index: 1 } : null), [question, setQuestion] = useState<{ id: string; words: string } | null>(state === 'report' ? { id: blocks[blocks.length - 1].id, words: QUESTIONS[0] } : null), [focus, setFocus] = useState<string | null>(null);
  const last = useRef<string>(blocks[1]?.id ?? blocks[0].id);
  useEscape(!!note, () => setNote(null));
  const put = useCallback((next: readonly Block[], at: string, say: string) => doc.change({ ...doc.now, blocks: next }, at, say), [doc]);
  const edit = (id: string, segs: Seg[], say = 'Line changed.') => put(blocks.map((b) => (b.id === id && b.kind !== 'report' ? { ...b, segs } : b)), id, say);
  const insertAfter = (id: string, block: Block, say: string) => { const at = blocks.findIndex((b) => b.id === id) + 1; put([...blocks.slice(0, at), block, ...blocks.slice(at)], block.id, say); };
  const remove = (id: string, say: string) => { const at = blocks.findIndex((b) => b.id === id); put(blocks.filter((b) => b.id !== id), blocks[Math.max(0, at - 1)].id, say); };
  const insert = (key: LiveKey) => {
    const target = blocks.find((b) => b.id === last.current && b.kind === 'text') ?? blocks.find((b) => b.kind === 'text');
    if (target && target.kind !== 'report') edit(target.id, [...target.segs, ' ', { live: key }, ' '], `${live(key).name} is in that line.`);
    else insertAfter(blocks[blocks.length - 1].id, text('text', { live: key }, ' '), `${live(key).name} is on the page.`);
  };
  const setLive = (id: string, index: number, next: LiveKey | null) => {
    const block = blocks.find((b) => b.id === id); if (!block || block.kind === 'report') return; let n = -1;
    edit(id, block.segs.flatMap((seg): Seg[] => { if (typeof seg === 'string') return [seg]; n += 1; return n === index ? (next ? [{ live: next }] : []) : [seg]; }), next ? 'Number changed.' : 'Number taken out.'); if (!next) setNote(null);
  };
  if (site.out) return <Frame v={5} skin="ref" sheet={SHEET}><SignedOut onIn={site.enter} kept="Your page is kept, word for word. Its numbers will be current when you’re back." /></Frame>;
  const noted = note?.kind === 'live' ? blocks.find((b) => b.id === note.block) : null, chosen = noted && noted.kind !== 'report' && note?.kind === 'live' ? noted.segs.filter((seg): seg is { live: LiveKey } => typeof seg !== 'string')[note.index]?.live : undefined;
  let hiddenBy: string | null = null; const heads = blocks.filter((b) => b.kind === 'head');
  const answer = question ? ask(question.words) : null;
  return (
    <Frame v={5} skin="ref" sheet={SHEET}>
      <Top tabs={tabs} tab={site.tab} onTab={site.go} sample={!empty} onOut={site.leave} menu={[{ label: 'Choose my tabs', act: () => { site.go('start'); setNote({ kind: 'tabs' }); } }, { label: 'Earlier versions of my page', act: () => { site.go('start'); setNote({ kind: 'past' }); } }]} />
      {site.tab !== 'start' ? <OtherTab tab={site.tab} empty={empty} /> : (
        <div className="desk">
          <article className="paper" aria-label="Your page. Click any line to write.">
            {heads.length >= 3 && folded.length === 0 ? <div className="offer"><span className="grow" style={{ flexBasis: '16rem' }}><b>This page is several screens long.</b> Fold the parts you don’t read every week.</span><Btn kind="sm" onClick={() => doc.change({ ...doc.now, folded: heads.map((h) => h.id) }, 'fold', 'Folded under their headings.')}>Fold them</Btn></div> : null}
            <div><Undo at="fold" of={doc} /><UndoGone here={blocks.map((b) => b.id)} of={doc} /></div>
            {blocks.map((block) => {
              if (block.kind === 'head') hiddenBy = folded.includes(block.id) ? block.id : null; else if (hiddenBy) return null;
              if (block.kind === 'report') return (
                <section key={block.id} className="chartblock arrive" aria-label={nameOf(block.piece)}><h2 className="h">{questionFor(reportOf(block.piece)!)}</h2><Piece id={block.piece} empty={empty} tall="9rem" />
                  <div className="acts"><Btn kind="bare sm" onClick={() => remove(block.id, 'Chart taken out.')}>Take this out</Btn><Undo at={block.id} of={doc} /></div></section>
              );
              const isAsked = question?.id === block.id && question.words.trim().endsWith('?');
              const line = <Line block={block} empty={empty} focus={focus === block.id} active={note?.kind === 'live' && note.block === block.id ? note.index : null} onCommit={(segs) => put(blocks.map((b) => (b.id === block.id && b.kind !== 'report' ? { ...b, segs } : b)), `typed-${block.id}`, 'Line changed.')} onLive={(index) => setNote({ kind: 'live', block: block.id, index })}
                onEnter={() => { const next = text('text'); const at = blocks.findIndex((b) => b.id === block.id) + 1; put([...blocks.slice(0, at), next, ...blocks.slice(at)], 'new', 'New line.'); setFocus(next.id); }}
                onRemove={() => remove(block.id, 'Line taken out.')} onFocused={() => { last.current = block.id; if (doc.flash?.at.startsWith('typed-')) doc.quiet(); }} onQuestion={(words) => setQuestion({ id: block.id, words })} />;
              return (
                <div key={block.id} className="written">
                  {block.kind === 'head' ? <div className="headrow">{line}<Btn kind="bare sm" aria-expanded={!folded.includes(block.id)} onClick={() => doc.change({ ...doc.now, folded: folded.includes(block.id) ? without(folded, block.id) : [...folded, block.id] }, block.id, folded.includes(block.id) ? 'Opened.' : 'Folded.')}>{folded.includes(block.id) ? 'Open' : 'Fold'}</Btn></div> : line}
                  <Undo at={block.id} of={doc} />{isAsked ? null : <Undo at={`typed-${block.id}`} of={doc} />}
                  {isAsked && answer ? (
                    <div className="offer arrive">
                      {answer.kind === 'report' ? <><span>Your log can answer that.</span><Btn kind="go sm" onClick={() => { insertAfter(block.id, chart(reportId(answer.report)), 'Answered from your log.'); setQuestion(null); }}>Answer it here</Btn><Btn kind="bare sm" onClick={() => setQuestion(null)}>Leave it as a question</Btn></>
                        : answer.kind === 'care' ? <CareNote /> : answer.kind === 'tabs' ? <Btn kind="sm" onClick={() => setNote({ kind: 'tabs' })}>Choose tabs</Btn> : <span>{cantSay(answer.about)} It can stay on your page as a question.</span>}
                    </div>
                  ) : null}
                </div>
              );
            })}
            <div className="row" style={{ paddingTop: gaps.s12 }}><Btn kind="sm" onClick={() => { const next = text('text'); put([...blocks, next], 'new', 'New line.'); setFocus(next.id); }}><Icon name="plus" />Write another line</Btn>{empty ? <Btn kind="sm" onClick={() => setEmpty(false)}>See it with sample numbers</Btn> : null}</div>
            {empty ? <p className="soft" style={{ paddingTop: gaps.s16 }}>Write it now if you like. The underlined words turn into numbers after your first session.</p> : null}
            <p className="settle">I see this page on <button type="button" className="word" onClick={() => setNote({ kind: 'where' })}>{where === 'both' ? 'this website and my phone' : 'this website only'}</button>. Across the top I keep <button type="button" className="word" onClick={() => setNote({ kind: 'tabs' })}>{tabs.map((id) => TAB_NAMES[id]).join(', ')}</button>.<br /><Undo at="settle" of={doc} /></p>
          </article>
          <aside className="margin" aria-label="In the margin">
            {chosen && note?.kind === 'live' ? (
              <div className="note"><p className="h">{live(chosen).name}</p><p><span className="big">{live(chosen).value}</span></p><p className="soft">{live(chosen).how}</p>
                {/^(sessions|minutes|lifted|alignment):/.test(chosen) ? <div className="row">{(Object.keys(SPANS) as Span[]).map((span) => <Btn key={span} kind="sm" on={chosen.endsWith(span)} onClick={() => { const next = `${chosen.split(':')[0]}:${span}` as LiveKey; if (next !== chosen) setLive(note.block, note.index, next); }}>{SPANS[span].name}</Btn>)}</div> : null}
                {REPORT_FOR[chosen.split(':')[0]] ? <div><Btn kind="sm" onClick={() => { insertAfter(note.block, chart(REPORT_FOR[chosen.split(':')[0]]), 'Drawn under that line.'); setNote(null); }}>Draw it under this line</Btn></div> : null}
                <div className="row"><Btn kind="bare sm" onClick={() => setLive(note.block, note.index, null)}>Take it out</Btn><Btn kind="bare sm" onClick={() => setNote(null)}>Close</Btn></div></div>
            ) : note?.kind === 'tabs' ? (
              <div className="note"><p className="h">Across the top</p><div className="row">{ALL_TABS.filter((id) => id !== 'start').map((id) => <Btn key={id} kind="sm" on={tabs.includes(id)} onClick={() => doc.change({ ...doc.now, tabs: tabs.includes(id) ? without(tabs, id) : [...tabs, id] }, 'settle', tabs.includes(id) ? `${TAB_NAMES[id]} is put away.` : `${TAB_NAMES[id]} is at the top.`)}>{TAB_NAMES[id]}</Btn>)}</div><Btn kind="bare sm" onClick={() => setNote(null)}>Close</Btn></div>
            ) : note?.kind === 'where' ? (
              <div className="note"><p className="h">Where this page shows</p><WhereLine where={where} onWhere={(next) => doc.change({ ...doc.now, where: next }, 'settle', next === 'both' ? 'Your phone shows this page too.' : 'Only this website now.')} /><Btn kind="bare sm" onClick={() => setNote(null)}>Close</Btn></div>
            ) : note?.kind === 'past' ? (
              <div className="note"><p className="h">Earlier versions</p>{doc.past.length === 0 ? <p className="soft">Nothing has changed since you opened it. The version Form wrote is always here.</p> : doc.past.map((step, i) => <button type="button" key={i} className="ins" onClick={() => doc.undoTo(i)}><span>Before: {step.change.say.replace(/\.$/, '').toLowerCase()}</span><b>Put back</b></button>)}
                <Btn kind="sm" onClick={() => doc.change(START, 'settle', 'Back to the page Form wrote.')}>The page Form wrote</Btn><Btn kind="bare sm" onClick={() => setNote(null)}>Close</Btn></div>
            ) : (
              <div className="stack" style={{ gap: gaps.s8 }}><p className="h">Put a number in your line</p><div>{INSERTS.map((key) => <button type="button" key={key} className="ins" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(key)}><span>{live(key).name}{key.endsWith(':week') ? ' this week' : ''}</span><b>{empty ? 'later' : live(key).value.replace(/ (sessions?|minutes)$/, '')}</b></button>)}</div>
                <p className="soft">{wide ? 'Click any line to write. A line that ends in a question can be answered from your log.' : 'Tap any line to write. End one with a question to have it answered.'}</p><div><Btn kind="bare sm" onClick={() => setNote({ kind: 'past' })}>Earlier versions</Btn></div></div>
            )}
          </aside>
        </div>
      )}
    </Frame>
  );
}
