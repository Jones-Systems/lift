// Learning: short reads as marks with their minutes, a movement taken a step at a time, and how a movement lines up, rep by rep.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { useCamera } from '../../whole/areas/learn/Clip';
import { checksOf, feelName, thingOf, useLearn, watches, type Check } from '../../whole/areas/learn/data';
import { answerFor, fits, helpFor, mayChoose, suitable, whyNot } from '../../whole/core/care';
import { sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { cuesFor, nameOf, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import { CueLine } from './Cues';
import { View0 } from './Film';
import { useGlance, useOpen } from './glance';
import { Aside, Main, Next, Opens, Title } from './more';
import { Band, Big, Flat, Link, Part, Steady } from './parts';
import { sizes } from './tokens';

/* ---------------- short reads ---------------- */

const reads: { id: string; title: string; minutes: number; move: string; words: string[] }[] = [
  { id: 'start', title: 'How heavy should it feel?', minutes: 1, move: 'goblet-squat', words: ['Pick a weight you could lift two or three more times when the set ends.', 'If your last reps look different from your first, go a little lighter next set. If you could easily keep going, add 5 lb next time.', 'Some days the same weight feels heavier. Sleep, food and stress all change it. Going lighter that day still counts.'] },
  { id: 'brace', title: 'Keeping your middle firm', minutes: 1, move: 'dead-bug', words: ['Breathe in so your ribs widen all the way around. Then firm up your middle, as if someone were about to nudge you.', 'Keep that feeling as you lower and lift. Breathe out on the harder half.', 'No need to suck your stomach in, or to hold your breath for a whole set.'] },
  { id: 'rest', title: 'Why rest days count', minutes: 1, move: 'glute-bridge', words: ['You get stronger between workouts, while your body repairs. Most people do well with a day between lifting days.', 'A walk, some stretching or a five minute session is fine on a rest day.'] },
];
export function Learn({ p }: { p: Params }) {
  const { s } = useForm(), open = useOpen(), styles = useStyles(), { narrow } = useLook(), [k, keep] = useLearn(), [row, setRow] = useState<string | null>(p.id ?? null), w = todays(s), soon = w && !w.done ? w.moves.map((m) => m.id) : [], own = [...new Set([...soon, ...s.favorites])].filter((id) => fits(s, id)), list = (own.length ? own : suitable(s).filter((m) => m.level === 1).map((m) => m.id)).slice().sort((a, b) => Number(!!helpFor(s, a)) - Number(!!helpFor(s, b)) || timesDone(s, a).length - timesDone(s, b).length).slice(0, 5);
  return <Flat testID="learn"><Main gap="wide"><Title>Learn</Title>
    <Part title="Short reads"><View>{reads.map((r) => { const read = k.read.includes(r.id); return <Opens key={r.id} testID={`read-${r.id}`} land={p.id === r.id} big title={r.title} sub={read ? 'You read this' : undefined} left={<View style={[styles.minutes, read && styles.read]}><Steady to={1.2}>{read ? <Icon name="check" tone="onAction" /> : <Txt role="bodyStrong" digits>{`${r.minutes}`}</Txt>}</Steady>{read ? null : <Steady to={1}><Txt role="caption">min</Txt></Steady>}</View>} open={row === r.id} onPress={() => setRow(row === r.id ? null : r.id)}>
      {r.words.map((x) => <Txt key={x}>{x}</Txt>)}{fits(s, r.move) ? <Opens title={`Try it: ${nameOf(r.move).toLowerCase()}`} sub="A few slow ones" left={<Pic id={r.move} box={sizes.pic} plain />} onPress={() => open('practice', { id: r.move })} /> : null}{read ? null : <Button kind="quiet" testID="article-done" label="I’ve read this" onPress={() => { keep({ read: [...k.read, r.id] }); setRow(null); }} />}</Opens>; })}</View></Part>
    {s.profile.onHold ? <Aside>Check with a doctor before you practice. You can still read.</Aside> : <Part title="Practice without weights"><Txt tone="soft">{soon.length ? 'Two minutes each. The ones in today’s workout come first.' : 'Two minutes each. Nothing is logged.'}</Txt><View>{list.map((id) => <Opens key={id} testID={`practice-${id}`} title={nameOf(id)} sub={helpFor(s, id) ?? movementById[id].everyday} left={<Pic id={id} box={narrow ? sizes.picSmall : sizes.pic} plain />} onPress={() => open('practice', { id })} />)}</View></Part>}
  </Main><Band><View><Opens testID="to-alignment" title="Alignment" sub="Ten reps, and see which ones lined up" onPress={() => open('alignment')} /><Opens testID="to-library" title="All movements" sub="By name, body part or equipment" onPress={() => open('library')} /></View></Band></Flat>;
}

/* ---------------- a movement, a step at a time ---------------- */

/** The person, and every step in view. The one to do now is large. Nothing is logged. */
export function Practice({ p }: { p: Params }) {
  const { s, back } = useForm(), open = useOpen(), styles = useStyles(), { floor } = useGlance(), { short } = useLook(), [at, setAt] = useState(0), m = movementById[p.id];
  if (!m || !mayChoose(s, m.id)) return <Flat testID="practice"><Main><Title sub={!m ? undefined : s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, m.id)}. It can wait.`}>{m ? 'Leave this one for now' : 'This movement isn’t here'}</Title></Main></Flat>;
  const last = at === m.steps.length, help = answerFor(s, m.id), amount = m.start.seconds ? 'Now hold it for ten seconds' : m.perSide ? 'Now three slow ones on each side' : 'Now five slow ones';
  return <Flat testID="practice" floor={floor} foot={<Next testID={last ? 'practice-done' : 'practice-next'} label={last ? 'Done' : at === m.steps.length - 1 ? 'Try it all' : 'Next step'} onPress={last ? back : () => setAt(at + 1)} onBack={at ? () => setAt(at - 1) : undefined} />}><Main><Title sub="Use a light weight, or none.">{m.name}</Title>{help.is === 'help' ? <Aside tone="plain">{help.help}</Aside> : null}</Main>
    <View style={short ? sizes.personShort : sizes.bigShort}><Person id={m.id} /></View>
    <Main>{m.steps.map((x, i) => <Tap key={x} testID={`step-${i}`} role="radio" chosen={i === at} label={`Step ${i + 1}. ${x}`} onPress={() => setAt(i)} style={styles.step}><View style={[styles.number, i < at && styles.read, i === at && styles.numberNow]}><Steady to={1.2}>{i < at ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : <Txt role="bodyStrong" digits>{`${i + 1}`}</Txt>}</Steady></View><View style={styles.grow}>{i === at ? <Big as={sizes.cue}>{x}</Big> : <Txt tone="soft">{x}</Txt>}</View></Tap>)}
      {last ? <View accessibilityLiveRegion="polite" style={styles.try}><Big as={sizes.menu}>{amount}</Big>{cuesFor(s, m.id).filter((x) => !x.hidden).slice(0, 3).map((x) => <CueLine key={x.text} text={x.text} />)}<Txt role="bodyStrong" tone="care">{m.care}</Txt><Link testID="practice-felt" label="Say how it felt" onPress={() => { back(); open('felt', { id: m.id, date: TODAY }); }} /></View> : null}</Main></Flat>;
}

/* ---------------- alignment ---------------- */

const REPS = 10, when = (c: Check) => (c.date === TODAY ? 'Today' : shortDate(c.date)), low = (x: string) => `${x[0].toLowerCase()}${x.slice(1)}`;
/** Ten reps as ten dots, filled where the rep lined up. */
function Reps({ label, good, of, now }: { label: string; good: number; of: number; now?: boolean }) {
  const styles = useStyles(); return <View accessible accessibilityLabel={`${label}, ${good} of ${of} reps lined up`} style={styles.reps}><Txt role="meta" tone={now ? 'ink' : 'soft'} digits style={styles.when}>{label}</Txt><View style={styles.dots}>{Array.from({ length: of }, (_, i) => <View key={i} style={[styles.dot, i < good && (now ? styles.dotNow : styles.dotWas)]} />)}</View><Txt role={now ? 'bodyStrong' : 'meta'} tone={now ? 'ink' : 'soft'} digits>{`${good}`}</Txt></View>;
}
const Looks = ({ id, checks }: { id: string; checks: readonly Check[] }) => { const styles = useStyles(), [now, ...before] = checks; return <View style={styles.looks}>{watches(id).map((words, i) => <View key={words}><Txt role="bodyStrong">{words}</Txt><Reps now label={when(now)} good={now.good[i]} of={now.reps} />{before.slice(0, 2).map((c) => <Reps key={c.id} label={when(c)} good={c.good[i]} of={c.reps} />)}</View>)}</View>; };
/** What moved most since the first check, in one line. */
function changed(id: string, checks: readonly Check[]): string {
  const now = checks[0], first = checks.at(-1)!, names = watches(id), up = names.map((_, i) => now.good[i] - first.good[i]), i = up.indexOf(Math.max(...up)), weak = now.good.indexOf(Math.min(...now.good)), watch = now.good[weak] < now.reps ? `One to watch: ${low(names[weak])}.` : 'Every rep lined up.';
  return checks.length < 2 ? `Your first check. ${watch}` : up[i] > 0 ? `${names[i]} more often now: ${now.good[i]} of ${now.reps}, up from ${first.good[i]}.` : `About the same as before. ${watch}`;
}
export function Alignment({ p }: { p: Params }) {
  const { s } = useForm(), open = useOpen(), styles = useStyles(), { narrow } = useLook(), [k, keep] = useLearn(), [row, setRow] = useState<string | null>(p.id ?? null), seen = [...new Set([...k.checks].sort((a, b) => b.date.localeCompare(a.date)).map((c) => c.move))], done = [...new Set(s.sessions.flatMap((x) => x.moves.map((m) => m.id)))], more = [...new Set([...(p.id ? [p.id] : []), ...s.favorites, ...(todays(s)?.moves.map((m) => m.id) ?? []), ...done, ...suitable(s).filter((m) => m.level === 1).map((m) => m.id)])].filter((id) => !seen.includes(id) && (fits(s, id) || id === p.id)).slice(0, 5);
  const one = (id: string) => { const checks = checksOf(k, id), ok = mayChoose(s, id), total = checks[0]?.good.reduce((n, x) => n + x, 0); return <Opens key={id} testID={`align-${id}`} land={p.id === id} big={!!checks.length} title={nameOf(id)} sub={checks.length ? `${sayDay(checks[0].date)}. ${Math.round(total! / 3)} of ${checks[0].reps} reps lined up` : helpFor(s, id) ?? undefined} left={<Pic id={id} box={narrow ? sizes.picSmall : sizes.pic} plain />} open={row === id} onPress={() => setRow(row === id ? null : id)}>
    {checks.length ? <><Txt>{changed(id, checks)}</Txt><Looks id={id} checks={checks} /></> : <View><Txt tone="soft">The camera counts the reps where each of these holds:</Txt>{watches(id).map((x) => <Txt key={x} role="bodyStrong">{x}</Txt>)}</View>}
    {ok ? <Button testID="align-start" label={checks.length ? 'Check again' : 'Check it'} onPress={() => open('align-check', { id })} /> : <Aside>{s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, id)}. Your checks are kept.`}</Aside>}
    {checks.length ? <View>{checks.map((c) => <View key={c.id} style={styles.past}><Txt tone="soft" style={styles.grow}>{`Check from ${low(sayDay(c.date)).replace(/^[a-z]+day/, (x) => `${x[0].toUpperCase()}${x.slice(1)}`)}`}</Txt><IconButton bare icon="trash-2" tone="soft" label={`Delete the check from ${sayDay(c.date)}`} onPress={() => keep({ checks: k.checks.filter((y) => y !== c) }, 'Check deleted.')} /></View>)}</View> : null}<Link label="How to do it" onPress={() => open('movement', { id })} /></Opens>; };
  return <Flat testID="alignment"><Main gap="wide"><Title sub="Do ten reps in front of your phone and see which ones lined up. You are only compared with your own earlier checks.">Alignment</Title>{seen.length ? <View>{seen.map(one)}</View> : null}{more.length ? <Part title={seen.length ? 'Check another' : 'Choose one to check'}><View>{more.map(one)}</View></Part> : null}<Txt role="meta" tone="soft">Nothing records until you start. Video stays on your phone and is not saved.</Txt></Main></Flat>;
}
/** Set the phone down, do ten reps, and watch ten marks fill. */
export function AlignCheck({ p }: { p: Params }) {
  const { s, back } = useForm(), open = useOpen(), styles = useStyles(), { floor } = useGlance(), [k, keep] = useLearn(), [can, allow] = useCamera(), [state, setState] = useState<'set' | 'on' | 'done'>('set'), [n, setN] = useState(0), id = p.id ?? 'goblet-squat', old = checksOf(k, id).filter((c) => c.date !== TODAY), names = watches(id), help = answerFor(s, id);
  useEffect(() => { if (state !== 'on') return undefined; const timer = setInterval(() => setN((x) => Math.min(REPS, x + 1)), 900); return () => clearInterval(timer); }, [state]);
  useEffect(() => { if (state === 'on' && n >= REPS) { const timer = setTimeout(() => setState('done'), 500); return () => clearTimeout(timer); } return undefined; }, [n, state]);
  if (!mayChoose(s, id)) return <Flat testID="align-check"><Main><Title sub={s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, id)}. It can wait.`}>Leave this one for now</Title></Main></Flat>;
  const made: Check = { id: `c-new-${k.checks.length + 1}`, move: id, date: TODAY, reps: n, good: names.map((_, i) => Math.min(n, Math.round(((old[0]?.good[i] ?? 7 + (i % 2)) + (i === 1 ? 1 : 0)) * (n / REPS)))) };
  if (state === 'done') return <Flat testID="align-check" floor={floor} foot={<Next testID={n ? 'align-keep' : 'align-again'} label={n ? 'Keep this check' : 'Try again'} onPress={n ? () => { back(); keep({ checks: [made, ...k.checks.filter((c) => !(c.move === id && c.date === TODAY))] }, `${nameOf(id)} is checked.`); } : () => { setN(0); setState('set'); }} />}><Main><Title sub={n ? changed(id, [made, ...old]) : 'Step back until all of you is in view, then start again.'}>{n ? nameOf(id) : 'No reps seen'}</Title>{n ? <><Looks id={id} checks={[made, ...old]} /><Txt role="meta" tone="soft">Sample counts. This shows how reps looked, not whether anything is wrong.</Txt><Link testID="align-drop" label="Don’t keep it" onPress={back} /></> : null}</Main></Flat>;
  const act = !can ? { id: 'camera-allow', label: 'Turn on the camera', go: allow } : state === 'set' ? { id: 'align-go', label: 'Start', go: () => { setN(0); setState('on'); } } : { id: 'align-stop', label: 'Stop here', go: () => setState('done') };
  return <Flat testID="align-check" floor={floor} foot={<Next testID={act.id} label={act.label} onPress={act.go} />}><Main><Title sub={state === 'on' ? 'Go at your own pace. Stop any time.' : can ? 'We can see all of you.' : 'Form counts the reps that line up. The camera is off until you turn it on.'}>{state === 'on' ? 'Ten easy reps' : nameOf(id)}</Title>{help.is === 'help' ? <Aside tone="plain">{help.help}</Aside> : null}</Main>
    <View0 move={id} on={can} playing={state === 'on' || !can}></View0>
    <Main>{state === 'on' ? <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${n} of ${REPS}`} style={styles.seen}>{Array.from({ length: REPS }, (_, i) => <View key={i} style={[styles.big, i < n && styles.dotNow]} />)}<Txt role="button" digits>{`${n}`}</Txt></View> : null}{state === 'on' ? null : ['Stand your phone against something, at about hip height.', 'Step back until your head and feet are in view.', 'Use a light weight or none.'].map((x, i) => <View key={x} style={styles.step}><View style={styles.number}><Steady to={1.2}><Txt role="bodyStrong" digits>{`${i + 1}`}</Txt></Steady></View><Txt style={styles.grow}>{x}</Txt></View>)}{can ? <Txt role="meta" tone="soft">Sample camera view. Video is not saved.</Txt> : null}<Opens title="Something hurts" sub="Stop there, and show us where" onPress={() => { back(); open('sore'); }} /></Main></Flat>;
}

/* ---------------- a kept clip ---------------- */

export function Clip({ p }: { p: Params }) {
  const { back } = useForm(), { floor } = useGlance(), [k, keep] = useLearn(), x = k.felt.find((y) => y.id === p.id), thing = x && thingOf(k, x.of);
  if (!x?.clip) return <Flat testID="clip"><Main><Title>This clip is deleted</Title></Main></Flat>;
  return <Flat testID="clip" floor={floor} foot={<Next testID="clip-delete" kind="stop" label="Delete this clip" onPress={() => { back(); keep({ felt: k.felt.map((y) => (y === x ? { ...y, clip: undefined } : y)) }, 'Clip deleted.'); }} />}><Main><Title sub={[shortDate(x.date), x.feel && low(feelName(x.feel)), `${x.clip} seconds`].filter(Boolean).join(', ')}>{thing?.name ?? nameOf(x.of)}</Title></Main><View0 move={thing?.move ?? x.of} on={false} /><Main>{x.words ? <Txt role="bodyStrong">{`“${x.words}”`}</Txt> : null}<Txt role="meta" tone="soft">Only on this phone. Sample picture.</Txt></Main></Flat>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, minutes: { ...sizes.countMark, backgroundColor: c.quietDown, alignItems: 'center', justifyContent: 'center' }, read: { backgroundColor: c.action }, step: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target }, number: { ...sizes.round, backgroundColor: c.quietDown, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }, numberNow: { backgroundColor: c.panel, borderWidth: sizes.stroke, borderColor: c.action }, try: { gap: space.s12, paddingTop: space.s8 },
  looks: { gap: space.s16 }, reps: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space.s8, minHeight: sizes.tickMark.height }, when: { minWidth: sizes.barLabel.width }, dots: { flexDirection: 'row', gap: sizes.markGap }, dot: { ...sizes.setDot, backgroundColor: c.quietDown }, dotNow: { backgroundColor: c.action }, dotWas: { backgroundColor: wash.glow }, past: { flexDirection: 'row', alignItems: 'center' },
  seen: { flexDirection: 'row', alignItems: 'center', gap: sizes.markGap }, big: { ...sizes.seenDot, backgroundColor: c.quietDown },
}));
