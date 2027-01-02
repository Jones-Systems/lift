// The middle of Today's colored top: everything in the workout as a short list, and the person doing the one that is chosen.
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { clipFor } from '../../../movements/figure/clips';
import { nameOf, sayMove } from '../../core/facts';
import { useForm } from '../../core/store';
import type { PlannedMove, SetGoal } from '../../core/types';
import { Arrive, Icon, Row, Rows, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person, Pic } from '../../person';
import { useShowing } from '../../place';
import { Mark, usePartColors } from '../colors/Mark';
import { partOf } from '../colors/keep';
import { SetTiles } from './Log';
import { sizes } from './tokens';

/** How many full movements play before the next one shows itself, and how many names fit beside the person. */
const PLAYS = 2, FIT = 6;
type Item = { key: string; id: string; sets: SetGoal[]; find?: boolean };
type Props = {
  /** "Today, 7:30 AM" */ above: string; title: string; /** "35 min, 5 movements, 13 sets" */ facts: string; moves: readonly Item[];
  /** Movements that are finished, by key. */ done?: ReadonlySet<string>; /** Holds on this one, in a workout under way. */ now?: string; /** Shows each set as it was logged. */ logged?: boolean;
  onOpen: (key: string) => void;
};

export function Hero({ above, title, facts, moves, done, now, logged, onOpen }: Props) {
  const { s } = useForm(), styles = useStyles(), { calm, roomy, short } = useLook(), showing = useShowing(), colored = usePartColors().on, [picked, setPicked] = useState<string | null>(null), [at, setAt] = useState(0);
  const key = picked ?? now ?? moves[Math.min(at, moves.length - 1)]?.key, item = moves.find((m) => m.key === key) ?? moves[0], units = s.profile.units;
  // Shows each movement in turn until someone picks one. With less motion it waits to be asked.
  useEffect(() => {
    if (picked || now || calm || roomy || !showing || moves.length < 2 || !item) return undefined;
    const timer = setTimeout(() => setAt((x) => (x + 1) % Math.min(moves.length, FIT)), clipFor(item.id).durationMs * PLAYS); return () => clearTimeout(timer);
  }, [picked, now, calm, roomy, showing, item, moves.length]);
  if (!item) return null;
  const head = <View style={roomy ? undefined : styles.head}><Txt role="bodyStrong" tone="action">{above}</Txt><Txt role={short ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{title}</Txt><Txt role="meta" tone="soft" digits>{facts}</Txt></View>;
  // At large text the names need the whole width, so the list sits under the buttons instead.
  if (roomy) return head;
  const sets: PlannedMove = { ...item }, more = moves.length - FIT;
  return <View style={styles.hero}>
    <View style={styles.beside}>
      <View style={styles.person}><Arrive key={item.key} rise={0} fast style={styles.fill}><Person id={item.id} /></Arrive></View>
      {head}
      <View style={styles.names}>{moves.slice(0, FIT).map((m) => { const on = m.key === item.key; return <Tap key={m.key} testID={`today-${m.id}`} label={`${nameOf(m.id)}, ${sayMove(m, units)}${done?.has(m.key) ? ', done' : ''}`} hint="Shows this movement" chosen={on} onPress={() => (on && picked ? onOpen(m.key) : setPicked(m.key))} style={[styles.name, on && styles.nameOn]}>
        {colored ? <Mark part={partOf(m.id)} /> : null}<Txt role={on ? 'bodyStrong' : 'body'} style={styles.word}>{nameOf(m.id)}</Txt>{done?.has(m.key) ? <Icon name="check" tone="action" box={size.iconSmall} /> : null}</Tap>; })}
        {more > 0 ? <Tap onPress={() => onOpen('')} style={styles.name}><Txt tone="soft">{`and ${more} more`}</Txt></Tap> : null}</View>
    </View>
    {logged ? <SetTiles id={item.id} sets={item.sets} onStage /> : short ? null : <Tap testID="today-sets" label={`${nameOf(item.id)}, ${sayMove(sets, units)}`} hint="Opens this movement in the workout" onPress={() => onOpen(item.key)} style={styles.sets}><Txt role="meta" digits style={styles.word}>{sayMove(sets, units)}</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>}
  </View>;
}
/** The same list with pictures, across the whole width, for large text. */
export function HeroList({ moves, done, onOpen }: Pick<Props, 'moves' | 'done' | 'onOpen'>) {
  const { s } = useForm();
  return <Rows>{moves.map((m) => <Row key={m.key} testID={`today-${m.id}`} left={<Pic id={m.id} />} title={nameOf(m.id)} sub={sayMove(m, s.profile.units)} right={done?.has(m.key) ? <Icon name="check" tone="action" /> : undefined} onPress={() => onOpen(m.key)} />)}</Rows>;
}
/** A day without a list: a few words, with the person beside them. */
export function Quiet({ above, title, children, id }: { above: string; title: string; children?: ReactNode; /** What the person does. */ id?: string }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View style={[styles.beside, styles.quiet]}>{id && !roomy ? <View style={styles.person}><Person id={id} /></View> : null}
    <View style={roomy ? undefined : styles.quietWords}><Txt role="bodyStrong" tone="action">{above}</Txt><Txt role="exerciseTitle" accessibilityRole="header">{title}</Txt>{typeof children === 'string' ? <Txt tone="soft">{children}</Txt> : children}</View></View>;
}
const useStyles = makeStyles(({ c, short, roomy, narrow, scale }) => ({
  hero: {}, beside: { justifyContent: 'center' }, fill: { flex: 1 }, person: { position: 'absolute', right: -size.gutter, top: 0, bottom: 0, ...(narrow && scale > 1.1 ? sizes.personSmall : sizes.person) },
  head: sizes.head, names: { ...sizes.words, marginTop: space.s4, marginLeft: -(narrow ? space.s8 : space.s12), ...(narrow && sizes.head) },
  name: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: narrow ? space.s8 : space.s12, ...sizes.name, ...(short && sizes.nameShort) }, nameOn: { backgroundColor: c.panel }, word: { flexShrink: 1 },
  sets: { ...sizes.sets, flexDirection: 'row', alignItems: 'center', gap: space.s4, alignSelf: 'flex-start' },
  quiet: { ...(roomy ? { paddingVertical: space.s8 } : short ? sizes.restShort : sizes.rest) }, quietWords: { ...sizes.restWords, gap: space.s4 },
}));
