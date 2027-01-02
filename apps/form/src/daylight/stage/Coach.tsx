// Coach answers on the panel, one answer at a time, while the stage behind shows what changed. Talk, type or tap. It is not a chat.
import { withHelp } from '../shared/care';
import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { aboutStart } from '../../whole/areas/people/about';
import { answer, opening, type Answer, type Pick } from '../../whole/areas/people/coachTalk';
import { longDay } from '../../whole/core/dates';
import { nameOf, pause, sayMove, saySet, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Button, Buttons, Chip, Chips, Field, IconButton, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Board, Part } from './Board';
import { Lineup, SetTable } from './parts';
import { sizes } from './tokens';

/** The prototype records nothing. These words stand in for what someone says. */
const SAMPLE = 'Make today shorter';
type Now = { you?: string; text: string; picks: Pick[]; a?: Answer };
type Link = NonNullable<Answer['links']>[number];
export function Coach() {
  const { s, set, change, undo, go, coach, mine } = useForm(), { start } = useWorkout(), [about, keepAbout] = mine('coach', aboutStart), styles = useStyles(), [words, setWords] = useState(''), [talking, setTalking] = useState(false), w = todays(s), live = s.live, m = live?.moves[live.at];
  const under = s.nav.covers.at(-1) ?? s.nav.stacks[s.nav.tab].at(-1), here = { name: under?.name ?? 'today', p: under?.p ?? {} }, begin = () => opening(s, here).picks ?? [];
  const [now, setNow] = useState<Now>(() => ({ text: opening(s, here).text, picks: begin() }));
  const say = (text: string) => {
    const said = text.trim(); if (!said) return; let a = withHelp(said, answer(s, said, here, about.notes)); setWords(''); setTalking(false);
    if (a.undo) { if (s.notice?.before) undo(); else a = { text: 'There is nothing to put back.' }; }
    if (a.remember) keepAbout({ notes: [...about.notes.filter((x) => x !== a.remember), a.remember] });
    if (a.keep) set(a.keep);
    setNow({ you: said, text: a.text, picks: a.picks ?? (a.links?.length || a.stop ? [] : begin().filter((x) => x.say.toLowerCase().replace(/[?.]/g, '') !== said.toLowerCase().replace(/[?.]/g, ''))), a });
    if (a.change) { change(...a.change); if (a.show) { go(...a.show); coach(true); } }
  };
  const follow = (x: Link) => { if (x.start) { coach(false); start(x.start); return; } if (x.pause) set((f) => pause(f, Date.now())); go(...x.to); };
  const changed = !!now.a?.change, links = [...(now.a?.links ?? [])].sort((x, y) => Number(!!y.stop) - Number(!!x.stop));
  return <Board testID="coach" start="half" levels={['half', 'full']} title="Coach" line={now.you ? `You said: ${now.you}` : undefined}
    foot={talking ? <Hearing onDone={(text) => (text ? say(text) : setTalking(false))} /> : <View style={styles.row}><View style={styles.grow}><Field hideLabel label="Ask Coach" placeholder="Ask or change something" value={words} onChangeText={setWords} onSubmitEditing={() => say(words)} testID="coach-input" /></View>{words.trim() ? <IconButton icon="send" label="Send" testID="coach-send" onPress={() => say(words)} /> : <IconButton icon="mic" label="Talk" testID="coach-mic" onPress={() => setTalking(true)} />}</View>}>
    <View style={styles.say} accessibilityLiveRegion="polite"><Txt role={now.a?.stop !== 'now' && now.text.length > 90 ? 'body' : 'sectionTitle'} testID="coach-says">{now.text}</Txt>
      {now.a?.lines?.map((x) => <Txt key={x}>{x}</Txt>)}
      {now.a?.logs?.map((log) => <Part key={`${log.name}${log.date}`} title={log.name}><Txt tone="soft">{longDay(log.date)}</Txt>{log.moves.map((x, i) => <SetTable key={`${x.id}${i}`} id={x.id} title={nameOf(x.id) === log.name ? '' : nameOf(x.id)} sets={x.sets} />)}</Part>)}
      {links.length ? <View style={styles.links}>{links.map((x) => <Button key={x.label} small kind={x.stop ? 'stop' : 'quiet'} label={x.label} testID={`coach-link-${x.to[0]}`} onPress={() => follow(x)} />)}</View> : null}
      {talking || !now.picks.length ? null : <Chips label="Answers">{now.picks.map((x) => <Chip key={x.say} label={x.label} onPress={() => say(x.say)} />)}</Chips>}</View>
    {changed && m ? <Part title={nameOf(m.id)}><SetTable id={m.id} title="Today" sets={m.sets} now={live!.set} /><Txt tone="soft">{`Set ${live!.set + 1} is now ${saySet(live!.draft, m.id, s.profile.units)}.`}</Txt></Part>
      : changed && w && !w.done ? <Part title={`${w.name}, ${w.minutes} minutes`}><View style={styles.bleed}><Lineup testID="coach-lineup" label="Today’s movements" ids={w.moves.map((x) => x.id)} at={0} onPick={(i) => go('movement', { id: w.moves[i].id })} /></View><Txt tone="soft">{w.moves.map((x) => `${nameOf(x.id)}: ${sayMove(x, s.profile.units)}`).join('\n')}</Txt></Part> : null}
  </Board>;
}
/** A line that follows the voice, and plain words that say whether we can hear it. */
function Hearing({ onDone }: { onDone: (text: string | null) => void }) {
  const styles = useStyles(), { calm } = useLook(), parts = SAMPLE.split(' '), [heard, setHeard] = useState(0), [bars] = useState(() => Array.from({ length: 24 }, () => new Animated.Value(0.2)));
  useEffect(() => { const timer = setInterval(() => setHeard((n) => Math.min(parts.length, n + 1)), 500); return () => clearInterval(timer); }, [parts.length]);
  useEffect(() => { if (calm) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.15 + Math.abs(Math.sin(Date.now() / 170 + i * 1.7)) * 0.85, duration: 120, useNativeDriver: false }).start()), 120); return () => clearInterval(timer); }, [bars, calm]);
  return <View testID="hearing" style={styles.hearing}><View aria-hidden style={styles.wave}>{bars.map((b, i) => <Animated.View key={i} style={[styles.waveBar, { height: b.interpolate({ inputRange: [0, 1], outputRange: [4, 38] }) }]} />)}</View>
    <View accessibilityLiveRegion="polite"><Txt role="bodyStrong">{heard ? parts.slice(0, heard).join(' ') : 'Say what you need'}</Txt><Txt role="meta" tone="soft">We can hear you. These are sample words, nothing is recorded.</Txt></View>
    <Buttons><Button fill testID="coach-heard" label="Send" disabled={heard < parts.length} onPress={() => onDone(SAMPLE)} /><Button fill kind="quiet" label="Cancel" onPress={() => onDone(null)} /></Buttons></View>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, say: { gap: space.s16 }, links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, bleed: { marginHorizontal: -space.s20 }, hearing: { gap: space.s12 }, wave: { ...sizes.wave, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, waveBar: { ...sizes.waveBar, backgroundColor: c.action } }));
