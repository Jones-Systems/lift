// A workout under way. Doing a set and resting share one page: the trail and the slips stay put while the picture turns.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { currentItem } from '../core/model';
import { Page, PageTurn, sp, useMotion } from './kit';
import { Trail } from './Trail';
import { Top, useRoom, WRITE_MS, type Lift, type Live } from './WorkoutParts';
import { RestNumbers, RestPicture } from './WorkoutRest';
import { SetNumbers, SetPicture } from './WorkoutSet';
import { Slips } from './WorkoutSlips';

/** Everything but the picture before it is measured, so the first frame is already close. */
const REST_OF_PAGE = 420;

export default function WorkoutLive({ app, session, lift }: Live & { lift: Lift }) {
  const { act } = app;
  const { reduceMotion } = useMotion();
  const resting = session.phase === 'rest';
  const { room, compact, onHead, onTail } = useRoom(sp[8], REST_OF_PAGE);
  // The set is written into its slip first, then the page turns to the window. The rest itself has begun already.
  const [turned, setTurned] = useState(resting);
  useEffect(() => {
    if (!resting || reduceMotion) { setTurned(resting); return undefined; }
    const wait = setTimeout(() => setTurned(true), WRITE_MS + 160);
    return () => clearTimeout(wait);
  }, [resting, reduceMotion]);
  // On a short phone the two need different heights; the picture changes size with the page it is on, not before.
  const held = useRef(room);
  if (resting === turned) held.current = room;
  const back = resting ? session.last : null;
  const item = back ? session.items[back.item] : currentItem(session);
  const atWindow = resting && turned;
  const id = atWindow ? 'rest' : item.key;

  const place = session.items.indexOf(item) + (atWindow ? 0.5 : 0);
  const was = useRef({ id, place, way: 1 as 1 | -1 });
  if (was.current.id !== id) was.current = { id, place, way: place >= was.current.place ? 1 : -1 };

  return (
    <Page name="active" scroll={false} style={styles.page}>
      <View onLayout={onHead}>
        <Top app={app} session={session} />
        <Trail session={session} names={!compact} onPick={(at) => act({ type: 'go-to', at })} />
      </View>
      <PageTurn id={id} direction={was.current.way}>
        {atWindow
          ? <RestPicture app={app} session={session} room={held.current} compact={compact} />
          : <SetPicture item={item} set={back ? back.set : session.at.set} room={held.current} compact={compact} lift={lift} />}
      </PageTurn>
      <View onLayout={onTail} style={styles.tail}>
        <Slips key={item.key} item={item} at={resting ? null : session.at.set} compact={compact} onPick={(set) => act({ type: 'go-to', at: { item: session.items.indexOf(item), set } })} />
        {resting ? <RestNumbers app={app} session={session} compact={compact} /> : <SetNumbers app={app} session={session} compact={compact} />}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[4] },
  tail: { marginTop: 'auto' },
});
