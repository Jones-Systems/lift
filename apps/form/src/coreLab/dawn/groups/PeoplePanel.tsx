import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { Caption, Link, s } from '../../groups/ui';
import { Action } from '../../kit';
import { Words } from './lettering';
import { crew } from './crew.tokens';
import { Opened } from './HorizonScroll';
import { visibleCheckIns, type Identity, type Room } from './model';
import { Rise } from './motion';
import { FeelingMark } from './TogetherMarks';
import { HelloCheer } from './TogetherToday';

function Soft({ children }: { children: ReactNode }) {
  return <Opened style={styles.whole}><Rise distance={30}><View style={styles.soft}>{children}</View></Rise></Opened>;
}

/** One person, close up: only what they chose to say today. */
export function PersonPanel({ theme, room, who, cheer, close }: {
  theme: Theme; room: Room; who: Identity; cheer(id: string): void; close(): void;
}) {
  const you = who === room.alias;
  const hello = visibleCheckIns(room).find(item => you ? item.author === 'me' : item.author === who);
  return (
    <Soft>
      <View style={styles.top}>
        <View style={s.fill}><Words theme={theme} role="title">{who}{you ? ' (you)' : ''}</Words></View>
        <Link theme={theme} label="Close" onPress={close} />
      </View>
      {hello ? (
        <>
          <View style={styles.feeling}>
            <FeelingMark feeling={hello.feeling} />
            <Words theme={theme} role="strong" style={s.shrink}>{hello.feeling}</Words>
          </View>
          {!!hello.note && <Words theme={theme}>{hello.note}</Words>}
          {!you && <HelloCheer theme={theme} room={room} item={hello} cheer={() => cheer(hello.id)} />}
        </>
      ) : <Words theme={theme}>{you ? 'This is how the crew sees you.' : `Part of ${room.group.title}.`}</Words>}
    </Soft>
  );
}

/** Asks before the demo changes, right where the new face will appear. */
export function InvitePanel({ theme, who, add, close }: { theme: Theme; who: Identity; add(): void; close(): void }) {
  return (
    <Soft>
      <View style={s.row}>
        <Face who={who} size={64} />
        <View style={s.fill}>
          <Words theme={theme} role="title">Add {who}?</Words>
          <Words theme={theme}>A sample adult who joins the crew and says hello in Chat.</Words>
        </View>
      </View>
      <Caption theme={theme} icon="lock">No invitation is sent. Only this demo changes.</Caption>
      <Action theme={theme} label={`Add ${who}`} onPress={add} />
      <Action theme={theme} kind="quiet" label="Not now" onPress={close} />
    </Soft>
  );
}

const styles = StyleSheet.create({
  whole: { width: '100%', paddingVertical: v3.space.s12 },
  soft: { backgroundColor: v3.color.edge, borderRadius: crew.radius.card, padding: v3.space.s18, gap: v3.space.s10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
  feeling: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
});
