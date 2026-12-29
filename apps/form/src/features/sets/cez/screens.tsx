// The real Form screens every version works on: Today, a working set, and quiet versions of Plan, Coach and Progress.
// They are never drawn small. What someone looks at while choosing is the screen itself.
import { createContext, useContext, useEffect, useReducer, useState, type Dispatch, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import figure from '../../../../assets/figure/figure.json';
import { Icon } from '../../shared/icons';
import { TABS } from '../../../variants/a/frame';
import { clock, freshWork, MOVES, planWords, sinceStart, totalSets, weightWords, work, WORKOUT, type Look, type Work, type WorkAct, type MoveId } from './model';
import { cast, k, sp } from './tokens';
import { BandContext, Btn, fill, Glyph, Person, Round, Row, Settle, Sight, Title, useEverySecond, useInsets, useSight, useSize, Words } from './ui';

export type Place = 'today' | 'plan' | 'workout' | 'coach' | 'progress';

/* ---------------- frame ---------------- */
export function Tabs({ at, onPick }: { at: Place; onPick: (p: Place) => void }) {
  const { skin, scale, look, width } = useSight(), inset = useInsets();
  // Five whole words have to fit side by side, so the words grow a little and the pictures above them grow more.
  const size = Math.min(16 * scale, Math.max(16, (width / TABS.length) / 4.5)), icon = Math.min(k.iconBig, k.icon * scale);
  return (
    <View accessibilityRole="tablist" testID="cez-tabs" style={[s.tabs, { paddingBottom: inset.foot, backgroundColor: skin.panel, borderColor: look.dark ? skin.line : k.clear }]}>
      {TABS.map((t) => { const on = t.id === at, color = on ? skin.accent : skin.soft; return (
        <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => onPick(t.id as Place)} testID={`cez-tab-${t.id}`} style={({ pressed }) => [s.tab, pressed && s.pressed]}>
          <View style={[s.tabIcon, on && { backgroundColor: skin.picked }]}><Icon name={t.icon} size={icon} color={color} /></View><Words grow="fixed" size={size} lead={1.15} bold={on} color={color} numberOfLines={1}>{t.label}</Words>
        </Pressable>
      ); })}
    </View>
  );
}
/** The line at the top: where you are on the left, one place for this feature on the right. */
export function Head({ left, corner }: { left: ReactNode; corner?: ReactNode }) { return <View style={s.head}><View style={s.headLeft}>{left}</View>{corner}</View>; }

/* ---------------- Today ---------------- */
export type Reader = (line: string) => void;
/** A group of words that can be touched when a version listens for that. */
export function Line({ say, onRead, lit, children, testID }: { say: string; onRead?: Reader; lit?: boolean; children: ReactNode; testID?: string }) {
  const { skin, look } = useSight(), grown = useContext(GrownContext);
  if (!onRead) return <View testID={testID}>{children}</View>;
  const large = grown?.includes(say);
  return <Pressable accessibilityRole="button" accessibilityLabel={say} accessibilityHint={grown ? 'Makes this larger here' : 'Shows this large and reads it aloud'} onPress={() => onRead(say)} testID={testID} style={({ pressed }) => [s.line, grown && s.lineGrow, { borderRadius: sp[12] }, (lit || pressed) && { backgroundColor: skin.picked }]}><View style={s.shrink}>{large ? <Sight skin={skin.id} look={{ ...look, size: Math.max(look.size, 3) as Look['size'], dark: true }}>{children}</Sight> : children}</View>{grown ? <Glyph name={large ? 'smaller' : 'spread'} size={sp[20]} color={skin.soft} /> : null}</Pressable>;
}
/** Lines that were made larger one by one. Null when a version doesn't do that. */
export const GrownContext = createContext<readonly string[] | null>(null);
export const todayLines = () => ['Today is full body strength.', 'It takes about 42 minutes.', ...MOVES.map((m, i) => `${['First', 'Then', 'Last'][i]}, ${m.name.toLowerCase()}. ${planWords(m)}.`), 'Start when you are ready.'];

type TodayProps = { corner?: ReactNode; notice?: ReactNode; under?: ReactNode; onRead?: Reader; lit?: string | null; onStart: () => void; /** Workout already done today. */ done?: Work | null; startLabel?: string; /** Where the standard page keeps its picture: above everything, between the title and the list, or one beside each movement. */ art?: 'top' | 'middle' | 'rows' };
/** One movement's own picture beside its words. It steps aside as soon as the words need the width. */
function Beside({ move }: { move: MoveId }) { const { scale, short } = useSight(), wide = sp[40] * (short ? 2.6 : 3.2); return scale > 1.25 ? null : <Person move={move} pose={move === 'back-squat' ? 1 : 0} least={sp[40]} style={[s.beside, { width: wide, height: wide / k.art }]} />; }
export function Today({ art = 'top', corner, notice, under, onRead, lit, onStart, done, startLabel }: TodayProps) {
  const { skin, look, scale, height, short, calm } = useSight(), inset = useInsets(), [open, setOpen] = useState(false), lines = todayLines();
  const shown = look.things === 'all' || open ? MOVES : MOVES.slice(0, 1), rest = MOVES.length - shown.length;
  // The picture gives its room to the words as they grow, and leaves before any word would.
  const picture = Math.round(height * (short ? 0.24 : 0.3) * (notice ? 0.72 : 1) * Math.max(0, 1 - (scale - 1) * (short ? 1 : 0.62))), roomy = skin.id === 'standard' && picture >= 96 && look.things === 'all' && !done, withPicture = roomy && art === 'top', withRows = skin.id === 'standard' && art === 'rows' && !done;
  const list = shown.map((m, i) => (
    <Line key={m.id} say={lines[2 + MOVES.indexOf(m)]} onRead={onRead} lit={lit === lines[2 + MOVES.indexOf(m)]} testID={`cez-line-${m.id}`}>
      {skin.id === 'clinical' ? (
        <View style={s.numbers}><Words bold size={18} style={s.grow}>{m.name}</Words><Words size={18} bold color={skin.accent} style={s.tabular}>{`${m.sets} × ${m.reps}`}</Words><Words size={17} soft style={[s.tabular, s.kg]}>{weightWords(m.weight)}</Words></View>
      ) : (
        <View style={withRows && s.row}><View style={[s.move, withRows && s.rowWords]}><Words bold size={skin.id === 'refined' ? 19 : 18}>{m.name}</Words><Words size={17} soft>{planWords(m)}{i === 0 && skin.id === 'refined' ? '. Up a little from last time' : ''}</Words></View>{withRows ? <Beside move={m.id} /> : null}</View>
      )}
    </Line>
  ));
  return (
    <View style={[fill.fill, { backgroundColor: skin.paper }]} testID="cez-today">
      <View style={[{ paddingTop: inset.top }, withPicture && { backgroundColor: skin.mist }]}>
        <Head left={<Words size={17} grow="control" soft>{WORKOUT.day}</Words>} corner={<BandContext.Provider value={withPicture}>{corner}</BandContext.Provider>} />
        {notice ? <View style={s.notice}>{notice}</View> : null}
        {withPicture ? <View style={{ height: picture }}><Person move="back-squat" pair least={80} /></View> : null}
      </View>
      <ScrollView style={fill.fill} contentContainerStyle={[s.page, skin.id === 'refined' && s.pageCalm]} showsVerticalScrollIndicator={false} testID="cez-scroll">
        <Line say={lines[0]} onRead={onRead} lit={lit === lines[0]} testID="cez-line-title"><Title size={skin.id === 'refined' ? 36 : skin.id === 'clinical' ? 29 : 33}>{done ? 'Done for today' : WORKOUT.name}</Title></Line>
        {done ? <Words size={18} soft>{`${sinceStart(done)}. The rest of the day is yours.`}</Words> : <Line say={lines[1]} onRead={onRead} lit={lit === lines[1]} testID="cez-line-time"><Words size={skin.id === 'refined' ? 19 : 17} soft>{skin.id === 'clinical' ? `${WORKOUT.minutes} min, ${MOVES.length} movements, ${totalSets} sets` : `About ${WORKOUT.minutes} minutes, ${MOVES.length} movements.`}</Words></Line>}
        {roomy && art === 'middle' ? <View style={[s.band, { height: picture, backgroundColor: skin.mist }]}><Person move="back-squat" live pair={calm} least={80} ground={skin.mist} testID="cez-today-person" /></View> : null}
        {done ? <Did w={done} /> : <View style={skin.id === 'clinical' ? s.listClose : s.list}>{list}</View>}
        {rest > 0 && !done ? <Btn label={`${rest} more after that`} glyph="down" tone="plain" onPress={() => setOpen(true)} testID="cez-more-moves" style={s.start} /> : null}
        {skin.id === 'clinical' && look.things === 'all' && !done ? <Words size={17} soft>{`Back squat last time: ${MOVES[0].last}. Next: Thursday, upper body.`}</Words> : null}
        {under}
        {skin.id !== 'standard' && look.things === 'all' && !done ? <Person move="back-squat" pair={calm} style={s.todayArt} /> : null}
      </ScrollView>
      <View style={s.foot}><Btn tone="main" size={19} tall={k.log} label={done ? 'See what you did' : startLabel ?? 'Start workout'} onPress={onStart} testID="cez-start" /></View>
    </View>
  );
}

/* ---------------- a working set ---------------- */
/** The controls. This block is the same height at every size, so weight, reps and the main button are always where a hand left them. */
export function Controls({ w, act, onLog }: { w: Work; act: Dispatch<WorkAct>; onLog?: () => void }) {
  const { skin, look } = useSight(), inset = useInsets(), size = useSize(), last = w.move + 1 >= MOVES.length;
  const main = w.phase === 'rest' ? { label: `Start set ${w.set}`, run: () => act({ type: 'set' }) } : w.phase === 'next' ? { label: last ? 'Finish workout' : `Next: ${MOVES[w.move + 1].name}`, run: () => act({ type: 'next' }) } : { label: `Log set ${w.set}`, run: () => { act({ type: 'log' }); onLog?.(); } };
  const round = look.big ? k.stepBig : k.step;
  const row = (type: 'weight' | 'reps', value: string, unit: string, name: string) => (
    <View style={s.stepper}>
      {([-1, 1] as const).map((by) => <Pressable key={by} accessibilityRole="button" accessibilityLabel={`${by > 0 ? 'More' : 'Less'} ${name}, now ${value} ${unit}`} onPress={() => act({ type, by })} testID={`cez-${type}-${by > 0 ? 'more' : 'less'}`} style={({ pressed }) => [s.step, by > 0 ? s.stepMore : s.stepLess, pressed && s.pressed]}><View style={[s.stepRound, { width: round, height: round, borderRadius: round / 2, backgroundColor: skin.panel, borderColor: skin.edge }]}><Glyph name={by > 0 ? 'plus' : 'minus'} size={look.big ? k.iconBig : k.icon} /></View></Pressable>)}
      <View style={s.value} accessible accessibilityLabel={`${value} ${unit}`} testID={`cez-${type}`}><Words bold size={Math.min(40, size(29))} grow="fixed" lead={1.1} style={s.tabular}>{value}</Words><Words size={Math.min(26, size(18))} grow="fixed" lead={1.1} soft={!look.dark}>{unit}</Words></View>
    </View>
  );
  return (
    <View testID="cez-controls" style={[s.controls, cast, { backgroundColor: skin.mist, borderTopLeftRadius: skin.radius, borderTopRightRadius: skin.radius, paddingBottom: inset.foot + sp[8] }]}>
      {row('weight', w.weight ? String(w.weight) : 'Body', w.weight ? 'kg' : 'weight', 'weight')}{row('reps', String(w.reps), w.reps === 1 ? 'rep' : 'reps', 'reps')}
      <Btn tone="main" size={20} tall={k.log} label={main.label} onPress={main.run} testID="cez-log" style={s.log} />
    </View>
  );
}
type SetProps = { w: Work; act: Dispatch<WorkAct>; corner?: ReactNode; notice?: ReactNode; /** Replaces what stands above the controls. */ middle?: ReactNode; /** Stands right above the controls. */ strip?: ReactNode; onRead?: Reader; lit?: string | null; onDone: () => void; /** Back to Today for a look; the workout waits where it is. */ onHome?: () => void; cue?: ReactNode; tone?: string; onLog?: () => void };
export function SetScreen({ w, act, corner, notice, middle, strip, onRead, lit, onDone, onHome, cue, tone, onLog }: SetProps) {
  const { skin, look, scale, short, calm } = useSight(), inset = useInsets(), m = MOVES[w.move], grown = useContext(GrownContext);
  useEverySecond(w.phase === 'rest', () => act({ type: 'tick' }));
  if (w.phase === 'over') return <Over w={w} onDone={onDone} />;
  const few = look.things !== 'all';
  // Where room is short the clock comes first, so nothing can push it under the controls.
  const usual = w.phase === 'rest' ? short && scale > 1.4 ? (
    <><Clock left={w.rest} /><Words size={18} soft>{`Then set ${w.set} of ${m.sets}`}</Words></>
  ) : (
    <><Words size={18} soft>{`Rest. Set ${w.set} of ${m.sets} is next.`}</Words><Clock left={w.rest} /></>
  ) : w.phase === 'next' ? (
    <><Title size={30}>{`${m.name} done`}</Title><Words size={18} soft>{`${m.sets} sets. ${w.move + 1 < MOVES.length ? `${MOVES[w.move + 1].name} is next, whenever you are ready.` : 'That was the last one.'}`}</Words></>
  ) : (
    <>
      <View><Title size={skin.id === 'refined' ? 34 : 31}>{m.name}</Title><Words size={18} soft>{`Set ${w.set} of ${m.sets}, aim for ${m.reps}`}</Words></View>
      {cue ?? <Line say={`${m.cues[0]}.`} onRead={onRead} lit={lit === `${m.cues[0]}.`} testID="cez-cue"><Words bold size={22} lead={1.22} color={skin.accent}>{m.cues[0]}</Words></Line>}
      {!few && scale < 1.4 && !grown?.length ? <Words size={17} soft>{skin.id === 'clinical' ? `Last time ${m.last}. ${m.cues[1]}.` : `${m.cues[1]}.`}</Words> : null}
      {look.things === 'one' ? null : <Person key={m.id} move={m.id} pair={calm} live testID="cez-person" />}
    </>
  );
  const undo = (w.phase === 'rest' || w.phase === 'next') && w.log.length > 0;
  return (
    <View style={[fill.fill, { backgroundColor: tone ?? skin.paper }]} testID="cez-set">
      <View style={{ paddingTop: inset.top }}><Head left={<View style={s.ways}><Btn label="Stop" glyph="close" size={17} tall={k.stop} onPress={() => act({ type: 'ask' })} testID="cez-stop" style={s.stop} />{onHome ? <Round glyph="house" spoken="Back to Today. Your workout waits" onPress={onHome} testID="cez-home" /> : null}</View>} corner={corner} />{notice ? <View style={s.notice}>{notice}</View> : null}</View>
      <ScrollView style={fill.fill} contentContainerStyle={[s.middle, short && s.middleShort]} showsVerticalScrollIndicator={false} testID="cez-middle">{w.phase === 'stop' ? <StopHere w={w} act={act} /> : middle ?? usual}</ScrollView>
      {w.phase === 'stop' ? null : undo ? <View style={[s.strip, s.stripRow]}><Btn label="Undo last set" glyph="undo" tone="panel" size={scale > 1.2 ? 18 : 16} grow="fixed" tall={k.stop} style={s.stripBtn} onPress={() => act({ type: 'undo' })} testID="cez-undo-set" />{w.phase === 'rest' ? <Btn label="30 s more" spoken="Rest 30 seconds more" tone="panel" size={scale > 1.2 ? 18 : 16} grow="fixed" tall={k.stop} style={s.stripBtn} onPress={() => act({ type: 'more' })} testID="cez-more-rest" /> : null}</View> : strip ? <View style={s.strip}>{strip}</View> : null}
      <Controls w={w} act={act} onLog={onLog} />
    </View>
  );
}
export function Clock({ left, size = 76 }: { left: number; size?: number }) {
  const { scale, width, skin } = useSight(), px = Math.min(size * Math.min(scale, 1.7), (width - 2 * k.gutter) / 2.7);
  return <Words title grow="fixed" size={px} lead={1.05} style={skin.id === 'clinical' ? null : s.tabular} accessibilityLabel={left ? `${left} seconds of rest left` : 'Rest is over'} testID="cez-clock">{left ? clock(left) : 'Ready'}</Words>;
}
function StopHere({ w, act }: { w: Work; act: Dispatch<WorkAct> }) {
  return <><Title size={29}>Stop here?</Title><Words size={18} soft>{`${sinceStart(w)}. Everything logged is kept.`}</Words><Row><Btn label="Keep going" tone="main" onPress={() => act({ type: 'stay' })} testID="cez-stay" /><Btn label="Stop for today" onPress={() => act({ type: 'stop' })} testID="cez-stop-now" /></Row></>;
}
/** What was logged, movement by movement. */
function Did({ w }: { w: Work }) {
  return <View style={s.list}>{MOVES.map((m, i) => ({ m, sets: w.log.filter((l) => l.move === i) })).filter((x) => x.sets.length).map(({ m, sets }) => <View key={m.id} style={s.move}><Words bold size={19}>{m.name}</Words><Words size={18} soft>{sets.map((l) => `${l.reps}${l.weight ? ` at ${l.weight} kg` : ''}`).join(', ')}</Words></View>)}</View>;
}
function Over({ w, onDone }: { w: Work; onDone: () => void }) {
  const { skin } = useSight(), inset = useInsets(), any = w.log.length > 0;
  return (
    <View style={[fill.fill, { backgroundColor: skin.paper, paddingTop: inset.top }]} testID="cez-over">
      <ScrollView style={fill.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false}><Title size={34}>{any ? 'That is saved' : 'Nothing logged'}</Title><Words size={18} soft>{any ? 'What you did today:' : 'Come back whenever you like.'}</Words>
        <Did w={w} /></ScrollView>
      <View style={[s.foot, { paddingBottom: inset.foot + sp[8] }]}><Btn tone="main" size={19} tall={k.log} label="Back to Today" onPress={onDone} testID="cez-over-done" /></View>
    </View>
  );
}

/* ---------------- the other tabs ---------------- */
const WEEK: readonly [string, string][] = [['Today', 'Full body strength, 42 minutes'], ['Wednesday', 'Rest, or an easy walk'], ['Thursday', 'Upper body, 38 minutes'], ['Saturday', 'Legs and balance, 40 minutes']];
const FACTS: readonly [string, string][] = [['Back squat', '60 kg for 6. In November it was 52.5 kg.'], ['Bench press', '40 kg for 8. The same as last week.'], ['Workouts', '9 in December so far.']];
export function OtherTab({ at, corner, notice, onEasier }: { at: 'plan' | 'coach' | 'progress'; corner?: ReactNode; notice?: ReactNode; /** Coach can open this feature too. */ onEasier: () => void }) {
  const { skin } = useSight(), inset = useInsets(), size = useSize(), [asked, setAsked] = useState<string | null>(null), [draft, setDraft] = useState('');
  const ask = (q: string) => { const text = q.trim(); if (!text) return; setAsked(text); setDraft(''); };
  const about = asked !== null && /read|see|small|large|big|word|text|glasses|dark/i.test(asked);
  return (
    <View style={[fill.fill, { backgroundColor: skin.paper, paddingTop: inset.top }]} testID={`cez-${at}`}>
      <Head left={<Words size={17} grow="control" soft>{at === 'plan' ? 'This week' : at === 'coach' ? 'Ask anything' : 'Since November'}</Words>} corner={corner} />
      {notice ? <View style={s.notice}>{notice}</View> : null}
      <ScrollView style={fill.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Title>{at === 'plan' ? 'Plan' : at === 'coach' ? 'Coach' : 'Progress'}</Title>
        {(at === 'plan' ? WEEK : at === 'progress' ? FACTS : []).map(([a, b]) => <View key={a} style={s.move}><Words bold size={18}>{a}</Words><Words size={17} soft>{b}</Words></View>)}
        {at === 'progress' ? <Words size={16} grow="control" soft>{`3D person: ${figure.body}. Muscle shapes: ${figure.attribution}, adapted.`}</Words> : null}
        {at === 'coach' ? (
          <>
            {asked === null ? <Words size={18}>What would help right now?</Words> : <><Words size={17} soft>{`You: ${asked}`}</Words><Words size={18}>{about ? 'I can change how Form looks while you watch. Nothing is kept until you say so.' : 'I can answer that properly once this sample is connected. For now I can change how Form looks.'}</Words></>}
            <View style={s.answers}>{asked === null ? <><Btn label="I can't read this well" onPress={() => ask("I can't read this well")} testID="cez-coach-read" /><Btn label="What is today about?" onPress={() => ask('What is today about?')} testID="cez-coach-today" /></> : <><Btn label="Show me" tone="main" onPress={onEasier} testID="cez-coach-show" /><Btn label="Ask something else" onPress={() => setAsked(null)} testID="cez-coach-else" /></>}</View>
            <View style={[s.ask, { backgroundColor: skin.panel, borderColor: skin.soft, borderRadius: skin.button }]}><TextInput value={draft} onChangeText={setDraft} onSubmitEditing={() => ask(draft)} placeholder="Or type it" placeholderTextColor={skin.soft} accessibilityLabel="Ask Coach" testID="cez-coach-input" style={[s.input, { color: skin.ink, fontFamily: skin.text, fontSize: size(18, 'control') }]} /><Pressable accessibilityRole="button" accessibilityLabel="Send" onPress={() => ask(draft)} testID="cez-coach-send" style={s.send}><Glyph name="send" /></Pressable></View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

/* ---------------- the app ---------------- */
export type Nav = { place: Place; go: (p: Place) => void; w: Work; act: Dispatch<WorkAct>; /** Whether a workout is under way. */ going: boolean; begin: () => void };
export function useNav(place: Place = 'today', start: Work | null = null): Nav {
  const [at, go] = useState<Place>(place), [w, act] = useReducer(work, start ?? freshWork()), [going, setGoing] = useState(start !== null || place === 'workout');
  return { place: at, go, w, act, going, begin: () => { if (w.phase === 'over' && !going) act({ type: 'again' }); setGoing(true); go('workout'); } };
}
type AppProps = { nav: Nav; corner?: ReactNode; /** Shown under the top line of whatever is on screen. */ notice?: ReactNode; today?: Partial<TodayProps>; /** Replaces Today altogether. */ todayView?: ReactNode; set?: Partial<SetProps>; onEasier: () => void; /** Stands between the page and the tabs. */ dock?: ReactNode; /** False while a hand is changing the size. */ settle?: boolean; children?: ReactNode };
/** The whole small app: five tabs and a workout, with places for a version to put its own controls. */
/** Told whenever another screen shows. */
export const ScreenContext = createContext<() => void>(() => undefined);
export function App({ nav, corner, notice, today, todayView, set, onEasier, dock, settle = true, children }: AppProps) {
  const { place, go, w, act, going, begin } = nav, inWorkout = place === 'workout';
  // The Workout tab opens the set if one is under way; otherwise it shows what is ready, and only the button starts it.
  const running = inWorkout && going, over = w.phase === 'over', told = useContext(ScreenContext);
  useEffect(() => { told(); }, [told, place, running]);
  const { look } = useSight();
  return (
    <View style={fill.fill}>
      <Settle on={settle ? `${look.size}${look.dark}${look.things}` : ''} style={fill.fill}>
        {running ? <SetScreen w={w} act={act} corner={corner} notice={notice} onDone={() => go('today')} {...set} />
          : place === 'today' && todayView && !over ? todayView : place === 'today' || place === 'workout' ? <Today corner={corner} notice={notice} done={over ? w : null} onStart={begin} startLabel={going && !over ? 'Go on with your set' : undefined} {...today} />
          : <OtherTab key={place} at={place} corner={corner} notice={notice} onEasier={onEasier} />}
      </Settle>
      {running ? null : <>{dock}<Tabs at={place} onPick={go} /></>}
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  pressed: { opacity: k.pressed }, grow: { flexGrow: 1 }, ways: { flexDirection: 'row', gap: sp[8] }, tabular: { fontVariant: ['tabular-nums'] },
  tabs: { flexDirection: 'row', paddingTop: sp[6], borderTopWidth: k.hair }, tab: { flex: 1, minHeight: k.tabs - sp[6], alignItems: 'center', justifyContent: 'center', gap: sp[2] }, tabIcon: { paddingHorizontal: sp[12], paddingVertical: sp[2], borderRadius: k.round },
  head: { minHeight: k.top, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[12], paddingHorizontal: k.gutter }, headLeft: { flexShrink: 1, alignItems: 'flex-start' }, notice: { paddingHorizontal: sp[12], paddingBottom: sp[8] },
  line: { marginHorizontal: -sp[8], paddingHorizontal: sp[8], paddingVertical: sp[4], minHeight: k.least, justifyContent: 'center' },
  lineGrow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[8] }, shrink: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  page: { flexGrow: 1, paddingHorizontal: k.gutter, paddingTop: sp[12], paddingBottom: sp[20], gap: sp[10] }, pageCalm: { gap: sp[16], paddingTop: sp[20] }, list: { gap: sp[16], paddingTop: sp[6] }, listClose: { gap: sp[12], paddingTop: sp[6] },
  move: { gap: sp[2] }, row: { flexDirection: 'row', alignItems: 'center', gap: sp[12] }, rowWords: { flex: 1, minWidth: 0 }, beside: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', marginVertical: -sp[6] }, band: { marginHorizontal: -k.gutter, marginVertical: sp[6] }, todayArt: { marginTop: sp[8] }, numbers: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[12], rowGap: sp[2] }, kg: { minWidth: sp[40] + sp[28], textAlign: 'right' },
  start: { alignSelf: 'flex-start' }, foot: { paddingHorizontal: k.gutter, paddingTop: sp[8], paddingBottom: sp[10] },
  controls: { paddingHorizontal: sp[12], paddingTop: sp[8] }, stepper: { height: k.row, alignItems: 'center', justifyContent: 'center' }, step: { position: 'absolute', top: 0, bottom: 0, width: k.row + sp[8], alignItems: 'center', justifyContent: 'center' }, stepLess: { left: 0 }, stepMore: { right: 0 }, stepRound: { alignItems: 'center', justifyContent: 'center', borderWidth: k.edge },
  value: { flexDirection: 'row', alignItems: 'baseline', gap: sp[8] }, log: { marginTop: sp[8], marginHorizontal: sp[4], height: k.log }, stop: { paddingHorizontal: sp[14] },
  middle: { flexGrow: 1, paddingHorizontal: k.gutter, paddingTop: sp[8], paddingBottom: sp[8], gap: sp[12] }, middleShort: { paddingTop: 0, gap: sp[8] }, strip: { paddingHorizontal: sp[12], paddingBottom: sp[8] }, stripRow: { flexDirection: 'row', gap: sp[8] }, stripBtn: { flexShrink: 1, paddingHorizontal: sp[14] },
  answers: { gap: sp[10], alignItems: 'stretch' }, ask: { flexDirection: 'row', alignItems: 'center', borderWidth: k.edge, minHeight: k.touch }, input: { flex: 1, minWidth: 0, minHeight: k.touch, paddingHorizontal: sp[16], outlineWidth: 0 }, send: { width: k.touch, height: k.touch, alignItems: 'center', justifyContent: 'center' },
});
