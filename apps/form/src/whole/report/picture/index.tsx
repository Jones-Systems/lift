// Reporting a problem, picture first. It sits above the navigation and outside the app's own view, so moving around never
// loses it, a workout runs on under it, and it is never in its own picture. Only with `&report=1`.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { screens } from '../../areas';
import { fullDate } from '../../areas/account/facts';
import { TODAY } from '../../core/dates';
import { useForm } from '../../core/store';
import { Button, Txt } from '../../kit';
import { makeStyles, space, useLook, type Look } from '../../look';
import { takePicture } from '../capture';
import { otherNames } from '../names';
import { emptyReport, MOST_PAGES, newPage, packetOf, toggleCover, withPage, type Details, type Packet, type Report } from '../report';
import type { Shot } from '../shot';
import { bring, coachShows, focusSoon, keepFocus, onEscape, still } from './around';
import { Check, Cover, Sent } from './Check';
import { BackFloat, FindFloat, ReportButton, StartFloat, useReportWords } from './Float';
import { Ask, Frame, HelpWay } from './Frame';
import { add, asksToReport, itemsOf, marked, pointable, toggleWhole, type Item, type PicPage } from './model';
import { Point } from './Point';
import { Say } from './Say';
import { ReportContext, type From } from './start';
import { sizes } from './tokens';

type Mode = 'off' | 'open' | 'find' | 'away';
type Step = 'point' | 'say' | 'check' | 'cover' | 'sent';
type Asking = null | 'find' | 'leave' | 'full';
/** Where an address begins. `step` names a moment, `on` the parts to mark, by their names on the screen. */
export type Moment = { step?: string; on?: string };

const textWords = (scale: number) => (scale < 1.05 ? 'Standard' : scale < 1.3 ? 'Medium' : scale < 1.6 ? 'Large' : 'Largest');
const phone = () => { const ua = Platform.OS === 'web' ? navigator.userAgent : ''; return /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android phone' : Platform.OS === 'web' ? 'Web browser' : Platform.OS === 'ios' ? 'iPhone' : 'Android phone'; };
const blank = (w: number, h: number): Shot => ({ uri: '', x: 0, y: 0, w, h, parts: [], seen: { top: 0, height: h } });

export function ReportLayer({ on, moment, children }: { on: boolean; moment?: Moment; children: ReactNode }) { return on ? <Layer moment={moment}>{children}</Layer> : <>{children}</>; }

function Layer({ moment, children }: { moment?: Moment; children: ReactNode }) {
  const { s, go, coach, home } = useForm(), look = useLook(), styles = useStyles(), { width, height } = useWindowDimensions(), { nav, live } = s;
  const [mode, setMode] = useState<Mode>('off'), [step, setStep] = useState<Step>('point'), [asking, setAsking] = useState<Asking>(null), [report, setReport] = useState<Report>(emptyReport), [at, setAt] = useState<string | null>(null), [twins, setTwins] = useState<Record<string, { page: PicPage; names: [string, string] }>>({}), [busy, setBusy] = useState(false), [due, setDue] = useState(!!moment?.step);
  const [list, setList] = useState(false), [closer, setCloser] = useState(false), [chosen, setChosen] = useState<string | null>(null), [open, setOpen] = useState<number | null>(null), [lines, setLines] = useState(false), [shown, setShown] = useState(false), [packet, setPacket] = useState<Packet | null>(null), [said, setSaid] = useState(''), from = useRef<From>('here'), giveBack = useRef<() => void>(() => undefined);
  const tell = useCallback((words: string) => setSaid((was) => (was === words ? `${words} ` : words)), []);
  const page = report.pages.find((p) => p.id === at) as PicPage | undefined, count = report.pages.length, put = (id: string, next: PicPage) => setReport((r) => withPage(r, id, () => next));

  /* ---------------- taking the picture ---------------- */

  const under = nav.covers.at(-1) ?? nav.stacks[nav.tab].at(-1)!, top = s.first ? 'first' : nav.coach ? 'coach' : nav.sheet?.name ?? under.name, title = (name: string) => (name === 'first' ? 'Getting started' : name === 'coach' ? 'Coach' : screens[name]?.title ?? 'This page');
  const snap = useCallback(async (bare: boolean): Promise<PicPage> => {
    const name = bare ? under.name : top; await still(); const shot = await takePicture(name === 'workout' ? 'view' : 'page', bare).catch(() => null);
    return shot ? newPage(shot, name, title(name), under.name, otherNames(s)) : { ...newPage(blank(width, height), name, title(name)), whole: true, noPicture: true };
  }, [height, s, top, under.name, width]);
  const arrive = useCallback((fresh: PicPage) => {
    setReport((r) => ({ ...r, pages: [...r.pages.filter(marked), fresh] })); setAt(fresh.id); setChosen(null); setList(false); setCloser(false); setAsking(null); setMode('open'); setStep(fresh.shot.uri ? 'point' : 'say'); setBusy(false);
  }, []);
  const start = useCallback((way: From) => {
    giveBack.current = keepFocus(); from.current = way; setReport(emptyReport); setTwins({}); setPacket(null); setShown(false); setLines(false); setOpen(null); setStep('point'); setAt(null);
    if (way === 'help') { setMode('open'); setAsking('find'); return; }
    const over = way !== 'here', one = snap(over), two = over ? snap(false) : null; setBusy(true); setMode('open'); setAsking(null);
    void one.then(async (first) => { arrive(first); const other = two && await two; if (other?.shot.uri && first.shot.uri) setTwins({ [first.id]: { page: other, names: [first.title, other.title] }, [other.id]: { page: first, names: [other.title, first.title] } }); });
  }, [arrive, snap]);
  const swap = () => { if (!page || !twins[page.id]) return; const { page: other, names } = twins[page.id]; setTwins((was) => ({ ...was, [other.id]: { page, names: [names[1], names[0]] } })); setReport((r) => ({ ...r, pages: r.pages.map((p) => (p.id === page.id ? other : p)) })); setAt(other.id); setChosen(null); tell(`Now showing ${names[1]}`); };
  const here = () => { setBusy(true); void snap(false).then((fresh) => { arrive(fresh); tell(`Picture of ${fresh.title} taken`); }); };

  /* ---------------- moving between moments ---------------- */

  const shut = useCallback(() => { setMode('off'); setAsking(null); setReport(emptyReport); setAt(null); setTwins({}); setTimeout(() => giveBack.current(), 60); }, []);
  const began = report.pages.some(marked) || !!report.words.trim(), close = () => { if (step === 'sent' || !began) shut(); else setAsking('leave'); };
  const look_for = () => { setAsking(report.pages.filter(marked).length >= MOST_PAGES ? 'full' : 'find'); };
  const find = () => { setAsking(null); setMode('find'); if (from.current === 'coach' && nav.coach) coach(false); tell('Go to the page with the problem. The report button is the last thing on every screen.'); };
  const stop = () => { if (count) { setMode('open'); tell('Back to your report'); } else shut(); };
  const help = () => { setAsking(null); setMode('away'); go('get-help'); };
  const back = () => { if (asking) { if (!count && asking === 'find') shut(); else setAsking(null); } else if (step === 'cover') setStep('check'); else if (step === 'check') setStep('say'); else if (step === 'say') { if (page?.shot.uri) setStep('point'); else close(); } else close(); };
  const next = () => { const kept = report.pages.filter(marked); if (kept.length !== count) setReport({ ...report, pages: kept }); setChosen(null); setOpen(null); setStep('say'); };
  const remove = (id: string) => { const left = report.pages.filter((p) => p.id !== id); setReport({ ...report, pages: left }); if (at === id) setAt(left.at(-1)?.id ?? null); tell('Page removed'); };
  const words = (x: Item, text: string) => put(x.page.id, x.spot ? { ...x.page, spots: x.page.spots.map((p) => (p.id === x.spot!.id ? { ...p, words: text } : p)) } : { ...x.page, words: text });

  const details = useMemo<Details>(() => ({ version: 'Form 1.0, sample version', device: phone(), screenSize: `${Math.round(width)} by ${Math.round(height)}`, textSize: textWords(look.scale), when: fullDate(TODAY) }), [height, look.scale, width]);
  const packing = step === 'check' || step === 'cover'; useEffect(() => { if (!packing) return undefined; let live_ = true; void packetOf(report, details, look.c.soft).then((p) => { if (live_) setPacket(p); }); return () => { live_ = false; }; }, [packing, report, details, look.c.soft]);

  // Escape is one step back, and each new moment starts at its title.
  const full = mode === 'open', backNow = useRef(back); backNow.current = back; useEffect(() => (full ? onEscape(() => backNow.current()) : undefined), [full]);
  useEffect(() => (full ? focusSoon(asking ? 'report-ask-title' : 'report-title') : undefined), [full, step, asking, busy]);

  /* ---------------- an address can open any moment ---------------- */

  const ready = useRef({ start, find, snap, arrive }); ready.current = { start, find, snap, arrive }; const began_ = useRef(false);
  useEffect(() => {
    const want = moment?.step; if (!want || began_.current) return undefined; began_.current = true;
    const wait = (ms: number) => new Promise((done) => { setTimeout(done, ms); });
    void (async () => {
      await wait(900); await still(400, 3000); if (want === 'help') { ready.current.start('help'); return; } if (want === 'way') { coach(true); return; }
      if (want === 'coach') { ready.current.start('coach'); return; } if (want === 'paused') { ready.current.start('pause'); return; }
      const names = (moment?.on ?? '').split(',').filter(Boolean), choose = (p: PicPage) => { const parts = names.length ? names.flatMap((n) => pointable(p).find((x) => x.code === n || x.label.toLowerCase().startsWith(n.toLowerCase())) ?? []) : pointable(p).filter((x) => x.kind === 'button' && x.y > p.shot.seen.top + 60 && !/^(tab-|back|coach-button)/.test(x.code ?? '')).slice(0, 2); return parts.reduce(add, p); };
      giveBack.current = keepFocus(); let first = await ready.current.snap(false); if (want !== 'point') first = want === 'whole' ? toggleWhole(first) : choose(first);
      ready.current.arrive(first); const wordy = (p: PicPage): PicPage => ({ ...p, spots: p.spots.map((x, i) => ({ ...x, words: ['It did nothing when I tapped it', 'This number looks wrong'][i] })) });
      if (want === 'spot') setChosen(first.spots.at(-1)?.id ?? null); else if (want === 'list') setList(true); else if (want === 'closer') { setCloser(true); setChosen(first.spots.at(-1)?.id ?? null); }
      else if (want === 'else') setAsking('find'); else if (want === 'find') ready.current.find(); else if (want === 'leave') setAsking('leave'); else if (want === 'say') setStep('say');
      else if (want === 'pages') { home('progress'); await wait(900); const second = choose(await ready.current.snap(false)); ready.current.arrive(second); setStep('say'); }
      else if (['words', 'check', 'details', 'lines', 'cover', 'sent', 'gone'].includes(want)) { const filled = { ...emptyReport, pages: [wordy(first)], words: 'I tapped Start and nothing happened. I had to close Form and open it again.', details: want === 'details' ? true : null }; setReport(filled); if (want === 'sent' || want === 'gone') { setPacket(await packetOf(filled, details, look.c.soft)); setShown(want === 'gone'); } setLines(want === 'lines'); setStep(want === 'words' ? 'say' : want === 'details' || want === 'lines' ? 'check' : want === 'gone' ? 'sent' : want as Step); const to = { details: 'report-details-yes', lines: 'report-lines', gone: 'report-gone' }[want]; if (to) { await wait(700); bring(to); } }
    })().finally(() => setDue(false));
    return undefined;
  }, [moment, home, coach, details, look.c.soft]);

  const value = useMemo(() => ({ start, heard: (text: string) => { const yes = asksToReport(text); if (yes) start('coach'); return yes; } }), [start]);
  const [noWay, setNoWay] = useState(false); useEffect(() => { const look_ = () => setNoWay(!coachShows()), soon = setTimeout(look_, 700), often = setInterval(look_, 1500); return () => { clearTimeout(soon); clearInterval(often); }; }, [top]);
  const offer = mode === 'off' && top !== 'coach' && top !== 'pause' && (!!nav.sheet || noWay), showing = `${top}-${nav.tab}-${under.key}-${nav.sheet?.key ?? ''}`, where = `Step ${step === 'point' ? 1 : step === 'say' ? 2 : 3} of 3`, twin = page && twins[page.id];
  return <ReportContext.Provider value={value}>
    <View style={styles.fill} {...({ inert: full || undefined } as object)} aria-hidden={full || undefined} accessibilityElementsHidden={full} importantForAccessibility={full ? 'no-hide-descendants' : 'auto'}>{children}</View>
    <View pointerEvents="none" accessibilityLiveRegion="polite" testID="report-said" style={styles.said}><Txt maxFontSizeMultiplier={1}>{said}</Txt></View>
    {offer ? <StartFloat screen={showing} onPress={() => start('here')} /> : null}
    {mode === 'find' && !busy ? <FindFloat screen={showing} onPress={here} onStop={stop} /> : null}
    {mode === 'away' ? <BackFloat screen={showing} onPress={() => { setMode('open'); tell('Back to your report'); }} /> : null}
    {due && mode === 'off' ? <View style={styles.fill}><Frame testID="report-due" fixed title="One moment…"><View style={styles.fill} /></Frame></View> : null}
    {full ? <View role="dialog" aria-modal accessibilityViewIsModal aria-label="Report a problem" testID="report" style={styles.fill} pointerEvents="box-none">
      <View style={styles.fill} pointerEvents="box-none" {...({ inert: !!asking || undefined } as object)}>
        {busy ? <Frame testID="report-busy" fixed title="Taking the picture…" live={live}><View style={styles.fill} /></Frame>
          : step === 'sent' && packet ? <Sent report={report} packet={packet} live={live} onDone={shut} shown={shown} onShown={() => setShown(!shown)} lines={lines} onLines={() => setLines(!lines)} />
          : !page && !count ? null
          : step === 'say' ? <Say report={report} step={where} live={live} open={open} onOpen={setOpen} onNote={(text) => setReport((r) => ({ ...r, words: text }))} onWords={words} onSpots={(id) => { setAt(id); setChosen(null); setStep('point'); }} onRemove={remove} onAdd={look_for} onHelp={help} onNext={() => setStep('check')} onBack={back} onClose={close} />
          : step === 'check' ? <Check report={report} packet={packet?.pages.length === count ? packet : null} details={details} step={where} live={live} lines={lines} onLines={() => setLines(!lines)} onDetails={(yes) => setReport((r) => ({ ...r, details: yes }))} onCover={(id) => { setAt(id); setCloser(false); setStep('cover'); }} onPicture={(id, out) => setReport((r) => withPage(r, id, (p) => ({ ...p, noPicture: out })))} onWords={() => setStep('say')} onSend={() => { void packetOf(report, details, look.c.soft).then((p) => { setPacket(p); setLines(false); setStep('sent'); tell('Thank you. This is a sample, so nothing was sent.'); }); }} onBack={back} onClose={close} />
          : page && step === 'cover' ? <Cover page={page} closer={closer} onCloser={setCloser} onPage={(box) => put(page.id, toggleCover(page, box))} onBack={back} tell={tell} />
          : page ? <Point report={report} page={page} step={`${page.title}. ${where}`} live={live} twin={twin ? { label: `${[under.name, 'workout'].includes(page.screen) ? 'Show' : 'Hide'} ${twin.names.includes('Coach') ? 'Coach' : 'the pause menu'}`, icon: twin.names.includes('Coach') ? 'message-circle' : 'pause', onSwap: swap } : null} list={list} closer={closer} chosen={chosen} onList={setList} onCloser={setCloser} onChosen={setChosen} onPage={(p) => put(page.id, p)} onElse={look_for} onNext={next} onClose={close} tell={tell} /> : null}
      </View>
      {asking === 'find' ? <FindAsk count={count} here={title(top)} live={!!live && live.pausedAt === null && under.name === 'workout'} kept={itemsOf(report).length} onFind={find} onStay={() => { if (count) setAsking(null); else here(); }} onClose={back} onHelp={help} />
        : asking === 'leave' ? <Ask testID="report-leave" title="Leave your report?" onClose={() => setAsking(null)} footer={<><Button label="Keep going" testID="report-keep" onPress={() => setAsking(null)} /><Button kind="stop" label="Leave and lose it" testID="report-drop" onPress={shut} /></>}><Txt>Your marks and words are not saved anywhere else.</Txt></Ask>
        : asking === 'full' ? <Ask testID="report-full" title="That’s five pages" onClose={() => setAsking(null)} footer={<Button label="OK" onPress={() => setAsking(null)} />}><Txt>One report can hold five. Send this one, then start another.</Txt></Ask> : null}
    </View> : null}
  </ReportContext.Provider>;
}
/** "Something else": where to go, and the button to press when they get there. */
function FindAsk({ count, here, live, kept, onFind, onStay, onClose, onHelp }: { count: number; here: string; live: boolean; kept: number; onFind: () => void; onStay: () => void; onClose: () => void; onHelp: () => void }) {
  const styles = useStyles(), label = useReportWords();
  return <Ask testID="report-find" title="Show us the page" onClose={onClose} footer={<><Button label="Go and find it" testID="report-go" onPress={onFind} /><Button kind="quiet" label={count ? 'Stay on this page' : `The problem is on ${here}`} testID="report-stay" onPress={onStay} />{count ? null : <HelpWay onPress={onHelp} />}</>}>
    <Txt>Use the app as you normally do. When you’re on the page with the problem, press this button:</Txt>
    <View style={styles.sample} accessible accessibilityLabel={`The button says ${label}`}><ReportButton label={label} /></View>
    <Txt tone="soft">{`${kept ? 'Your spots are kept. ' : ''}If the button is in your way, drag it somewhere else. Press Stop to come back here.`}</Txt>
    {live ? <Txt tone="soft">Your workout stays open. To leave it for a moment, press pause, then Look around the app.</Txt> : null}
  </Ask>;
}
const useStyles = makeStyles(({ c }: Look) => ({ fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, said: { position: 'absolute', left: 0, top: 0, overflow: 'hidden', ...sizes.hidden }, sample: { alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', paddingVertical: space.s20, borderRadius: space.s20, backgroundColor: c.stage } }));
