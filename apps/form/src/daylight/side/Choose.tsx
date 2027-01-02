// Picking a movement: the one you are looking at is done beside the list, and the button says what will happen.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Family } from '../../movements/contract';
import { movementById, movements } from '../../movements/data/movements';
import { insteadOf, answerFor, fits, helpFor } from '../../whole/core/care';
import { carryLoad, nameOf, plannedFrom } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { Empty, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { goodToAdd, near } from '../tally/edits';
import { Beside } from './Beside';
import { Words, Word } from './parts';
import { Button } from './Press';
import { useSeam } from './Stand';
import { k } from './tokens';
import { ScrollView } from 'react-native';

const PAGE = 5, families: readonly { id: Family | 'best'; label: string }[] = [{ id: 'best', label: 'Best' }, { id: 'legs', label: 'Legs' }, { id: 'hips', label: 'Hips' }, { id: 'chest', label: 'Chest' }, { id: 'back', label: 'Back' }, { id: 'arms', label: 'Arms' }, { id: 'middle', label: 'Core' }];
/** Everything that suits this person, closest first. */
function offer(f: Facts, family: Family | 'best', from: string | undefined, taken: readonly string[]): string[] {
  if (family === 'best') { if (!from) return goodToAdd(f, taken.map((id) => ({ key: id, id, sets: [] })), PAGE * 2); const first = insteadOf(f, from, taken), list = near(f, from, taken, PAGE * 2); return [...new Set([...(first ? [first] : []), ...list])]; }
  return movements.filter((m) => m.family === family && m.id !== from && !taken.includes(m.id) && fits(f, m.id)).sort((a, b) => a.level - b.level || Number(!!helpFor(f, a.id)) - Number(!!helpFor(f, b.id))).map((m) => m.id);
}
export function Choose({ line, from, taken, say, onUse }: { line: string; /** The one it replaces. */ from?: string; taken: readonly string[]; say: (name: string) => string; onUse: (id: string) => void }) {
  const { s } = useForm(), styles = useStyles(), { edge } = useSeam(), { bottom } = useSpot(), { short } = useLook(), [family, setFamily] = useState<Family | 'best'>('best'), [page, setPage] = useState(0), [at, setAt] = useState(0);
  const all = useMemo(() => offer(s, family, from, taken), [family, from, s, taken]), pages = Math.max(1, Math.ceil(all.length / PAGE)), shown = all.slice(page * PAGE, page * PAGE + PAGE), items = useMemo(() => shown.map((id) => ({ ...carryLoad(s, plannedFrom(id)), key: id })), [s, shown.join()]), id = shown[at] ?? shown[0], answer = id ? answerFor(s, id) : null; // eslint-disable-line react-hooks/exhaustive-deps
  return <><ScrollView testID="choose" style={styles.scroll} contentContainerStyle={styles.body}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: edge }}><Words testID="family" label="Which part" options={families} value={family} onChange={(x) => { setFamily(x); setPage(0); setAt(0); }} style={styles.one} /></ScrollView>
    {items.length ? <Beside key={`${family}-${page}`} moves={items} h={short ? k.least : k.stageMost * 0.62} chosen={Math.min(at, items.length - 1)} onChoose={setAt} testID="choices" head={<View style={styles.head}><Txt role="meta" tone="soft">{line}</Txt></View>} /> : <View style={{ paddingHorizontal: edge }}><Empty title="Nothing here suits you today">Try another part.</Empty></View>}
    <View style={[styles.more, { paddingHorizontal: edge }]}>{answer?.is === 'help' && answer.help ? <Txt tone="care" style={styles.grow}>{answer.help}</Txt> : <View style={styles.grow} />}{pages > 1 ? <Word testID="more-choices" icon="refresh-cw" label="Others" onPress={() => { setPage((page + 1) % pages); setAt(0); }} /> : null}</View>
  </ScrollView><View style={[styles.foot, { paddingHorizontal: edge, paddingBottom: bottom + space.s8 }]}><Button testID="use" disabled={!id} label={id ? say(nameOf(id)) : 'Pick one'} onPress={() => { if (id && movementById[id]) onUse(id); }} /></View></>;
}
const useStyles = makeStyles(() => ({ one: { flexWrap: 'nowrap' }, scroll: { flexGrow: 0, flexShrink: 1 }, body: { gap: space.s8 }, head: { paddingTop: space.s8, paddingBottom: space.s8 }, grow: { flex: 1 }, more: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, foot: { paddingTop: space.s8 } }));
