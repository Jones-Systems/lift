import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { look } from './look.tokens';
import { lines, sampleGuest, visibleCheckIns, visibleRoster, type Room } from './model';
import { Settle } from './motion';
import { Button, Card, Initial, Section, styles as p, T, TextLink, Undo, useRoomy, type RoomProps } from './parts';

const { s, size, color: c } = look;

export function People({ theme, room, change, hello }: RoomProps & { hello(who: string): void }) {
  const { inset } = useRoomy();
  const [open, setOpen] = useState<string>();
  const [asking, ask] = useState(false);
  const [undo, setUndo] = useState<{ text: string; before: Room }>();
  const people = visibleRoster(room);
  const statuses = visibleCheckIns(room);
  const settle = (next: Room, text: string) => { setUndo({ text, before: room }); change(next); };
  return (
    <ScrollView style={[p.fill, p.soft]} testID="people" keyboardShouldPersistTaps="handled">
      <View style={[styles.page, { paddingHorizontal: inset }]}>
        {undo && <Undo theme={theme} text={undo.text} undo={() => { change(undo.before); setUndo(undefined); }} close={() => setUndo(undefined)} />}
        <Section theme={theme} title="Who’s here" trailing={<TextLink theme={theme} icon={asking ? 'x' : 'user-round'} label={asking ? 'Close' : 'Invite'} onPress={() => ask(!asking)} />}>
          {asking && (
            <Settle from={10}>
              <Card>
                <T theme={theme}>Whoever you invite can read this chat, including what is already here.</T>
                {room.roster.includes(sampleGuest) ? <T theme={theme} soft>{sampleGuest} has already joined.</T>
                  : <Button theme={theme} kind="soft" label="Send a sample invite" onPress={() => { ask(false); settle({ ...room, roster: [...room.roster, sampleGuest] }, `${sampleGuest} joined from your sample invite.`); }} />}
              </Card>
            </Settle>
          )}
          <Card style={styles.list}>
            <View style={styles.you}>
              <Initial theme={theme} name={room.alias} me />
              <View style={p.fill}><T theme={theme} role="strong">{room.alias} (you)</T><T theme={theme} role="note" soft>{room.listed ? 'Others can find you in this list' : 'Only you see yourself in this list'}</T></View>
              <TextLink theme={theme} label={room.listed ? 'Take your name off this list' : 'Show your name in this list'} text={room.listed ? 'Hide' : 'Show'} onPress={() => change({ ...room, listed: !room.listed })} />
            </View>
            {people.map((who, i) => {
              const status = statuses.find(item => item.author === who);
              const shown = open === who;
              return (
                <Settle key={who} index={i} from={10}>
                  <PressFeedback kind="row" accessibilityLabel={`${who}. ${lines[who] ?? ''}`} accessibilityState={{ expanded: shown }} onPress={() => setOpen(shown ? undefined : who)} style={styles.person}>
                    <Initial theme={theme} name={who} />
                    <View style={p.fill}><T theme={theme} role="strong">{who}</T><T theme={theme} role="note" soft>{lines[who] ?? 'New here'}</T></View>
                    <Icon name={shown ? 'chevron-up' : 'chevron-down'} size={20} color={theme.muted} />
                  </PressFeedback>
                  {shown && (
                    <Settle from={6} style={styles.detail}>
                      {status && <T theme={theme} role="note">Today: {status.feeling.toLowerCase()}</T>}
                      <View style={styles.acts}>
                        {!room.quiet && <TextLink theme={theme} icon="message-circle" label={`Write to ${who} in the chat`} text="Write in chat" onPress={() => hello(who)} />}
                        <TextLink theme={theme} icon="ban" label={`Block ${who}`} text="Block" color={c.heart} onPress={() => { setOpen(undefined); settle({ ...room, blocked: [...room.blocked, who] }, `${who} is blocked here.`); }} />
                      </View>
                    </Settle>
                  )}
                </Settle>
              );
            })}
          </Card>
        </Section>
        <T theme={theme} role="note" soft>Everyone in this demo is fictional. {people.length ? 'To flag something a person wrote, open the three dots beside it in Chat.' : ''}</T>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: s.x16, paddingBottom: s.x40, gap: s.x20 },
  list: { gap: 0, paddingVertical: s.x8 },
  you: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: s.x12, minHeight: size.still, paddingVertical: s.x8 },
  person: { flexDirection: 'row', alignItems: 'center', gap: s.x12, minHeight: size.still, paddingVertical: s.x8 },
  detail: { paddingLeft: size.face + s.x12, paddingBottom: s.x8 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: s.x20 },
});
