// 1. Standard: pull a number open and pin it. Every number has a handle. Pull it, or tap it, and what is behind it opens in
// place. It folds again when you leave, unless you pin it. There is no setting to find. (Pattern: folding in a text editor.)
import { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { Box, Btn, Care, Changed, Glyph, Link, noPan, Page, Phone, Rise, SetScreen, StartBtn, T, Tray, useApp, useUI, type App } from './kit';
import { Deeper, Fact, Heading } from './parts';
import { factsOf, nameOf, SCREEN_NAME, SCREENS, screenOf, WORKOUT, type Piece, type PieceId, type Screen, type StateName } from './model';

const FACE: Record<Screen, readonly PieceId[]> = { today: ['plan', 'feel', 'lastday'], set: ['last', 'effort', 'rest'], progress: ['workouts', 'lift', 'hard'] };
/** What the second pull reaches. */
const BEHIND: Partial<Record<PieceId, readonly PieceId[]>> = { plan: ['time', 'why'], lastday: ['week'], last: ['trend'], effort: ['pace'], rest: ['plates', 'total'], workouts: ['days', 'hours'], lift: ['sets'] };
type Depth = 0 | 1 | 2;
type Pins = Partial<Record<PieceId, Depth>>;

function Handle({ word, pulling }: { word?: string; pulling?: boolean }) {
  return <Box minH={26} pt={8} pb={4} gap={10} row align="center"><Box w={44} h={5} r={3} bg={pulling ? 'accent' : 'mark'} />{word ? <T s={16} c="soft" flex={1}>{word}</T> : null}</Box>;
}
const Behind = ({ pieces }: { pieces: Piece[] }) => <Box gap={14}>{pieces.map((b) => <Fact key={b.id} piece={b} s={22} />)}</Box>;

function Pull({ id, app, depth, pinned, hint, lead, onDepth, onPin }: { id: PieceId; app: App; depth: Depth; pinned: boolean; hint: boolean; lead: boolean; onDepth: (d: Depth) => void; onPin: () => void }) {
  const all = app.piecesFor(screenOf(id)), piece = all.find((p) => p.id === id)!, behind = (BEHIND[id] ?? []).map((x) => all.find((p) => p.id === x)!);
  const most: Depth = piece.empty ? 0 : behind.length ? 2 : 1, [dy, setDy] = useState(0), latest = useRef({ depth, most, onDepth });
  latest.current = { depth, most, onDepth };
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 5 && latest.current.most > 0,
    onPanResponderMove: (_, g) => setDy(Math.max(-40, Math.min(190, g.dy))),
    onPanResponderRelease: (_, g) => {
      const { depth: d, most: m, onDepth: f } = latest.current; setDy(0);
      if (g.dy > 44) f(Math.min(m, d + (g.dy > 150 ? 2 : 1)) as Depth); else if (g.dy < -24) f(Math.max(0, d - 1) as Depth);
    },
    onPanResponderTerminate: () => setDy(0),
  }), []);
  if (piece.empty) return <Fact piece={piece} />;
  const peek = depth === 0 ? <Deeper piece={piece} app={app} h={92} /> : depth === 1 ? <Behind pieces={behind} /> : null;
  return (
    <Box>
      <View {...pan.panHandlers} style={noPan}>
        <Box onPress={() => onDepth(depth === 0 ? 1 : 0)} id={`pull-${id}`} label={`${piece.value} ${piece.span}. ${depth ? 'Fold' : 'Open'}`} expanded={depth > 0}>
          <Fact piece={piece} s={lead ? 54 : depth ? 34 : 28} span={lead ? 18 : 16} />
          {depth === 0 ? <Handle word={hint && !dy ? 'Pull a number down, or tap it, to see behind it' : undefined} pulling={dy > 0} /> : null}
        </Box>
      </View>
      {depth > 0 ? <Rise><Box pt={8}><Deeper piece={piece} app={app} h={92} /></Box></Rise> : null}
      {depth > 1 ? <Rise><Box pt={14}><Behind pieces={behind} /></Box></Rise> : null}
      {dy > 0 && peek ? <Box h={dy} clip o={Math.min(1, 0.35 + dy / 120)} pt={6}>{peek}</Box> : null}
      {depth > 0 && depth < most ? <View {...pan.panHandlers} style={noPan}><Box onPress={() => onDepth(2)} id={`further-${id}`} label="Pull further" minH={44} just="center"><Handle word={`Further: ${behind.map((b) => b.name.toLowerCase()).join(', ')}`} pulling={dy > 0} /></Box></View> : null}
      {depth > 0 ? (
        <Box row gap={20}>
          <Link onPress={onPin} id={`pin-${id}`} icon={pinned ? 'check' : 'bookmark'} c={pinned ? 'soft' : 'accent'}>{pinned ? 'Pinned open' : 'Pin it open'}</Link>
          <Link onPress={() => onDepth(0)} id={`fold-${id}`} icon="chevron-up" c="soft">Fold</Link>
        </Box>
      ) : null}
    </Box>
  );
}

export default function V1({ state }: { state: StateName }) {
  const app = useApp(state), { look: { gutter } } = useUI(), [pins, setPins] = useState<Pins>(state === 'today' || state === 'progress' ? { feel: 1, workouts: 1 } : state === 'back' ? { feel: 1, last: 2, workouts: 1 } : {});
  const [open, setOpen] = useState<Pins>({}), [used, setUsed] = useState(state !== 'start' && state !== 'new'), [tray, setTray] = useState(false), [asked, setAsked] = useState(false);
  const [said, setSaid] = useState<{ text: string; undo: Pins; at: PieceId | 'top' } | null>(null);
  const count = Object.keys(pins).length, go = (t: App['tab']) => { setOpen({}); setSaid(null); app.go(t); };
  const change = (next: Pins, text: string, at: PieceId | 'top') => { setSaid({ text, undo: pins, at }); setPins(next); };
  const pin = (id: PieceId) => {
    const next = { ...pins };
    if (next[id]) { setOpen({ ...open, [id]: next[id] }); delete next[id]; change(next, 'Unpinned. It folds when you leave this screen.', id); }
    else { next[id] = (open[id] || 1) as Depth; change(next, 'Pinned. It will be open here next time.', id); }
  };
  const undo = () => { if (said) setPins(said.undo); setSaid(null); };
  const live: App = { ...app, go, jump: (a) => { setOpen({}); setSaid(null); setAsked(false); app.jump(a); } };
  const depthOf = (id: PieceId): Depth => (open[id] ?? pins[id] ?? 0) as Depth;
  const numbers = (screen: Screen) => <Box row wrap just="space-between" align="flex-start" style={{ rowGap: gutter }}>{FACE[screen].map((id, i) => (
    <Box key={`${id}-${app.account}`} gap={6} w={i === 0 || depthOf(id) > 0 || app.piecesFor(screen).find((p) => p.id === id)!.empty ? '100%' : '47%'}>
      <Pull id={id} app={app} lead={i === 0} depth={depthOf(id)} pinned={!!pins[id]} hint={!used && i === 0} onDepth={(d) => { setUsed(true); setOpen({ ...open, [id]: d }); if (pins[id] && d) setPins({ ...pins, [id]: d }); }} onPin={() => pin(id)} />
      {said?.at === id ? <Changed text={said.text} onUndo={undo} /> : null}
    </Box>
  ))}</Box>;
  const pinsBtn = <Box onPress={() => setTray(true)} id="pins" label={`${count} pinned open`} row gap={7} align="center" px={14} minH={44} r={22} bg="quiet"><Glyph n="bookmark" s={18} /><T w={6} s={16} cap={1.4}>{`${count}`}</T></Box>;
  const top = app.account === 'back' && !asked && count > 0 ? (
    <Box id="ask-back" bg="wash" r={22} p={16} gap={10}>
      <T w={6} s={18}>{`Welcome back. ${count === 1 ? 'One number is' : `${count} numbers are`} still pinned open from November.`}</T>
      <Box row wrap gap={8}><Btn small onPress={() => setAsked(true)} id="keep-pins">Keep them</Btn><Btn small kind="line" onPress={() => { setAsked(true); setOpen({}); change({}, 'All folded. Nothing you logged is deleted.', 'top'); }} id="fold-pins">Fold them all</Btn></Box>
    </Box>
  ) : said?.at === 'top' ? <Changed text={said.text} onUndo={undo} /> : null;
  const pinned = (Object.keys(pins) as PieceId[]);

  return (
    <Phone app={live} tabs={app.tab !== 'workout' || app.workout.status !== 'on'} over={tray ? (
      <Tray onClose={() => setTray(false)} id="pins-tray"><Box px={22} gap={12}>
        <T s={22} w={7} head>{count ? 'Pinned open' : 'Nothing is pinned'}</T>
        {count ? SCREENS.map((s) => { const ids = pinned.filter((x) => screenOf(x) === s); return ids.length ? <Box key={s}><T c="soft" s={16}>{SCREEN_NAME[s]}</T>{ids.map((x) => <Box key={x} row align="center" just="space-between" gap={10}><T s={18} w={6} flex={1}>{nameOf(x)}</T><Link onPress={() => { const next = { ...pins }; delete next[x]; change(next, `${nameOf(x)} is unpinned.`, 'top'); }} id={`unpin-${x}`}>Unpin</Link></Box>)}</Box> : null; }) : <T>Open a number and choose Pin it open. It will be waiting there next time.</T>}
        <T s={16} c="soft">Folding a number only hides the detail. Nothing you logged is deleted.</T>
        <Box row gap={10}>{count ? <Btn small kind="line" onPress={() => { setOpen({}); change({}, 'All folded, as Form comes.', 'top'); setTray(false); }} id="unpin-all">Fold everything</Btn> : null}<Btn small onPress={() => setTray(false)} id="pins-done">Done</Btn></Box>
      </Box></Tray>) : null}>
      {app.tab === 'today' ? (
        <Page id="today" gap={16} foot={<StartBtn app={app} />}>
          <Heading title={WORKOUT.name} sub={`${factsOf(app.account).weekday}, about ${WORKOUT.minutes} minutes`} right={pinsBtn} s={36} />{top}
          {numbers('today')}<Care account={app.account} />
        </Page>
      ) : app.tab === 'workout' ? <SetScreen app={live} corner={pinsBtn}>{said?.at === 'top' ? top : null}{numbers('set')}</SetScreen> : (
        <Page id="progress" gap={20}><Heading title="Your last eight weeks" right={pinsBtn} s={32} />{said?.at === 'top' ? top : null}{numbers('progress')}</Page>
      )}
    </Phone>
  );
}
