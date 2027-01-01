// Short things to read and practice, and how a movement lines up.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../../movements';
import { TODAY } from '../../core/dates';
import { nameOf, timesDone } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Chip, Chips, Empty, Note, Page, Row, Rows, Section, Stack, Txt } from '../../kit';
import { makeStyles, size } from '../../look';
import { Person, Pic } from '../../person';
import { part } from '../../tokens';

const reads: Record<string, { title: string; minutes: number; id: string; words: string[] }> = {
  start: { title: 'How heavy should it feel?', minutes: 3, id: 'goblet-squat', words: ['Pick a weight you could lift two or three more times when the set ends. It should feel like work, and your shape should stay the same from the first rep to the last.', 'If your last reps look different from your first, go a little lighter next set. If you finish and could keep chatting, add 5 lb next time.', 'Some days the same weight feels heavier. Sleep, food and stress all change it. Going lighter that day is part of getting stronger.'] },
  brace: { title: 'Bracing your middle', minutes: 2, id: 'dead-bug', words: ['Breathe in so your ribs widen all the way around. Then tighten your middle as if someone were about to nudge you.', 'Keep that feeling as you lower and lift. Breathe out on the harder half.', 'You do not need to suck your stomach in or hold your breath for a whole set.'] },
  rest: { title: 'Why rest days count', minutes: 2, id: 'glute-bridge', words: ['You get stronger between workouts, while your body repairs. Most people do well with a day between lifting days.', 'Walking, stretching or a five minute session on a rest day is fine.'] },
};
export function Learn() {
  const { s, go } = useForm(), today = s.workouts.find((w) => w.date === TODAY);
  return <Page testID="learn" title="Learn">
    {today ? <Section title="Practice for today"><Rows>{today.moves.slice(0, 3).map((m) => <Row key={m.key} left={<Pic id={m.id} />} title={nameOf(m.id)} sub={movementById[m.id]?.everyday} onPress={() => go('movement', { id: m.id })} />)}</Rows></Section> : null}
    <Section title="Short reads"><Rows>{Object.entries(reads).map(([id, r]) => <Row key={id} testID={`read-${id}`} title={r.title} sub={`${r.minutes} minutes`} onPress={() => go('article', { id })} />)}</Rows></Section>
    <Button kind="quiet" label="All movements" onPress={() => go('library')} />
  </Page>;
}
export function Article({ p }: { p: Params }) {
  const { go } = useForm(), styles = useStyles(), r = reads[p.id]; if (!r) return <Page title="Article"><Empty title="This one isn't here" /></Page>;
  return <Page testID="article" title={r.title} kicker={`${r.minutes} minutes`}><View style={styles.person}><Person id={r.id} /></View><Stack gap="s16">{r.words.map((x) => <Txt key={x}>{x}</Txt>)}</Stack><Button kind="quiet" label={`Try it: ${nameOf(r.id)}`} onPress={() => go('movement', { id: r.id })} /></Page>;
}
const looks = ['Feet stay flat', 'Knees follow your toes', 'Back keeps its shape'];
export function Alignment({ p }: { p: Params }) {
  const { s, go, mine } = useForm(), styles = useStyles(), [kept] = mine('learn', { checks: 2 }), ids = [...new Set([p.id, ...s.favorites, ...s.sessions.flatMap((x) => x.moves.map((m) => m.id))])].filter((id) => timesDone(s, id).length).slice(0, 5), [id, setId] = useState(p.id);
  return <Page testID="alignment" title="Alignment">
    <Chips label="Movement">{ids.map((x) => <Chip key={x} label={nameOf(x)} on={x === id} onPress={() => setId(x)} />)}</Chips>
    <View style={styles.person}><Person id={id} /></View>
    <Section title="Your last check"><Txt tone="soft">{`${kept.checks} checks so far. Compared with your own earlier reps, never with anyone else.`}</Txt><Rows>{looks.map((x, i) => <Row key={x} icon={i === 1 ? 'eye' : 'check'} title={x} sub={i === 1 ? 'Close. Watch this one next time.' : 'Steady for the whole set'} />)}</Rows></Section>
    <Note icon="camera" title="Checking uses your camera">Video stays on your phone. You choose when it starts, and you can turn it off in Permissions.</Note>
    <Button kind="quiet" label="Camera and permissions" onPress={() => go('permissions')} />
  </Page>;
}
const useStyles = makeStyles(({ c }) => ({ person: { ...part.picture, borderRadius: size.radius, backgroundColor: c.stage, overflow: 'hidden' } }));
