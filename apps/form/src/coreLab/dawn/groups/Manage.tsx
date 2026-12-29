import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { bodyCredit } from './figure';
import { look } from './look.tokens';
import { alerts, setCount, type Alerts, type Room } from './model';
import { Settle } from './motion';
import { alertWords, Button, Card, Field, Opened, Page, Section, styles as p, Switch, T, TextLink, toneOf, Undo, type RoomProps } from './parts';

const { s, r, size, color: c } = look;
type Part = 'name' | 'quiet' | 'today' | 'listed' | 'alerts' | 'shared' | 'hidden';
const heard: Record<Alerts, string> = {
  Everything: 'You’ll hear about every message.', 'Replies to me': 'You’ll hear when someone replies or cheers.', Nothing: 'You won’t get notices from this group.',
};

/** Every change here counts at once, and says so where it was made. */
export function Manage({ theme, room, change, back, leave }: RoomProps & { back(): void; leave(): void }) {
  const tone = toneOf(room);
  const [name, setName] = useState(room.alias);
  const [leaving, ask] = useState(false);
  const [undo, setUndo] = useState<{ part: Part; text: string; before: Partial<Room> }>();
  const set = (part: Part, text: string, next: Partial<Room>) => {
    // Only what this one change touched is ever put back.
    const before = Object.fromEntries(Object.keys(next).map(key => [key, room[key as keyof Room]])) as Partial<Room>;
    setUndo({ part, text, before }); change({ ...room, ...next });
  };
  const line = (part: Part) => undo?.part === part && <Undo key={undo.text} theme={theme} text={undo.text} undo={() => { change({ ...room, ...undo.before }); setName(undo.before.alias ?? room.alias); setUndo(undefined); }} />;
  const typed = name.trim();
  const rename = () => { if (typed && typed !== room.alias) set('name', `You are ${typed} here now, on earlier messages too.`, { alias: typed }); };
  const mine = room.messages.filter(m => m.author === 'me' && m.workout);
  const flagged = room.messages.flatMap(m => [
    ...(m.flagged ? [{ id: m.id, replyId: undefined as string | undefined, who: m.author, text: m.text ?? m.workout?.title ?? '' }] : []),
    ...m.replies.filter(item => item.flagged).map(item => ({ id: m.id, replyId: item.id as string | undefined, who: item.author, text: item.text })),
  ]);
  return (
    <Page theme={theme} tone={tone} testID="manage" back={() => { rename(); back(); }} backLabel={room.group.title} title="Manage group">
      <View style={styles.close}>
        <View style={styles.name}>
          <View style={p.fill}><Field theme={theme} visibleLabel="Your name here" label="Your name here" value={name} change={setName} max={24} submit={rename} blur={() => typed ? rename() : setName(room.alias)} /></View>
          {!!typed && typed !== room.alias && <Button theme={theme} label="Use this name" text="Use" onPress={rename} />}
        </View>
        {line('name') || <T theme={theme} role="note" soft>A first name, an initial, or anything you like to be called.</T>}
      </View>

      <Section theme={theme} title="How much you hear">
        <Card style={styles.rows}>
          <Switch theme={theme} label="Just reading" detail="Nothing here asks you to write or check in." on={room.quiet} change={quiet => set('quiet', quiet ? 'You’re just reading here now.' : 'You can write here again.', { quiet })} />
          {line('quiet')}
          <Switch theme={theme} label="Show on Today" detail="A quiet line about this group on your Today page." on={!room.muted} change={on => set('today', on ? 'This group shows on Today.' : 'This group is off your Today page.', { muted: !on })} />
          {line('today')}
          <Switch theme={theme} label="Show my name in People" detail="Your messages carry it either way." on={room.listed} change={listed => set('listed', listed ? 'Others can find you in People.' : 'You’re not in the People list.', { listed })} />
          {line('listed')}
          <View style={styles.alerts} accessibilityRole="radiogroup" accessibilityLabel="Tell me about">
            <T theme={theme} role="strong">Tell me about</T>
            {alerts.map(item => (
              <PressFeedback key={item} kind="row" accessibilityRole="radio" accessibilityLabel={alertWords[item]} accessibilityState={{ checked: room.alerts === item }} onPress={() => { if (room.alerts !== item) set('alerts', heard[item], { alerts: item }); }} style={styles.alert}>
                <View style={[styles.ring, { borderColor: room.alerts === item ? theme.action : theme.muted }]}>{room.alerts === item && <View style={[styles.dot, { backgroundColor: theme.action }]} />}</View>
                <T theme={theme} role={room.alerts === item ? 'strong' : 'body'} style={p.shrink}>{alertWords[item]}</T>
              </PressFeedback>
            ))}
            {line('alerts')}
          </View>
        </Card>
      </Section>

      <Section theme={theme} title="Your workouts here" detail="Each one is private until you choose to share it.">
        {mine.map(m => (
          <Card key={m.id} style={styles.item}>
            <View style={p.fill}><T theme={theme} role="strong">{m.workout!.title}</T><T theme={theme} role="note" soft>{setCount(m.workout!)} sets · {m.when}</T></View>
            <TextLink theme={theme} label={`Take back ${m.workout!.title}`} text="Take back" onPress={() => set('shared', `${m.workout!.title} is only yours again.`, { messages: room.messages.filter(item => item !== m) })} />
          </Card>
        ))}
        {line('shared')}
        {!mine.length && undo?.part !== 'shared' && <T theme={theme} soft>You haven’t shared any in this group.</T>}
      </Section>

      <Section theme={theme} title="Safety" detail="Hide a message from the three dots beside it. Block a person there or in People.">
        {room.blocked.map(who => (
          <Card key={who} style={styles.item}>
            <View style={p.fill}><T theme={theme} role="strong">{who}</T><T theme={theme} role="note" soft>Blocked. You don’t see each other here.</T></View>
            <TextLink theme={theme} label={`Unblock ${who}`} text="Unblock" onPress={() => set('hidden', `${who} is unblocked.`, { blocked: room.blocked.filter(item => item !== who) })} />
          </Card>
        ))}
        {flagged.map(item => (
          <Card key={item.replyId ?? item.id} style={styles.item}>
            <View style={p.fill}><T theme={theme} role="strong">Hidden, from {item.who}</T><T theme={theme} role="note" soft numberOfLines={1}>{item.text}</T></View>
            <TextLink theme={theme} label={`Show the hidden message from ${item.who}`} text="Show" onPress={() => set('hidden', 'It is back in the chat.', { messages: room.messages.map(m => m.id !== item.id ? m
              : item.replyId ? { ...m, replies: m.replies.map(rep => rep.id === item.replyId ? { ...rep, flagged: undefined } : rep) } : { ...m, flagged: undefined }) })} />
          </Card>
        ))}
        {line('hidden')}
        {!room.blocked.length && !flagged.length && undo?.part !== 'hidden' && (
          <View style={[p.row, styles.clear]}><Icon name="shield-check" size={21} color={theme.action} /><T theme={theme} style={p.shrink}>Nobody blocked, nothing hidden.</T></View>
        )}
      </Section>

      {leaving ? (
        <Opened>
          <Settle from={10}>
            <Card>
              <T theme={theme} role="head">Leave {room.group.title}?</T>
              <T theme={theme}>Your messages here go with you. Your workouts stay in your own history. You can undo it on the next page.</T>
              <View style={p.pair}><Button theme={theme} fill kind="soft" label="Stay" onPress={() => ask(false)} /><Button theme={theme} fill kind="primary" label="Leave" onPress={leave} testID="groups-confirm-leave" /></View>
            </Card>
          </Settle>
        </Opened>
      ) : <TextLink theme={theme} icon="log-out" label="Leave group" color={c.heart} onPress={() => ask(true)} />}
      <T theme={theme} role="small" soft>{bodyCredit}</T>
    </Page>
  );
}

const styles = StyleSheet.create({
  close: { gap: s.x8 },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: s.x8 },
  rows: { gap: s.x4 },
  alerts: { paddingTop: s.x8 },
  alert: { flexDirection: 'row', alignItems: 'center', gap: s.x12, minHeight: size.touch, paddingVertical: s.x6 },
  ring: { width: s.x24, height: s.x24, borderRadius: r.full, borderWidth: s.x2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: s.x12, height: s.x12, borderRadius: r.full },
  item: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', paddingVertical: s.x10 },
  clear: { gap: s.x10 },
});
