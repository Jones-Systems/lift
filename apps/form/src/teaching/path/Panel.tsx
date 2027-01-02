// What rises over Today: the person, with the part you know and the part this lesson adds. The mark goes from one to the other.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { Ground } from '../../daylight/open/Mat';
import { longDay, TODAY, weekday } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { isDue, lastDone, sayOften, useLessons, type Often } from '../core/keep';
import type { Lesson } from '../core/lessons';
import { Actor, useActor, type Beat } from './Actor';
import { adds, comesNext, dayOf, MINUTES, nameFor, noteBefore, panelBeats, sayNote, start } from './course';
import { k, sizes } from './tokens';

export function Panel() { const { kept } = useLessons(), { s } = useForm(), next = comesNext(kept); return isDue(s) && next ? <Inside key={next.lesson.id} l={next.lesson} kind={next.kind} /> : null; }
function Inside({ l, kind }: { l: Lesson; kind: 'resume' | 'new' | 'again' }) {
  const { kept, open, notNow, setOften } = useLessons(), { go, say } = useForm(), spot = useSpot(), styles = useStyles(), { roomy, narrow, short, width } = useLook(), { height } = useWindowDimensions();
  const first = kept.often === null, [choice, setChoice] = useState<Often | null>(null), beats = useMemo(() => panelBeats(l, first).map((b) => (roomy ? { ...b, marks: b.marks?.map((m) => ({ ...m, word: undefined }) as typeof m) } : b)), [first, l, roomy]), band = Math.round(height * (roomy ? k.panelRoomy : short ? k.panelShort : k.panel)), h = Math.round(band * k.panelPerson), w = Math.round(h * 0.86), note = noteBefore(kept, l.id);
  const day = weekday(TODAY), choices: readonly { id: Often; label: string }[] = [{ id: 'daily', label: 'Once a day' }, { id: 'weekly', label: 'Once a week' }, { id: 'off', label: 'Off' }];
  const enter = () => { if (first && choice === 'off') { setOften('off'); say('Lessons are off. They’re in Learn when you want one.'); return; } if (first && choice) setOften(choice, choice === 'weekly' ? day : undefined); open(l.id, kind === 'again' ? { again: '1' } : {}); };
  const title = first ? 'Ankles, hips, then your squat' : l.title, above = first ? 'How you move' : kind === 'resume' ? 'Where you left off' : kind === 'again' ? 'Another look' : `Next: ${nameFor(l.id)}`;
  const under = first ? 'Each short lesson adds to the one before. You do it on your own body.' : kind === 'again' ? (note ? `${dayOf(note.date)}: ${sayNote(l, note)}. See if it’s different now.` : `You did this on ${dayOf(lastDone(kept, l.id) ?? TODAY)}.`) : adds(l.id);
  const words = <View style={[styles.words, !roomy && { width: (width - size.gutter) * k.panelWords }]}><Txt role="bodyStrong" tone="action" maxFontSizeMultiplier={1.5}>{above}</Txt><Txt role={narrow ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{title}</Txt></View>;
  const often = first ? null : <Tap testID="panel-often" label={`How often: ${sayOften(kept)}. Change it`} onPress={() => go('lesson-often')} style={styles.often}><Txt role="meta" tone="soft" style={styles.shrink}>{sayOften(kept)}</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>;
  return <><ScrollView bounces={false} showsVerticalScrollIndicator={false} style={styles.scroll}>
    <View style={[styles.band, { height: band }]}><Ground w={width} h={band} disc={{ x: width - w * 0.5, y: band * 0.56, r: band * 0.43 }} /><View style={[styles.person, { top: (band - h) / 2 }]}><Shown beats={beats} w={w} h={h} label={`${start(nameFor(l.id))}, shown by a person`} /></View>{roomy ? null : <View style={styles.over}>{words}</View>}</View>
    <View style={styles.body}>{roomy ? words : null}<Txt>{under}{first ? '' : <Txt tone="soft">{` ${kind === 'again' ? 'One\u00a0minute.' : `${MINUTES}\u00a0minutes.`}`}</Txt>}</Txt>
      {first ? <View style={styles.ask}><Txt role="bodyStrong">How often?</Txt><View accessibilityRole="radiogroup" accessibilityLabel="How often" style={roomy ? styles.stack : styles.beside}>{choices.map((x) => <Tap key={x.id} role="radio" testID={`pace-${x.id}`} chosen={choice === x.id} label={x.id === 'weekly' ? `Once a week, on ${longDay(TODAY)}` : x.label} onPress={() => setChoice(x.id)} style={[styles.pick, !roomy && x.id !== 'off' && styles.grow, choice === x.id && styles.picked]}><Txt role="bodyStrong" tone={choice === x.id ? 'onAction' : 'ink'} style={styles.middle}>{x.label}</Txt></Tap>)}</View></View> : null}{roomy ? often : null}</View>
  </ScrollView>
    <View style={[styles.foot, { paddingBottom: spot.bottom }]}>
      <Button testID="panel-open" label={first ? (choice === 'off' ? 'Keep them off' : `Start, ${MINUTES} minutes`) : kind === 'resume' ? 'Carry on' : kind === 'again' ? 'Look again' : 'Show me'} onPress={enter} />
      <View style={styles.ends}><Button small kind="plain" testID="panel-later" label="Not today" onPress={notNow} />{roomy ? null : often}</View>
    </View>
  </>;
}
/** One body that goes from what you know to what comes next, and back. */
function Shown({ beats, w, h, label }: { beats: readonly Beat[]; w: number; h: number; label: string }) {
  const { calm, roomy } = useLook(), { showing } = useSpot(), last = beats[beats.length - 1], a = useActor(calm ? last : beats[0], false), at = useRef(0), act = useRef(a); act.current = a;
  useEffect(() => { if (calm) act.current.go(last); if (calm || !showing || beats.length < 2) return undefined; const timer = setInterval(() => { at.current = (at.current + 1) % beats.length; act.current.go(beats[at.current]); }, k.panelStay); return () => clearInterval(timer); }, [beats, calm, last, showing]);
  return <Actor a={a} w={w} h={h} drawn={roomy ? k.panelMarks : 1} label={label} />;
}
const useStyles = makeStyles(({ c, roomy, short, narrow }) => ({
  scroll: { flexGrow: 0, flexShrink: 1 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s4 }, band: { overflow: 'hidden' }, person: { position: 'absolute', right: 0 }, over: { position: 'absolute', left: size.gutter, top: 0, bottom: 0, justifyContent: 'center' }, words: { gap: space.s4 }, body: { paddingHorizontal: size.gutter, paddingTop: space.s16, gap: short ? space.s8 : space.s12 }, grow: { flexGrow: 1 }, shrink: { flexShrink: 1 }, middle: { textAlign: 'center' as const },
  ask: { gap: space.s8 }, beside: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, stack: { gap: space.s8 }, pick: { ...sizes.pick, paddingHorizontal: narrow && !roomy ? space.s4 : space.s16, minWidth: size.target, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, picked: { backgroundColor: c.action },
  ends: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginLeft: -space.s8 }, often: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.target, flexShrink: 1 },
}));
