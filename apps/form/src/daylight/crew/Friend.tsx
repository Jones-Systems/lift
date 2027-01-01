// Someone's page: what they are doing now, their week, and what they chose to share. What they keep to themselves is said plainly and left alone.
import { useState } from 'react';
import { View } from 'react-native';
import { longDay, sayDay, TODAY } from '../../whole/core/dates';
import { todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Field, Icon, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { aboutLog, Doing, Log } from './Entry';
import { Face } from './Faces';
import { Below, bigTitle, Cheer, Line, Link, Links, Paper, Part } from './parts';
import { daysIn, GROUP, useCrew } from './people';
import { box, face, round } from './tokens';

export function Friend({ p }: { p: Params }) {
  const { s, go } = useForm(), { named, pals, kept, keep, cheer } = useCrew(), styles = useStyles(), { roomy } = useLook(), [words, setWords] = useState(''), pal = named(p.id);
  if (!pal) return <Paper testID="friend"><Txt role="pageTitle">This page is closed</Txt><Txt tone="soft">You blocked this person, or they left the group.</Txt><Links><Link label="Back to today" onPress={() => go('today')} /></Links></Paper>;
  const w = todays(s), train = pal.today === 'doing' && w && !w.done && !s.live, notes = kept.notes.filter((n) => n.who === pal.id), hushed = kept.hushed.includes(pal.id), asked = kept.asked.filter((a) => a.who === pal.id);
  const send = () => { const said = words.trim(); if (!said) return; keep({ notes: [...kept.notes, { who: pal.id, text: said }] }, `Sent to ${pal.name}.`); setWords(''); };
  const status = pal.today === 'doing' ? `Training since ${pal.going!.since}` : pal.today === 'done' ? 'Done for today' : pal.words ?? (pal.days ? 'In the group with you' : 'Keeps training private');
  return <Paper testID="friend" under={<>
    {pal.shared.length ? pal.shared.map((x) => <Part key={x.id} title={x.date === TODAY ? 'Today' : sayDay(x.date)}><Txt tone="soft">{aboutLog(x)}</Txt><Log x={x} from={pal.name} fold={3} /></Part>) : <Part title="Nothing shared"><Txt tone="soft">{`${pal.name} keeps workouts private. You can still say hello.`}</Txt></Part>}
    <Links><Link testID="hush" icon={hushed ? 'bell' : 'bell-off'} tone="soft" label={hushed ? 'Hear from them again' : `Quiet ${pal.name}`} onPress={() => keep({ hushed: hushed ? kept.hushed.filter((x) => x !== pal.id) : [...kept.hushed, pal.id] }, hushed ? `You will hear from ${pal.name} again.` : `No more alerts from ${pal.name}. They aren't told.`)} /><Link testID="block" icon="ban" tone="stop" label="Block or report" onPress={() => go('safety', { id: pal.id })} /></Links></>}>
    <View style={styles.top}><Face pal={pal} all={pals} of={face.big} done={pal.today === 'done'} /><View style={styles.grow}><Txt role="display" accessibilityRole="header" numberOfLines={2} style={roomy || pal.name.length > 9 ? undefined : bigTitle(roomy)}>{pal.name}</Txt><Txt tone="soft">{status}</Txt></View></View>
    {pal.today === 'doing' ? <Doing pal={pal} head={false} /> : null}
    {pal.days ? <View accessible accessibilityLabel={`This week: ${daysIn(pal).filter((d) => d.trains).map((d) => `${longDay(d.date)}${d.done ? ', done' : ''}`).join(', ')}`} style={styles.week}>{daysIn(pal).map((d) => <View key={d.date} style={styles.day}><Txt role="caption" tone={d.date === TODAY ? 'ink' : 'soft'} style={d.date === TODAY ? styles.strong : undefined}>{longDay(d.date).slice(0, 3)}</Txt><View style={[styles.mark, d.trains && styles.trains, d.done && styles.did]}>{d.done ? <Icon name="check" tone="onAction" box={box.mark} /> : null}</View></View>)}</View> : null}
    <View style={styles.acts}><Cheer wide testID={`cheer-${pal.id}`} name={pal.name} sent={kept.cheers.includes(pal.id)} onPress={() => cheer(pal)} /><Button small kind="quiet" testID="train-together" label="Train together" onPress={() => (train ? go('together', { id: pal.id }) : go('suggest', { who: pal.id }))} /></View>
    {asked.length ? <Txt role="meta" tone="soft">{`You asked about ${asked.map((a) => (a.date === TODAY ? 'today' : longDay(a.date))).join(' and ')}. No answer yet.`}</Txt> : null}
    {notes.map((n, i) => <View key={i} style={styles.note}><Txt role="meta" tone="soft">You</Txt><Txt>{n.text}</Txt></View>)}
    <View style={styles.write}><View style={styles.grow}><Field hideLabel label={`Write to ${pal.name}`} placeholder={`Write to ${pal.name}`} value={words} onChangeText={setWords} onSubmitEditing={send} testID="note" /></View>{words.trim() ? <IconButton icon="send" label="Send" testID="note-send" onPress={send} /> : null}</View>
  </Paper>;
}
/** Starting beside someone who is training now. It says what they will see before anything starts. */
export function Together({ p }: { p: Params }) {
  const { s, back } = useForm(), { start } = useWorkout(), { named, keep } = useCrew(), pal = named(p.id), w = todays(s); if (!pal || !w) return null;
  return <Below testID="together" footer={<Button icon="play" testID="start-together" label={`Start with ${pal.name}`} onPress={() => { back(); keep({ show: true }); start(w); }} />}><Txt>{`You each do your own workout: ${w.name}, ${w.minutes} minutes, for you. ${pal.name} is already going.`}</Txt><Txt tone="soft">{`${pal.name} sees your name and your sets as you finish them. Never your weights. You can turn that off at any time.`}</Txt></Below>;
}
export function Safety({ p }: { p: Params }) {
  const { home, back } = useForm(), { pals, kept, keep } = useCrew(), pal = pals.find((x) => x.id === p.id); if (!pal) return null;
  return <Below testID="safety"><Txt tone="soft">{`${pal.name} is never told about any of this.`}</Txt><View>
    <Line testID="block-now" title={`Block ${pal.name}`} sub="You stop seeing each other in every group" left={<Icon name="ban" tone="stop" />} onPress={() => { back(); home('today'); keep({ blocked: [...kept.blocked, pal.id] }, `${pal.name} is blocked.`); }} />
    <Line last testID="report" title="Report something" sub={`Goes to the people who run Form, not to ${GROUP}`} left={<Icon name="flag" tone="stop" />} onPress={() => { back(); keep({}, 'Thank you. Someone will read it (sample).'); }} /></View></Below>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, strong: { fontWeight: '700' as const }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s12 },
  week: { flexDirection: 'row', justifyContent: 'space-between' }, day: { alignItems: 'center', gap: space.s8 }, mark: { width: size.iconSmall + space.s8, height: size.iconSmall + space.s8, borderRadius: size.iconSmall, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet }, trains: { backgroundColor: c.panel, borderWidth: box.thin, borderColor: c.action }, did: { backgroundColor: c.action },
  note: { alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: c.chosen, borderRadius: round.field, paddingHorizontal: space.s16, paddingVertical: space.s8 }, write: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
}));
