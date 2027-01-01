// Movements: find one, learn it, add it to today.
import { useState } from 'react';
import { View } from 'react-native';
import { levelName, movementById, movements, searchMovements, type Family } from '../../../movements';
import { addMove, cuesFor, nameOf, todays } from '../../core/facts';
import type { Screens } from '../../core/screen';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Buttons, Chip, Chips, Empty, Field, Icon, IconButton, LastTime, Note, Page, Row, Rows, Section, Stack, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { Person, Pic } from '../../person';
import { part } from '../../tokens';

const families: [Family, string][] = [['legs', 'Legs'], ['hips', 'Hips'], ['chest', 'Chest'], ['back', 'Back'], ['arms', 'Arms'], ['middle', 'Middle']];
function Library() {
  const { s, go } = useForm(), [query, setQuery] = useState(''), [family, setFamily] = useState<Family | null>(null), [bare, setBare] = useState(false);
  const found = searchMovements(movements, { query, family: family ?? undefined, gear: bare ? 'none' : undefined }), stars = new Set(s.favorites), list = query ? found : [...found].sort((a, b) => Number(stars.has(b.id)) - Number(stars.has(a.id)));
  return <Page testID="library" title="Movements">
    <Stack gap="s12"><Field label="Search movements" hideLabel placeholder="Search movements" value={query} onChangeText={setQuery} />
      <Chips label="Part of the body">{families.map(([id, label]) => <Chip key={id} testID={`family-${id}`} label={label} on={family === id} onPress={() => setFamily(family === id ? null : id)} />)}<Chip label="No equipment" on={bare} onPress={() => setBare(!bare)} /></Chips></Stack>
    {list.length ? <Rows>{list.map((m) => <Row key={m.id} testID={`open-${m.id}`} left={<Pic id={m.id} />} title={m.name} sub={`${levelName[m.level]}. ${m.everyday}`} spoken={`${m.name}, ${levelName[m.level]}${stars.has(m.id) ? ', favorite' : ''}`} right={stars.has(m.id) ? <Icon name="star" tone="action" box={size.iconSmall} /> : undefined} onPress={() => go('movement', { id: m.id })} />)}</Rows> : <Empty title="Nothing matches" action="Show all" onAction={() => { setQuery(''); setFamily(null); setBare(false); }}>Try fewer filters or another word.</Empty>}
  </Page>;
}
function Movement({ p }: { p: Params }) {
  const { s, set, go, change } = useForm(), styles = useStyles(), m = movementById[p.id], w = todays(s); if (!m) return <Page title="Movement"><Empty title="This movement isn't in the library" action="All movements" onAction={() => go('library')} /></Page>;
  const star = s.favorites.includes(m.id), inToday = !!w?.moves.some((x) => x.id === m.id), can = !!w && !w.done && !s.live && !s.profile.onHold;
  return <Page testID="movement" title={m.name} kicker={levelName[m.level]} trailing={<IconButton icon="star" on={star} tone={star ? 'action' : 'ink'} label={star ? 'Take out of favorites' : 'Add to favorites'} testID="favorite" onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [m.id, ...f.favorites] }))} />}>
    <View style={styles.person}><Person id={m.id} /></View>
    <Txt>{m.everyday}</Txt>
    {can ? <Button kind={inToday ? 'quiet' : 'main'} icon={inToday ? 'check' : 'plus'} testID="add-today" label={inToday ? "In today's workout" : 'Add to today'} disabled={inToday} onPress={() => change(`${m.name} is in today's workout.`, (f) => addMove(f, w!.id, m.id))} /> : null}
    <Section title="How to do it"><Stack gap="s12">{m.steps.map((text, i) => <View key={text} style={styles.step}><Txt role="bodyStrong" tone="action" digits>{i + 1}</Txt><Txt style={styles.grow}>{text}</Txt></View>)}</Stack></Section>
    <Section title="Cues" action="Edit" onAction={() => go('cues', { id: m.id })}><Stack gap="s8">{cuesFor(s, m.id).filter((x) => !x.hidden).map((x) => <Txt key={x.text}>{x.text}</Txt>)}</Stack></Section>
    <Note kind="care" icon="shield-check">{m.care}</Note>
    <Section title="Your sets" action="Over time" onAction={() => go('trend', { id: m.id })}><LastTime id={m.id} /></Section>
    {m.easier || m.harder ? <Section title="Easier and harder"><Rows>{([['Easier', m.easier], ['Harder', m.harder]] as const).map(([word, step]) => step ? <Row key={word} left={<Pic id={step.id} />} title={nameOf(step.id)} sub={`${word}. ${step.how}`} onPress={() => go('movement', { id: step.id })} /> : null)}</Rows></Section> : null}
    <Buttons><Button fill kind="quiet" icon="activity" label="Check my alignment" onPress={() => go('alignment', { id: m.id })} /></Buttons>
  </Page>;
}
export const screens: Screens = {
  library: { title: 'Movements', Component: Library, place: 'page', tab: 'more' },
  movement: { title: 'Movement', Component: Movement, place: 'page', tab: 'more', sample: { id: 'goblet-squat' } },
};
const useStyles = makeStyles(({ c }) => ({ person: { ...part.picture, borderRadius: size.radius, backgroundColor: c.stage, overflow: 'hidden' }, step: { flexDirection: 'row', gap: space.s12 }, grow: { flex: 1 } }));
