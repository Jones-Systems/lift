// Coach opens over the page and changes it in view. One question and one answer at a time, in large words: it never turns into a chat.
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { aboutStart } from '../../whole/areas/people/about';
import { differences, type Changed } from '../../whole/areas/people/changed';
import { replyAbout } from '../../whole/areas/body/heard';
import { opening, sampleWords, type Answer, type Where } from '../../whole/areas/people/coachTalk';
import { pause } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { Did, Line, Link, Links } from './parts';
import { logDay, useCrew } from './people';
import { Aside, Points } from './pieces';
import { Hearing } from './Say';
import { answer } from './talk';
import { box } from './tokens';

type Turn = { said?: string; a: Answer; changed?: Changed | null; undone?: boolean };
/** What was said before, kept while the app is open. */
const talks = new WeakMap<object, Turn[]>();
export const forgetTalk = (owner: object) => talks.delete(owner);
const plain = (t: string) => t.replace(/’/g, "'").replace(/[“”]/g, '"');

export function Coach() {
  const { s, set, change, go, coach, undo, hush, mine } = useForm(), { start } = useWorkout(), { pals } = useCrew(), styles = useStyles(), { short, roomy } = useLook(), { bottom } = useSpot(), [about, keepAbout] = mine('coach', aboutStart);
  const under = s.nav.covers.at(-1) ?? s.nav.stacks[s.nav.tab].at(-1)!, at: Where = { name: under.name === 'friend' ? 'people' : under.name, p: under.p }, first = opening(s, at), [turns, setTurns] = useState<Turn[]>(() => talks.get(coach) ?? []), [fresh, setFresh] = useState(true), [earlier, setEarlier] = useState(false), [words, setWords] = useState(''), [hearing, setHearing] = useState(false);
  useEffect(() => { talks.set(coach, turns); }, [coach, turns]);
  const now = fresh ? null : turns.at(-1) ?? null, a = now && !now.undone ? now.a : first, canUndo = !!now?.changed && !now.undone && !!s.notice?.before && now.a.change?.[0] === s.notice.text, before = fresh ? turns : turns.slice(0, -1);
  const putBack = () => { undo(); setTurns((was) => was.map((t, i) => (i === was.length - 1 ? { ...t, undone: true } : t))); };
  const ask = (text: string) => {
    const said = text.trim(); if (!said) return; const got = answer(s, replyAbout(said, now?.a.asks), pals, at, about.notes), next: Turn = { said, a: got }; setWords(''); setHearing(false); setEarlier(false);
    if (got.undo) { if (canUndo) { putBack(); return; } next.a = { text: 'There is nothing to put back.' }; }
    hush();
    if (got.remember) keepAbout({ notes: [...about.notes.filter((x) => x !== got.remember), got.remember] });
    if (got.keep) set(got.keep);
    if (got.change) { next.changed = differences(s, got.change[1](s)); if (next.changed) { change(...got.change); if (got.show) { go(...got.show); coach(true); } } else next.a = { text: 'That changes nothing right now. What else would help?', picks: first.picks }; }
    setTurns((was) => [...was, next]); setFresh(false);
  };
  // A page can open Coach with words to begin with.
  const begin = s.areas.coach?.begin as string | undefined; useEffect(() => { if (begin === undefined) return; keepAbout({ begin: undefined }); if (begin === 'talk' || begin === 'silent') setHearing(true); else if (begin.length > 1) ask(begin); }, [begin]); // eslint-disable-line react-hooks/exhaustive-deps
  const link = (x: NonNullable<Answer['links']>[number]) => { if (x.start) { coach(false); start(x.start); return; } if (x.pause) set((f) => pause(f, Date.now())); go(...x.to); };
  if (hearing) return <View testID="coach" style={[styles.hearing, { paddingBottom: bottom }]}><Hearing testID="coach" sample={plain(sampleWords(s, at))} onDone={(text) => { setHearing(false); if (text) ask(text); }} /></View>;
  const links = a.links ?? [], stops = links.filter((x) => x.stop || x.pause), low = short && roomy && a.stop === 'now' && !now?.undone, help = stops.length ? <Links>{stops.map((x) => <Link key={x.label} tone="stop" testID={`coach-link-${x.to[0]}`} label={plain(x.label)} onPress={() => link(x)} />)}</Links> : null;
  return <View testID="coach" style={styles.room}><ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.inside}>
    <Arrive key={`${turns.length}-${fresh}-${now?.undone}`} fast style={styles.answer}>
      {now?.said ? a.stop || (short && roomy) ? null : <Txt role="meta" tone="soft">{`You: ${now.said}`}</Txt> : first.context ? <Txt role="meta" tone="soft">{first.context}</Txt> : null}
      <View accessibilityLiveRegion="polite" style={styles.answer}>{now?.undone ? <Txt role="button" style={styles.strong} testID="coach-said">Put back the way it was.</Txt> : a.stop ? <Aside kind={a.stop === 'now' ? 'stop' : 'care'}><View style={styles.row}><Icon name="shield-alert" tone={a.stop === 'now' ? 'stop' : 'care'} /><Txt role="bodyStrong" tone={a.stop === 'now' ? 'stop' : 'care'} style={styles.grow} testID="coach-said">{plain(a.text)}</Txt></View></Aside> : <Txt role={a.text.length > 90 ? 'bodyStrong' : 'button'} style={styles.strong} testID="coach-said">{plain(a.text)}</Txt>}</View>
      {low ? null : help}
      {now?.changed && !now.undone ? <View style={styles.became}>{now.changed.rows.map((r) => <View key={r.label} accessible accessibilityLabel={`${r.label}: ${r.was ? `was ${r.was}, now ` : ''}${r.now}`} style={[styles.change, roomy && styles.tall]}><Txt role="meta" tone="soft" style={roomy ? undefined : styles.label}>{r.label}</Txt><View style={styles.values}>{r.was ? <Txt role="meta" tone="soft" digits style={styles.was}>{r.was}</Txt> : null}<Txt role="bodyStrong" digits>{r.now}</Txt></View></View>)}{canUndo ? <Links><Link icon="undo-2" testID="undo" label="Undo" onPress={putBack} /></Links> : null}</View> : null}
      {a.lines?.length ? <Points list={a.lines.map(plain)} /> : null}
      {a.logs?.map((x) => <View key={`${x.name}-${x.date}`} style={styles.log}><Txt role="bodyStrong">{x.name}</Txt><Txt tone="soft">{logDay(x.date)}</Txt>{x.moves.map((m, i) => <Did key={`${m.id}-${i}`} m={m} />)}</View>)}
    </Arrive>
    {a.picks?.length ? <View>{a.picks.map((x, i) => x.id ? <Line key={x.say} last={i === a.picks!.length - 1} testID={`coach-pick-${x.id}`} left={<Pic id={x.id} box={size.target} plain />} title={plain(x.label)} sub={x.sub && plain(x.sub)} onPress={() => ask(x.say)} /> : <Tap key={x.say} testID={`say-${x.say.split(' ').slice(0, 2).join('-').toLowerCase()}`} label={plain(x.label)} onPress={() => ask(x.say)} style={styles.offer}><Txt role="bodyStrong" tone="action">{plain(x.label)}</Txt></Tap>)}</View> : null}
    {links.length > stops.length ? <View style={styles.values}>{links.filter((x) => !x.stop && !x.pause).map((x) => <Button key={x.label} small kind="quiet" label={plain(x.label)} testID={`coach-link-${x.to[0]}`} onPress={() => link(x)} />)}</View> : null}
    {earlier ? <View style={styles.past}>{before.map((t, i) => <View key={i}><Txt role="meta" tone="soft">{`You: ${t.said}`}</Txt><Txt>{plain(t.a.text)}</Txt></View>)}</View> : null}
    <Links>{before.length ? <Link tone="soft" testID="coach-earlier" label={earlier ? 'Hide what you said before' : 'What you said before'} onPress={() => setEarlier(!earlier)} /> : null}<Link tone="soft" testID="coach-about" label="What Coach knows about you" onPress={() => go('about-you')} /></Links></ScrollView>
    {low ? <View style={[styles.foot, { paddingBottom: bottom }]}>{/* Getting help stays in view, in place of the writing. */}<View style={styles.grow}>{help}</View></View> : <View style={[styles.foot, { paddingBottom: bottom }]}><View style={styles.grow}><Field hideLabel label="Ask Coach" placeholder={roomy ? 'Ask' : 'Say it your own way'} value={words} onChangeText={setWords} onSubmitEditing={() => ask(words)} testID="coach-input" /></View>{words.trim() ? <IconButton icon="send" label="Send" testID="coach-send" onPress={() => ask(words)} /> : <IconButton icon="mic" label="Talk" testID="coach-mic" onPress={() => setHearing(true)} />}</View>}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  room: { flexShrink: 1 }, grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', gap: space.s12 }, scroll: { flexGrow: 0, flexShrink: 1 }, inside: { paddingHorizontal: size.gutter, gap: space.s12, paddingBottom: space.s8 }, answer: { gap: space.s8 }, strong: { fontWeight: '700' as const }, log: { gap: space.s4, paddingTop: space.s8 }, past: { gap: space.s12 },
  became: { gap: space.s4 }, change: { flexDirection: 'row', gap: space.s12, alignItems: 'baseline' as const }, tall: { flexDirection: 'column', gap: 0 }, label: { width: box.setCol }, values: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' as const, gap: space.s8 }, was: { textDecorationLine: 'line-through' as const },
  offer: { minHeight: size.buttonSmall, justifyContent: 'center', borderTopWidth: box.hair, borderTopColor: c.line }, foot: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: size.gutter, paddingTop: space.s8 }, hearing: { paddingHorizontal: size.gutter },
}));
