// The hand-over from first launch, the few things asked first, and the place to pick up again.
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { TODAY } from '../../whole/core/dates';
import { todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Chips, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { BEFORE, DOORS, MINUTES, nearby, places, STEADY, warnings } from '../before';
import { checks, figureOf, kindName } from '../checks';
import { Muscles } from '../Muscles';
import { useCheck } from '../useCheck';
import { Lead } from './Lead';
import { CheckLine, Quiet, Signs, Yourself } from './parts';
import { moreOf } from './plan';
import { Main, Pick, Scene, Under } from './Scene';
import { at, sized } from './tokens';

const STANDS = 'calf-raise';
const standing = <Lead id={STANDS} mode="starts" label="The person who leads you" />;

/** Two equal ways on. Later, the place to pick up. */
export function Start(_: { p: Params }) {
  const { s, go, home } = useForm(), c = useCheck(), { start } = useWorkout(), { short } = useLook(), { height } = useWindowDimensions(), styles = useStyles(), w = todays(s), close = { label: 'Close', testID: 'check-close', onPress: () => home() };
  const well = moreOf(s).unwellOn, another = !!well && well !== TODAY;
  const easy = () => { c.patch({ later: true }); home(); if (w && !w.done && !s.profile.onHold) start(w); };
  if (c.unwell) return <Scene testID="check-start" person={standing} end={close} say="Another day is fine" more="What you did is kept. Your plan starts easy until then. From tomorrow you can pick it up here." foot={another ? <Main label="I’m well again" testID="well-again" onPress={() => { c.patch({ unwell: false, ready: false }); go('check-before'); }} /> : <Main label="Go to Today" testID="to-today" onPress={() => home()} />} also={<Quiet label="When to get help" testID="to-help" onPress={() => go('get-help')} />} />;
  const begun = c.ready && Object.keys(c.said).length > 0, next = c.next, left = c.left.length;
  if (begun && next) return <Scene testID="check-start" person={<Lead id={figureOf(s, next.id)} mode="plays" label={`${next.name}, shown by a person`} />} names={figureOf(s, next.id)} flat={figureOf(s, next.id).startsWith('check-side')} end={close} line={<CheckLine of={c.mine.length} done={c.doneCount} />} kicker="Next" say={next.name} more={`${c.doneCount} done. ${left === 1 ? 'One' : left} to go, whenever you like.`}
    foot={<Main label="Carry on" icon="play" testID="check-go" onPress={() => go('check-do', { id: next.id })} />} also={<View style={at.middleRow}><Quiet label="All seven" testID="see-all" onPress={() => go('check-list')} /><Quiet label="What we know so far" testID="so-far" onPress={() => go('check-results', { step: 'all' })} /></View>} />;
  if (begun) return <Scene testID="check-start" person={standing} end={close} say={c.applied ? 'Your plan follows your check' : 'You’ve done them all'} sentence foot={<Main label={c.applied ? 'See what changed' : 'See your results'} onPress={() => go(c.applied ? 'check-plan' : 'check-results')} />} also={<Quiet label="See every answer" testID="see-all" onPress={() => go('check-results', { step: 'all' })} />} />;
  return <Scene testID="check-start" wash="hello" full sheet hero={<View style={[styles.hello, { height: height * (height < 600 ? 0.18 : short ? 0.26 : 0.32) }]}><View style={at.close}><Lead id="check-shoulders" mode="plays" label="A person raising both arms at a wall" /></View><View style={styles.names}><Muscles id="check-shoulders" column /></View></View>} end={close} say={DOORS.title} sentence more={DOORS.same} flow also={<Quiet label="See the seven checks" testID="see-all" onPress={() => go('check-list')} />}
    foot={<Under><Door title={DOORS.check.name} sub={DOORS.check.sub} testID="door-check" onPress={() => go(c.ready ? 'check-do' : 'check-before')} /><Door title={DOORS.easy.name} sub={DOORS.easy.sub} testID="door-easy" onPress={easy} /></Under>} />;
}
/** Both look the same, because neither is the lesser one. */
function Door({ title, sub, onPress, testID }: { title: string; sub: string; onPress: () => void; testID: string }) {
  const styles = useStyles(), { scale } = useLook();
  return <Tap testID={testID} label={`${title}. ${sub}`} onPress={onPress} down={styles.doorDown} style={styles.door}><View style={at.grow}><Txt role="bodyStrong" tone="action" style={sized('side', scale)}>{title}</Txt><Txt>{sub}</Txt></View><Icon name="chevron-right" tone="action" /></Tap>;
}

/** After a warning sign, or while workouts wait for a doctor. Nothing here offers exercise, now or later. */
export function Held() {
  const { go, home } = useForm();
  return <Scene testID="check-held" person={standing} end={{ label: 'Close', testID: 'check-close', onPress: () => home() }} say="Your workouts are on hold" sentence more="Talk with a doctor before you go on. Anything you did here is kept." foot={<Main label="When to get help" testID="to-help" onPress={() => go('get-help')} />} also={<Quiet label="Go to Today" testID="to-today" onPress={() => home()} />} />;
}

const ORDER = ['well', 'steady', 'hurts', 'near'] as const;
/** Four short questions. Nothing starts until they are answered. */
export function Before({ p }: { p: Params }) {
  const { go, back } = useForm(), c = useCheck(), asked = ORDER.indexOf(p.step as 'well'), [i, setI] = useState(Math.max(0, asked)), step = ORDER[i], [hurts, setHurts] = useState(c.hurts), { short, roomy } = useLook(), styles = useStyles();
  const ill = (sign: boolean) => { c.remember({ unwellOn: TODAY }); if (sign) c.warned(); else c.patch({ unwell: true }); back(); go(sign ? 'get-help' : 'unwell'); }, on = () => setI(i + 1);
  // Only No keeps standing on one leg in. The other answers say so first, and an earlier answer to it goes.
  const steady = (fell: 'no' | 'yes' | 'unsure') => { c.patch({ fell }); if (fell === 'no') on(); else c.say('balance', null); }, careful = c.fell === 'yes' || c.fell === 'unsure';
  const shared = { testID: 'check-before', person: standing, look: 'head' as const, onBack: () => (i ? setI(i - 1) : back()), beside: BEFORE.title, beat: step };
  if (step === 'well') return <Scene {...shared} say={BEFORE.well} sentence flow foot={<Under><Main label="Yes, and none of these" testID="well-yes" onPress={on} /><Pick label="I have one of these" testID="well-sign" onPress={() => { ill(true); }} /><Pick label="I’m not feeling well" testID="well-no" onPress={() => { ill(false); }} /></Under>}>
    <View><Txt role="bodyStrong">{BEFORE.signs}</Txt><Signs of={warnings} /></View></Scene>;
  if (step === 'steady') return <Scene {...shared} say={BEFORE.steady} sentence more={careful ? BEFORE.notSteady : undefined} foot={careful ? <Main label="Next" testID="steady-next" onPress={on} /> : undefined}>
    <Under>{STEADY.map((x) => <Pick key={x.id} unsure={x.id === 'unsure'} label={x.name} on={c.fell === x.id} testID={`steady-${x.id}`} onPress={() => steady(x.id)} />)}</Under></Scene>;
  if (step === 'hurts') return <Scene {...shared} say={BEFORE.hurts} sentence more={BEFORE.hurtsHelp} foot={<Main label={hurts.length ? 'Next' : 'Nothing hurts'} testID="hurts-next" onPress={() => { c.patch({ hurts }); on(); }} />}>
    <Chips label={BEFORE.hurts}>{places.map((x) => { const on = hurts.includes(x.id); return <Tap key={x.id} role="checkbox" chosen={on} testID={`hurts-${x.id}`} label={x.name} onPress={() => setHurts(on ? hurts.filter((y) => y !== x.id) : [...hurts, x.id])} style={[styles.spot, on && styles.spotOn]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'}>{x.name}</Txt></Tap>; })}</Chips></Scene>;
  return <Scene {...shared} look="lead" aside say="Stand your phone where you can see it" sentence more={`Have these close: ${nearby.map((x) => x.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1')}.${c.fell === 'no' ? '' : ' Keep the counter within reach the whole time.'}`} corner={c.camera && !short && !roomy ? <Yourself figure="check-shoulders" /> : undefined}
    foot={<Main label="I’m ready" icon="play" testID="ready" onPress={() => { c.patch({ ready: true }); back(); go('check-do'); }} />}>
    <Under><Pick label="Just follow along" on={!c.camera} testID="camera-off" onPress={() => c.patch({ camera: false })} /><Pick label="See myself too" sub="It only counts getting up from a chair. Your plan comes out the same." on={c.camera} testID="camera-on" onPress={() => c.patch({ camera: true })} /></Under></Scene>;
}

const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
/** All seven, what each can change, and where someone is. */
export function List(_: { p: Params }) {
  const { s, go, back } = useForm(), c = useCheck(), { scale, roomy } = useLook(), styles = useStyles();
  return <Scene testID="check-list" onBack={back} say={`${NUMBER[c.mine.length]} short checks`} sentence more={`${c.mine.length === checks.length ? 'About' : 'Under'} ${MINUTES} minutes for all of them. Do them in any order, on any day.`}>
    {checks.map((x) => { const done = !!c.said[x.id], out = c.out[x.id]; return <Tap key={x.id} testID={`list-${x.id}`} disabled={!!out || c.unwell} label={`${x.name}. ${out ? `Left out. ${out}` : done ? 'Done' : x.why}`} onPress={() => (c.ready ? go('check-do', { id: x.id, ...(done ? { step: 'intro' } : null) }) : go('check-before'))} style={styles.row}>
      {roomy ? null : <Pic id={figureOf(s, x.id)} box={at.rowPic} plain playing={false} />}<View style={at.grow}><Txt role="meta" tone="action">{kindName[x.kind]}</Txt><Txt role="bodyStrong" style={sized('side', scale)}>{x.name}</Txt><Txt role="meta" tone="soft">{out ? `Left out. ${out}.` : x.changes}</Txt></View>{out ? null : <Icon name={done ? 'check' : 'chevron-right'} tone={done ? 'action' : 'soft'} />}</Tap>; })}
  </Scene>;
}
const useStyles = makeStyles(({ c }) => ({
  hello: { overflow: 'hidden' }, names: { position: 'absolute', left: space.s16, bottom: space.s16 }, door: { ...at.door, backgroundColor: c.quiet, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, doorDown: { backgroundColor: c.quietDown },
  spot: { ...at.stop, backgroundColor: c.panel, justifyContent: 'center' }, spotOn: { backgroundColor: c.action },
  row: { ...at.row, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 },
}));
