import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { ChatStart } from './index';
import { look } from './look.tokens';
import { lines, sampleGuest, unblock, visibleCheckIns, visibleRoster, type Room } from './model';
import { Settle, Unfold } from './motion';
import { Button, Card, Initial, Section, styles as p, T, TextLink, Undo, useReach, useRoomy, type RoomProps } from './parts';

const { s, size, color: c } = look;

export function People({ theme, room, change, hello, start }: RoomProps & { hello(who: string): void; start?: ChatStart }) {
  const { inset } = useRoomy();
  const scroll = useRef<ScrollView>(null);
  const page = useRef<View>(null);
  const reach = useReach(scroll, page);
  const [open, setOpen] = useState<string>();
  const [asking, ask] = useState(!!start?.invite);
  const [undo, setUndo] = useState<{ text: string; back(room: Room): Room }>();
  const people = visibleRoster(room);
  const statuses = visibleCheckIns(room);
  const settle = (next: Room, text: string, back: (room: Room) => Room) => { setUndo({ text, back }); change(next); };
  return (
    <ScrollView ref={scroll} style={[p.fill, p.soft]} testID="people" keyboardShouldPersistTaps="handled">
      <View ref={page} collapsable={false} style={[styles.page, { paddingHorizontal: inset }]}>
        {undo && <Undo theme={theme} text={undo.text} undo={() => { change(undo.back(room)); setUndo(undefined); }} close={() => setUndo(undefined)} />}
        <Section theme={theme} title="Who’s here" trailing={<TextLink theme={theme} icon={asking ? 'x' : 'user-round'} label={asking ? 'Close' : 'Invite'} onPress={() => ask(!asking)} />}>
          {asking && (
            <Settle from={10}>
              <Card>
                <T theme={theme}>Whoever you invite can read this chat, including what is already here.</T>
                {room.roster.includes(sampleGuest) ? <T theme={theme} soft>{sampleGuest} has already joined.</T>
                  : <Button theme={theme} kind="soft" label="Send a sample invite" onPress={() => { ask(false); settle({ ...room, roster: [...room.roster, sampleGuest] }, `${sampleGuest} joined from your sample invite.`, now => ({ ...now, roster: now.roster.filter(who => who !== sampleGuest) })); }} />}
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
                  <Unfold open={shown} after={reach} style={styles.detail}>
                      {status && <T theme={theme} role="note">Today: {status.feeling.toLowerCase()}</T>}
                      <View style={styles.acts}>
                        {!room.quiet && <TextLink theme={theme} icon="message-circle" label={`Write to ${who} in the chat`} text="Write in chat" onPress={() => hello(who)} />}
                        <TextLink theme={theme} icon="ban" label={`Block ${who}`} text="Block" color={c.heart} onPress={() => { setOpen(undefined); settle({ ...room, blocked: [...room.blocked, who] }, `${who} is blocked here.`, now => unblock(now, who)); }} />
                      </View>
                  </Unfold>
                </Settle>
              );
            })}
          </Card>
          {room.unlisted > 0 && <T theme={theme} role="note" soft>And {room.unlisted} {room.unlisted === 1 ? 'other who keeps their name' : 'others who keep their names'} off this list.</T>}
        </Section>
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
