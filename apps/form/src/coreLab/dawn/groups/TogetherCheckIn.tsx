import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { haptic } from '../../../features/shared/motion';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Caption } from '../../groups/ui';
import { Action } from '../../kit';
import { voice, Words } from './lettering';
import { crew } from './crew.tokens';
import { together } from './horizon.tokens';
import { Opened } from './HorizonScroll';
import { checkIn, type Feeling, type Room } from './model';
import { Rise } from './motion';
import { TogetherFeelings } from './TogetherFeelings';

/** Nothing is picked for anyone, and words are always optional. The field and the button come up once a feeling is chosen. */
export function TogetherCheckIn({ theme, room, change, feeling, choose }: {
  theme: Theme; room: Room; change(room: Room): void; feeling: Feeling | undefined; choose(feeling: Feeling): void;
}) {
  const [note, write] = useState('');
  const [focused, setFocused] = useState(false);
  const send = () => {
    if (!feeling) return;
    haptic('success');
    change(checkIn(room, feeling, note));
  };
  const question = 'How are you today?';
  return (
    <View style={styles.ask}>
      <Words theme={theme} role="strong" style={styles.question}>{question}</Words>
      <TogetherFeelings theme={theme} label={question} feeling={feeling} choose={choose} />
      {feeling && (
        <Opened><Rise distance={34}>
          <View style={styles.more}>
            <TextInput value={note} onChangeText={write} maxLength={120} onSubmitEditing={send} returnKeyType="done"
              accessibilityLabel="Add a few words, if you like" placeholder="Add a few words, if you like" placeholderTextColor={theme.muted}
              onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
              style={[voice(theme, 'body'), styles.field, { backgroundColor: theme.card, borderColor: focused ? theme.action : crew.color.sandDeep }]} />
            <Action theme={theme} label="Check in" onPress={send} testID="crew-check-in" />
            <Caption theme={theme} icon="eye">{room.group.title} will see this from {room.alias}.</Caption>
          </View>
        </Rise></Opened>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ask: { gap: v3.space.s12, alignSelf: 'center', width: '100%', maxWidth: together.max },
  question: { textAlign: 'center' },
  more: { gap: v3.space.s10 },
  field: { minHeight: together.field.height, borderRadius: crew.radius.card, borderWidth: v3.stroke.outline, paddingHorizontal: v3.space.s18, fontSize: v3.typeSize.pt17 },
});
