// Form review's own page: film a set, see what is waiting, and go back to what was said. Everything can be deleted here at once.
import { Image, View } from 'react-native';
import { sayDay } from '../../core/dates';
import { nameOf, plural } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Page, Row, Rows, Section, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { inShort, repsOf } from './judge';
import { keptOf, leftOf, useKept, useLooking, withKept, type Film } from './keep';
import { sayState } from './InWorkout';
import { sizes } from './tokens';

const low = require('./clip/low.jpg'), high = require('./clip/high-low.jpg');
const sum = (x: Film) => inShort(repsOf(x.part, x.sees));
export function Films({ p }: { p: Params }) {
  const { go, change } = useForm(), [k] = useKept(), styles = useStyles(), { roomy, narrow } = useLook(), all = p.id ? k.films.filter((x) => x.move === p.id) : k.films, left = leftOf(k); useLooking();
  const waiting = all.filter((x) => x.is === 'new' || x.is === 'looking'), seen = all.filter((x) => x.is === 'ready' || x.is === 'no');
  const row = (x: Film) => <Row key={x.id} testID={`film-row-${x.id}`} left={roomy && narrow ? undefined : <Image source={x.part === 3 ? high : low} style={styles.thumb} resizeMode="cover" accessible={false} />} title={`${nameOf(x.move)}, set ${x.set}`} sub={`${sayDay(x.date)}. ${x.is === 'ready' ? sum(x) : sayState(x)}`} onPress={() => go('form-review', { id: x.id })} />;
  return <Page testID="form-reviews" title="Form review" kicker={p.id ? nameOf(p.id) : undefined}>
    <View style={styles.top}><View style={styles.grow}><Txt role="sectionTitle">See your own form</Txt><Txt>Film a set from the side. The lines go on your own body, and you get one thing to try.</Txt></View>{roomy ? null : <Image source={low} style={styles.picture} resizeMode="cover" accessibilityLabel="A person at the lowest point of a squat, filmed from the side" />}</View>
    <Button icon="camera" testID="film-new" label={p.id ? 'Film a set' : 'Film a movement'} onPress={() => go('film', p.id ? { id: p.id } : undefined)} />
    {waiting.length ? <Section title="Waiting for a look"><Rows>{waiting.map(row)}</Rows></Section> : null}
    {seen.length ? <Section title="Looked at"><Rows>{seen.map(row)}</Rows></Section> : null}
    {all.length ? null : <Txt tone="soft">Nothing filmed yet. In a workout, tap Film beside Log set.</Txt>}
    <Rows><Row icon="gauge" testID="films-credits" title={`${plural(left, 'credit')} left`} sub="One credit is one form review" onPress={() => go('credits')} />
      <Row icon="lock" title="Only on this phone" sub="Your films are never sent. Only dots and lines are" />
      {all.length ? <Row icon="trash-2" tone="stop" testID="films-delete" title={`Delete ${all.length === 1 ? 'this film' : `all ${all.length} films`}`} plain onPress={() => change('Films deleted.', (f) => withKept(f, { films: keptOf(f).films.filter((x) => !all.some((y) => y.id === x.id)), trying: null }))} /> : null}</Rows>
  </Page>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0, gap: space.s4 }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s16, backgroundColor: c.stage, borderRadius: size.radius, padding: space.s20 }, picture: sizes.cover, thumb: sizes.thumb }));
