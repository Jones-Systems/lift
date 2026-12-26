// Today: a masthead, the week, and one lead story set in a paper landscape. The movements stand along the hill like a
// path. While a workout runs, the same hill shows how far along you are.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { useApp } from '../lab/app';
import { GROUP, movement, SNACKS, UPCOMING, WEEK, type Day, type Member, type PlanItem } from '../lab/data';
import { useDevice } from '../lab/device';
import { clock, elapsedSeconds, isLogged, loggedCount, minutesFor, setCount, type Session } from '../lab/model';
import type { Entry } from '../lab/progress';
import { RevealScroll, useReveal } from '../lab/reveal';
import { useNow } from '../lab/useLab';
import { ArchWindow, BandEdge, Bud, faceTone, Hill, InkLine, inWords, Leaf, plural, Portrait, Posed, Sun, TeaCup, Toss, Unfurl, WavingHand, Week, Paper, type Crest } from './art';
import { paper } from './art.tokens';
import { drawEase, glide, Lay, LinkBtn, Primary, SetLine, Txt } from './kit';
import { stage, today as s } from './today.tokens';
import { c, move as motion } from './tokens';

export function Today() {
  const { state, act, reduceMotion } = useApp();
  const doneToday = state.history.find((entry) => entry.kind === 'workout' && entry.ago === 0) ?? null;
  const day = WEEK.find((d) => d.id === state.day) ?? WEEK[2];
  return (
    <RevealScroll reduceMotion={reduceMotion} testID="t1-today">
      <Masthead session={state.session} doneToday={doneToday !== null} />
      <Week picked={state.day} doneToday={doneToday !== null} onPick={(id) => act({ type: 'day', day: id })} />
      <Lead day={day} doneToday={doneToday} />
      <Movers doneToday={doneToday !== null} />
      <Snacks />
      <NextUp />
      <View style={s.foot} />
    </RevealScroll>
  );
}

function Masthead({ session, doneToday }: { session: Session | null; doneToday: boolean }) {
  const { short, large } = useDevice();
  const [hello, aside] = session ? ['Lovely work, Alex.', 'right in the middle of it']
    : doneToday ? ['Well done, Alex.', 'the rest of Wednesday is yours'] : ['Good morning, Alex.', 'Wednesday, a little of everything'];
  return (
    <View style={short ? s.mastheadShort : s.masthead}>
      <SetLine><Txt kind={short ? 'title' : 'cover'} accessibilityRole="header">{hello}</Txt></SetLine>
      <SetLine order={1}><Txt kind="aside" tone={c.clayInk} style={large ? s.asideLarge : short ? s.asideShort : s.aside}>{aside}</Txt></SetLine>
    </View>
  );
}

/* ---------------- the lead story ---------------- */

/** The page's own weather: each day has the sun a little further along. */
const SUN_AT: Record<Day['id'], number> = { mon: 0.16, tue: 0.27, wed: 0.38, thu: 0.5, fri: 0.62, sat: 0.74, sun: 0.86 };

/** One stage for every day, so the sun really travels from one day to the next and only the cast changes. */
function Lead({ day, doneToday }: { day: Day; doneToday: Entry | null }) {
  const { state, act } = useApp();
  const { figure } = useStage();
  const { session } = state;
  const toPlan = () => act({ type: 'go', to: 'plan' });
  const back = <Primary testID="t1-back-today" label="Back to today" onPress={() => act({ type: 'day', day: 'wed' })} />;

  if (day.kind === 'today' && session) return <Running session={session} day={day} />;
  const entry = day.kind === 'today' ? doneToday : day.kind === 'done' ? state.history.find((e) => e.kind === 'workout' && e.ago === 2) ?? null : null;
  if (entry) {
    return (
      <Story day={day} title={entry.title} line={`Done in ${entry.minutes} minutes, ${plural(entry.sets, 'set')}.`} allDone
        items={entry.moves.map((m, i) => ({ key: `${m.move}${i}`, move: m.move, sets: m.sets }))} figure={<Posed move="calf" {...figure} mode="celebrate" />}>
        <Primary testID="t1-see-entry" label={day.kind === 'today' ? 'See it in your history' : `See ${day.long} in your history`} onPress={() => act({ type: 'open-entry', id: entry.id })} />
      </Story>
    );
  }
  const workout = day.kind === 'today' ? state.workout : day.workout;
  if (!workout) return <Story day={day} items={[]} title="A day to rest" line={REST_LINES[day.id] ?? day.line} figure={<View style={s.fill}><View style={s.inFront}><TeaCup width={figure.width * 0.86} /></View></View>}>{back}</Story>;
  const { items, title } = workout;
  return (
    <Story day={day} items={items} title={title} line={sentence(items)} onTrail={toPlan}
      figure={<Posed move={items[0].move} {...figure} mode="loop" weight={items[0].sets[0].kg > 0} />}>
      {day.kind === 'today' ? <Primary testID="t1-start" label="Start today’s workout" hint="Shows what is in it first" onPress={() => act({ type: 'go', to: 'workout' })} />
        : <Primary testID="t1-see-day" label={`See ${day.long}’s plan`} onPress={toPlan} />}
    </Story>
  );
}
const sentence = (items: readonly PlanItem[]) => `${minutesFor(items)} minutes, ${plural(items.length, 'movement')}, ${plural(setCount(items), 'set')}.`;

function Running({ session, day }: { session: Session; day: Day }) {
  const { act } = useApp();
  const { figure } = useStage();
  const { item, set } = session.at;
  const it = session.items[item];
  const over = session.phase === 'done';
  return (
    <Story day={day} items={session.items} session={session} titleKind="title" lineKind="heading" title={over ? 'All finished' : movement(it.move).name}
      line={over ? 'Every set is done.' : `${session.phase === 'rest' ? 'Next, set' : 'Set'} ${set + 1} of ${it.sets.length}`}
      extra={<Elapsed session={session} />}
      figure={<Posed move={it.move} {...figure} mode={over ? 'celebrate' : 'loop'} weight={it.sets[set].kg > 0} />}>
      <Primary testID="t1-carry-on" label="Carry on" hint={`Back to ${session.title}`} onPress={() => act({ type: 'go', to: 'workout' })} />
    </Story>
  );
}
function Elapsed({ session }: { session: Session }) {
  const paused = session.pausedAt !== null;
  const now = useNow(!paused, 500);
  return (
    <View>
      <Txt kind="aside" tone={c.clayInk}>{`${clock(elapsedSeconds(session, now))} ${paused ? 'and paused' : 'so far'}`}</Txt>
      <Txt kind="aside" tone={c.clayInk}>{`${inWords(loggedCount(session))} of ${inWords(setCount(session.items))} sets`}</Txt>
    </View>
  );
}
const REST_LINES: Partial<Record<Day['id'], string>> = {
  tue: 'You rested, and that is when muscles grow.', thu: 'Nothing planned. A walk counts, if you fancy one.',
  sat: 'Potter, garden, wander. It all counts.', sun: 'Feet up. Monday can wait its turn.',
};

const useStage = () => { const { short, large } = useDevice(); return large ? stage.large : short ? stage.short : stage.tall; };

type StoryProps = {
  day: Day; items: readonly PlanItem[]; title: string; line: string; extra?: ReactNode; titleKind?: 'cover' | 'title'; lineKind?: 'lead' | 'heading';
  figure: ReactNode; session?: Session; allDone?: boolean; onTrail?: () => void; children: ReactNode;
};
/** Paper theatre: a window at the back, a far hill, the figure, then a near hill that the small figures pop up behind. */
function Story({ day, items, title, line, extra, titleKind = 'cover', lineKind = 'lead', figure, session, allDone = false, onTrail, children }: StoryProps) {
  const { width, short, large } = useDevice();
  const { reduceMotion } = useApp();
  const at = useStage();
  const n = Math.max(1, items.length);
  // The near hill climbs toward the window and dips at the page edge.
  const crest: Crest = (t) => at.crest - stage.rise * Math.sin(Math.PI * (t * 0.86 + 0.02)) + 5 * Math.sin(t * 9);
  const back: Crest = (t) => at.arch.height - stage.backDrop - 12 * Math.sin(Math.PI * (t * 0.7 + 0.24)) + 26 * Math.max(0, 0.5 - t);
  const foot: Crest = (t) => at.foot + 7 * Math.sin(t * 5.4 + 0.6);
  const slide = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { slide.value = reduceMotion ? 1 : withTiming(1, glide(motion.ink)); return () => cancelAnimation(slide); }, [reduceMotion, slide]);
  const far = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - slide.value) * -46 }, { translateY: (1 - slide.value) * 16 }] }));
  const near = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - slide.value) * 34 }, { translateY: (1 - slide.value) * 24 }] }));
  const cell = (width - 12) / Math.max(n, 4);
  const start = (width - cell * n) / 2;
  const spots = items.map((it, i) => { const x = start + cell * (i + 0.5); return { it, i, x, y: crest(x / width) }; });
  const names = items.map((it) => movement(it.move).short);
  // The cast of the stage: a new day, or a new movement, enters; the scenery stays.
  const cast = `${day.id}${session ? title : ''}`;
  const text = (
    <View key={cast} style={large ? s.storyTextLarge : [short ? s.storyTextShort : s.storyText, { width: at.text + 30 }]}>
      <SetLine order={1}><Txt kind={short ? 'title' : titleKind} accessibilityRole="header">{title}</Txt></SetLine>
      <SetLine order={2}><Txt kind={short && lineKind === 'lead' ? 'body' : lineKind} style={large ? undefined : { maxWidth: width - at.arch.width - stage.bleed + 4 }}>{line}</Txt></SetLine>
      {extra}
    </View>
  );
  return (
    <View style={short ? s.storyShort : s.story} testID="t1-lead">
      {large ? <>{text}<View style={s.largeButton}>{children}</View></> : null}
      <View style={{ height: large ? at.foot + 16 : at.button + 58 }}>
        <ArchWindow width={at.arch.width} height={at.arch.height} sun={SUN_AT[day.id]} cloud style={[s.free, large ? { left: (width - at.arch.width) / 2 } : { right: -stage.bleed }]} />
        {large ? null : <View style={s.free}>{text}</View>}
        <Reanimated.View style={[s.free, far]}><Hill width={width} over={stage.over} height={at.foot} crest={back} tone={paper.hillBack} foot={() => at.foot - 20} /></Reanimated.View>
        <View style={[s.free, { left: (large ? width / 2 : width + stage.bleed - at.arch.width / 2) - at.figure.width / 2, top: at.arch.height - stage.backDrop - at.figure.height + 2, width: at.figure.width, height: at.figure.height }]}><Lay key={cast} tilt={4} style={s.fill}>{figure}</Lay></View>
        {spots.map(({ it, i, x, y }) => {
          const now = session && session.phase !== 'done' && session.at.item === i;
          return <PopUp key={`${day.id}${it.key}`} order={i} left={x - cell / 2} bottom={y + 5} width={cell} height={at.small + 14} lit={Boolean(now)}><Posed move={it.move} width={cell - 8} height={at.small} weight={it.sets[0].kg > 0} /></PopUp>;
        })}
        <Reanimated.View style={[s.free, near]}><Hill width={width} over={stage.over} height={at.foot + 12} crest={crest} tone={c.sage} foot={foot} /></Reanimated.View>
        {session ? <Trail width={width} height={at.foot} spots={spots} session={session} /> : null}
        {large ? null : spots.map(({ it, i, x, y }) => (
          <View key={it.key} style={[s.label, { left: x - cell / 2, top: y + (session || allDone ? 6 : 10), width: cell }]}>
            {session || allDone ? <Ticks sets={it.sets.length} done={(set) => allDone || (session !== undefined && isLogged(session, { item: i, set }))} order={i} /> : null}
            <Txt kind="small" tone={session && session.at.item === i ? c.clayInk : c.ink} center>{names[i]}</Txt>
          </View>
        ))}
        {onTrail && items.length ? (
          <Pressable testID="t1-trail" accessibilityRole="button" accessibilityLabel={`In it: ${names.join(', ')}`} accessibilityHint="Opens the plan" onPress={onTrail}
            style={[s.free, { top: at.crest - at.small - 10, height: at.button - at.crest + at.small, width }]} />
        ) : null}
        {items.length ? null : <Orchard width={width} crest={crest} />}
        {items.length || large ? null : <View style={[s.restLink, { top: at.crest + 6 }]}><RestSnack /></View>}
        {large ? null : <View style={[s.storyButton, { top: at.button }]}>{children}</View>}
      </View>
      {large && !items.length ? <View style={s.largeList}><RestSnack /></View> : null}
      {large && items.length ? <View style={s.largeList}><Txt kind="body">{`${session ? `${loggedCount(session)} of ${setCount(items)} sets done. ` : 'In it: '}${names.join(', ')}.`}</Txt></View> : null}
    </View>
  );
}

/** Rest days grow a little orchard on the hill instead. */
function Orchard({ width, crest }: { width: number; crest: Crest }) {
  return (
    <>
      {stage.orchard.map(({ at, size, turn, tone }, i) => <Unfurl key={at} shown order={i} delay={260} size={size} turn={turn} tone={tone} vein={c.sage} style={[s.free, { left: at * width - size, top: crest(at) - size + 6 }]} />)}
    </>
  );
}
function RestSnack() {
  const { openSheet } = useApp();
  const snack = SNACKS[1];
  return <LinkBtn testID="t1-rest-snack" label="Or a two-minute snack" onPress={() => openSheet({ title: movement(snack.move).name, testID: 't1-snack-sheet', body: <SnackSheet id={snack.id} /> })} />;
}

/** Stands up from behind the near hill, one after another, like the pages of a pop-up book. */
function PopUp({ order, left, bottom, width, height, lit, children }: { order: number; left: number; bottom: number; width: number; height: number; lit: boolean; children: ReactNode }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withDelay(260 + order * motion.stagger, withTiming(1, glide(motion.rise))); return () => cancelAnimation(p); }, [reduceMotion, order, p]);
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * height }, { rotate: `${(1 - p.value) * -9}deg` }] }));
  return <View pointerEvents="none" aria-hidden style={[s.popMask, { left, top: bottom - height, width, height }]}><Reanimated.View style={[s.popped, up]}>{lit ? <View style={s.lit}><Sun size={width} glow={false} /></View> : null}{children}</Reanimated.View></View>;
}
/** Sets as small steps under each movement: a bud until it is logged, then a leaf. */
function Ticks({ sets, done, order }: { sets: number; done: (set: number) => boolean; order: number }) {
  return (
    <View aria-hidden style={s.ticks}>
      {Array.from({ length: sets }, (_, set) => (
        <View key={set} style={s.tick}>{done(set) ? <View style={s.spot}><Unfurl shown size={18} order={order * 2 + set} delay={motion.rise} turn={set % 2 ? 18 : -18} vein={c.sage} /></View> : <Bud size={11} tone={c.leaf} />}</View>
      ))}
    </View>
  );
}
/** The stem along the crest, inked in as far as you have got. */
function Trail({ width, height, spots, session }: { width: number; height: number; spots: readonly { x: number; y: number; it: PlanItem; i: number }[]; session: Session }) {
  const total = setCount(session.items);
  const share = total ? loggedCount(session) / total : 0;
  const [first, last] = [spots[0], spots[spots.length - 1]];
  const upTo = (part: number) => Array.from({ length: 25 }, (_, k) => {
    const x = first.x + (last.x - first.x) * part * (k / 24);
    const after = spots.findIndex((spot) => spot.x >= x);
    const b = spots[Math.max(1, after)] ?? last; const a = spots[Math.max(0, Math.max(1, after) - 1)] ?? first;
    const t = b.x === a.x ? 0 : (x - a.x) / (b.x - a.x);
    return [x, a.y + (b.y - a.y) * t + 1] as const;
  });
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`${loggedCount(session)} of ${total} sets done`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={loggedCount(session)} style={[s.free, { width, height }]}>
      <InkLine points={upTo(1)} shown width={width} height={height} tone={paper.bud} weight={3} />
      <InkLine points={upTo(share)} shown={share > 0} width={width} height={height} tone={c.green} weight={5} delay={motion.rise} />
    </View>
  );
}

/* ---------------- the group ---------------- */

function Movers({ doneToday }: { doneToday: boolean }) {
  const { short, large } = useDevice();
  const members = GROUP.members.map((m) => (m.you && doneToday ? { ...m, done: Math.min(m.goal, m.done + 1), line: 'Full-body today' } : m));
  const done = members.reduce((n, m) => n + m.done, 0);
  const left = GROUP.goal - done;
  const count = `${inWords(done)} done, ${left > 0 ? `${inWords(left)} to go` : 'goal reached'}`;
  const name = <><Txt kind="heading" accessibilityRole="header">{GROUP.name}</Txt><Txt kind="aside" tone={c.clayInk}>{count}</Txt></>;
  return (
    <View style={short ? s.moversWrapShort : s.moversWrap}>
      <Hedge members={members} done={done}>{large ? null : name}</Hedge>
      <View style={s.movers}>
        {large ? <View style={s.moversHead}>{name}</View> : null}
        {members.filter((m) => !m.you).map((m, i) => <Person key={m.id} member={m} order={i} />)}
      </View>
      <BandEdge tone={c.blush} height={22} under />
    </View>
  );
}
/**
 * The group's goal as a vine along the garden wall: everyone looks over it, a leaf hangs for each workout in its owner's
 * colour, and a bud for each still to come.
 */
function Hedge({ members, done, children }: { members: readonly Member[]; done: number; children: ReactNode }) {
  const { width } = useDevice();
  const { ref, shown } = useReveal();
  const { height, wall, leaf, face } = stage.hedge;
  const narrow = width < stage.hedge.narrowBelow;
  const step = narrow ? stage.hedge.stepNarrow : stage.hedge.step;
  const owners = members.flatMap((m) => Array.from({ length: m.done }, () => m.id));
  const crest: Crest = (t) => wall + 3 * Math.sin(t * 6.4 + 0.4) + 1.4 * Math.sin(t * 15);
  const slot = (i: number) => (i + 0.75) / (GROUP.goal + 0.3);
  const points = Array.from({ length: 41 }, (_, i) => { const t = (i / 40) * 1.04 - 0.02; return [t * width, crest(t)] as const; });
  return (
    <View ref={ref} style={{ height }}>
      {members.map((m, i) => {
        const left = stage.hedge.left + i * step;
        return <PopUp key={m.id} order={i + 4} left={left} bottom={crest((left + face / 2) / width) + 4} width={face} height={face + 6} lit={false}><Portrait id={m.id} size={face} bare /></PopUp>;
      })}
      <View style={[s.hedgeText, narrow && s.hedgeTextNarrow]}>{children}</View>
      <Hill width={width} height={height + 1} crest={crest} tone={c.blush} />
      <View accessible accessibilityRole="progressbar" accessibilityLabel={`${done} of ${GROUP.goal} workouts done together. You have done ${members[0].done}.`} aria-valuemin={0} aria-valuemax={GROUP.goal} aria-valuenow={done} pointerEvents="none" style={[s.free, { width, height }]}>
        <InkLine points={points} shown={shown} width={width} height={height} weight={3.4} />
        {Array.from({ length: GROUP.goal }, (_, i) => {
          const x = slot(i) * width;
          const y = crest(slot(i));
          return owners[i]
            ? <Unfurl key={i} shown={shown} order={i} delay={420} size={leaf} turn={i % 2 ? 158 : 196} tone={faceTone(owners[i])} vein={c.blush} style={[s.free, { left: x - leaf, top: y - leaf }]} />
            : <View key={i} style={[s.free, { left: x - 8, top: y + 1, transform: [{ rotate: i % 2 ? '168deg' : '192deg' }] }]}><Bud size={16} tone={c.leaf} /></View>;
        })}
      </View>
    </View>
  );
}

function Person({ member, order }: { member: Member; order: number }) {
  const { state, act, reduceMotion } = useApp();
  const { large } = useDevice();
  const cheered = state.cheered.includes(member.id);
  const [beat, setBeat] = useState(0);
  const hello = useSharedValue(0);
  const raised = useSharedValue(cheered ? 1 : 0);
  const nod = useAnimatedStyle(() => ({ transform: [{ rotate: `${hello.value * -5}deg` }] }));
  const wave = useAnimatedStyle(() => ({ opacity: raised.value > 0 ? 1 : 0, transform: [{ translateY: (1 - raised.value) * stage.portrait * 0.8 }, { rotate: `${8 + hello.value * 20}deg` }] }));
  const cheer = () => {
    act({ type: 'cheer', id: member.id });
    setBeat((n) => n + 1);
    raised.value = reduceMotion ? 1 : withTiming(1, glide(motion.rise * 0.6));
    if (!reduceMotion) hello.value = withSequence(...[1, -1, 1, -0.7, 0].map((to) => withTiming(to, glide(stage.hello, drawEase))));
  };
  return (
    <Lay order={order} tilt={order % 2 ? 1.4 : -1.4}>
      <View style={[s.person, order % 2 ? s.personOut : s.personIn, large && s.personLarge]}>
        <View style={s.portrait}>
          <View style={s.waveMask}><Reanimated.View style={[s.hand, wave]}><WavingHand id={member.id} size={stage.hand} /></Reanimated.View></View>
          <Reanimated.View style={nod}><Portrait id={member.id} size={stage.portrait} /></Reanimated.View>
        </View>
        <View style={s.personText}>
          <View style={s.personName}>
            <Txt kind="heading">{member.name}</Txt>
            <View accessible accessibilityLabel={`${member.done} of ${member.goal} workouts`} style={s.leaves}>
              {Array.from({ length: member.goal }, (_, i) => <View key={i} style={s.leafSlot}>{i < member.done ? <Leaf size={14} turn={14} tone={faceTone(member.id)} vein={c.blush} style={s.free} /> : <Bud size={12} tone={faceTone(member.id)} />}</View>)}
            </View>
          </View>
          <Txt kind="small" tone={cheered ? c.clayInk : c.soft} accessibilityLiveRegion="polite">{cheered ? `${member.name} is waving back` : member.line}</Txt>
        </View>
        <View>
          <View style={s.tossFrom}><Toss beat={beat} /></View>
          <Pressable testID={`t1-cheer-${member.id}`} accessibilityRole="button" aria-selected={cheered} accessibilityLabel={cheered ? `You cheered ${member.name}. Cheer again` : `Cheer ${member.name}`} onPress={cheer}
            style={({ pressed }) => [s.cheer, cheered && s.cheered, pressed && s.cheerPressed]}>
            <Txt kind="strong" tone={c.greenDeep}>{cheered ? 'Cheered' : 'Cheer'}</Txt>
          </Pressable>
        </View>
      </View>
    </Lay>
  );
}

/* ---------------- snacks and what is next ---------------- */

const SNACK_PAPER = [{ tone: c.butter, cut: 'leafy' }, { tone: c.sky, cut: 'slab' }, { tone: c.sage, cut: 'leafy' }] as const;
/** Snacks saved today read back from the history, so the leaf on a card is always true. */
const eatenToday = (history: readonly Entry[], name: string) => history.some((entry) => entry.kind === 'snack' && entry.ago === 0 && entry.title === `${name}s`);

function Snacks() {
  const { state, openSheet } = useApp();
  const { large } = useDevice();
  return (
    <View style={s.snacks}>
      <View style={s.snacksHead}>
        <SetLine><Txt kind="title" accessibilityRole="header">Exercise snacks</Txt></SetLine>
        <Txt kind="aside" tone={c.clayInk}>for the gaps between other things</Txt>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.snackRow}>
        {SNACKS.map((snack, i) => {
          const { name } = movement(snack.move);
          const done = eatenToday(state.history, name);
          return (
            <Lay key={snack.id} order={i} tilt={i % 2 ? -2.4 : 2.4}>
              <Pressable testID={`t1-snack-${snack.id}`} accessibilityRole="button" accessibilityLabel={`${name}, ${snack.minutes} minutes. ${snack.line}${done ? '. Done today' : ''}`}
                onPress={() => openSheet({ title: name, testID: 't1-snack-sheet', body: <SnackSheet id={snack.id} /> })} style={({ pressed }) => [s.snack, i % 2 === 1 && s.snackTall, large && s.snackLarge, pressed && s.pressed]}>
                <Paper tone={SNACK_PAPER[i % 3].tone} cut={SNACK_PAPER[i % 3].cut} flip={i === 2} />
                <View aria-hidden style={s.snackFigure}><Posed move={snack.move} {...stage.snack.figure} /></View>
                <View>
                  <Txt kind="heading">{snack.line}</Txt>
                  <Txt kind="small" tone={c.soft}>{done ? 'Done today' : `${name}, ${snack.minutes} min`}</Txt>
                </View>
                {done ? <View style={s.snackDone}><Unfurl shown size={24} turn={28} vein={c.butter} /></View> : null}
              </Pressable>
            </Lay>
          );
        })}
      </ScrollView>
    </View>
  );
}

function SnackSheet({ id }: { id: string }) {
  const { act, closeSheet } = useApp();
  const snack = SNACKS.find((x) => x.id === id) ?? SNACKS[0];
  const m = movement(snack.move);
  const { arch, figure } = stage.sheet;
  return (
    <View style={s.sheet}>
      <ArchWindow {...arch} page={c.sheet} sun={0.24} style={s.sheetArch}><View style={s.inFront}><Posed move={snack.move} {...figure} mode="loop" /></View></ArchWindow>
      <Steps steps={m.steps} />
      <Txt kind="aside" tone={c.clayInk}>{m.why}</Txt>
      <Primary testID="t1-snack-done" label={`Done, add ${snack.minutes} minutes`} onPress={() => { act({ type: 'snack', id: snack.id }); closeSheet(); }} />
    </View>
  );
}
/** The three steps, with large serif numerals. */
export function Steps({ steps }: { steps: readonly string[] }) {
  return (
    <View style={s.steps}>
      {steps.map((step, i) => <View key={step} style={s.step}><Txt kind="title" tone={c.clay} style={s.stepNumber}>{i + 1}</Txt><Txt kind="body" style={s.stepText}>{step}</Txt></View>)}
    </View>
  );
}

function NextUp() {
  const { act } = useApp();
  const { large } = useDevice();
  const next = UPCOMING[0];
  const { arch, figure } = stage.next;
  const { items, title, note } = next.workout;
  return (
    <View style={[s.next, large && s.nextLarge]}>
      <ArchWindow {...arch} sky={c.blush} sun={0.7} style={large ? undefined : s.nextArch}><View style={s.inFront}><Posed move={items[0].move} {...figure} /></View></ArchWindow>
      <View style={large ? s.nextTextLarge : s.nextText}>
        <Txt kind="aside" tone={c.clayInk}>{next.when}</Txt>
        <Txt kind="heading" accessibilityRole="header">{title}</Txt>
        <Txt kind="body" tone={c.soft}>{`${note} About ${minutesFor(items)} minutes.`}</Txt>
        <LinkBtn testID="t1-see-plan" label="See what’s coming" onPress={() => act({ type: 'go', to: 'plan' })} />
      </View>
    </View>
  );
}
