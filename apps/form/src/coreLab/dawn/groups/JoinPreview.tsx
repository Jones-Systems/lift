// Looking inside before deciding. The door opens wide, a little of the conversation shows what it feels like, and nothing is sent.
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { Caption, s } from '../../groups/ui';
import { Action, Type } from '../../kit';
import { AliasPicker } from './AliasPicker';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { Frame, useRoom } from './DirectoryFrame';
import { Header } from './DirectoryHeader';
import { JoinChoice } from './JoinChoice';
import { Words } from './lettering';
import { Switch } from './ManageSwitch';
import { aliases, checkedIn, join, visibleCheckIns, type Alias, type Listing, type Message, type Room } from './model';
import { Rise } from './motion';
import type { Common } from './shared';

/** Words from people already there, exactly as the chat shows them. Read only. */
function Glimpse({ theme, messages }: { theme: Theme; messages: Message[] }) {
  return (
    <View style={styles.glimpse} accessibilityLabel="A little of the conversation">
      {messages.map((message, i) => message.author !== 'me' && (
        <Rise key={message.id} distance={8} style={i % 2 ? styles.later : undefined}>
          <View style={styles.said} accessible accessibilityLabel={`${message.author} said: ${message.text}`}>
            <Face who={message.author} size={door.face.chat} />
            <View style={[styles.bubble, { backgroundColor: crew.color.sand }]}>
              <Words theme={theme} style={styles.words}>
                <Words theme={theme} role="strong" style={styles.words}>{message.author}  </Words>{message.text}
              </Words>
            </View>
          </View>
        </Rise>
      ))}
    </View>
  );
}

export function Preview({ theme, group, creating = false, back, admit }: Common & {
  group: Listing; creating?: boolean; back(): void; admit(room: Room): void;
}) {
  const { large, short } = useRoom();
  const [alias, choose] = useState<Alias>(aliases[0]);
  const [listed, setListed] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [sample] = useState(() => creating ? undefined : join(group, aliases[0]));
  const inside = useRef(false);
  const words = sample?.messages.filter(m => m.text && !m.workout).slice(0, 2) ?? [];
  const height = short ? door.scene.headerShort : door.scene.header;
  const enter = () => {
    if (inside.current) return;
    inside.current = true;
    admit(join(group, alias, { listed, quiet, creating }));
  };
  return (
    <Frame theme={theme} testID="groups-admission" back={back}
      header={{ height, art: <Header theme={theme} art={group.art} faces={sample?.roster} height={height} opening /> }}
      dock={
        <View style={[styles.dock, large && styles.stacked]}>
          <Action theme={theme} fill={!large} label="Not now" kind="tonal" onPress={back} />
          <View collapsable={false} style={large ? undefined : styles.enter}>
            <Action theme={theme} label={creating ? 'Create group' : 'Join group'} testID="groups-admit" onPress={enter} />
          </View>
        </View>
      }>
      <View style={styles.title}>
        <Type theme={theme} role="display">{group.title}</Type>
        <Caption theme={theme} icon={group.access === 'Open' ? 'users-round' : 'lock'}>
          {[group.access === 'Open' ? 'Open to anyone' : 'Invite only', sample && checkedIn(visibleCheckIns(sample).length)].filter(Boolean).join(' · ')}
        </Caption>
        <Type theme={theme} style={styles.about}>{group.about}</Type>
      </View>
      {words.length > 0 && <Glimpse theme={theme} messages={words} />}
      <View style={s.section}>
        <Type theme={theme} role="title">Your name here</Type>
        <AliasPicker theme={theme} alias={alias} choose={choose} label="Your name here" />
      </View>
      {!creating && <View style={s.section}>
        <Type theme={theme} role="title">Join in, or just read?</Type>
        <JoinChoice theme={theme} quiet={quiet} choose={setQuiet} label="Join in, or just read?" />
      </View>}
      <Switch theme={theme} label="Show my name in People" on={listed} change={setListed}
        detail="Optional. Your messages carry your name here either way, even for people who join later." />
      <Caption theme={theme} icon="shield-check">
        Adults only (18+). {creating ? 'It’s yours alone until you invite someone. Creating it never shares a workout or sends a message.'
          : 'Joining never shares a workout or sends a message.'}
        {' '}Everyone here is fictional, and nothing leaves this device.
      </Caption>
    </Frame>
  );
}

const styles = StyleSheet.create({
  title: { gap: v3.space.s2 },
  about: { paddingTop: v3.space.s6 },
  glimpse: { gap: v3.space.s8 },
  later: { paddingLeft: v3.space.s22 },
  said: { flexDirection: 'row', alignItems: 'flex-end', gap: v3.space.s8 },
  bubble: { flexShrink: 1, borderRadius: crew.radius.bubble, borderBottomLeftRadius: crew.radius.tail, paddingHorizontal: v3.space.s14, paddingVertical: v3.space.s8 },
  words: { fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt21 },
  dock: { flexDirection: 'row', gap: v3.space.s10 },
  enter: { flex: 1 },
  stacked: { flexDirection: 'column-reverse' },
});
