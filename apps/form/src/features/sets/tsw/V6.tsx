// 6. Refined: a page to come back to. Three quiet things at home, no weights: standing up from a chair, a push-up at a height
// that suits, a side lean on each side. They fill one written page. Weeks later the same sentences are filled in again and
// the page turns between then and now. It picks how each movement starts, never how much to lift.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Body } from './Body';
import { CHAIR_SECONDS, chairInterval, compare, compareChair, DECEMBER, FEBRUARY, held, PUSH_CAP, SIDE_CAP, sideDose, type Height, type Page } from './data';
import { Arrive, Bar, Btn, Chip, ks, Nudge, Screen, T, Tabs, useKit, useScreen, useWide, Wrong, type VersionProps } from './kit';

type S = 'empty' | 'before' | 'chair' | 'push' | 'left' | 'right' | 'page' | 'then' | 'two';
const BLANK: Page = { date: '29 December', chair: null, hands: false, push: null, height: 'counter', left: null, right: null, side: 'wall' };
const PARTS = ['chair', 'push', 'left', 'right'] as const;
const times = (n: number, one: string, many: string): string => (n === 1 ? one : `${n} ${many}`);
const WHERE: Record<Height, string> = { wall: 'the wall', counter: 'the kitchen counter', floor: 'the floor' };

export function V6({ at, seen }: VersionProps) {
  const [screen, go] = useScreen<S>(at === 'chair' || at === 'unwell' ? 'chair' : at === 'push' ? 'push' : at === 'hold' ? 'left' : at === 'result' ? 'page' : at === 'later' ? 'then' : at === 'compare' ? 'two' : 'empty', seen);
  const [first, setFirst] = useState<Page>(at === 'result' || at === 'later' || at === 'compare' ? DECEMBER : BLANK), [second, setSecond] = useState<Page | null>(at === 'compare' ? FEBRUARY : null), [old, setOld] = useState<Page | null>(null), [again, setAgain] = useState(at === 'compare'), [wrong, setWrong] = useState(at === 'unwell'), [now, setNow] = useState(true), [seated, setSeated] = useState(false), [helper, setHelper] = useState(false);
  const page = again ? second ?? { ...BLANK, date: '9 February', height: first.height } : first, put = (p: Partial<Page>): Page => { const n = { ...page, ...p }; if (again) setSecond(n); else setFirst(n); return n; };
  const some = PARTS.some((x) => first[x] !== null), full = PARTS.every((x) => first[x] !== null), home: S = again ? 'then' : 'empty', end: S = again ? 'two' : 'page';
  /** On to the next part that isn't on the page yet, so coming back never repeats one that is. */
  const onward = (after: number, p: Page) => go(PARTS.find((x, n) => n > after && p[x] === null) ?? end);
  const top = <Bar icon="x" label="Leave, the page is kept" onBack={() => go(home)} onWrong={() => setWrong(true)} />, over = <Wrong open={wrong} onClose={() => setWrong(false)} onStop={() => { setWrong(false); go(end); }} />;

  if (screen === 'empty' || screen === 'then') {
    const then = screen === 'then';
    return (
      <Screen on={screen} tabs={<Tabs on="progress" />} foot={<><Btn id="tsw-go" label={then ? 'Write today’s page' : full ? 'Read the page' : some ? 'Finish the page' : 'Write the first page'} onPress={() => { if (then) { setAgain(true); setSecond(null); } go(!then && full ? 'page' : 'before'); }} />{then ? <Btn kind="plain" label="Leave it for now" onPress={() => { setAgain(false); go('page'); }} /> : <Btn kind="plain" id="tsw-skip" label="Skip, start with the easy versions" onPress={() => go('page')} />}</>}>
        <T tone="soft" style={s.date}>{then ? 'Tuesday 9 February' : 'Progress'}</T>
        <T kind="title" size={38} header>{then ? 'Six weeks since this page' : full ? 'Your first page is written' : some ? 'Your page is half written' : 'There’s nothing to compare yet'}</T>
        <T style={ks.gap}>{then ? 'The same three things, in the same room, about ten minutes. Do it when you like. Sooner than this, a change is mostly chance.' : 'Three quiet things at home, no weights. They fill one page about where you are today, and it’s only ever read next to your own next one.'}</T>
        <Prose page={first} quiet />
      </Screen>
    );
  }

  if (screen === 'before') return (
    <Screen top={<Bar onBack={() => go(home)} />} foot={<Btn id="tsw-next" label="I’m ready" onPress={() => onward(-1, page)} />}>
      <T kind="title" size={36} header style={s.title}>Set the room first</T>
      <T style={ks.gap}>Put a sturdy chair with its back against the wall. Stay close to a counter you can hold on to. Flat shoes or bare feet.</T>
      <T style={ks.gap}>Each part ends before it gets hard. Stop while you still have three or four good ones left.</T>
      <View style={ks.gapBig}><T kind="strong">Today</T><View style={ks.wrap}><Chip radio={false} id="tsw-seated" label="I’ll stay seated" on={seated} onPress={() => setSeated(!seated)} /><Chip radio={false} id="tsw-helper" label="Someone’s here to count" on={helper} onPress={() => setHelper(!helper)} /></View></View>
      {seated ? <T tone="soft" style={ks.gap}>Then it’s one thing, slow arm curls with a light weight. Legs and sides stay “not known yet”.</T> : helper ? <T tone="soft" style={ks.gap}>Hand them the phone. The whole screen counts when they tap it.</T> : null}
    </Screen>
  );

  if (screen === 'chair') return <Chair seated={seated} helper={helper} paused={wrong} top={top} over={over} onDone={(n, hands, stopped) => { const p = put({ chair: n, hands, seated, stopped }); if (seated) go(end); else onward(0, p); }} />;
  if (screen === 'push') return <Push top={top} over={over} height={page.height} onDone={(n, height) => onward(1, put({ push: n, height }))} />;
  if (screen === 'left' || screen === 'right') return <Hold key={screen} side={screen} paused={wrong} top={top} over={over} onDone={(n) => onward(screen === 'left' ? 2 : 3, put(screen === 'left' ? { left: n } : { right: n }))} />;

  if (screen === 'page') {
    const dose = sideDose(first.left, first.right);
    return (
      <Screen tabs={<Tabs on="progress" />} foot={<Btn id="tsw-save" label="Keep this page" onPress={() => go('then')} />}>
        <T kind="title" size={36} header style={s.date}>{first.date}</T>
        <Prose page={first} />
        <T kind="strong" style={ks.gapBig}>What it changes</T>
        <T style={s.sub}>{first.chair === null || first.seated ? 'Your legs aren’t known yet, so leg work starts with a chair and your hands.' : first.hands ? 'Leg work starts with a chair and your hands.' : 'Leg work starts with a chair, no hands.'} {first.push === null ? 'Push-ups start at the wall.' : `Push-ups stay at ${WHERE[first.height]}.`} {dose === null ? 'Side holds start short and easy.' : `Side holds are ${dose} seconds, the same on both sides.${dose === 5 ? ' Five seconds is the shortest starting hold.' : ''}`}</T>
        <T tone="soft" style={ks.gap}>It says nothing about how much to lift. Your first workouts find that, starting with the lightest weight in reach.</T>
        {old ? <Btn kind="plain" left id="tsw-older" label={`Older page, ${old.date}`} onPress={() => { setSecond({ ...first }); setFirst(old); setOld(null); setAgain(true); go('two'); }} style={s.flat} /> : null}
      </Screen>
    );
  }

  const shorter = (p: Page) => (p.left === null || p.right === null ? null : Math.min(p.left, p.right));
  const kinds = { chair: compareChair(first, page), push: first.height === page.height ? compare('count', first.push, page.push, PUSH_CAP) : ('unknown' as const), side: compare('hold', shorter(first), shorter(page), SIDE_CAP) };
  const words = { more: 'more than in December', same: 'about the same', less: 'less than in December, and one day can differ', unknown: 'nothing to compare yet' };
  const both = first.chair !== null && page.chair !== null, chair = first.stopped || page.stopped ? 'stopped early, so we don’t compare it' : !both || (first.hands === page.hands && !first.seated === !page.seated) ? words[kinds.chair]
    : !first.seated && !page.seated && first.hands && page.chair! >= first.chair! ? 'you didn’t need your hands this time' : 'done a different way this time, so we don’t compare it';
  return (
    <Screen tabs={<Tabs on="progress" />} on="two" foot={<Btn id="tsw-fresh" kind="soft" label="Compare from today instead" hint="December stays, one tap away" onPress={() => { setOld(first); setFirst({ ...page, date: '9 February' }); setSecond(null); setAgain(false); go('page'); }} />}>
      <View style={s.turn}>{([['December', false], ['Today', true]] as const).map(([label, k]) => <Pressable key={label} testID={`tsw-${label.toLowerCase()}`} accessibilityRole="tab" accessibilityState={{ selected: now === k }} accessibilityLabel={label} onPress={() => setNow(k)} style={s.turnBtn}><T kind="title" size={34} style={now === k ? undefined : s.away} lines={1}>{label}</T></Pressable>)}</View>
      <Arrive on={String(now)} from={0}><Prose page={now ? page : first} against={now ? first : page} /></Arrive>
      <T kind="strong" style={ks.gapBig}>Read side by side</T>
      <T style={s.sub}>{page.seated ? 'Arm curls' : 'Chair'}: {chair}. Push-ups: {words[kinds.push]}. Side holds: {words[kinds.side]}.</T>
      <T tone="soft" style={ks.gap}>Counted at home, fewer than about five more can be chance, so we don’t call that stronger.</T>
    </Screen>
  );
}

/** The page itself. Words that differ from the other page are underlined in the one deep colour. */
function Prose({ page, against, quiet }: { page: Page; against?: Page; quiet?: boolean }) {
  const { skin } = useKit(), { short } = useWide(), size = quiet ? 21 : short ? 24 : 26, tone = quiet ? skin.soft : skin.ink;
  const say = (text: string, k: keyof Page) => { const on = !!against && against[k] !== page[k]; return <T kind="title" size={size} lead={1.4} tone={on ? skin.accent : tone} style={on ? s.mark : undefined}>{text}</T>; };
  return (
    <View style={quiet ? ks.gapBig : ks.gap}>
      {page.chair === null ? <T kind="title" size={size} lead={1.4} tone={skin.soft}>Standing up from a chair: {say('not known yet', 'chair')}.</T> : <T kind="title" size={size} lead={1.4} tone={tone}>{page.seated ? 'Sitting down, I did ' : 'I stood up from the chair '}{say(page.seated ? times(page.chair, 'one slow arm curl', 'slow arm curls') : times(page.chair, 'once', 'times'), 'chair')} {chairInterval(page.stopped)}{page.seated ? null : <>, {say(page.hands ? 'using my hands' : 'without my hands', 'hands')}</>}.</T>}
      {page.push === null ? <T kind="title" size={size} lead={1.4} tone={skin.soft} style={s.para}>Push-ups: {say('not known yet', 'push')}.</T> : <T kind="title" size={size} lead={1.4} tone={tone} style={s.para}>At {WHERE[page.height]} I did {say(page.push >= PUSH_CAP ? `at least ${PUSH_CAP} push-ups` : times(page.push, 'one push-up', 'push-ups'), 'push')}.</T>}
      {page.left === null && page.right === null ? <T kind="title" size={size} lead={1.4} tone={skin.soft} style={s.para}>Side holds: {say('not known yet', 'left')}.</T> : <T kind="title" size={size} lead={1.4} tone={tone} style={s.para}>On my left side I held {say(held(page.left), 'left')}, on my right {say(held(page.right), 'right')}.</T>}
    </View>
  );
}

/** Seconds that pass while something is running, up to a cap. */
function useClock(running: boolean, max: number, onEnd: () => void): number {
  const [t, setT] = useState(0), end = useRef(onEnd); end.current = onEnd;
  useEffect(() => {
    if (!running) return undefined;
    const from = Date.now(), k = setInterval(() => { const s = Math.min(max, (Date.now() - from) / 1000); setT(s); if (s >= max) { clearInterval(k); end.current(); } }, 200);
    return () => clearInterval(k);
  }, [running, max]);
  return t;
}
/** One quiet tone rising up the screen as the time passes. */
function Rising({ share }: { share: number }) {
  const { skin } = useKit();
  return <View pointerEvents="none" style={[s.rise, { backgroundColor: skin.wash2, height: `${Math.round(share * 1000) / 10}%` }]} />;
}

function Chair({ seated, helper, paused, top, over, onDone }: { seated: boolean; helper: boolean; paused: boolean; top: ReactNode; over: ReactNode; onDone: (n: number | null, hands: boolean, stopped?: boolean) => void }) {
  const { skin } = useKit(), { short, h } = useWide(), [stage, setStage] = useState<'look' | 'go' | 'count'>('look'), [n, setN] = useState(0), [hands, setHands] = useState(false), t = useClock(stage === 'go', CHAIR_SECONDS, () => setStage('count'));
  useEffect(() => { if (paused) setStage('look'); }, [paused]);
  if (stage === 'go') return (
    <View style={[ks.fill, { backgroundColor: skin.paper }]}><Rising share={t / CHAIR_SECONDS} />
      <View style={s.goTop}>{top}</View>
      <Pressable testID="tsw-tap" accessibilityRole="button" accessibilityLabel={helper ? `${n} counted. Tap for each one` : 'Half a minute is running'} disabled={!helper} onPress={() => setN(n + 1)} style={s.whole}>
        <T kind="title" size={128} center>{helper ? n : Math.ceil(CHAIR_SECONDS - t)}</T><T size={22} center>{helper ? 'Tap anywhere for each one' : seated ? 'Slow curls, at your own pace' : 'Stand up and sit down, at your own pace'}</T>
      </Pressable>
      <View style={s.goFoot}><Btn kind="white" id="tsw-done" label="That’s enough" onPress={() => setStage('count')} /></View>{over}
    </View>
  );
  if (stage === 'count') return (
    <Screen top={top} over={over} foot={<><Btn id="tsw-next" label="Write it down" disabled={!n} onPress={() => onDone(n, hands, t < CHAIR_SECONDS)} /><Btn kind="plain" label="I lost count" onPress={() => onDone(null, hands)} /></>}>
      <T kind="title" size={36} header style={s.title}>How many was that?</T>
      <View style={s.count}><T kind="title" size={120} tab>{n}</T><Nudge name="Count" onLess={() => setN(Math.max(0, n - 1))} onMore={() => setN(n + 1)} size={64} /></View>
      {seated ? null : <View style={ks.wrap}><Chip id="tsw-nohands" label="Without my hands" on={!hands} onPress={() => setHands(false)} /><Chip id="tsw-hands" label="Using my hands" on={hands} onPress={() => setHands(true)} /></View>}
    </Screen>
  );
  return (
    <Screen top={top} over={over} foot={<><Btn id="tsw-start" label="Start half a minute" onPress={() => { setN(0); setStage('go'); }} /><Btn kind="plain" label="Leave this one out" onPress={() => onDone(null, false)} /></>}>
      {seated ? null : <Body motion="chair" rep={5} back={skin.paper} style={{ height: Math.round(h * (short ? 0.34 : 0.46)), marginHorizontal: -24 }} />}
      <T kind="title" size={34} header>{seated ? 'Slow arm curls' : 'Standing up from a chair'}</T>
      <T style={s.sub}>{seated ? 'A light weight, one arm. Half a minute.' : 'All the way up, all the way down. Hands on the chair are fine.'}</T>
    </Screen>
  );
}
function Push({ height, top, over, onDone }: { height: Height; top: ReactNode; over: ReactNode; onDone: (n: number | null, height: Height) => void }) {
  const [n, setN] = useState(0), [at, setAt] = useState<Height>(height);
  return (
    <Screen top={top} over={over} foot={<><Btn id="tsw-next" label="Write it down" disabled={!n} onPress={() => onDone(n, at)} /><Btn kind="plain" label="Leave this one out" onPress={() => onDone(null, at)} /></>}>
      <T kind="title" size={36} header style={s.title}>Push-ups, at a height that suits</T>
      <T style={s.sub}>The higher your hands, the easier it is. Up to {PUSH_CAP}, stopping with a few good ones left.</T>
      <View style={[ks.wrap, s.heights]}>{(['wall', 'counter', 'floor'] as const).map((x) => <Chip key={x} id={`tsw-${x}`} label={x[0].toUpperCase() + x.slice(1)} on={at === x} onPress={() => setAt(x)} />)}</View>
      <View style={s.count}><T kind="title" size={120} tab>{n}</T><Nudge name="Count" onLess={() => setN(Math.max(0, n - 1))} onMore={() => setN(Math.min(PUSH_CAP, n + 1))} size={64} /></View>
      <T tone="soft">{n >= PUSH_CAP ? `That’s where we stop. We’ll write “at least ${PUSH_CAP}”.` : 'Put the phone down for them, then count here.'}</T>
    </Screen>
  );
}
function Hold({ side, paused, top, over, onDone }: { side: 'left' | 'right'; paused: boolean; top: ReactNode; over: ReactNode; onDone: (n: number | null) => void }) {
  const { skin } = useKit(), [on, setOn] = useState(false), [ended, setEnded] = useState<number | null>(null), t = useClock(on && ended === null, SIDE_CAP, () => setEnded(SIDE_CAP)), shown = ended ?? (on ? t : 0);
  useEffect(() => { if (paused) { setOn(false); setEnded(null); } }, [paused]);
  return (
    <View style={[ks.fill, { backgroundColor: skin.paper }]}><Rising share={shown / SIDE_CAP} />
      <View style={s.goTop}>{top}</View>
      <View style={s.whole}>
        <T kind="title" size={36} center header>{side === 'left' ? 'Lean on your left side' : 'Now your right side'}</T>
        <T center style={s.sub}>{on ? 'Body in one line. Keep breathing.' : 'Forearm on the wall, feet a step away, body in one line. On the floor from your knees is fine too.'}</T>
        <T kind="title" size={128} center tab style={ks.gap}>{Math.floor(shown)}</T>
        <T center>{ended === SIDE_CAP ? `At least ${SIDE_CAP} seconds. That’s where we stop.` : on ? 'seconds' : `Up to ${SIDE_CAP} seconds`}</T>
      </View>
      <View style={s.goFoot}>{ended !== null ? <Btn id="tsw-next" label={side === 'left' ? 'Turn round' : 'See the page'} onPress={() => onDone(ended)} /> : on ? <Btn kind="white" id="tsw-done" label="That’s enough" onPress={() => setEnded(Math.floor(t))} /> : <><Btn id="tsw-start" label="Start" onPress={() => setOn(true)} /><Btn kind="plain" label="Leave this side out" onPress={() => onDone(null)} /></>}</View>{over}
    </View>
  );
}
const s = StyleSheet.create({
  date: { marginTop: 14, marginBottom: 8 }, title: { marginTop: 16 }, sub: { marginTop: 8 }, para: { marginTop: 14 }, mark: { textDecorationLine: 'underline' }, away: { opacity: 0.45 }, flat: { paddingHorizontal: 0, marginTop: 8 }, turn: { flexDirection: 'row', gap: 20, marginTop: 10 }, turnBtn: { minHeight: 48, justifyContent: 'center' },
  rise: { position: 'absolute', left: 0, right: 0, bottom: 0 }, goTop: { paddingTop: 12, paddingHorizontal: 16 }, whole: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 }, goFoot: { paddingHorizontal: 24, paddingBottom: 24, gap: 4 }, count: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 18 }, heights: { marginTop: 18 },
});
