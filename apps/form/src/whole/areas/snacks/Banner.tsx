// A reminder as the phone shows it, with the real words and places a tap leads to.
import { Image, View } from 'react-native';
import { nameOf, nextWorkout, plural, todays } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Facts, Workout } from '../../core/types';
import { Button, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { keepOf } from './keep';
import { sayClock, type Kind } from './pings';
import { places, shortFor, wheres } from './sessions';
import { sizes } from './tokens';

/** What a reminder says. Never a count of what was missed. */
export function wordsFor(f: Facts, kind: Kind, on?: Workout): { title: string; text: string } {
  const k = keepOf(f);
  if (kind === 'workout') { const w = on ?? todays(f) ?? nextWorkout(f); return { title: w ? `${w.name} is today` : 'Your workout is today', text: w ? `${w.minutes} minutes, ${plural(w.moves.length, 'movement')}. Start when it suits you.` : 'Start when it suits you.' }; }
  const where = wheres(f).includes(k.where) ? k.where : 'chair', x = shortFor(f, { ...k, where });
  const names = x?.moves.map((m, i) => (i ? nameOf(m.id).toLowerCase() : nameOf(m.id))) ?? [];
  return { title: `Do you have ${k.minutes} minutes?`, text: names.length ? `${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}, ${places[where].at}.` : 'A few easy movements, wherever you are.' };
}
export function AppIcon() { return <Image accessible={false} source={require('../../../../assets/icons/form-main.png')} style={sizes.appIcon} />; }
export function Banner({ kind, at, on, actions }: { kind: Kind; at?: number; /** The workout it is about, when that isn't the next one. */ on?: Workout; /** The buttons a long press brings up. */ actions?: boolean }) {
  const { s, go, home, say } = useForm(), { start } = useWorkout(), styles = useStyles(), { roomy } = useLook(), { title, text } = wordsFor(s, kind, on), k = keepOf(s);
  const open = () => (kind === 'workout' ? home('today') : go('snacks')), begin = () => { const x = shortFor(s, k); if (x) start(x); else go('snacks'); };
  return <View style={styles.stack}>
    <Tap testID={`ping-${kind}`} label={`${title} ${text}`} hint={kind === 'workout' ? 'Opens Today' : 'Opens Short sessions'} onPress={open} style={styles.banner}>
      <AppIcon /><View style={styles.grow}><View style={styles.line}><Txt role="bodyStrong" style={styles.grow}>{title}</Txt>{at === undefined || roomy ? null : <Txt role="caption" tone="soft" digits>{sayClock(at)}</Txt>}</View><Txt role="meta">{text}</Txt></View>
    </Tap>
    {actions ? <View style={roomy ? styles.tall : styles.actions}>
      {kind === 'snack' ? <Button small fill={!roomy} testID="ping-start" label="Start" spoken="Start now" style={styles.light} kind="quiet" onPress={begin} /> : null}
      <Button small fill={!roomy} testID="ping-later" label="In an hour" kind="quiet" style={styles.light} onPress={() => say(`We'd ask once more at ${sayClock((at ?? 720) + 60)}, and then not again today.`)} />
      <Button small fill={!roomy} testID="ping-not" label="Not today" kind="quiet" style={styles.light} onPress={() => say('All right. Nothing more today.')} />
    </View> : null}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  stack: { gap: space.s8 }, grow: { flex: 1, minWidth: 0 }, line: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s8 }, banner: { flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.panel, borderRadius: size.card, padding: space.s12, paddingRight: space.s16 },
  actions: { flexDirection: 'row', gap: space.s8 }, tall: { gap: space.s8 }, light: { backgroundColor: c.panel, paddingHorizontal: space.s8 },
}));
