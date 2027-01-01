// Open Mat 3D's Today, Plan, Coach and Progress. Few words, no boxes: colour worlds, pebbles and the body itself.
import { useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { Icon } from '../a/art';
import { Composer } from '../a/components';
import { fixtures } from '../a/generatedfixtures';
import { weekCounts } from '../a/model';
import { t, tabular } from '../a/theme';
import { StageBox, useApi, usePlayback, useStageHeight } from './app';
import { faceArt, standingArt } from './body/stillAssets';
import { COMPOSER_LIMIT, CREW, currentMove, entriesIn, planMoves, planTotals, setsOf, setWord, shorthand, spoken, TROUBLE } from './model';
import { k, skin, worldPalette } from './tokens';
import { CountUp, Credit, Crew, DotLine, Figurine, Hill, Link, MoveRow, NoticePill, Pebble, Pill, Push, Rise, useCalm, useRoomy, useSeen, Txt } from './ui';

function Notice({ tab }: { tab: 'today' | 'plan' | 'coach' }) {
  const { state, act } = useApi(), n = state.notice; if (!n || n.tab !== tab) return null;
  return <Rise key={n.text} style={s.notice}><NoticePill text={n.text} undo={n.undo} onUndo={() => act({ type: 'undo-short' })} testID="d-notice" /></Rise>;
}
/** The week as seven pebbles: done, today, planned, rest. */
function Week({ selected, onSelect }: { selected?: string; onSelect: (id: (typeof fixtures.days)[number]['id']) => void }) {
  const word = { done: 'done', today: 'today', planned: 'planned', rest: 'rest day' } as const;
  return (
    <View style={s.week} accessibilityRole="radiogroup" accessibilityLabel="This week">
      {fixtures.days.map((d, i) => (
        <Rise key={d.id} order={i} hop>
          <Pressable testID={`d-day-${d.id}`} accessibilityRole="radio" accessibilityState={{ checked: selected === d.id }} accessibilityLabel={`${d.long}, ${word[d.kind]}`} onPress={() => onSelect(d.id)} style={({ pressed }) => [s.day, pressed && s.pressed]}>
            <Txt role="caption" maxFontSizeMultiplier={1.15} style={s.soft}>{d.label}</Txt>
            <Pebble size={k.week} seed={i} color={d.kind === 'done' ? skin.sun : d.kind === 'rest' ? skin.cream : d.kind === 'today' ? skin.action : skin.quietLip} ring={selected === d.id ? skin.ink : undefined}>
              {d.kind === 'done' ? <Icon name="check" size={k.iconSmall} color={skin.sunInk} /> : <Txt role="bodyStrong" maxFontSizeMultiplier={1} style={[tabular, s.centre, d.kind === 'today' && s.onAction, d.kind === 'rest' && s.soft]}>{String(d.date)}</Txt>}
            </Pebble>
          </Pressable>
        </Rise>
      ))}
    </View>
  );
}

/* ---------------- Today ---------------- */

/** The first screen, before any scrolling, holds the week, today's workout with its start, and the group. */
export function TodayScreen() {
  const { state, act, top } = useApi(), moves = planMoves(state.plan), totals = planTotals(state.plan), n = state.session, [at, setAt] = useState(0), [picked, setPicked] = useState(false), m = n ? currentMove(state) : moves[Math.min(at, moves.length - 1)];
  const playback = usePlayback(m.id), height = useStageHeight(k.stage.today), tour = playback.playing && !picked && !n && !state.moves && !state.sheet, roomy = useRoomy();
  // The body goes through today's movements by itself until you pick one or pause it.
  useEffect(() => { if (!tour) return undefined; const id = setInterval(() => setAt((i) => (i + 1) % moves.length), k.tourMs); return () => clearInterval(id); }, [tour, moves.length]);
  return (
    <View testID="d-screen-today">
      <StageBox testID="d-stage" height={height + (roomy ? k.weekTop : 0)} move={m.id} playback={playback} show="glow" scene top={top + k.weekTop + (roomy ? k.greeting : 0)} hint>
        <View style={[s.head, { paddingTop: top }]} pointerEvents="box-none">
          <Txt role="sectionTitle" accessibilityRole="header">Hello, Alex!</Txt>
          <Week onSelect={(id) => act({ type: 'today-day', id })} />
        </View>
      </StageBox>
      <View style={s.under}>
        <View style={s.titleRow}>
          <Txt role="sectionTitle" accessibilityRole="header">Full-body strength</Txt>
          <Txt role="meta" style={[tabular, s.soft]}>{`${totals.minutes} min · ${totals.sets} sets`}</Txt>
        </View>
        {n ? (
          <View style={s.going} accessible testID="d-in-progress" accessibilityLabel={`Workout ${n.pausedAt ? 'paused' : 'in progress'}: ${n.status === 'complete' ? 'every set logged' : `${m.name}, set ${n.set} of ${setsOf(m, state.plan)}`}`}>
            <Figurine move={m.id} seed={1} selected size={k.todaySpot} art={k.todayArt} />
            <View style={s.fill}><Txt role="bodyStrong">{n.status === 'complete' ? 'Every set logged' : `${m.name} · set ${n.set} of ${setsOf(m, state.plan)}`}</Txt><Txt role="meta" style={[tabular, s.soft]}>{`${n.pausedAt ? 'Paused' : 'In progress'} · ${state.logged.length} of ${totals.sets} sets logged`}</Txt></View>
          </View>
        ) : (
          <View style={s.picks} accessibilityRole="radiogroup" accessibilityLabel="Today’s movements">
            {moves.map((x, i) => (
              <Rise key={x.id} order={i} hop><Pressable testID={`d-today-${x.id}`} accessibilityRole="radio" accessibilityState={{ checked: x === m }} accessibilityLabel={`${x.name}, ${spoken(x, state.plan)}`} onPress={() => { setAt(i); setPicked(true); }} style={({ pressed }) => (pressed ? s.pressed : null)}>
                <Figurine move={x.id} seed={i} selected={x === m} size={k.todaySpot} art={k.todayArt} />
              </Pressable></Rise>
            ))}
          </View>
        )}
        <Push label={n ? 'Keep going' : 'Let’s move'} onPress={() => act({ type: 'go', to: 'workout', now: Date.now() })} style={s.start} testID="d-start" />
        <Notice tab="today" />
        {state.plan === 'full' && !n ? <Link label="Only have 20 minutes?" onPress={() => act({ type: 'open-adjust', from: 'today' })} style={s.self} testID="d-short" /> : <View style={s.gap} />}
        <Pressable testID="d-crew" accessibilityRole="button" accessibilityLabel={`${CREW.name}: ${CREW.moved} of ${CREW.of} moved this week`} onPress={() => act({ type: 'open-sheet', sheet: 'crew' })} style={({ pressed }) => [s.crew, roomy && s.crewRoomy, pressed && s.pressed]}>
          <Crew of={CREW.of} moved={CREW.moved} />
          <View style={roomy ? s.middle : s.fill}><Txt role="bodyStrong">{CREW.name}</Txt><Txt role="meta" style={[tabular, s.soft]}>{`${CREW.moved} of ${CREW.of} moved this week`}</Txt></View>
          <Icon name="chevron-right" size={k.iconSmall} color={skin.soft} />
        </Pressable>
        <Rise style={s.block}>
          <Pressable testID="d-all-moves" accessibilityRole="button" accessibilityLabel="Meet all 12 movements" onPress={() => act({ type: 'open-moves', id: 'push-up' })} style={({ pressed }) => [s.meet, pressed && s.pressed]}>
            <View style={s.meetArt}>{(['push-up', 'pull-up', 'reverse-lunge'] as const).map((id, i) => <Rise key={id} order={i + 1} hop><Figurine move={id} seed={i + 1} /></Rise>)}</View>
            <View style={s.meetWords}><Txt role="bodyStrong">Meet all 12 movements</Txt><Icon name="chevron-right" size={k.iconSmall} color={skin.ink} /></View>
          </Pressable>
        </Rise>
      </View>
      <Credit />
    </View>
  );
}

/* ---------------- Plan ---------------- */

export function PlanScreen() {
  const { state, act, top } = useApi(), roomy = useRoomy(), day = fixtures.days.find((d) => d.id === state.selectedDay) ?? fixtures.days[0], plan = day.kind === 'today' ? state.plan : 'full', rest = day.kind === 'rest', totals = planTotals(plan);
  const record = day.kind === 'done' ? state.history.find((r) => r.day === `${day.label}, ${day.long.split(', ')[1]}`) : undefined, world = worldPalette[rest ? 'sun' : day.kind === 'done' ? 'leaf' : 'aqua'];
  return (
    <View testID="d-screen-plan">
      <View style={[s.planTop, { paddingTop: top + t.space.s8, backgroundColor: world.sky[1] }]}>
        <Txt role="pageTitle" accessibilityRole="header">{'Your week,\nyour pace.'}</Txt>
        {roomy ? null : <Image source={standingArt} style={s.planArt} resizeMode="contain" accessible={false} />}
      </View>
      <Hill />
      <View style={s.under}>
        <Week selected={day.id} onSelect={(id) => act({ type: 'select-day', id })} />
        <View key={`${day.id}:${plan}`} testID="d-plan-day">
          <Rise style={s.block}>
            <Txt role="sectionTitle" accessibilityRole="header">{rest ? `${day.long.split(',')[0]} is for resting.` : day.kind === 'today' ? 'Today' : day.long}</Txt>
            <Txt role="meta" style={[tabular, s.soft]}>{rest ? 'Next up: Friday.' : record ? `Done in ${record.min} min` : `${totals.minutes} min · ${totals.sets} sets`}</Txt>
          </Rise>
          {day.kind === 'today' ? <Notice tab="plan" /> : null}
          {rest ? <Push tone="quiet" label="See Friday" onPress={() => act({ type: 'select-day', id: 'fri' })} style={s.start} testID="d-see-friday" />
            : planMoves(plan).map((m, i) => <Rise key={m.id} order={i}><MoveRow move={m.id} name={m.name} detail={shorthand(m, plan)} spokenDetail={spoken(m, plan)} seed={i} onPress={() => act({ type: 'open-moves', id: m.id })} testID={`d-plan-${m.id}`} /></Rise>)}
          {day.kind === 'today' ? (
            <Rise style={s.start}>
              <Push label={state.session ? 'Keep going' : 'Let’s move'} onPress={() => act({ type: 'go', to: 'workout', now: Date.now() })} testID="d-plan-start" />
              {state.plan === 'full' && !state.session ? <Link label="Make it 20 minutes" onPress={() => act({ type: 'open-adjust', from: 'plan' })} style={s.self} testID="d-plan-short" /> : null}
            </Rise>
          ) : record ? <Link label="See the sets" icon="chevron-right" onPress={() => act({ type: 'open-history', id: record.id })} testID="d-plan-record" /> : null}
        </View>
      </View>
      <Credit />
    </View>
  );
}

/* ---------------- Coach ---------------- */

export function CoachScreen() {
  const { state, act, top } = useApi(), short = planTotals('short'), full = state.plan === 'full';
  return (
    <View testID="d-screen-coach">
      <View style={[s.coachTop, { paddingTop: top + t.space.s8 }]}>
        <Pebble size={k.coachBig} seed={1} color={worldPalette.sun.sky[1]}><Image source={faceArt} style={s.face} accessible={false} /></Pebble>
        <Txt role="pageTitle" accessibilityRole="header" style={s.fill}>{'Make it fit\nyour day.'}</Txt>
      </View>
      <Hill />
      <View style={s.under}>
        <Say who="coach" text={fixtures.seedLine} />
        <Rise order={2}>
          <View style={s.offer}>
            <View style={s.offerArt}>{planMoves('short').map((m, i) => <Rise key={m.id} order={i + 3} hop><Figurine move={m.id} seed={i} /></Rise>)}</View>
            <Txt role="bodyStrong" style={s.centre}>{`20 min · ${short.sets} sets`}</Txt>
          </View>
        </Rise>
        <Notice tab="coach" />
        {state.chat.map((c, i) => <Say key={i} who={c.who} text={c.text} />)}
        {state.session ? <View style={s.prompts}>{TROUBLE.map((x) => <Pill key={x.ask} label={x.ask} selected={false} role="button" onPress={() => act({ type: 'answer', ...x })} />)}</View> : null}
        {state.session ? <Push label="Back to my workout" onPress={() => act({ type: 'go', to: 'workout', now: Date.now() })} style={s.start} testID="d-coach-back" /> : null}
        <View style={s.prompts}>
          {full && !state.session ? <Pill label="I have 20 minutes" selected={false} role="button" onPress={() => act({ type: 'open-adjust', from: 'coach' })} testID="d-coach-short" /> : null}
          <Pill label="Why these movements?" selected={false} role="button" onPress={() => act({ type: 'explain' })} testID="d-coach-why" />
        </View>
      </View>
      <Credit />
    </View>
  );
}
export function Say({ who, text }: { who: 'coach' | 'user'; text: string }) {
  return <Rise><View style={[s.say, who === 'user' ? s.sayUser : s.sayCoach]} accessible accessibilityLabel={`${who === 'user' ? 'You' : 'Coach'}: ${text}`}><Txt role="body" style={who === 'user' ? s.onAction : null}>{text}</Txt></View></Rise>;
}
export function CoachComposer() {
  const { state, act } = useApi(), [focused, setFocused] = useState(false), long = state.composer.length > COMPOSER_LIMIT;
  return (
    <View style={s.composer} testID="d-composer">
      <Composer register={false} value={state.composer} focused={focused} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChange={(text) => act({ type: 'composer', text })} onSend={() => act({ type: 'send' })} />
      <Txt role="caption" style={s.soft}>{long ? `Keep messages under ${COMPOSER_LIMIT} characters.` : fixtures.footnote}</Txt>
    </View>
  );
}

/* ---------------- Progress ---------------- */

export function ProgressScreen() {
  const { state, act, top } = useApi(), playback = usePlayback('overhead-press'), height = useStageHeight(k.stage.progress), counts = weekCounts(state.history), total = state.history.length;
  const week = state.history.filter((r) => r.week === state.week), list = state.showAll ? state.history : state.history.slice(0, 3);
  return (
    <View testID="d-screen-progress">
      <StageBox testID="d-stage" height={height} move="overhead-press" playback={playback} marks={false} scene top={top + k.greeting} label="The 3D figure presses a bar overhead">
        <View style={[s.greeting, { paddingTop: top + t.space.s4 }]} pointerEvents="none"><Txt role="pageTitle" accessibilityRole="header">Look what adds up.</Txt></View>
      </StageBox>
      <View style={s.under}>
        {total === 0 ? (
          <Rise><Txt role="sectionTitle" accessibilityRole="header" style={s.centre}>Your first workout goes here.</Txt><Push label="Let’s move" onPress={() => act({ type: 'go', to: 'workout', now: Date.now() })} style={s.start} testID="d-progress-start" /></Rise>
        ) : (
          <View style={s.total}><CountUp role="stat" to={total} /><Txt role="body" style={s.shrink}>workouts in 4 weeks</Txt></View>
        )}
        <Weeks counts={counts} selected={state.week} onSelect={(w) => act({ type: 'select-week', week: w })} />
        {week.length ? <Rise key={state.week}><Txt role="meta" style={[tabular, s.soft, s.centre]} testID="d-week-summary">{`${week.length === 1 ? '1 workout' : `${week.length} workouts`} · ${setWord(week.reduce((n, r) => n + r.sets, 0))} · ${week.reduce((n, r) => n + r.min, 0)} min`}</Txt></Rise> : null}
        {total ? (
          <View style={s.block}>
            <Rise><Txt role="sectionTitle" accessibilityRole="header">Your workouts</Txt></Rise>
            {list.map((r, i) => (
              <Rise key={r.id} order={i % 3}>
                <Pressable testID={`d-history-${r.id}`} accessibilityRole="button" accessibilityLabel={`${r.day}, ${r.min} minutes, ${setWord(r.sets)}${r.partial ? ', part of the plan' : ''}`} onPress={() => act({ type: 'open-history', id: r.id })} style={({ pressed }) => [s.record, pressed && s.pressed]}>
                  <View style={s.fill}><Txt role="bodyStrong" style={tabular}>{r.day}</Txt><DotLine entries={entriesIn(state, r.id).map((e) => ({ move: e.move, sets: e.reps.length }))} /></View>
                  <Txt role="meta" style={[tabular, s.soft]}>{`${r.min} min`}</Txt><Icon name="chevron-right" size={k.iconSmall} color={skin.soft} />
                </Pressable>
              </Rise>
            ))}
            {total > 3 ? <Link label={state.showAll ? 'Show fewer' : `Show all ${total}`} icon={state.showAll ? 'chevron-up' : 'chevron-down'} expanded={state.showAll} onPress={() => act({ type: 'toggle-history' })} testID="d-history-toggle" /> : null}
          </View>
        ) : null}
      </View>
      <Credit />
    </View>
  );
}
/** Open Mat's weekly chart in this skin: one pebble for each workout, stacked by week. They drop into place when you reach them. */
function Weeks({ counts, selected, onSelect }: { counts: readonly number[]; selected: number; onSelect: (week: number) => void }) {
  const [ref, seen] = useSeen();
  return (
    <View ref={ref} style={s.chart} accessibilityRole="radiogroup" accessibilityLabel="Workouts each week">
      {fixtures.weeks.map((w, i) => (
        <Pressable key={w} testID={`d-week-${i}`} accessibilityRole="radio" accessibilityState={{ checked: i === selected }} accessibilityLabel={`Week of ${w}, ${counts[i]} ${counts[i] === 1 ? 'workout' : 'workouts'}`} onPress={() => onSelect(i)} style={({ pressed }) => [s.col, pressed && s.pressed]}>
          <Txt role="bodyStrong" maxFontSizeMultiplier={1.3} style={tabular}>{String(counts[i])}</Txt>
          <View style={s.stack}>{Array.from({ length: counts[i] }, (_, n) => <Drop key={n} go={seen} order={i * 2 + n}><Pebble size={k.unit} seed={i + n} color={i === selected ? skin.sun : worldPalette.aqua.sky[1]} ring={i === selected ? skin.ink : undefined} /></Drop>)}</View>
          <Txt role="caption" maxFontSizeMultiplier={1.15} style={i === selected ? null : s.soft}>{w}</Txt>
        </Pressable>
      ))}
    </View>
  );
}
function Drop({ go, order, children }: { go: boolean; order: number; children: ReactNode }) {
  const calm = useCalm(), y = useSharedValue(0);
  useEffect(() => { if (go) y.value = calm ? 1 : withDelay(order * k.stagger, withSpring(1, { stiffness: 260, damping: 16, mass: 0.9 })); }, [go, calm, order, y]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, y.value * 3), transform: [{ translateY: -k.drop * (1 - y.value) }] }));
  return <Reanimated.View style={style}>{children}</Reanimated.View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, centre: { textAlign: 'center' }, soft: { color: skin.soft }, onAction: { color: skin.onAction }, pressed: { transform: [{ scale: k.pressed }] },
  head: { paddingHorizontal: t.space.s16, alignItems: 'center' }, titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: t.space.s8 }, going: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 }, gap: { height: t.space.s14 }, middle: { alignItems: 'center' }, crewRoomy: { flexDirection: 'column', gap: t.space.s4 }, crew: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s12, minHeight: k.record },
  greeting: { alignItems: 'center', paddingHorizontal: k.gutter }, under: { backgroundColor: skin.panel, paddingHorizontal: k.gutter }, block: { marginTop: t.space.s24 }, self: { alignSelf: 'center' }, start: { marginTop: t.space.s14 }, notice: { marginTop: t.space.s12 },
  picks: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  week: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', marginTop: t.space.s4 }, day: { alignItems: 'center', gap: t.space.s4, minWidth: k.play },
  meet: { backgroundColor: worldPalette.coral.sky[0], borderRadius: k.meet, paddingTop: t.space.s8, paddingBottom: t.space.s14, alignItems: 'center' }, meetArt: { flexDirection: 'row' }, meetWords: { flexDirection: 'row', alignItems: 'center', gap: t.space.s4, marginTop: t.space.s8 },
  planTop: { paddingHorizontal: k.gutter, paddingBottom: k.hill + t.space.s12, minHeight: k.planTop, overflow: 'hidden' }, planArt: { position: 'absolute', right: t.space.s8, bottom: 0, width: k.planArt, height: k.planArtHigh },
  coachTop: { flexDirection: 'row', alignItems: 'center', gap: t.space.s16, paddingHorizontal: k.gutter, paddingBottom: k.hill + t.space.s12, backgroundColor: worldPalette.sun.sky[0] }, face: { width: k.coachFace, height: k.coachFace },
  say: { maxWidth: k.say, paddingHorizontal: t.space.s16, paddingVertical: t.space.s12, borderRadius: k.blob, marginTop: t.space.s8 }, sayCoach: { alignSelf: 'flex-start', backgroundColor: skin.quiet, borderBottomLeftRadius: t.space.s4 }, sayUser: { alignSelf: 'flex-end', backgroundColor: skin.action, borderBottomRightRadius: t.space.s4 },
  offer: { marginTop: t.space.s12 }, offerArt: { flexDirection: 'row', justifyContent: 'center', gap: t.space.s8 }, prompts: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8, marginTop: t.space.s16 },
  composer: { paddingHorizontal: k.gutter, paddingVertical: t.space.s8, gap: t.space.s4, backgroundColor: skin.panel },
  total: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', flexWrap: 'wrap', gap: t.space.s8 }, chart: { flexDirection: 'row', alignItems: 'flex-end', marginTop: t.space.s8, marginBottom: t.space.s8 }, col: { flex: 1, alignItems: 'center', gap: t.space.s4 }, stack: { flexDirection: 'column-reverse', gap: k.unitGap, minHeight: k.unit },
  record: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: k.record },
});
