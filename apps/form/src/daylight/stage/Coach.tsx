// Coach answers on the panel, one answer at a time, while the stage behind shows what changed. Talk, type or tap. It is not a chat.
import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { answer, openers } from '../../whole/areas/people/coachTalk';
import { nameOf, sayMove, saySet, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Button, Buttons, Chip, Chips, Field, IconButton, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Board, Part } from './Board';
import { Lineup, SetTable } from './parts';
import { sizes } from './tokens';

/** The prototype records nothing. These words stand in for what someone says. */
const SAMPLE = 'Make today shorter';
export function Coach() {
  const { s, change, go, coach } = useForm(), styles = useStyles(), [now, setNow] = useState<{ you?: string; text: string; options: string[] }>({ text: s.live ? 'What should change in this workout?' : 'What would you like to change?', options: openers(s) }), [words, setWords] = useState(''), [talking, setTalking] = useState(false), w = todays(s), live = s.live, m = live?.moves[live.at];
  const say = (text: string) => {
    const said = text.trim(); if (!said) return; const a = answer(s, said); setWords(''); setTalking(false); setNow({ you: said, text: a.text.replace(/ ?Look behind me to see it\./, ''), options: a.options ?? openers(s).filter((x) => x !== said) });
    if (a.change) change(...a.change); if (a.go) { const [name, p] = a.go; go(name, p); coach(true); }
  };
  return <Board testID="coach" start="half" levels={['half', 'full']} title="Coach" line={now.you ? `You said: ${now.you}` : undefined}
    foot={talking ? <Hearing onDone={(text) => (text ? say(text) : setTalking(false))} /> : <View style={styles.row}><View style={styles.grow}><Field hideLabel label="Ask Coach" placeholder="Ask or change something" value={words} onChangeText={setWords} onSubmitEditing={() => say(words)} testID="coach-input" /></View>{words.trim() ? <IconButton icon="send" label="Send" testID="coach-send" onPress={() => say(words)} /> : <IconButton icon="mic" label="Talk" testID="coach-mic" onPress={() => setTalking(true)} />}</View>}>
    <View style={styles.say} accessibilityLiveRegion="polite"><Txt role={now.text.length > 90 ? 'body' : 'sectionTitle'} testID="coach-says">{now.text}</Txt>
      {talking ? null : <Chips label="Answers">{now.options.map((x) => <Chip key={x} label={x} onPress={() => say(x)} />)}</Chips>}</View>
    {now.you && m ? <Part title={nameOf(m.id)}><SetTable id={m.id} title="Today" sets={m.sets} now={live!.set} /><Txt tone="soft">{`Set ${live!.set + 1} is now ${saySet(live!.draft, m.id, s.profile.units)}.`}</Txt></Part>
      : now.you && w && !w.done ? <Part title={`${w.name}, ${w.minutes} minutes`}><View style={styles.bleed}><Lineup testID="coach-lineup" label="Today’s movements" ids={w.moves.map((x) => x.id)} at={0} onPick={(i) => go('movement', { id: w.moves[i].id })} /></View><Txt tone="soft">{w.moves.map((x) => `${nameOf(x.id)}: ${sayMove(x, s.profile.units)}`).join('\n')}</Txt></Part> : null}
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
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, say: { gap: space.s16 }, bleed: { marginHorizontal: -space.s20 }, hearing: { gap: space.s12 }, wave: { ...sizes.wave, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, waveBar: { ...sizes.waveBar, backgroundColor: c.action } }));
