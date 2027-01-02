// The last small step before going in: a name to go by, and how much to take part. Both can change later in Manage.
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Caption, s } from '../../groups/ui';
import { Action } from '../../kit';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { AliasPicker } from './AliasPicker';
import { door } from './directory.tokens';
import { Frame, useRoom } from './DirectoryFrame';
import { Header } from './DirectoryHeader';
import { JoinChoice } from './JoinChoice';
import { Words } from './lettering';
import { pageOf, type Described } from './listings';
import { Switch } from './ManageSwitch';
import { aliases, join, type Alias, type Room } from './model';
import type { Common } from './shared';

export function JoinStep({ theme, group, creating, back, admit }: Common & { group: Described; creating: boolean; back(): void; admit(room: Room): void }) {
  const { short } = useRoom();
  const [alias, choose] = useState<Alias>(aliases[0]);
  const [listed, setListed] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const inside = useRef(false);
  const height = short ? door.scene.stepShort : door.scene.step;
  const enter = () => {
    if (inside.current) return;
    inside.current = true;
    admit(join(group, alias, { listed, quiet, creating }));
  };
  return (
    <Frame theme={theme} testID="groups-join" back={back}
      header={{ height, art: <Header theme={theme} art={group.art} height={height} turned={pageOf(group).turned} /> }}
      dock={<Action theme={theme} label={creating ? `Create it as ${alias}` : `Join as ${alias}`} testID="groups-admit" onPress={enter} />}>
      <View style={styles.title}>
        <Words theme={theme} role="headline">{creating ? 'And you are?' : 'How you’ll be here'}</Words>
        <Words theme={theme} color={theme.muted}>{group.title}. You can change all of this later in Manage.</Words>
      </View>
      <View style={s.section}>
        <Words theme={theme} role="title">Your name here</Words>
        <AliasPicker theme={theme} alias={alias} choose={choose} label="Your name here" />
      </View>
      {!creating && <View style={s.section}>
        <Words theme={theme} role="title">Join in, or just read?</Words>
        <JoinChoice theme={theme} quiet={quiet} choose={setQuiet} label="Join in, or just read?" />
      </View>}
      <Switch theme={theme} label="Show my name in People" on={listed} change={setListed}
        detail="Optional. Your messages carry your name here either way, even for people who join later." />
      <Caption theme={theme} icon="lock">
        {creating ? 'It’s yours alone until you invite someone. Creating it never shares a workout or sends a message.'
          : 'Joining never shares a workout or sends a message.'}
        {' '}Nothing leaves this device.
      </Caption>
    </Frame>
  );
}

const styles = StyleSheet.create({ title: { gap: v3.space.s4 } });
