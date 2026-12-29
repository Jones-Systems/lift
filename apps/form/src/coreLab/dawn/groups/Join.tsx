import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { Icon } from '../../../features/shared/icons';
import type { Theme } from '../../contract';
import { look, tones, type ToneId } from './look.tokens';
import { join, visibleMessages, type Listing, type Room } from './model';
import { Settle } from './motion';
import { Backdrop, Button, Choice, Deep, Field, Initial, Page, styles as p, T } from './parts';

const { s, r, size } = look;

/** A look inside before anything is joined. The whole screen takes the group's own color. */
export function Preview({ theme, group, back, backLabel, admit }: { theme: Theme; group: Listing; back(): void; backLabel: string; admit(room: Room): void }) {
  const [name, setName] = useState('Alex');
  const [inside] = useState(() => join(group, 'Alex'));
  const said = visibleMessages(inside).slice(-2);
  const alias = name.trim();
  return (
    <Page theme={theme} tone={tones[group.tone]} deep testID="preview" back={back} backLabel={backLabel} title={group.title} lead={group.about} dock={(
      <Deep><View style={p.pair}>
        <Button theme={theme} fill label={`Join ${group.title}`} text="Join" disabled={!alias} onPress={() => admit(join(group, alias))} testID="groups-join" />
        <Button theme={theme} fill kind="soft" label={`Join ${group.title}, just reading`} text="Just read" disabled={!alias} onPress={() => admit(join(group, alias, { quiet: true }))} />
      </View></Deep>
    )}>
      <View style={styles.facts}>
        <Fact theme={theme} icon="users-round" text={`${group.people} people`} />
        {group.busy && <Fact theme={theme} icon="clock" text={group.busy} />}
        <Fact theme={theme} icon={group.access === 'Open' ? 'eye' : 'lock'} text={group.access === 'Open' ? 'Open to anyone, 18 and over' : 'Invitation only, 18 and over'} />
      </View>
      {said.length > 0 && (
        <View style={styles.said}>
          <T theme={theme} role="head">Lately</T>
          {said.map((message, i) => (
            <Settle key={message.id} index={i}>
              <View style={styles.message}>
                <Initial theme={theme} name={String(message.author)} />
                <View style={p.fill}><T theme={theme} role="note" soft>{String(message.author)}</T><T theme={theme}>{message.text}</T></View>
              </View>
            </Settle>
          ))}
        </View>
      )}
      <View style={styles.close}>
        <Field theme={theme} visibleLabel="Your name here" label="Your name here" value={name} change={setName} max={24} />
        <T theme={theme} role="note" soft>A first name, an initial, or anything you like to be called. Just reading means nothing here ever asks you to write. Your workouts stay private either way.</T>
      </View>
    </Page>
  );
}
function Fact({ theme, icon, text }: { theme: Theme; icon: 'users-round' | 'clock' | 'eye' | 'lock'; text: string }) {
  return <View style={[p.row, styles.fact]}><Icon name={icon} size={20} color={look.color.onDeepSoft} /><T theme={theme} style={p.shrink}>{text}</T></View>;
}

const ideas = ['Family', 'Old friends', 'From work', 'Neighbors'];
export function Create({ theme, back, start }: { theme: Theme; back(): void; start(room: Room): void }) {
  const [title, setTitle] = useState('');
  const [about, setAbout] = useState('');
  const [tone, setTone] = useState<ToneId>('umber');
  const [access, setAccess] = useState<Listing['access']>('Invite only');
  const [name, setName] = useState('Alex');
  const ready = !!title.trim() && !!name.trim();
  const make = () => start(join({ id: 'own-' + Date.now(), title: title.trim(), about: about.trim(), tone, access, people: 1 }, name.trim(), { creating: true }));
  return (
    <Page theme={theme} tone={tones[tone]} testID="create" back={back} backLabel="Groups" title="Start a group" dock={
      <Button theme={theme} label="Start group" disabled={!ready} onPress={make} hint={ready ? undefined : 'Give the group a name first'} />
    }>
      <View style={styles.panel}>
        <Backdrop theme={theme} tone={tones[tone]} deep />
        <Deep>
          <T theme={theme} role="title">{title.trim() || 'Your group'}</T>
          <T theme={theme} soft>{about.trim() || (access === 'Open' ? 'Anyone can look inside and join.' : 'Only people you invite.')}</T>
        </Deep>
      </View>
      <View style={styles.close}>
        <Field theme={theme} visibleLabel="Name" label="Group name" value={title} change={setTitle} max={32} placeholder="Something people will recognize" testID="create-name" />
        {!title && <View style={p.wrap}>{ideas.map(word => <Choice key={word} theme={theme} role="button" label={word} selected={false} onPress={() => setTitle(word)} />)}</View>}
      </View>
      <View style={styles.close}>
        <T theme={theme} role="strong">Who can join</T>
        <View style={p.wrap} accessibilityRole="radiogroup" accessibilityLabel="Who can join">
          <Choice theme={theme} wide check label="By invitation" selected={access === 'Invite only'} onPress={() => setAccess('Invite only')} />
          <Choice theme={theme} wide check label="Anyone" selected={access === 'Open'} onPress={() => setAccess('Open')} />
        </View>
      </View>
      <View style={styles.close}>
        <T theme={theme} role="strong">Color</T>
        <View style={p.wrap} accessibilityRole="radiogroup" accessibilityLabel="Color">
          {(Object.keys(tones) as ToneId[]).map(id => (
            <PressFeedback key={id} accessibilityRole="radio" accessibilityLabel={tones[id].name} accessibilityState={{ checked: tone === id }} onPress={() => setTone(id)} style={[styles.swatch, { backgroundColor: tones[id].deep }, tone === id && { borderColor: theme.card, boxShadow: `0 0 0 2px ${tones[id].deep}` }]}>
              {tone === id && <Icon name="check" size={21} color={look.color.onDeep} />}
            </PressFeedback>
          ))}
        </View>
      </View>
      <Field theme={theme} visibleLabel="What it is for (optional)" label="What it is for" value={about} change={setAbout} max={100} multiline />
      <Field theme={theme} visibleLabel="Your name here" label="Your name here" value={name} change={setName} max={24} />
    </Page>
  );
}

const styles = StyleSheet.create({
  facts: { gap: s.x8 },
  fact: { gap: s.x10 },
  said: { gap: s.x12 },
  message: { flexDirection: 'row', gap: s.x12, alignItems: 'flex-start' },
  close: { gap: s.x8 },
  panel: { borderRadius: r.sheet, overflow: 'hidden', paddingHorizontal: s.x20, paddingVertical: s.x18, gap: s.x4 },
  swatch: { width: size.step, height: size.step, borderRadius: r.full, borderWidth: s.x3, borderColor: look.color.clear, alignItems: 'center', justifyContent: 'center' },
});
