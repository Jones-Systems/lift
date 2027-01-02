// Reporting a problem without leaving the screen. It sits around the whole app and outside its picture: the app stays mounted and
// running under it, sheets, Coach, clocks and all, and is found exactly as it was left.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { SimulatedChrome } from '../../../variants/a/frame';
import { L } from '../../../variants/a/theme';
import { screens } from '../../areas';
import { pause } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Route, TabId } from '../../core/types';
import { Arrive, Button, IconButton, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { RoomContext } from '../../place';
import { takePicture } from '../capture';
import { chatWords } from '../chat';
import { emptyReport, flipCover, MOST_PAGES, newPage, packetOf, toggleCover, toggleSpot, withPage, wordless, type Cover, type Packet, type Page, type Report, type Spot } from '../report';
import { partsAt, type Box, type Shot } from '../shot';
import { asked } from './address';
import { Bar, FirstLine } from './Bar';
import { Board, type BoardHandle } from './Board';
import { moment } from './moments';
import { focusOn, useEscape, useStill } from './page';
import { Ask, Checking, EveryLine, HelpRow, PageChips, PartList, Pointing, StillGoing, Where, Writing } from './panels';
import { StartContext, type From } from './start';
import { aim, around } from './still';
import { sizes } from './tokens';
import { Tray } from './Tray';
import { anything, detailsNow, HELPING, marked, nowShown, soundsHurt } from './words';

export type Panel = 'point' | 'list' | 'write' | 'where' | 'check' | 'close';
type Mode = /** Nothing open. */ 'off' | /** The picture is being taken. */ 'taking' | /** The screen is held. */ 'held' | /** Using the app, looking for the page. */ 'find' | 'sent';
type Place = { route: Route; tab: TabId; title: string };
/** Screens with no Coach of their own. They get a small way to start in the corner Coach has elsewhere. */
const ALONE = ['finish', 'old-version', 'signed-out', 'deleted', 'broken'];
const wait = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); });

export function InPlace({ children }: { children: ReactNode }) {
  const [ask] = useState(asked); return ask.on ? <Around ask={ask}>{children}</Around> : <>{children}</>;
}

function Around({ ask, children }: { ask: ReturnType<typeof asked>; children: ReactNode }) {
  const form = useForm(), { s, go, home, back, coach, set } = form, { c, calm, roomy, short } = useLook(), tiny = roomy && short, styles = useStyles(), { width, height } = useWindowDimensions();
  const [mode, setMode] = useState<Mode>('off'), [panel, setPanel] = useState<Panel>('point'), [low, setLow] = useState(false), [report, setReport] = useState<Report>(emptyReport), [at, setAt] = useState(''), [hid, setHid] = useState(false);
  const [glow, setGlow] = useState<Box | null>(null), [lift, setLift] = useState(0), [packet, setPacket] = useState<Packet | null>(null), [sent, setSent] = useState<Packet | null>(null), [gone, setGone] = useState<{ title: string; was: Report } | null>(null), [told, setTold] = useState(''), [asking, setAsking] = useState<Panel>('point'), [seeAll, setSeeAll] = useState(false);
  const app = useRef<View>(null), board = useRef<BoardHandle>(null), page = report.pages.find((p) => p.id === at) ?? report.pages[0], live = s.live;
  const now = useRef({ areas: s.areas, nav: s.nav, first: s.first, report, mode }); now.current = { areas: s.areas, nav: s.nav, first: s.first, report, mode };
  const still = mode === 'held' || mode === 'sent'; useStill(app, still);

  // The last page before someone went looking for help, which is often where the problem was.
  const [last, setLast] = useState<Place | null>(null), { nav } = s, top = nav.covers.at(-1) ?? nav.stacks[nav.tab].at(-1)!;
  useEffect(() => { if (!HELPING.includes(top.name) && top.name !== 'more') setLast({ route: top, tab: nav.tab, title: screens[top.name]?.title ?? '' }); }, [top, nav.tab]);

  const show = useCallback((to: Panel) => { setPanel(to); setLow(to === 'point' && tiny); setGlow(null); focusOn('tray-title'); }, [tiny]);
  const end = useCallback(() => { setMode('off'); setReport(emptyReport); setAt(''); setPacket(null); setGone(null); setHid(false); setGlow(null); setSeeAll(false); setTold(''); }, []);

  /* ---------------- holding the screen ---------------- */
  const hold = useCallback(async (before?: () => void, pauseFor = 60, instead?: string) => {
    setMode('taking'); before?.(); await wait(pauseFor + 90);
    const shot = await takePicture('page').catch(() => null), { screen, title, under } = nowShown(now.current.nav, now.current.first);
    const none: Shot = { uri: '', x: 0, y: 0, w: width, h: height, parts: [], seen: { top: 0, height } }, made: Page = { ...newPage(shot ?? none, screen, title, under, chatWords(now.current, coach)), ...(shot ? null : { noPicture: true, whole: true }) };
    // A page nobody marked was the wrong page, so the new one takes its place.
    setReport((was) => ({ ...was, pages: [...was.pages.filter((p) => marked(p) && p.id !== instead), made] })); setAt(made.id); setMode('held'); show(shot ? 'point' : 'write'); setTold(shot ? `${title} is held still. Choose what is wrong.` : 'This phone could not take a picture. You can still tell us in words.');
    return made;
  }, [coach, height, width, show]);
  const start = useCallback((from: From = 'here') => {
    const { mode: on, nav: n } = now.current; if (on === 'taking' || on === 'held') return undefined;
    if (from === 'elsewhere') { if (on === 'find') { setTold('Go to the page with the problem, then press Report this page.'); return undefined; } setMode('held'); show('where'); return undefined; }
    setHid(from === 'under' && n.coach); return hold(from === 'under' ? back : undefined, from === 'under' ? 120 : 0);
  }, [back, hold, show]);
  const starter = useMemo(() => ({ start: (from?: From) => { void start(from); } }), [start]);
  const find = () => { setAsking(panel === 'where' ? asking : panel); setMode('find'); setHid(false); focusOn('report-page'); setTold('Use the app as normal. When you are on the page with the problem, press Report this page, at the top.'); };
  const stop = () => { if (!report.pages.length) { end(); return; } setMode('held'); show(asking === 'where' ? 'point' : asking); };
  const elsewhere = () => { setAsking(panel); show('where'); };
  const toLast = () => { if (!last) return; if (screens[last.route.name]?.place === 'cover') go(last.route.name, last.route.p); else { home(last.tab); if (s.nav.stacks[last.tab].at(-1)?.key !== last.route.key && screens[last.route.name]?.place === 'page') go(last.route.name, last.route.p); } find(); };
  const toHelp = () => { if (live) set((f) => pause(f, Date.now())); find(); go('get-help'); };

  /* ---------------- marking, covering and sending ---------------- */
  const change = useCallback((id: string, make: (p: Page) => Page) => { setGone(null); setReport((was) => withPage(was, id, make)); }, []);
  const mark = (p: Page, part: Box & { label: string; code?: string }) => { const next = toggleSpot(p, part), on = next.spots.length > p.spots.length; change(p.id, () => next); setTold(`${on ? 'Marked' : 'Not marked any more'}: ${part.label}. ${next.spots.length} marked.`); };
  const eye = (k: Cover) => { if (!page) return; change(page.id, (p) => flipCover(p, k.id)); setTold(k.film ? 'Your video stays on your phone.' : k.never ? 'Passwords and card numbers never go.' : k.shown ? 'Hidden again.' : 'Shown. It goes with the picture.'); };
  const point = (x: number, y: number, on?: Spot) => {
    if (!page) return; if (panel === 'check') { const over = page.covers.find((k) => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h), part = partsAt(page.shot, x, y)[0]; if (page.noPicture) return; if (over) eye(over); else if (part) { change(page.id, (p) => toggleCover(p, part)); setTold(`Hidden: ${part.label}.`); } return; }
    if (panel === 'point' || panel === 'write') { mark(page, on ?? aim(page, x, y)); if (panel === 'write') show('point'); }
  };
  const text = s.prefs.text, [when, setWhen] = useState(() => new Date()), details = useMemo(() => detailsNow(width, height, text, when), [width, height, text, when]), cover = c.soft;
  useEffect(() => { if (panel !== 'check' || mode !== 'held') return undefined; let old = false; void packetOf(report, details, cover).then((p) => { if (!old) setPacket(p); }); return () => { old = true; }; }, [panel, mode, report, details, cover]);
  // The last look opens at what is marked, above the tray.
  const shownAt = panel === 'check' && mode === 'held' ? page?.id : undefined, spot = useRef<Box | undefined>(undefined); spot.current = page?.spots[0] ?? page?.covers[0];
  useEffect(() => { if (!shownAt) return undefined; const timer = setTimeout(() => { if (spot.current) board.current?.show(spot.current); }, 400); return () => clearTimeout(timer); }, [shownAt]);
  const check = () => { setWhen(new Date()); show('check'); }, send = async () => { const made = await packetOf(report, details, cover); setSent(made); setMode('sent'); focusOn('tray-title'); setTold('Thank you. This is a sample, so nothing was really sent.'); };
  const close = () => { if (mode === 'sent' || !anything(report)) end(); else { setAsking(panel); show('close'); } };
  useEscape(() => { if (mode === 'sent') end(); else if (mode === 'held') { if (panel === 'point') close(); else if (panel === 'where' && !page) end(); else if (panel === 'check') show('write'); else show(panel === 'where' || panel === 'close' ? asking : 'point'); } });

  // A moment an address asks for, reached by the same steps a person takes.
  const look = (p: Box) => { if (p.y + p.h - (page?.shot.seen.top ?? 0) > height - lift) board.current?.show(p); }, began = useRef(false), steps = { look, ask, start, hold, find, show, change, setReport, setLow, check, send, go, eye, report: () => now.current.report }, latest = useRef(steps); latest.current = steps;
  // An address that opens a moment says so from the start, because the picture takes a little while.
  const [due, setDue] = useState(!!ask.step && ask.step !== 'find');
  useEffect(() => { if (began.current || !ask.step) return; began.current = true; void moment(() => latest.current).finally(() => setDue(false)); }, [ask.step]);

  const count = page?.spots.length ?? 0, title = { point: page?.whole ? 'Whole page marked' : count ? `${count} ${count === 1 ? 'spot' : 'spots'} marked` : 'Tap what’s wrong', list: 'Pick from a list', write: 'What’s wrong?', where: 'Where is the problem?', check: low ? 'Tap to hide or show' : 'This is what goes', close: 'Throw this report away?' }[panel];
  const sub = { point: count ? `${wordless(page!, page!.spots.at(-1)!) ? 'A hidden part' : `“${page!.spots.at(-1)!.label}”`} ${count > 1 ? 'and more. ' : 'is marked. '}Tap again to undo.` : page?.covers.some((k) => !k.never) ? 'Taps only mark it. Press an eye to show what is hidden.' : 'A still picture. Taps only mark it.', list: `The parts of ${page?.title ?? ''}, from the top`, write: undefined, where: undefined, check: page?.noPicture || !page?.shot.uri ? undefined : page.covers.some((k) => !k.never) ? 'Press an eye to show or hide that part. Tap anything else to hide it too.' : 'Tap anything on the picture to hide it.', close: 'Your marks and words would be gone.' }[panel];
  const lower = panel === 'write' || panel === 'list' ? () => show('point') : panel === 'point' || panel === 'check' ? () => setLow(true) : undefined, ready = !!page && marked(page), raise = low ? () => setLow(false) : panel === 'point' && ready ? () => show('write') : undefined;
  const many = page && (panel === 'point' || panel === 'check' || panel === 'list') ? <PageChips report={report} at={page.id} onPick={(id) => { setAt(id); setGlow(null); }} /> : null, going = live && (panel === 'point' || panel === 'write') ? <StillGoing live={live} /> : null;
  const inside = !page && panel !== 'where' ? null : panel === 'point' ? <>{going}{many}<Pointing page={page} more={report.pages.some(marked)} full={report.pages.length >= MOST_PAGES} onList={() => show('list')} onWhole={() => { change(page.id, (p) => ({ ...p, whole: !p.whole, spots: [] })); setTold(page.whole ? 'Not marked any more.' : 'The whole page is marked.'); }} onElse={elsewhere} coach={hid && !marked(page)} onCoach={() => { setHid(false); void hold(() => coach(true), 500, page.id); }} /></>
    : panel === 'list' ? <>{many}<PartList page={page} onToggle={(part) => mark(page, part)} onLook={(part) => { setGlow(part); if (part) board.current?.show(part); }} /></>
      : panel === 'write' ? <>{going}{gone ? <View style={styles.gone}><Txt style={styles.grow}>{`${gone.title} was removed.`}</Txt><Button small kind="quiet" icon="undo-2" label="Undo" testID="undo-drop" onPress={() => { setReport({ ...gone.was, words: report.words }); setGone(null); }} /></View> : null}
        <Writing report={report} at={page.id} onWords={(words) => setReport((was) => ({ ...was, words }))} onUnmark={(id, spot) => change(id, (p) => ({ ...p, spots: p.spots.filter((x) => x.id !== spot) }))} onWhole={(id) => change(id, (p) => ({ ...p, whole: false }))} onSee={(id) => { setAt(id); show('point'); }} onElse={elsewhere} onHelp={toHelp}
          onDrop={(id) => { const was = report, title = was.pages.find((p) => p.id === id)?.title ?? 'The page'; setReport({ ...was, pages: was.pages.filter((p) => p.id !== id) }); setGone({ title, was }); setTold(`${title} was removed from the report.`); }}
          wider={(() => { const spot = page.spots.at(-1), up = spot && around(page.shot, spot); return up ? () => change(page.id, (p) => toggleSpot({ ...p, spots: p.spots.filter((x) => x.id !== spot.id) }, up)) : undefined; })()} /></>
        : panel === 'where' ? <Where onBack={page ? () => show(asking === 'where' ? 'point' : asking) : undefined} last={!page && last && HELPING.includes(top.name) ? last.title : undefined} onLast={toLast} />
          : panel === 'check' ? <>{many}<Checking report={report} packet={packet} at={page.id} onEdit={() => show('write')} onLook={roomy || short ? () => setLow(true) : undefined} /></> : null;
  const footer = panel === 'point' ? <Button testID="to-write" label={tiny ? 'Next' : 'Say what’s wrong'} disabled={!report.pages.some(marked)} onPress={() => show('write')} /> : panel === 'list' ? <Button testID="list-done" label="Done" onPress={() => show('point')} /> : panel === 'write' ? <Button testID="to-check" label={tiny ? 'Next' : 'Check what goes'} disabled={!report.words.trim() || !report.pages.some(marked)} onPress={check} />
    : panel === 'where' ? <Button testID="where-go" label={tiny ? 'OK' : 'OK, show me the app'} onPress={find} /> : panel === 'check' ? <Button testID="send" label="Send" disabled={!packet} onPress={() => void send()} /> : <Ask yes="Keep it" no="Throw it away" onYes={() => show(asking)} onNo={end} />;
  const alone = mode === 'off' && !s.first && !s.nav.sheet && !s.nav.coach && ALONE.includes(s.nav.covers.at(-1)?.name ?? ''), early = mode === 'off' && (s.first || (alone && short)), slot = mode === 'find' || early ? sizes.slot : 0;
  return <StartContext.Provider value={starter}><View style={styles.all}>
    {mode === 'find' ? <Bar onReport={() => void hold(undefined, 120)} onStop={stop} /> : null}
    {early ? <FirstLine onReport={() => void start('here')} /> : null}
    <View ref={app} style={[styles.app, { top: slot }]}><RoomContext.Provider value={slot}>{children}</RoomContext.Provider></View>
    {alone && !early ? <View style={styles.corner}><IconButton bare icon="bug" testID="report-corner" label="Report a problem here" onPress={() => void start('here')} /></View> : null}
    {mode === 'taking' || (due && mode === 'off') ? <View style={styles.fill} testID="taking"><Tray testID="report-taking" waiting title="Holding the screen still" sub="One moment" onHeight={() => undefined} /></View> : null}
    {mode === 'held' && page ? <View style={styles.held}>
      <Board key={page.id} ref={board} page={page} packed={panel === 'check' ? packet?.pages[report.pages.indexOf(page)]?.picture ?? null : undefined} lift={lift} glow={glow} onPoint={point} onEye={eye} onList={() => show('list')} label={`A still picture of ${page.title}. Press to pick parts from a list`} />
      <View pointerEvents="none" style={[styles.edge, page.whole && panel !== 'check' && styles.edgeOn]} /><View pointerEvents="none" style={styles.band} />
    </View> : null}
    {(mode === 'held' && !page) || mode === 'sent' ? <Pressable accessibilityLabel="Close" testID="report-scrim" onPress={end} style={styles.scrim} /> : null}
    {mode === 'held' ? <Arrive rise={calm ? 0 : 60} fast style={styles.trayRoom}><Tray key={panel === 'close' ? 'close' : 'tray'} testID={`report-${panel}`} title={title} sub={sub} note={live ? <StillGoing live={live} brief /> : undefined} low={low} full={tiny || panel === 'write' || panel === 'list' || panel === 'check'} half={panel === 'check'} onLower={low ? undefined : lower} onRaise={raise} onHeight={setLift} onClose={panel === 'close' ? undefined : close} footer={footer} side={roomy ? null : panel === 'point' ? <IconButton bare icon="list" testID="to-list" label="Pick from a list instead" onPress={() => show('list')} /> : panel === 'check' || panel === 'list' ? <IconButton bare icon="chevron-left" testID="tray-back" label="Back" onPress={() => show(panel === 'check' ? 'write' : 'point')} /> : null}>{inside}</Tray></Arrive> : null}
    {mode === 'sent' && sent ? <View style={styles.trayRoom}><Tray testID="report-sent" title="Thank you" sub="This is a sample, so nothing was really sent." full onHeight={setLift} onClose={end} footer={<Button testID="sent-done" label={tiny ? 'Done' : 'Back to the app'} onPress={end} />}>
      {tiny ? <Txt>This is a sample, so nothing was really sent.</Txt> : null}
      {soundsHurt(sent.words) ? <HelpRow onHelp={() => { end(); if (live) set((f) => pause(f, Date.now())); go('get-help'); }} /> : null}
      {seeAll ? <EveryLine packet={sent} pictures /> : <Button kind="quiet" testID="see-sent" label="See exactly what would have gone" onPress={() => setSeeAll(true)} />}</Tray></View> : null}
    {mode === 'off' && !early ? null : <View pointerEvents="none" style={[styles.fill, styles.front]}><SimulatedChrome /></View>}
    <View accessibilityLiveRegion="polite" pointerEvents="none" style={styles.unseen}><Txt testID="told">{told}</Txt></View>
  </View></StartContext.Provider>;
}

const useStyles = makeStyles(({ c }) => ({
  all: { flex: 1, overflow: 'hidden', backgroundColor: c.page }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, app: { position: 'absolute', left: 0, right: 0, bottom: 0 }, grow: { flex: 1, minWidth: 0 },
  front: { zIndex: 2 }, corner: { position: 'absolute', top: L.viewport.safeTop, right: space.s12 },
  held: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.page, overflow: 'hidden' }, band: { position: 'absolute', top: 0, left: 0, right: 0, height: sizes.band, backgroundColor: c.stageDeep },
  edge: { position: 'absolute', top: sizes.band - sizes.thick + sizes.edge, left: sizes.edge - sizes.thick, right: sizes.edge - sizes.thick, bottom: -sizes.thick, borderWidth: sizes.thick, borderRadius: sizes.corner + sizes.thick, borderColor: c.stageDeep }, edgeOn: { borderColor: c.action },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.scrim }, trayRoom: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, pointerEvents: 'box-none' },
  gone: { flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: c.quiet, borderRadius: size.card, paddingLeft: space.s16, paddingRight: space.s8, paddingVertical: space.s4 }, unseen: { position: 'absolute', overflow: 'hidden', ...sizes.unseen },
}));
