// One movement: the person large, to turn with a finger, its name, and under a line of words the cues, the steps, what works, and your sets.
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { muscles, works, type Part as Share } from '../../movements/data/muscles';
import { gearLine } from '../../movements/find';
import type { Muscle } from '../../movements/contract';
import { answerFor } from '../../whole/core/care';
import { sayDay } from '../../whole/core/dates';
import { addMove, cuesFor, lastTime, nameOf, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { bodyCredit, figureCredit, Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { lifeFor } from '../shared/training/life';
import { CoachWord } from './CoachWord';
import { Figure } from './Figure';
import { Act, Leaf, Link, Links, Part, Row, Rule, Serif, SetTable, Words, Works } from './parts';
import { Steps } from './Progress';
import { hair, k, line } from './tokens';

type Tab = 'cues' | 'steps' | 'muscles' | 'sets';
const shares: { id: Share; name: string }[] = [{ id: 'most', name: 'Most of the work' }, { id: 'help', name: 'Helping' }, { id: 'steady', name: 'Keeping you steady' }];
export function Movement({ p }: { p: Params }) {
  const { s, set, go, back, change } = useForm(), styles = useStyles(), { place } = useSpot(), { height } = useWindowDimensions(), { short, roomy } = useLook(), m = movementById[p.id], [tab, setTab] = useState<Tab>((p.tab as Tab) ?? 'cues'), [focus, setFocus] = useState<Muscle | null>(null);
  if (!m) return <Leaf testID="movement" title="Not in the library"><Act kind="line" label="Go back" onPress={back} /></Leaf>;
  const star = s.favorites.includes(m.id), answer = answerFor(s, m.id), w = todays(s), inToday = !!w?.moves.some((x) => x.id === m.id), live = !!s.live, last = lastTime(s, m.id), cues = cuesFor(s, m.id).filter((x) => !x.hidden), open = !!w && !w.done && !live && !s.profile.onHold && answer.is !== 'never', tall = short ? 210 : Math.min(height * 0.4, 350), does = works[m.id];
  const footer = live && place === 'cover' ? <Act testID="back-to-set" label="Back to your set" onPress={back} /> : open && !inToday ? <Act testID="add" label="Add to today" onPress={() => change(`${m.name} is in today’s workout.`, (f) => addMove(f, w!.id, m.id))} /> : undefined;
  return <Leaf testID="movement" footer={footer} head={<>{place === 'cover' ? <View style={styles.coverLine}><CoachWord /></View> : null}<Figure id={m.id} h={tall} turns focus={tab === 'muscles' ? focus : null} style={styles.figure} /><Serif as={short ? 'titleShort' : 'title'} cap={1.25} accessibilityRole="header">{m.name}</Serif></>}>
    <View style={styles.top}><Works id={m.id} /><Txt role="bodyStrong" tone="action">{lifeFor(s, m.id).words}</Txt><Txt>{`${m.everyday} ${gearLine(m.gear)}.`}</Txt>{answer.is === 'yes' ? null : <View style={styles.note}><Txt tone="care">{answer.is === 'help' ? answer.help : `${answer.why}. ${answer.is === 'never' ? 'Form leaves this one out for you.' : 'Form does not suggest it. It is still yours to choose.'}`}</Txt></View>}
      <Links><Link testID="favorite" label={star ? 'A favorite' : 'Make it a favorite'} icon={star ? 'check' : undefined} spoken={star ? 'A favorite. Tap to take it out' : 'Make it a favorite'} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [m.id, ...f.favorites] }))} />{inToday && !live ? <Link testID="see-today" label="In today’s workout" onPress={() => go('day', { id: w!.id })} /> : null}</Links></View>
    <View style={styles.tabs}><Words label="About this movement" testID="about" options={[{ id: 'cues', label: 'Cues' }, { id: 'steps', label: 'Steps' }, { id: 'muscles', label: 'Muscles' }, ...(last ? [{ id: 'sets' as const, label: 'Your sets' }] : [])]} value={tab} onChange={setTab} />
      {tab === 'cues' ? <View>{cues.map((c) => <View key={c.text} style={styles.cue}><Serif as={short ? 'cueShort' : 'cue'} cap={1.35}>{c.text}</Serif></View>)}{cues.length ? null : <Txt tone="soft" style={styles.pad}>All of your cues are hidden.</Txt>}<Links><Link testID="edit-cues" label="Change the words" onPress={() => go('cues', { id: m.id })} /></Links></View>
        : tab === 'steps' ? <View>{m.steps.map((x, i) => <View key={x} style={[styles.step, roomy && styles.stepTall]}><Serif as="lead" cap={1.2} digits tone="action" style={styles.number}>{`${i + 1}`}</Serif><Txt style={styles.grow}>{x}</Txt></View>)}<Txt tone="soft" style={styles.pad}>{m.care}</Txt></View>
        : tab === 'muscles' ? <View>{shares.map(({ id, name }) => { const list = Object.entries(does?.[id] ?? {}) as [Muscle, string][], plain = id === 'most' ? m.main : id === 'help' ? m.also : m.steady, all = list.length ? list : plain.map((x): [Muscle, string] => [x, muscles[x].daily]); return all.length ? <View key={id} style={styles.share}><Txt role="meta" tone="soft">{name}</Txt>{all.map(([x, why]) => <Tap key={x} testID={`muscle-${x}`} chosen={focus === x} label={`${muscles[x].name}. ${why} Show it on the person`} onPress={() => setFocus(focus === x ? null : x)} style={[styles.muscle, focus === x && styles.muscleOn]}><Serif as="name">{muscles[x].name}</Serif><Txt tone="soft">{why}</Txt></Tap>)}</View> : null; })}</View>
        : last ? <View style={styles.pad}><Steps id={m.id} /><Rule /><Txt role="bodyStrong" style={styles.pad}>{`Last time, ${sayDay(last.date)}`}</Txt><SetTable id={m.id} sets={last.sets} /><Links><Link testID="trend" label="Every time" onPress={() => go('trend', { id: m.id })} /></Links></View> : null}</View>
    {m.easier || m.harder ? <Part title="Easier and harder">{m.easier ? <Row testID="easier" left={<Pic id={m.easier.id} box={k.picMid} playing={false} plain />} title={nameOf(m.easier.id)} sub={`Easier. ${m.easier.how}`} onPress={() => go('movement', { id: m.easier!.id })} /> : null}{m.harder && answerFor(s, m.harder.id).is !== 'never' ? <Row testID="harder" left={<Pic id={m.harder.id} box={k.picMid} playing={false} plain />} title={nameOf(m.harder.id)} sub={`Harder. ${m.harder.how}`} onPress={() => go('movement', { id: m.harder!.id })} /> : null}</Part> : null}
    <Txt role="caption" tone="soft">{`The steps and muscle details have not been checked by a trainer or a clinician yet. ${bodyCredit}. ${figureCredit}.`}</Txt></Leaf>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, coverLine: { alignItems: 'flex-end', marginTop: -k.head }, figure: { marginHorizontal: -space.s24, marginTop: -k.slide }, top: { gap: space.s4 }, note: { borderLeftWidth: line.heavy, borderLeftColor: c.care, paddingLeft: space.s12, marginTop: space.s8 }, tabs: {}, pad: { paddingVertical: space.s12 },
  cue: { paddingVertical: space.s12, borderBottomWidth: line.thin, borderBottomColor: hair }, step: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s16, paddingVertical: space.s12, borderBottomWidth: line.thin, borderBottomColor: hair }, stepTall: { gap: space.s8 }, number: { width: k.slide - space.s8 },
  share: { paddingTop: space.s16 }, muscle: { paddingVertical: space.s8, borderBottomWidth: line.thin, borderBottomColor: hair, minHeight: k.tap }, muscleOn: { borderBottomWidth: line.mid, borderBottomColor: c.ink },
}));
