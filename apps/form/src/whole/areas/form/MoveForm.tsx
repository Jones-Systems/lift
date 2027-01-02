// Form review on a movement's own page: film it, or open what was said before.
import { mayChoose } from '../../core/care';
import { useForm } from '../../core/store';
import { Button, Rows, Row, Stack } from '../../kit';
import { plural } from '../../core/facts';
import { useKept } from './keep';

export function MoveForm({ id }: { id: string }) {
  const { s, go } = useForm(), [k] = useKept(), films = k.films.filter((x) => x.move === id), waiting = films.filter((x) => x.is === 'new').length; if (!mayChoose(s, id) && !films.length) return null;
  return <Stack>{mayChoose(s, id) ? <Button kind="quiet" icon="camera" testID="move-film" label="Check my form" onPress={() => go('film', { id })} /> : null}
    {films.length ? <Rows><Row testID="move-films" title={plural(films.length, 'filmed set')} sub={waiting ? `${waiting} not looked at yet` : 'See what was said'} onPress={() => go('form-reviews', { id })} /></Rows> : null}</Stack>;
}
