// The first launch: the onboarding inside the app, and the same Today, Plan and Workout pages once it has made a plan.
// The 3D body only ever shows a movement it really has; the others are named, described and never stood in for.
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { DAY_KEYS, DAY_SHORT, PLACES, checkFirst, firstPlan, list, type DayKey, type Move, type Place } from '../../features/onboarding-talk/model';
import { setsLine } from '../../features/onboarding-talk/PlanScreens';
import { forPlace, shownTime, type Told } from '../../features/onboarding-talk/told';
import { Icon } from '../a/art';
import { fixtures } from '../a/generatedfixtures';
import { t, tabular } from '../a/theme';
import { StageBox, useApi, usePlayback, useStageHeight } from './app';
import { faceArt, standingArt } from './body/stillAssets';
import { Say } from './screens';
import { k, skin, worldPalette } from './tokens';
import { Credit, Hill, Link, Pebble, Pill, Push, Rise, Txt, useRoomy } from './ui';

/** What the first launch hands over: everything told, and whether larger words were chosen. */
export type Made = Readonly<{ told: Told; large: boolean }>;
/** The same few facts every page needs, for one of the places someone trains. */
export function useMine(made: Made, place: Place) {
  const answers = forPlace(made.told, place), plan = firstPlan(answers);
  const sets = plan.moves.reduce((n, m) => n + m.sets.length, 0);
  return { answers, plan, sets, waiting: checkFirst(answers) || plan.onHold };
}
const dayOf = (i: number): DayKey => DAY_KEYS[i];
/** The day it is in the sample week. */
export const TODAY: DayKey = dayOf(fixtures.days.findIndex((d) => d.kind === 'today'));
const today = () => fixtures.days.findIndex((d) => d.kind === 'today');
/** The next training day, counting from today. */
function nextDay(days: readonly DayKey[]): number | null {
  for (let ahead = 0; ahead < DAY_KEYS.length; ahead += 1) { const i = (today() + ahead) % DAY_KEYS.length; if (days.includes(dayOf(i))) return i; }
  return null;
}

/** The app's week of pebbles, filled with the days that were just chosen. */
function MyWeek({ days, selected, onSelect }: { days: readonly DayKey[]; selected: number; onSelect: (i: number) => void }) {
  return (
    <View style={s.week} accessibilityRole="radiogroup" accessibilityLabel="This week">
      {fixtures.days.map((d, i) => {
        const train = days.includes(dayOf(i)), now = d.kind === 'today', gone = i < today();
        return (
          <Rise key={d.id} order={i} hop>
            <Pressable testID={`d-day-${d.id}`} accessibilityRole="radio" accessibilityState={{ checked: i === selected }} accessibilityLabel={`${d.long}, ${now ? 'today, ' : ''}${gone ? 'before you joined' : train ? 'workout' : 'rest day'}`} onPress={() => onSelect(i)} style={({ pressed }) => [s.day, pressed && s.pressed]}>
              <Txt role="caption" maxFontSizeMultiplier={1.15} style={s.soft}>{d.label}</Txt>
              <Pebble size={k.week} seed={i} color={gone ? skin.glass : train ? (now ? skin.action : skin.quietLip) : skin.cream} ring={i === selected ? skin.ink : undefined}><Txt role="bodyStrong" maxFontSizeMultiplier={1} style={[tabular, s.centre, train && now && !gone ? s.onAction : train && !gone ? null : s.soft]}>{String(d.date)}</Txt></Pebble>
            </Pressable>
          </Rise>
        );
      })}
    </View>
  );
}

/** A movement of the plan. Tap it for how to do it and why it is there. */
function MyMove({ move, index, open, onPress }: { move: Move; index: number; open: boolean; onPress: () => void }) {
  return (
    <View>
      <Pressable testID={`d-mine-${move.pattern}`} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={`${move.name}, ${setsLine(move)}. ${open ? 'Hide' : 'Show'} how`} onPress={onPress} style={({ pressed }) => [s.move, pressed && s.pressed]}>
        <Pebble size={k.pebble} seed={index} color={worldPalette[(['aqua', 'leaf', 'coral', 'sky', 'sun'] as const)[index % 5]].sky[1]}><Txt role="bodyStrong" maxFontSizeMultiplier={1} style={[tabular, s.centre]}>{String(index + 1)}</Txt></Pebble>
        <View style={s.fill}><Txt role="bodyStrong">{move.name}</Txt><Txt role="meta" style={[tabular, s.soft]}>{`${setsLine(move)} · ${move.weighted ? `start with ${move.load}` : move.load.toLowerCase()}`}</Txt></View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={k.iconSmall} color={skin.soft} />
      </Pressable>
      {open ? <View style={s.how}>{move.cues.map((cue) => <View key={cue} style={s.cue}><Icon name="check" size={k.iconSmall} color={skin.action} /><Txt role="body" style={s.fill}>{cue}</Txt></View>)}<Txt role="meta" style={s.soft}>{move.why}</Txt></View> : null}
    </View>
  );
}
function MyMoves({ moves }: { moves: readonly Move[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return <>{moves.map((m, i) => <Rise key={m.id} order={i}><MyMove move={m} index={i} open={open === m.id} onPress={() => setOpen(open === m.id ? null : m.id)} /></Rise>)}</>;
}
function Places({ made, place, onPlace }: { made: Made; place: Place; onPlace: (p: Place) => void }) {
  if (made.told.places.length < 2) return null;
  return <View style={s.places} accessibilityRole="radiogroup" accessibilityLabel="Where you are training">{PLACES.filter((o) => made.told.places.includes(o.id)).map((o) => <Pill key={o.id} label={o.say} selected={o.id === place} onPress={() => onPlace(o.id)} testID={`d-mine-at-${o.id}`} />)}</View>;
}
function Wait({ made }: { made: Made }) {
  const condition = made.told.care.condition;
  return <View style={s.wait} testID="d-mine-wait"><Txt role="bodyStrong" style={s.waitInk}>{condition ? 'Check with your doctor first' : 'Get it checked first'}</Txt><Txt role="body" style={s.waitInk}>{condition ? 'Show them this plan. It stays here until they agree.' : 'Your workout waits until a clinician has had a look.'}</Txt></View>;
}

/** The app's own person, moving, on the very first screen. */
export function FirstFigure() {
  const { top } = useApi(), playback = usePlayback('biceps-curl'), roomy = useRoomy(), height = useStageHeight(roomy ? k.stage.plan : k.stage.progress) + k.hill;
  return <StageBox testID="d-first-stage" height={height} move="biceps-curl" playback={playback} marks={false} scene top={top} label="The 3D figure lifts a pair of dumbbells" />;
}

/** Today, the first time: a hello by name, the week just chosen, and the first workout. */
export function MyToday({ made }: { made: Made }) {
  const { act, size, top } = useApi(), roomy = useRoomy(), { told } = made, [place, setPlace] = useState<Place>(told.places[0] ?? 'home'), { plan, sets, waiting } = useMine(made, place);
  // On a small phone the picture gives way, so the workout is on the first screen.
  const little = size.height < k.stage.least * 3, height = useStageHeight(k.stage.progress), next = nextDay(told.days), now = next === today(), name = told.name.trim();
  return (
    <View testID="d-screen-today">
      <View style={[s.stage, { minHeight: height + (roomy && !little ? k.weekTop : 0), paddingTop: top, backgroundColor: worldPalette.aqua.sky[1] }]}>
        <View style={s.head}>
          <Txt role="sectionTitle" accessibilityRole="header" testID="d-hello">{name ? `Hello, ${name}!` : 'Hello!'}</Txt>
          <MyWeek days={told.days} selected={next ?? today()} onSelect={() => act({ type: 'go', to: 'plan' })} />
        </View>
        <Image source={standingArt} style={[s.stand, little && s.standLittle]} resizeMode="contain" accessible={false} />
        <Hill style={s.hill} />
      </View>
      <View style={s.under}>
        <Txt role="bodyStrong" style={s.act}>{now ? 'Your first workout is today' : next === null ? 'Your first workout' : `Your first workout is on ${fixtures.days[next].long.split(',')[0]}`}</Txt>
        <View style={s.titleRow}><Txt role="sectionTitle" accessibilityRole="header" style={s.shrink}>{plan.title}</Txt><Txt role="meta" style={[tabular, s.soft]}>{`${plan.minutes} min · ${sets} sets`}</Txt></View>
        <Places made={made} place={place} onPlace={setPlace} />
        {waiting ? <Wait made={made} /> : <Push label={now ? 'Let’s move' : 'See the workout'} onPress={() => act({ type: 'go', to: 'workout', now: Date.now() })} style={s.start} testID="d-start" />}
        {told.remind?.on && !waiting ? <Txt role="meta" style={s.soft} testID="d-mine-remind">{`We’ll remind you at ${shownTime(told.remind.at)} on workout days.`}</Txt> : null}
        <MyMoves moves={plan.moves} />
      </View>
      <Credit />
    </View>
  );
}

export function MyPlan({ made }: { made: Made }) {
  const { act, top } = useApi(), roomy = useRoomy(), { told } = made, [place, setPlace] = useState<Place>(told.places[0] ?? 'home'), { plan, sets, waiting } = useMine(made, place);
  const [day, setDay] = useState(nextDay(told.days) ?? today()), train = told.days.includes(dayOf(day)) && day >= today(), long = fixtures.days[day].long.split(',')[0];
  return (
    <View testID="d-screen-plan">
      <View style={[s.planTop, { paddingTop: top + t.space.s8, backgroundColor: worldPalette[train ? 'aqua' : 'sun'].sky[1] }]}>
        <Txt role="pageTitle" accessibilityRole="header">{'Your week,\nyour pace.'}</Txt>
        {roomy ? null : <Image source={standingArt} style={s.planArt} resizeMode="contain" accessible={false} />}
      </View>
      <Hill />
      <View style={s.under}>
        <MyWeek days={told.days} selected={day} onSelect={setDay} />
        <Txt role="sectionTitle" accessibilityRole="header" style={s.start}>{train ? (day === today() ? 'Today' : long) : day < today() ? `${long} was before you joined.` : `${long} is for resting.`}</Txt>
        {train ? (
          <>
            <Txt role="meta" style={[tabular, s.soft]}>{`${plan.title} · ${plan.minutes} min · ${sets} sets`}</Txt>
            <Places made={made} place={place} onPlace={setPlace} />
            <MyMoves moves={plan.moves} />
            {waiting ? <Wait made={made} /> : null}
          </>
        ) : <Txt role="body" style={s.soft}>{`You train on ${told.days.map((d) => DAY_SHORT[d]).join(', ')}.`}</Txt>}
        <Link label="Change my answers" icon="chevron-right" onPress={() => act({ type: 'answers' })} testID="d-mine-answers" />
      </View>
      <Credit />
    </View>
  );
}

/** Coach, for the plan that was just made: the same three offers as everywhere, about their own movements. */
export function MyCoach({ made }: { made: Made }) {
  const { state, act, top } = useApi(), [place] = useState<Place>(made.told.places[0] ?? 'home'), { answers, plan, waiting } = useMine(made, place);
  const short = (answers.minutes ?? 0) > 20 ? firstPlan({ ...answers, minutes: 20 }) : null, names = (moves: readonly Move[]) => list(moves.map((m) => m.name.toLowerCase()));
  const ask = (said: string, reply: string) => act({ type: 'answer', ask: said, reply });
  return (
    <View testID="d-screen-coach">
      <View style={[s.coachTop, { paddingTop: top + t.space.s8 }]}>
        <Pebble size={k.coachBig} seed={1} color={worldPalette.sun.sky[1]}><Image source={faceArt} style={s.face} accessible={false} /></Pebble>
        <Txt role="pageTitle" accessibilityRole="header" style={s.fill}>{'Make it fit\nyour day.'}</Txt>
      </View>
      <Hill />
      <View style={s.under}>
        {waiting ? <Wait made={made} /> : null}
        <Say who="coach" text={`Your plan starts with ${names(plan.moves.slice(0, 2))}. Ask me about any of it.`} />
        {state.chat.map((c, i) => <Say key={i} who={c.who} text={c.text} />)}
        <View style={s.prompts}>
          {short ? <Pill label="I have 20 minutes" selected={false} role="button" onPress={() => ask('I have 20 minutes', `Then keep ${names(short.moves)}. That’s about ${short.minutes} minutes.`)} testID="d-coach-short" /> : null}
          <Pill label="Why these movements?" selected={false} role="button" onPress={() => ask('Why these movements?', plan.moves.slice(0, 3).map((m) => `${m.name}: ${m.why}`).join('\n\n'))} testID="d-coach-why" />
        </View>
      </View>
      <Credit />
    </View>
  );
}

/** The Workout tab before anything has started. Opening it never starts a workout. */
export function MyWorkout({ made }: { made: Made }) {
  const { top } = useApi(), { told } = made, [place, setPlace] = useState<Place>(told.places[0] ?? 'home'), { plan, sets, waiting } = useMine(made, place), [note, setNote] = useState(false);
  return (
    <View testID="d-screen-workout-start" style={[s.under, { paddingTop: top + t.space.s12 }]}>
      <Txt role="exerciseTitle" accessibilityRole="header" testID="d-start-heading">{plan.title}</Txt>
      <Txt role="meta" style={[tabular, s.soft]}>{`${plan.minutes} min · ${sets} sets · ${plan.warmup}-minute warm-up first`}</Txt>
      <Places made={made} place={place} onPlace={setPlace} />
      <MyMoves moves={plan.moves} />
      {waiting ? <Wait made={made} /> : <Push label="Start workout" onPress={() => setNote(true)} style={s.start} testID="d-begin" />}
      {note ? <Txt role="bodyStrong" accessibilityLiveRegion="polite" style={s.act} testID="d-mine-note">This preview stops here: logging your own first workout comes next.</Txt> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, soft: { color: skin.soft }, act: { color: skin.action }, centre: { textAlign: 'center' }, onAction: { color: skin.onAction }, pressed: { transform: [{ scale: k.pressed }] },
  stage: { overflow: 'hidden' }, head: { paddingHorizontal: k.gutter, gap: t.space.s8 }, stand: { flex: 1, width: '100%', minHeight: k.planArtHigh, marginTop: t.space.s8 }, standLittle: { flex: 0, flexBasis: 'auto', height: k.planArt, minHeight: 0 }, hill: { position: 'absolute', bottom: 0, left: 0, right: 0, marginTop: 0 },
  week: { flexDirection: 'row', justifyContent: 'space-between' }, day: { alignItems: 'center', gap: t.space.s2, minHeight: k.target },
  under: { paddingHorizontal: k.gutter, backgroundColor: skin.panel }, titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: t.space.s12 }, start: { marginTop: t.space.s14, marginBottom: t.space.s8 },
  places: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8, marginTop: t.space.s12, marginBottom: t.space.s8 }, move: { flexDirection: 'row', alignItems: 'center', gap: t.space.s14, minHeight: k.thumbRow, paddingVertical: t.space.s8 }, how: { gap: t.space.s8, paddingLeft: k.pebble + t.space.s14, paddingBottom: t.space.s14 }, cue: { flexDirection: 'row', gap: t.space.s8 },
  wait: { backgroundColor: skin.coralLand, borderRadius: k.blob, padding: t.space.s16, gap: t.space.s4, marginTop: t.space.s14 }, waitInk: { color: skin.ink },
  coachTop: { flexDirection: 'row', alignItems: 'center', gap: t.space.s16, paddingHorizontal: k.gutter, paddingBottom: k.hill + t.space.s12, backgroundColor: worldPalette.sun.sky[0] }, face: { width: k.coachFace, height: k.coachFace }, prompts: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8, marginTop: t.space.s16 },
  planTop: { minHeight: k.planTop, paddingHorizontal: k.gutter, paddingBottom: k.hill, overflow: 'hidden' }, planArt: { position: 'absolute', right: 0, bottom: 0, width: k.planArt, height: k.planArtHigh },
});
