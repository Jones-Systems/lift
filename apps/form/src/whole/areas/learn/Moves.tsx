// The movements someone has done: one to chart, or all of them with stars and their own order.
import { useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { nameOf } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Empty, Field, Icon, IconButton, Page, Row, Rows, Section, SheetBody, Tap, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { Pic } from '../../person';
import { useLearn } from './data';
import { doneMovements, sayStory } from './numbers';
import { sizes } from './tokens';

/** Which movement the chart, or past workouts, should be about. */
export function ChooseMovement({ p }: { p: Params }) {
  const { s, back, go } = useForm(), [kept, keep] = useLearn(), [words, setWords] = useState(''), { stars, rest } = doneMovements(s), key = p.for === 'history' ? 'past' as const : 'only' as const, now = kept[key], has = (id: string) => nameOf(id).toLowerCase().includes(words.trim().toLowerCase()), list = [...stars, ...rest].filter(has);
  const pick = (id?: string) => { back(); keep({ [key]: id }); };
  return <SheetBody testID="choose-movement">{stars.length + rest.length > 8 ? <Field label="Find a movement" hideLabel placeholder="Find a movement" value={words} onChangeText={setWords} /> : null}
    {words.trim() ? null : <Rows><Row testID="only-all" title="All movements" role="radio" chosen={!now} onPress={() => pick()} /></Rows>}
    {list.length ? <Rows>{list.map((id) => <Row key={id} testID={`only-${id}`} role="radio" left={<Pic id={id} box={size.step} playing={false} />} title={nameOf(id)} right={stars.includes(id) ? <Icon name="star" tone="action" box={size.iconSmall} /> : undefined} chosen={now === id} onPress={() => pick(id)} />)}</Rows> : <Empty title="None by that name" />}
    <Button kind="plain" label="Choose favorites" onPress={() => go('movements-done')} /></SheetBody>;
}

export function MovementsDone() {
  const { s, set, go } = useForm(), { stars, rest } = doneMovements(s), styles = useStyles();
  const star = (id: string) => set((f) => ({ ...f, favorites: f.favorites.includes(id) ? f.favorites.filter((x) => x !== id) : [...f.favorites, id] }));
  /** Moves a star among the ones shown. Stars for movements not done yet keep their place behind. */
  const shift = (id: string, to: number) => set((f) => { const shown = doneMovements(f).stars, next = shown.filter((x) => x !== id); next.splice(Math.max(0, Math.min(next.length, to)), 0, id); return { ...f, favorites: [...next, ...f.favorites.filter((x) => !next.includes(x))] }; });
  return <Page testID="movements-done" title="Your movements">
    {stars.length ? <Section title="Favorites">{stars.length > 1 ? <Txt tone="soft">Hold the dots and drag to put them in your order.</Txt> : null}<Rows>{stars.map((id, i) => <Done key={id} id={id} on onStar={() => star(id)} grip={stars.length > 1 ? <Grip id={id} at={i} onTo={(to) => shift(id, to)} /> : null} />)}</Rows></Section> : <Txt tone="soft">Tap a star to keep a movement at the top.</Txt>}
    {rest.length ? <Section title={stars.length ? 'The ones you do most' : undefined}><Rows>{rest.map((id) => <Done key={id} id={id} onStar={() => star(id)} />)}</Rows></Section> : null}
    {!stars.length && !rest.length ? <Empty title="Nothing logged yet" action="See every movement" onAction={() => go('library')} /> : <View style={styles.start}><Button kind="quiet" label="Find a new one" onPress={() => go('library')} /></View>}
  </Page>;
}
function Done({ id, on, onStar, grip }: { id: string; on?: boolean; onStar: () => void; grip?: React.ReactNode }) {
  const { s, go } = useForm(), styles = useStyles(), name = nameOf(id), sub = sayStory(s, id);
  return <View style={styles.row}>{grip}<Tap testID={`done-${id}`} label={`${name}, ${sub}`} onPress={() => go('trend', { id })} style={styles.open}><Pic id={id} box={size.step} /><View style={styles.grow}><Txt role="bodyStrong">{name}</Txt><Txt role="meta" tone="soft">{sub}</Txt></View></Tap>
    <IconButton bare icon="star" testID={`star-${id}`} on={on} tone={on ? 'action' : 'soft'} label={on ? `Take ${name} out of favorites` : `Make ${name} a favorite`} onPress={onStar} /></View>;
}
/** Held and dragged, or stepped with a screen reader. Each row passed swaps at once. */
function Grip({ id, at, onTo }: { id: string; at: number; onTo: (to: number) => void }) {
  const styles = useStyles(), now = useRef({ at, onTo }), from = useRef(0), [held, setHeld] = useState(false); now.current = { at, onTo };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { from.current = now.current.at; setHeld(true); }, onPanResponderRelease: () => setHeld(false), onPanResponderTerminate: () => setHeld(false),
    onPanResponderMove: (_, g) => { const to = Math.max(0, from.current + Math.round(g.dy / sizes.rowTall)); if (to !== now.current.at) now.current.onTo(to); },
  })).current;
  return <View testID={`grip-${id}`} accessible accessibilityRole="adjustable" accessibilityLabel={`Place of ${nameOf(id)}, ${at + 1}`} accessibilityActions={[{ name: 'increment', label: 'Later' }, { name: 'decrement', label: 'Earlier' }]} onAccessibilityAction={(e) => onTo(at + (e.nativeEvent.actionName === 'increment' ? 1 : -1))} {...pan.panHandlers} style={[styles.grip, held && styles.held]}><Icon name="grip-vertical" tone={held ? 'action' : 'soft'} /></View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, row: { flexDirection: 'row', alignItems: 'center', minHeight: sizes.rowTall, paddingRight: space.s8 }, open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: space.s12, paddingVertical: space.s12 },
  grip: { ...sizes.grip, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginRight: -space.s12, touchAction: 'none', cursor: 'grab' } as object, held: { backgroundColor: c.chosen },
}));
