// One filmed set. Play it once and everything that matters shows at its moment, on the person's own body, without a tap.
// Under it: each rep with what was off in it, and one thing to try. During a workout the rest clock stays in view.
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { PanResponder, ScrollView, View } from 'react-native';
import { fits } from '../../core/care';
import { sayDay, TODAY } from '../../core/dates';
import { allDone, endRest, nameOf, plural } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Empty, Icon, IconButton, Note, Row, Rows, SheetBody, Stack, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { CoachButton } from '../../Shell';
import { Points } from '../account/parts';
import { clock, useNow } from '../workout/parts';
import { Film } from './Film';
import { before, change, credits, keptOf, leftOf, SAMPLE_MOVE, useAsk, useKept, useLooking, withKept, type Film as Kept } from './keep';
import { changed, REPS, repsOf, rules, startOf, endOf, THINGS, things, whereIs, why, worthTrying, readingOf, type MomentId, type Rep, type Thing } from './judge';
import { Answer, FilmBox, Lines, PlainAnswers } from './Lines';
import { Mark } from './Mark';
import { sizes, times } from './tokens';
import { usePlay } from './usePlay';

/** As wide as the picture can be and still leave room for the answers beside it. */
export function useFilmWidth() { const { width, short, roomy } = useLook(); return Math.round(short ? sizes.filmShort : roomy ? sizes.filmRoomy : Math.min(sizes.film, width * 0.56)); }

export function Review({ p }: { p: Params }) {
  const [k] = useKept(), film = k.films.find((x) => x.id === p.id) ?? (p.id ? undefined : k.films.find((x) => x.is === 'ready')); useLooking();
  if (!film) return <Around><Empty title="This film isn’t here any more">It was deleted. What you logged is still in your workouts.</Empty></Around>;
  return film.is === 'ready' ? <Ready key={film.id} film={film} /> : film.is === 'looking' ? <Waiting film={film} /> : film.is === 'no' ? <NotUsable film={film} /> : <Before film={film} />;
}

/* ---------------- around every moment of it ---------------- */

/** The rest or the workout that goes on meanwhile. One tap goes back to it. */
function Meanwhile() {
  const { s, back } = useForm(), { showing } = useSpot(), live = s.live, now = useNow(showing && !!live), styles = useStyles(); if (!live || allDone(live)) return null;
  const left = live.phase === 'rest' && live.restEnds !== null ? Math.max(0, live.restEnds - (live.pausedAt ?? now)) : 0;
  return <Tap testID="meanwhile" label={left ? `${Math.ceil(left / 1000)} seconds of rest left. Back to your workout` : 'Back to your workout'} onPress={back} style={styles.while}><Icon name={left ? 'timer' : 'dumbbell'} tone="action" box={size.iconSmall} /><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.3}>{left ? `Rest ${clock(left + 999)}` : 'Workout'}</Txt></Tap>;
}
function Around({ film, stage, children, footer, scroll }: { /** Lets a tap further down bring the film back into view. */ scroll?: RefObject<ScrollView | null>; film?: Kept; stage?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const styles = useStyles(), { back } = useForm(), { top, bottom } = useSpot(), { short, roomy } = useLook(), flow = short && roomy;
  return <View testID="form-review" style={[styles.page, { paddingTop: top }]}>
    <View style={styles.bar}><IconButton bare icon="chevron-left" label="Back" testID="cover-close" onPress={back} /><Meanwhile /><CoachButton small /></View>
    <ScrollView ref={scroll} testID="form-review-scroll" style={styles.fill} contentContainerStyle={styles.grow}>
      {film ? <View style={styles.head}><Txt role={short ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{nameOf(film.move)}</Txt><Txt tone="soft">{[`Set ${film.set}${film.of ? ` of ${film.of}` : ''}`, plural(film.reps, 'rep'), film.date === TODAY ? '' : sayDay(film.date)].filter(Boolean).join(', ')}</Txt></View> : null}
      {stage ? <View style={styles.stage}>{stage}</View> : null}
      <View style={[styles.panel, { paddingBottom: footer && !flow ? space.s24 : bottom + space.s16 }]}>{children}{flow ? footer : null}</View>
    </ScrollView>
    {footer && !flow ? <View style={[styles.foot, { paddingBottom: bottom }]}>{footer}</View> : null}
  </View>;
}
/** Deleting is one tap, and Undo puts it back. */
function FilmRows({ film }: { film: Kept }) {
  const { go, back, change: say } = useForm();
  return <Rows>{film.is === 'ready' ? <Row icon="info" testID="how-judged" title="How this is judged" sub="The same lines and rules every time" onPress={() => go('form-judged')} /> : null}
    <Row icon="lock" title="Only on this phone" sub="Nobody else can see this film" />
    <Row icon="trash-2" testID="film-delete" tone="stop" title="Delete this film" sub={film.is === 'ready' ? 'And its review' : undefined} plain onPress={() => { back(); say('Film deleted.', (f) => withKept(f, { films: keptOf(f).films.filter((x) => x.id !== film.id) })); }} /></Rows>;
}
const SampleLine = ({ film }: { film: Kept }) => (film.move === SAMPLE_MOVE ? null : <Txt role="meta" tone="soft">Sample film: this clip shows a bodyweight squat.</Txt>);

/* ---------------- kept, waiting, or not usable ---------------- */

/** What it costs, what is left, and that a film that can’t be judged is free. */
export function Cost({ n = 1 }: { n?: number }) {
  const [k] = useKept(), left = leftOf(k);
  return <Txt role="meta" tone="soft" testID="cost">{left ? `Uses ${credits(n)}. You have ${left} left. If we can’t see you well enough, it’s free.` : 'You have no credits left. Your film stays here until you want it looked at.'}</Txt>;
}
function Before({ film }: { film: Kept }) {
  const ask = useAsk(), styles = useStyles(), { go } = useForm(), [k] = useKept(), wide = useFilmWidth(), [run, setRun] = useState<{ from: number; to: number } | null>(null), [frame, setFrame] = useState(startOf(film.part) + 24), none = !leftOf(k);
  return <Around film={film} stage={<View style={styles.alone}><FilmBox width={wide} sees={film.sees}><Film frame={frame} run={run} onFrame={setFrame} onEnd={() => setRun(null)} label="Your film" /></FilmBox>
    <Tap testID="film-play" label={run ? 'Pause' : 'Play your film'} onPress={() => setRun(run ? null : { from: startOf(film.part), to: endOf(film.part) })} style={styles.play}><Icon name={run ? 'pause' : 'play'} tone="onAction" /></Tap></View>}
    footer={<>{none ? <Button testID="get-credits" label="Add credits" onPress={() => go('add-credits', { why: 'review' })} /> : <Button testID="get-review" icon="person-standing" label="Get my form review" onPress={() => ask(film.id)} />}<Cost /></>}>
    <Txt role="sectionTitle">Kept for when you’re ready</Txt><Txt tone="soft">It has not been looked at yet. Ask now, later today or next week.</Txt><SampleLine film={film} /><FilmRows film={film} />
  </Around>;
}
const STEPS = ['Finding each rep', 'Measuring your lowest points', 'Checking it against your own goals'];
function Waiting({ film }: { film: Kept }) {
  const styles = useStyles(), wide = useFilmWidth(), { back, s } = useForm(), now = useNow(true), at = Math.min(STEPS.length - 1, Math.floor(((now - (film.at ?? now)) / times.look) * STEPS.length)), frame = startOf(film.part) + 24;
  return <Around film={film} stage={<View style={styles.alone}><FilmBox width={wide} sees={film.sees}><Film frame={frame} run={null} onFrame={() => {}} onEnd={() => {}} />{at > 0 ? <Lines frame={frame} held={null} sees={film.sees} width={wide} /> : null}</FilmBox></View>}
    footer={<Button kind="quiet" testID="review-leave" label={s.live ? 'Back to my workout' : 'Leave it for now'} onPress={back} />}>
    <View accessibilityLiveRegion="polite" testID="looking" style={styles.steps}><Txt role="sectionTitle">Looking at your set</Txt>{STEPS.map((x, i) => <View key={x} style={styles.step}><Icon name={i < at ? 'circle-check' : i === at ? 'circle-dot' : 'circle-dashed'} tone={i <= at ? 'action' : 'soft'} /><Txt role={i === at ? 'bodyStrong' : 'body'} tone={i > at ? 'soft' : 'ink'} style={styles.grow}>{x}</Txt></View>)}</View>
    <Txt tone="soft">A few seconds. You can leave, and it will be here when you come back.</Txt>
  </Around>;
}
export const FIXES = ['Step back until your head and feet are in view', 'Put the phone to your side, at hip height', 'Face a window or a light, not away from it'];
function NotUsable({ film }: { film: Kept }) {
  const styles = useStyles(), wide = useFilmWidth(), { s, go, back, set } = useForm(), live = s.live, next = live && !allDone(live) && live.moves[live.at].id === film.move;
  const again = () => { if (live && film.of) { back(); set((f) => withKept(endRest(f), { begin: true })); } else go('film', { id: film.move }); };
  return <Around film={film} stage={<View style={styles.alone}><FilmBox width={wide} sees="none"><Film frame={startOf(film.part) + 24} run={null} onFrame={() => {}} onEnd={() => {}} label="Your film. Your legs are out of view." /></FilmBox></View>}
    footer={<>{live && film.of && !next ? null : <Button testID="film-again" icon="camera" label={live && film.of ? `Film set ${live.set + 1}` : 'Film it again'} onPress={again} />}{live ? <Button kind="plain" small label="Back to my workout" onPress={back} /> : null}</>}>
    <Txt role="sectionTitle">We couldn’t see enough of you</Txt><Note icon="check">This one was free. No credit was used, and your set is still logged.</Note><Points icon="camera" list={FIXES} /><FilmRows film={film} />
  </Around>;
}

/* ---------------- the review ---------------- */

const order: MomentId[] = ['down', 'low', 'up'];
function Ready({ film }: { film: Kept }) {
  const { s, go, back, set, say } = useForm(), { roomy, calm, short } = useLook(), styles = useStyles(), wide = useFilmWidth(), [k, keep] = useKept(), reps = useMemo(() => repsOf(film.part, film.sees), [film.part, film.sees]), lower = fits(s, film.move);
  const ideas = worthTrying(reps, lower), old = before(k, film), oldReps = useMemo(() => (old ? repsOf(old.part, old.sees) : null), [old]), mine = k.trying?.move === film.move ? k.trying.what : undefined, [what, setWhat] = useState<Thing | undefined>(mine && ideas.includes(mine) ? mine : ideas[0]), idea = what ?? ideas[0];
  const [first] = useState(() => (idea ? whereIs(reps, idea) : { rep: 0, at: 'low' as MomentId })), play = usePlay(reps, first, !calm && !film.seen), { rep, moment, held } = play, live = s.live, next = !!live && !allDone(live) && live.moves[live.at].id === film.move && film.of > 0, scroll = useRef<ScrollView>(null), see = (n: number, at: MomentId) => { play.see(n, at); scroll.current?.scrollTo({ y: 0, animated: !calm }); };
  useEffect(() => { if (!film.seen) keep(change(k, film.id, { seen: true })); }, [film.seen, film.id, k, keep]);
  const use = () => { if (!idea) return; set((f) => withKept(next ? endRest(f) : f, { trying: { move: film.move, what: idea, from: film.id } })); back(); if (!next) say(`Saved for your next ${nameOf(film.move).toLowerCase()}.`); };
  const answers = <View accessibilityLiveRegion="polite" testID="answers" style={roomy ? styles.answersTall : styles.answers}><View><Txt role={short ? 'button' : 'sectionTitle'}>{moment.name}</Txt><Txt role="meta" digits>{`Rep ${rep.n} of ${reps.length}`}</Txt></View>{moment.readings.filter((r) => r.look !== 'plain').map((r) => <Answer key={r.id} r={r} wide={roomy} />)}<PlainAnswers list={moment.readings.filter((r) => r.look === 'plain')} /></View>;
  // What someone was working on comes first. Otherwise this set does, and the one before it after that.
  const since = oldReps && old ? <Change now={reps} was={oldReps} film={film} old={old} mine={mine} lower={lower} /> : null;
  return <Around film={film} scroll={scroll} stage={<><View style={[styles.beside, roomy && styles.under]}>
      <FilmBox width={wide} sees={film.sees}><Film frame={play.frame} run={play.run} onFrame={play.onFrame} onEnd={play.onEnd} label={`Your film, rep ${rep.n}. ${moment.name}`} /><Lines frame={play.frame} held={held} sees={film.sees} width={wide} /></FilmBox>{answers}</View>
      <PlayBar play={play} /></>}
    footer={next ? <Button testID="use-it" icon="play" label={idea ? `Start set ${live!.set + 1} with this in mind` : `Start set ${live!.set + 1}`} onPress={idea ? use : () => { set(endRest); back(); }} /> : undefined}>
    {film.sees === 'some' ? <Note kind="care" icon="eye-off" title="Your feet were out of view">So we couldn’t judge your chest lean or measure your knee angle. The rest is below. This review was free.</Note> : null}
    {mine ? since : null}
    <View style={styles.part}>
      <View><Txt role="sectionTitle" accessibilityRole="header">{reps.length > 1 ? 'Your reps' : 'What was off'}</Txt><Txt tone="soft">{reps.length > 1 ? 'A mark means something was off. Tap a rep.' : 'Tap one to see it in your film.'}</Txt></View>
      {reps.length < 2 ? null : <View accessibilityRole="radiogroup" accessibilityLabel="Reps" style={[styles.reps, roomy && styles.repsTall]}>{reps.map((r, i) => <RepCell key={r.n} rep={r} on={i === play.i} onPress={() => see(i, r.off[0]?.at ?? 'low')} />)}</View>}
      {rep.off.length ? <Rows label={`What was off in rep ${rep.n}`}>{rep.off.map(({ at, reading }) => <Row key={reading.id} testID={`see-${reading.id}`} left={<Mark look={reading.look} way={reading.way} />} title={`${reading.name}: ${reading.words.toLowerCase()}`} sub={`Rep ${rep.n}, ${moment.id === at && held ? 'showing now' : rep.moments.find((m) => m.id === at)!.name.toLowerCase()}`} plain right={<View style={styles.see}><Icon name="play" tone="action" box={size.iconSmall} />{roomy ? null : <Txt role="bodyStrong" tone="action">See it</Txt>}</View>} spoken={`${reading.name}, ${reading.words}. See it in rep ${rep.n}`} onPress={() => see(play.i, at)} />)}</Rows>
        : <Note icon="check">{`Nothing to fix in rep ${rep.n}.`}</Note>}
    </View>
    {idea ? <View style={styles.advice} testID="advice"><View style={styles.idea}><Txt role="meta" tone="action">{next ? 'One thing to try next set' : 'One thing to try next time'}</Txt><Txt role="sectionTitle">{things[idea].title}</Txt></View><Txt>{`${why(reps, idea)} ${things[idea].cue}`}</Txt>
      <View style={styles.adviceEnd}>{next ? null : <Button small testID="use-it" label={k.trying?.move === film.move && k.trying.what === idea ? 'Saved for next time' : 'Keep for next time'} disabled={k.trying?.move === film.move && k.trying.what === idea} onPress={use} />}{ideas.filter((x) => x !== idea).map((x) => <Button key={x} small kind="quiet" testID={`try-${x}`} label={things[x].instead} style={styles.onSoft} onPress={() => { const to = whereIs(reps, x); setWhat(x); see(to.rep, to.at); }} />)}</View></View>
      : <Note icon="check" title="Keep doing it just like this">Nothing was off in any rep.</Note>}
    {mine ? null : since}
    {lower ? null : <Txt role="meta" tone="soft">We left out going lower, because of what you told us is sore or hard for you.</Txt>}
    <Txt role="meta" tone="soft">The limits are samples. A coach hasn’t checked them yet.</Txt><SampleLine film={film} />
    <FilmRows film={film} />
  </Around>;
}
/** The rep on one line: down, the lowest point, and up. Tap a part to go there, or slide along it. */
function PlayBar({ play }: { play: ReturnType<typeof usePlay> }) {
  const styles = useStyles(), { rep, frame, playing, moment } = play, { roomy, narrow } = useLook(), wide = useRef(1), from = useRef(0), now = useRef(play); now.current = play;
  const names: Record<MomentId, string> = { down: 'Down', low: narrow || roomy ? 'Low' : 'Lowest', up: 'Up' }, ends: Record<MomentId, [number, number]> = { down: [rep.from, rep.low - 4], low: [rep.low - 4, rep.low + 4], up: [rep.low + 4, rep.to] };
  const pan = useMemo(() => PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { from.current = now.current.frame; }, onPanResponderMove: (_, g) => now.current.drag(from.current + (g.dx / wide.current) * (now.current.rep.to - now.current.rep.from)) }), []);
  return <View style={styles.playBar}><Tap testID="play" label={playing ? 'Pause' : `Play rep ${rep.n}`} onPress={playing ? play.stop : play.play} style={styles.play}><Icon name={playing ? 'pause' : 'play'} tone="onAction" /></Tap>
    <View onLayout={(e) => { wide.current = Math.max(1, e.nativeEvent.layout.width); }} {...pan.panHandlers} style={styles.parts}>{order.map((id) => { const m = rep.moments.find((x) => x.id === id)!, [a, b] = ends[id], on = m.id === moment.id, full = Math.min(1, Math.max(0, (frame - a) / (b - a))), worst = m.readings.find((r) => r.look === 'far') ?? m.readings.find((r) => r.look === 'bit');
      return <Tap key={id} testID={`moment-${id}`} role="radio" chosen={on} label={`${m.name}${worst ? `, ${worst.name}, ${worst.words}` : ''}`} onPress={() => play.see(play.i, id)} style={[styles.partTap, id === 'low' && styles.partLow]}><View style={styles.track}><View style={[styles.trackIn, { width: `${full * 100}%` }]} /></View><View style={styles.partName}>{worst ? <Mark small look={worst.look} way={worst.way} /> : null}<Txt role={on ? 'bodyStrong' : 'body'} numberOfLines={1} maxFontSizeMultiplier={1.4}>{names[id]}</Txt></View></Tap>; })}</View></View>;
}
function RepCell({ rep, on, onPress }: { rep: Rep; on: boolean; onPress: () => void }) {
  const styles = useStyles();
  return <Tap testID={`rep-${rep.n}`} role="radio" chosen={on} label={`Rep ${rep.n}. ${rep.off.length ? rep.off.map((x) => `${x.reading.name}, ${x.reading.words}`).join('. ') : 'Good'}`} onPress={onPress} style={[styles.rep, on && styles.repOn]}><Txt role="bodyStrong" digits numberOfLines={1}>{`Rep ${rep.n}`}</Txt><View style={styles.marks}>{rep.off.length ? rep.off.map((x) => <Mark key={x.reading.id} small look={x.reading.look} way={x.reading.way} />) : <Mark small look="good" />}</View></Tap>;
}
/** The same lines and the same rules on both sets, so they can be put side by side. */
function Change({ now, was, film, old, mine, lower }: { now: Rep[]; was: Rep[]; film: Kept; old: Kept; mine?: Thing; lower: boolean }) {
  const styles = useStyles(), all = THINGS.filter((x) => lower || x !== 'depth'), head = mine && all.includes(mine) ? mine : all.find((x) => changed(was, now, x).better) ?? all[0], x = changed(was, now, head), also = all.find((y) => y !== head && changed(was, now, y).better), names = film.date === old.date ? [`Set ${old.set}`, `Set ${film.set}`] : ['Before', 'Now'];
  return <View style={styles.change} testID="change"><View style={styles.idea}><Txt role="meta" tone="action">{mine ? `You tried: ${things[head].short.toLowerCase()}` : 'Since your last film'}</Txt><Txt role="sectionTitle">{x.title}</Txt></View>
    {[was, now].map((list, i) => <View key={names[i]} accessible accessibilityLabel={`${names[i]}, ${i ? x.is : x.was}`} style={styles.changeRow}><Txt role={i ? 'bodyStrong' : 'body'} digits style={styles.changeName}>{names[i]}</Txt><View style={styles.marks}>{list.map((r) => { const y = readingOf(r, head); return <Mark key={r.n} look={y.look} way={y.way} />; })}</View><Txt role="meta" digits style={styles.grow}>{i ? x.is : x.was}</Txt></View>)}
    <Txt tone="soft">{x.words}{also ? ` ${changed(was, now, also).words}` : ''}</Txt>{(film.part === 3) !== (old.part === 3) ? <Txt role="meta" tone="soft">Sample: these are two clips of two people.</Txt> : null}</View>;
}

/* ---------------- how it is judged ---------------- */

export function Judged() {
  const styles = useStyles(), { roomy } = useLook(), { down, above } = rules, rows: [string, string, string][] = [['Time down', `${down.least} to ${down.most} seconds`, 'From when you start to move to your lowest point'], ['Depth', 'Level or lower', 'The line from your hip to your knee'], ['Chest lean', 'Your own', 'Worked out from how your legs are bent. Longer thighs need more lean'], ['Hips and chest', 'Together', 'They should come up at the same time'], ['Hip angle, knee angle, time up', 'Just shown', 'Not judged']];
  return <SheetBody testID="judged">
    <View style={styles.key}>{([['good', 'none', 'Good'], ['bit', 'up', 'A bit off'], ['far', 'up', 'Too far off'], ['close', 'none', 'Too close to call'], ['unseen', 'none', 'Couldn’t see']] as const).map(([look, way, name]) => <View key={name} style={styles.keyItem}><Mark look={look} way={way} /><Txt role="meta">{name}</Txt></View>)}</View>
    <Rows>{rows.map(([name, goal, what]) => <Row key={name} title={name} sub={roomy ? goal : what} right={roomy ? undefined : goal} />)}</Rows>
    <Stack gap="s8"><Txt role="bodyStrong">Too close to call</Txt><Txt>{`No film is exact. Within ${above.near}° of a limit, or ${down.near} seconds, we say so and don’t guess. A change smaller than that isn’t called a change.`}</Txt></Stack>
    <Stack gap="s8"><Txt role="bodyStrong">The same every time</Txt><Txt>Every film of this movement uses the same points, the same side of your body, the same moment and the same limits. The yellow line goes straight up through the middle of your foot. It is there to help you see. It is never judged.</Txt></Stack>
    <Stack gap="s8"><Txt role="bodyStrong">What it can’t tell you</Txt><Txt>From the side it can’t see if your back rounds, if your knees cave in, or if one side works harder. It can’t tell why something hurts. If it hurts, stop.</Txt></Stack>
    <Txt role="meta" tone="soft">The limits are samples until a coach has checked them. In these sample clips the points were measured from the film by software, and none was placed by hand. The clips are from Pexels. The one in the woods is by olia danilevich.</Txt>
  </SheetBody>;
}
const useStyles = makeStyles(({ c, short, roomy, narrow }) => ({
  page: { flex: 1, backgroundColor: c.stage }, fill: { flex: 1 }, grow: { flexGrow: 1, flexShrink: 1 }, bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space.s12, paddingRight: size.gutter }, while: { minHeight: size.buttonSmall, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s16, borderRadius: size.chip, backgroundColor: c.panel },
  head: { paddingHorizontal: size.gutter, paddingBottom: short ? space.s8 : space.s12 }, stage: { paddingHorizontal: size.gutter, gap: short ? space.s8 : space.s12, paddingBottom: short ? space.s8 : space.s12 }, alone: { alignItems: 'center' },
  beside: { flexDirection: 'row', gap: space.s12 }, under: { flexDirection: 'column', alignItems: 'center', gap: space.s12 }, answers: { flex: 1, minWidth: 0, gap: short ? space.s4 : space.s8 }, answersTall: { alignSelf: 'stretch', gap: space.s8 },
  panel: { flexGrow: 1, backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, paddingHorizontal: size.gutter, paddingTop: short ? space.s16 : space.s20, gap: space.s20 }, foot: { backgroundColor: c.page, paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s8 },
  play: { ...sizes.play, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center', marginTop: 0 }, playBar: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, parts: { flex: 1, flexDirection: 'row', gap: space.s8 }, partTap: { flex: 1, minWidth: 0, ...sizes.partTap, justifyContent: 'center', gap: space.s8 }, partLow: { flexGrow: 1 }, track: { ...sizes.part, backgroundColor: c.stageDeep, overflow: 'hidden' }, trackIn: { height: '100%', backgroundColor: c.action }, partName: { flexDirection: 'row', alignItems: 'center', gap: space.s4 },
  part: { gap: space.s12 }, reps: { flexDirection: 'row', gap: space.s8 }, repsTall: { flexWrap: 'wrap' as const }, rep: { flexGrow: 1, flexBasis: roomy ? '40%' : 0, ...sizes.rep, borderRadius: size.card, backgroundColor: c.panel, borderWidth: sizes.repEdge, borderColor: c.line, alignItems: 'center', justifyContent: 'center', gap: space.s4, paddingVertical: space.s8 }, repOn: { borderColor: c.action, backgroundColor: c.chosen }, marks: { flexDirection: 'row', alignItems: 'center', ...sizes.marks }, see: { flexDirection: 'row', alignItems: 'center', gap: space.s4 },
  advice: { backgroundColor: c.stage, borderRadius: size.radius, padding: short ? space.s16 : space.s20, gap: space.s12 }, idea: { gap: space.s2 }, adviceEnd: { flexDirection: 'row', flexWrap: 'wrap' as const, gap: space.s8 }, onSoft: { backgroundColor: c.panel },
  change: { gap: space.s8 }, changeRow: { flexDirection: 'row', flexWrap: 'wrap' as const, alignItems: 'center', gap: space.s12, ...sizes.row }, changeName: roomy ? {} : sizes.table, steps: { gap: space.s12 }, step: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  key: { flexDirection: 'row', flexWrap: 'wrap' as const, columnGap: space.s20, rowGap: space.s8 }, keyItem: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minWidth: narrow ? '40%' : undefined },
}));
