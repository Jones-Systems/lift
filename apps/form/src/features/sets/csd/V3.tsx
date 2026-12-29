// 3. Standard: your workout shown three ways. You tap the one you would use, and the whole app follows. The same three stay
// one tap away on every screen, with the live screen changing behind them. (Pattern: the filter strip in a photo app.)
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Box, Btn, Care, Changed, Glyph, Page, Phone, SetScreen, StartBtn, T, Tray, useApp, useUI, Weeks, type App, type Tab } from './kit';
import { Credit, Fact, Heading, Person, PlanList } from './parts';
import { difference, factsOf, movesOf, names, SCREEN_NAME, SCREENS, WAYS, WORKOUT, type Screen, type StateName, type WayId } from './model';
import { phone } from './tokens';

const shownOf = (way: WayId) => WAYS.find((w) => w.id === way)!.shown;

/** What each way looks like on each screen. The three share type, colour and place; they differ in what is said. */
function TodayBody({ app, way, right }: { app: App; way: WayId; right?: ReactNode }) {
  const all = app.piecesFor('today'), get = (id: string) => all.find((p) => p.id === id)!, first = movesOf(app.account)[0];
  if (way === 'next') return (
    <Box gap={12}><Box row align="center" just="space-between" minH={44} gap={8}><T s={18} c="soft" flex={1}>{`${factsOf(app.account).weekday}, about ${WORKOUT.minutes} minutes`}</T>{right}</Box><T f="title" s={46} head>{`${first.name} first`}</T>
      <T s={22}>{`Three sets of ${first.reps} with ${first.kg} kg. Form tells you what comes next.`}</T><Box align="center"><Person move={first} h={250} w={300} /></Box></Box>
  );
  return (
    <Box gap={way === 'whole' ? 16 : 22}>
      <Heading title={WORKOUT.name} sub={`${factsOf(app.account).weekday}, about ${WORKOUT.minutes} minutes`} s={way === 'whole' ? 30 : 38} right={right} />
      <PlanList account={app.account} s={way === 'whole' ? 17 : 19} gap={6} pics={way === 'plan'} />
      {way === 'plan' ? <T s={19}>{get('feel').say}</T> : (
        <Box gap={16}>
          <Box row gap={18}><Box flex={1}><Fact piece={get('feel')} s={26} /></Box><Box flex={1}><Fact piece={get('week')} s={26} /></Box></Box>
          <Box row gap={18}><Box flex={1}><Fact piece={get('lastday')} s={26} /></Box><Box flex={1}><Fact piece={get('why')} s={26} /></Box></Box>
          <T>{get('time').say}</T>
        </Box>
      )}
    </Box>
  );
}
function SetBody({ app, way }: { app: App; way: WayId }) {
  const all = app.piecesFor('set'), get = (id: string) => all.find((p) => p.id === id)!;
  if (way === 'next') return null;
  if (way === 'plan') return <Box gap={8}><T s={18}>{get('last').say}</T><T s={18}>{get('effort').say}</T></Box>;
  return (
    <Box gap={16}>
      <Box row gap={16}><Box flex={1.2}><Fact piece={get('last')} s={24} /></Box><Box flex={1}><Fact piece={get('effort')} s={24} /></Box></Box>
      <Box row gap={16}><Box flex={1.2}><Fact piece={get('plates')} s={24} /></Box><Box flex={1}><Fact piece={get('rest')} s={24} /></Box></Box>
      <Box gap={8}><Fact piece={get('trend')} s={24} />{get('trend').series ? <Weeks piece={get('trend')} account={app.account} h={84} /> : null}</Box>
      <T>{get('pace').say}</T><T>{get('total').say}</T>
    </Box>
  );
}
function ProgressBody({ app, way, right }: { app: App; way: WayId; right?: ReactNode }) {
  const all = app.piecesFor('progress'), get = (id: string) => all.find((p) => p.id === id)!, fresh = !!get('workouts').empty;
  if (way === 'next') return <Box gap={14}><Box row just="space-between" align="center" minH={44}><T s={18} c="soft">Progress</T>{right}</Box><T f="title" s={fresh ? 36 : 40} head>{get('workouts').say}</T>{fresh ? null : <><T s={22}>{get('lift').say}</T><T c="soft">{get('workouts').more}</T></>}</Box>;
  if (way === 'plan') return <Box gap={20}><Heading title="Your last eight weeks" s={32} right={right} /><Fact piece={get('workouts')} s={52} span={18} />{fresh ? null : <Weeks piece={get('workouts')} account={app.account} h={120} />}<T s={19}>{get('lift').say}</T></Box>;
  return (
    <Box gap={18}><Heading title="Your last eight weeks" s={28} right={right} />
      <Box gap={4}><Fact piece={get('workouts')} s={26} />{fresh ? null : <Weeks piece={get('workouts')} account={app.account} h={78} />}</Box>
      <Box gap={4}><Fact piece={get('lift')} s={26} />{fresh ? null : <Weeks piece={get('lift')} account={app.account} h={78} />}</Box>
      <Box row gap={16}><Box flex={1}><Fact piece={get('sets')} s={24} /></Box><Box flex={1}><Fact piece={get('hours')} s={24} /></Box></Box>
      <Box gap={4}><Fact piece={get('hard')} s={24} /><T s={16} c="soft">{fresh ? '' : get('hard').more}</T></Box><T>{get('days').say}</T></Box>
  );
}

/** A small picture of the real screen, drawn by the same code, so what you choose is what you get. */
function Mini({ app, way, screen, w, h }: { app: App; way: WayId; screen: Screen; w: number; h: number }) {
  const { look } = useUI(), k = w / phone.mini;
  const setApp: App = screen === 'set' && app.workout.status !== 'on' ? { ...app, workout: { ...app.workout, status: 'on' } } : app;
  return (
    <Box w={w} h={h} r={18} clip bg="paper" hide>
      <View style={{ width: phone.mini, height: h / k, transform: [{ scale: k }], transformOrigin: 'left top', pointerEvents: 'none', overflow: 'hidden' }}>
        {screen === 'set' ? <Box flex={1} pt={look.gutter}><SetScreen app={setApp}><SetBody app={setApp} way={way} /></SetScreen></Box>
          : <Box px={look.gutter} pt={look.gutter} gap={18}>{screen === 'today' ? <TodayBody app={app} way={way} /> : <ProgressBody app={app} way={way} />}</Box>}
      </View>
    </Box>
  );
}
function Changes({ from, to, screen }: { from: WayId; to: WayId; screen: Screen }) {
  const d = difference(shownOf(from), shownOf(to)).find((x) => x.screen === screen)!;
  if (from === to) return <T s={16}>This is the one you use now.</T>;
  return <Box live gap={2}>{d.adds.length ? <T s={16}>{`Adds ${names(d.adds)}.`}</T> : null}{d.removes.length ? <T s={16}>{`Leaves out ${names(d.removes)}. Nothing you logged is deleted.`}</T> : null}</Box>;
}

function Chooser({ app, way, onWay, onUse }: { app: App; way: WayId; onWay: (w: WayId) => void; onUse: () => void }) {
  const [screen, setScreen] = useState<Screen>('today'), { width, height, short, look, calm } = useUI(), w = Math.round(width * 0.66), h = height - (short ? 356 : 470);
  const row = useRef<ScrollView>(null), at = WAYS.findIndex((x) => x.id === way), first = useRef(true);
  // The chosen one sits in the middle, with the others showing at both edges.
  useEffect(() => { row.current?.scrollTo({ x: Math.max(0, look.gutter + at * (w + phone.strip) - (width - w) / 2), animated: !first.current && !calm }); first.current = false; }, [at, w, width, look.gutter, calm]);
  return (
    <Box flex={1} minH={0}><ScrollView showsVerticalScrollIndicator={false}>
      <Box px={look.gutter} gap={short ? 6 : 12} pt={4}>
        <T f="title" s={short ? 26 : 32} head>Which would you use?</T>
        <T>Your own workout, three ways. You can change this on any screen.</T>
        <Box row bg="quiet" r={24} p={4}>{SCREENS.map((s) => <Box key={s} flex={s === 'set' ? 1.35 : 1} onPress={() => setScreen(s)} id={`see-${s}`} role="tab" on={s === screen} label={SCREEN_NAME[s]} minH={44} r={20} align="center" just="center" bg={s === screen ? 'panel' : undefined}><T s={16} w={s === screen ? 7 : 4} cap={1.2} center>{SCREEN_NAME[s]}</T></Box>)}</Box>
      </Box>
      <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: look.gutter, paddingVertical: look.gutter * 0.7, gap: phone.strip }}>
        {WAYS.map((x) => (
          <Box key={x.id} onPress={() => onWay(x.id)} id={`way-${x.id}`} role="radio" on={x.id === way} label={`${x.name}. ${x.says}`} w={w} gap={8}>
            <Box r={22} p={3} line="all" lineW={x.id === way ? 3 : 1} lineInk={x.id === way ? 'accent' : 'mark'}><Mini app={app} way={x.id} screen={screen} w={w - 12} h={h} /></Box>
            <Box row gap={8} align="center" px={4}>{x.id === way ? <Glyph n="circle-check" s={20} c="accent" /> : null}<T s={18} w={7}>{x.name}</T></Box>
            <Box px={4}><T s={16} c="soft">{x.says}</T></Box>
          </Box>
        ))}
      </ScrollView>
      </ScrollView><Box px={look.gutter} pt={8} pb={10}><Btn onPress={onUse} id="use-way">{`Use “${WAYS[at].name}”`}</Btn></Box>
    </Box>
  );
}

export default function V3({ state }: { state: StateName }) {
  const app = useApp(state), { look, width } = useUI(), [way, setWay] = useState<WayId>(state === 'back' ? 'whole' : 'plan'), [choosing, setChoosing] = useState(state === 'start' || state === 'new');
  const [strip, setStrip] = useState<WayId | null>(null), [was, setWas] = useState<WayId | null>(null), [asked, setAsked] = useState(false), live = strip ?? way, screen = app.screen;
  const keep = () => { if (strip && strip !== way) { setWas(way); setWay(strip); } setStrip(null); setAsked(true); };
  const view = <Box onPress={() => setStrip(way)} id="view" label="Choose how much shows" row gap={8} align="center" px={14} minH={44} r={22} bg="quiet"><Glyph n="eye" s={20} /><T s={16} w={6} cap={1.3}>View</T></Box>;
  const note = was ? <Changed text={`Every screen now shows “${WAYS.find((w) => w.id === way)!.name}”.`} onUndo={() => { setWay(was); setWas(null); }} /> : null;
  const thumb = Math.floor((Math.min(width, 430) - 44 - 20) / 3);
  if (choosing) return <Phone app={app} tabs={false}><Chooser app={app} way={way} onWay={setWay} onUse={() => setChoosing(false)} /></Phone>;
  return (
    <Phone app={{ ...app, go: (t: Tab) => { setWas(null); app.go(t); } }} tabs={!strip && (app.tab !== 'workout' || app.workout.status !== 'on')} over={strip ? (
      <Tray scrim={false} id="strip"><Box px={look.gutter} gap={10}>
        <T s={18} w={7} head>{strip === way ? 'Tap one to see it on this screen' : WAYS.find((w) => w.id === strip)!.name}</T>
        <Box row gap={10}>{WAYS.map((x) => (
          <Box key={x.id} onPress={() => setStrip(x.id)} id={`strip-${x.id}`} role="radio" on={x.id === strip} label={x.name} w={thumb} gap={5}>
            <Box r={18} p={2} line="all" lineW={x.id === strip ? 3 : 1} lineInk={x.id === strip ? 'accent' : 'mark'}><Mini app={app} way={x.id} screen={screen} w={thumb - 10} h={116} /></Box>
            <T s={16} lh={1.2} w={x.id === strip ? 7 : 4} center cap={1.2}>{x.name}</T>
          </Box>))}</Box>
        <Changes from={way} to={strip} screen={screen} />
        <Box row gap={10}><Btn small kind="line" flex={1} onPress={() => setStrip(null)} id="strip-cancel">Leave it as it was</Btn><Btn small flex={1} off={strip === way} onPress={keep} id="strip-keep">Keep this</Btn></Box>
      </Box></Tray>) : null}>
      {app.tab === 'today' ? (
        <Page id="today" gap={16} foot={strip ? undefined : <StartBtn app={app} />}>
          {note}
          {app.account === 'back' && !asked && way !== 'plan' ? <Box id="ask-back" gap={10} bg="wash" r={22} p={16}><T s={18} w={6}>{`Five weeks ago you chose “${WAYS.find((w) => w.id === way)!.name}”. Does it still suit you?`}</T><Box row wrap gap={8}><Btn small onPress={() => setAsked(true)} id="keep">Yes, keep it</Btn><Btn small kind="line" onPress={() => setStrip(way)} id="look-again">Look at all three</Btn></Box></Box> : null}
          <TodayBody app={app} way={live} right={view} /><Care account={app.account} />{live === 'whole' ? null : <Credit />}{strip ? <Box h={320} /> : null}
        </Page>
      ) : app.tab === 'workout' ? <SetScreen app={app} corner={view}>{note}<SetBody app={app} way={live} />{strip ? <Box h={120} /> : null}</SetScreen> : (
        <Page id="progress" gap={16}>{note}<ProgressBody key={live} app={app} way={live} right={view} />{strip ? <Box h={320} /> : null}</Page>
      )}
    </Phone>
  );
}
