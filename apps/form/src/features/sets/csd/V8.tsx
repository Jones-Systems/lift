// 8. Clinical: one smooth scale for everything. A single ruler runs from the next set to every number Form has. Slide it and
// the screen fills one piece at a time, most useful first, with the type making room. Nothing is kept until you say so.
// (Pattern: a map that shows more names as you move closer.)
import { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { Box, Btn, Care, Changed, Glyph, IconBtn, Link, noPan, Page, Phone, SetScreen, StartBtn, T, useApp, useUI, Weeks, type App } from './kit';
import { Credit, Person, PlanList, wideOnes } from './parts';
import { atScale, factsOf, names, SCALE, SCREEN_NAME, SCREENS, screenOf, WORKOUT, type Piece, type StateName } from './model';

const MOST = SCALE.length, COMES_AT = 6;

function Ruler({ value, kept, onSlide, onEnd }: { value: number; kept: number; onSlide: (v: number) => void; onEnd: (v: number) => void }) {
  const { look } = useUI(), width = useRef(1), start = useRef(0), latest = useRef({ onSlide, onEnd }); latest.current = { onSlide, onEnd };
  const [w, setW] = useState(1), clamp = (v: number) => Math.max(0, Math.min(MOST, v));
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { start.current = clamp((e.nativeEvent.locationX / width.current) * MOST); latest.current.onSlide(start.current); },
    onPanResponderMove: (_, g) => latest.current.onSlide(clamp(start.current + (g.dx / width.current) * MOST)),
    onPanResponderRelease: (_, g) => latest.current.onEnd(clamp(start.current + (g.dx / width.current) * MOST)),
  }), []);
  const x = (v: number) => (v / MOST) * w;
  return (
    <View {...pan.panHandlers} testID="ruler" accessible accessibilityRole="adjustable" accessibilityLabel="How much Form shows" accessibilityValue={{ min: 0, max: MOST, now: Math.round(value), text: `${Math.round(value)} of ${MOST}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onEnd(clamp(Math.round(value) + (e.nativeEvent.actionName === 'increment' ? 1 : -1)))}
      onLayout={(e) => { width.current = e.nativeEvent.layout.width; setW(e.nativeEvent.layout.width); }} style={[{ flex: 1, height: look.button * 2.4, justifyContent: 'center' }, noPan]}>
      <View style={{ pointerEvents: 'none', height: '100%', justifyContent: 'center' }}>
        <Box h={5} r={3} bg="mark" /><Box abs left={0} w={x(value)} h={5} r={3} bg="accent" />
        <Box abs left={x(kept) - 1.5} w={3} h={18} r={2} bg="ink" />
        <Box abs left={x(value) - 14} w={28} h={28} r={14} bg="panel" up="soft" align="center" just="center"><Box w={12} h={12} r={6} bg="accent" /></Box>
      </View>
    </View>
  );
}

/** Every piece this screen has at this point of the scale. The type shrinks smoothly as pieces arrive. */
function Fill({ app, value, latestId }: { app: App; value: number; latestId: string | null }) {
  const { short } = useUI(), screen = app.screen, ids = atScale(value)[screen], all = app.piecesFor(screen), spots = SCALE.map((id, i) => ({ id, i })).filter((x) => screenOf(x.id) === screen);
  const before = spots.filter((x) => x.i < value).length, room = Math.max(0, Math.min(1, (before - 1) / (spots.length - 1))), big = (screen === 'set' ? 40 : short ? 50 : 62) - room * (screen === 'set' ? 18 : 36), h = 116 - room * 48;
  const cell = (p: Piece, wide: boolean) => (
    <Box key={`${p.id}-${app.account}`} w={wide ? '100%' : '47%'} gap={3} id={`piece-${p.id}`}>
      <Box row gap={6} align="center">{p.id === latestId ? <Box w={8} h={8} r={4} bg="accent" /> : null}<T s={16} w={6} c={p.id === latestId ? 'accent' : 'soft'}>{p.name}</T></Box>
      {p.empty ? <T s={16}>{p.say}</T> : p.id === 'plan' ? <PlanList account={app.account} s={19 - room * 2} gap={12 - room * 6} /> : <><T s={wide ? big : Math.min(30, big)} w={7} lh={1.06}>{p.value}</T><T s={16} c="soft" lh={1.3}>{p.span}</T></>}
      {p.series && wide ? <Weeks key={app.workout.move} piece={p} account={app.account} h={h} /> : null}
    </Box>
  );
  const wide = wideOnes(ids, (id) => id === 'plan' || !!all.find((x) => x.id === id)!.series);
  return <Box row wrap just="space-between" style={{ rowGap: 22 - room * 6 }}>{ids.map((id) => { const p = all.find((x) => x.id === id)!; return cell(p, wide.includes(id)); })}</Box>;
}

export default function V8({ state }: { state: StateName }) {
  const app = useApp(state), first = state === 'start' || state === 'new', [kept, setKept] = useState(state === 'back' ? 15 : COMES_AT), [value, setValue] = useState(state === 'back' ? 15 : first ? 3 : COMES_AT);
  const [open, setOpen] = useState(first), [was, setWas] = useState<{ v: number; text: string } | null>(null), [asked, setAsked] = useState(false), { short } = useUI();
  const step = Math.round(value), trying = step !== kept, up = step > kept, diff = up ? SCALE.slice(kept, step) : SCALE.slice(step, kept), here = diff.filter((id) => screenOf(id) === app.screen);
  const elsewhere = SCREENS.filter((s) => s !== app.screen).map((s) => ({ s, n: diff.filter((id) => screenOf(id) === s).length })).filter((x) => x.n);
  const to = (v: number) => { setWas(null); setValue(Math.max(0, Math.min(MOST, Math.round(v)))); };
  const keep = () => { setWas({ v: kept, text: `Kept at ${step} of ${MOST} on every screen.` }); setKept(step); setOpen(false); };
  const go = (t: App['tab']) => { setWas(null); app.go(t); };
  const line = trying ? `${up ? 'Adds' : 'Folds away'} ${here.length ? `${here.length > 3 ? `${here.length} things here` : names(here)}` : 'nothing on this screen'}${elsewhere.length ? `, and ${elsewhere.map((x) => `${x.n} ${x.s === 'set' ? 'during a set' : `on ${SCREEN_NAME[x.s]}`}`).join(' and ')}` : ''}.${up ? '' : ' Nothing is deleted.'}` : step < MOST ? `Next along: ${names([SCALE[step]])}, ${screenOf(SCALE[step]) === 'set' ? 'during a set' : `on ${SCREEN_NAME[screenOf(SCALE[step])]}`}.` : 'Everything Form has is showing.';
  const ruler = (
    <Box id="scale" bg="panel" up="soft" r={26} px={14} pt={4} pb={10} gap={2}>
      <Box row align="center" gap={8}><IconBtn n="minus" onPress={() => to(step - 1)} id="scale-less" label="Show one thing less" size={44} /><Ruler value={value} kept={kept} onSlide={(v) => { setWas(null); setValue(v); }} onEnd={to} /><IconBtn n="plus" onPress={() => to(step + 1)} id="scale-more" label="Show one thing more" size={44} /></Box>
      <Box px={6} minH={46} just="center" live><T s={16} lh={1.32}>{line}</T></Box>
      {trying ? <Box row gap={8} pt={4}><Btn small kind="quiet" flex={1} onPress={() => { setValue(kept); if (!first) setOpen(false); }} id="scale-back">{`Back to ${kept}`}</Btn><Btn small flex={1} onPress={keep} id="scale-keep">{`Keep ${step}`}</Btn></Box>
        : <Box row just="space-between" px={6}>{kept !== COMES_AT ? <Link onPress={() => to(COMES_AT)} id="scale-usual" c="soft">{`As Form comes: ${COMES_AT}`}</Link> : <Box />}<Link onPress={() => setOpen(false)} id="scale-close" c="soft">Close</Link></Box>}
    </Box>
  );
  const pill = <Box onPress={() => setOpen(!open)} id="scale-open" label={`Showing ${step} of ${MOST}. Change how much shows`} expanded={open} row gap={8} align="center" px={14} minH={44} r={16} bg="quiet"><Glyph n="settings-2" s={18} /><T s={16} w={6} cap={1.3}>{`${step} of ${MOST}`}</T></Box>;
  // The person stands in for words at the short end of the scale and makes room as numbers arrive.
  const figure = short ? 0 : 180 * Math.max(0, Math.min(1, 4.4 - value));
  const latestId = trying && up ? here[here.length - 1] ?? null : null, changed = was ? <Changed text={was.text} onUndo={() => { setKept(was.v); setValue(was.v); setWas(null); }} /> : null;
  const back = app.account === 'back' && !asked && kept > COMES_AT ? <Box id="ask-back" bg="wash" r={22} p={16} gap={10}><T s={18} w={6}>{`Welcome back. The scale is still at ${kept} from November, and five weeks are empty. Start lower?`}</T><Box row wrap gap={8}><Btn small onPress={() => { setAsked(true); setWas({ v: kept, text: `Now at ${COMES_AT} of ${MOST}. Slide it any time.` }); setKept(COMES_AT); setValue(COMES_AT); }} id="lower">{`Yes, ${COMES_AT}`}</Btn><Btn small kind="line" onPress={() => setAsked(true)} id="stay">{`Stay at ${kept}`}</Btn></Box></Box> : null;
  return (
    <Phone app={{ ...app, go }} tabs={app.tab !== 'workout' || app.workout.status !== 'on'}>
      {app.tab === 'today' ? <Page id="today" gap={16} foot={<Box gap={10}>{open ? ruler : null}{open && trying ? null : <StartBtn app={app} />}</Box>}>
        <Box row align="flex-start" just="space-between" gap={8}><Box flex={1}><T f="title" s={34 - Math.min(8, value / 2)} head>{WORKOUT.name}</T><T s={16} c="soft">{`${factsOf(app.account).weekday}, about ${WORKOUT.minutes} min`}</T></Box>{pill}</Box>
        {first && open && !trying && !was ? <T s={18}>Slide to see more or less. It works on every screen.</T> : null}{back}{changed}<Fill app={app} value={value} latestId={latestId} />{figure > 40 ? <Box align="center"><Person move={app.move} h={figure} w={280} /></Box> : null}<Care account={app.account} />{figure > 40 ? <Credit /> : null}</Page>
        : app.tab === 'workout' ? <SetScreen app={app} corner={pill} under={open ? ruler : changed}><Fill app={app} value={value} latestId={latestId} /></SetScreen>
          : <Page id="progress" gap={16} foot={open ? ruler : undefined}><Box row align="center" just="space-between"><T f="title" s={30} head>Progress</T>{pill}</Box>{changed}<Fill app={app} value={value} latestId={latestId} />{value < 2.5 ? <T c="soft">Slide further along for numbers here.</T> : null}</Page>}
    </Phone>
  );
}
