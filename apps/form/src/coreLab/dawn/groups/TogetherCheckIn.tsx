// The question, and two ways to answer it: one of four, or a picture and words of one's own. Neither sends anything. The
// answer first shows up in the crew's own row, and the dock under the page sends it from there.
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon, type IconName } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { crew } from './crew.tokens';
import { together } from './horizon.tokens';
import { Words } from './lettering';
import { ownWords, readers, type Answer, type Room } from './model';
import { Faces } from './MessageCheer';
import { Rise } from './motion';
import { whole } from './ShareAudience';
import { ShareDock } from './ShareDock';
import { TogetherFeelings, TogetherPictures } from './TogetherFeelings';

export const question = 'How are you today?';
/** An answer nobody has seen yet. `own` is one in the person's own words, and then `feeling` is what they are writing. */
export type Draft = Answer & { note?: string; own?: boolean };
/** What an answer in someone's own words begins with, before they pick or write anything. */
export const blank: Draft = { mark: 'sun', feeling: '', own: true };

function Pill({ theme, icon, label, onPress }: { theme: Theme; icon: IconName; label: string; onPress(): void }) {
  return (
    <PressFeedback accessibilityLabel={label} onPress={onPress} style={[styles.pill, { backgroundColor: crew.color.warmSoft }]}>
      <Icon name={icon} size={19} color={theme.action} />
      <Words theme={theme} role="strong" color={theme.action} style={styles.pillWords}>{label}</Words>
    </PressFeedback>
  );
}

export function TogetherCheckIn({ theme, draft, prepare }: { theme: Theme; draft: Draft | undefined; prepare(draft: Draft | undefined): void }) {
  const own = !!draft?.own;
  return (
    <View style={styles.ask}>
      <View>
        <Words theme={theme} role="title" style={styles.centered}>{question}</Words>
        <Words theme={theme} color={theme.muted} style={styles.centered}>
          {own ? 'Pick a picture, then write your words below.' : 'Pick one to try it. Nothing is sent yet.'}
        </Words>
      </View>
      {own ? <Rise key="own" distance={24}><TogetherPictures theme={theme} mark={draft.mark} choose={mark => prepare({ ...draft, mark })} /></Rise>
        : <TogetherFeelings theme={theme} label={question} feeling={draft?.feeling} choose={answer => prepare({ ...answer, note: draft?.note })} />}
      {own ? <Pill theme={theme} icon="arrow-left" label="Back to the four answers" onPress={() => prepare(undefined)} />
        : <Pill theme={theme} icon="pencil" label="Write your own" onPress={() => prepare(blank)} />}
    </View>
  );
}

/** Comes up once there is an answer to send: a field for the words, who will see it, and the one button that sends it. */
export function TogetherDock({ theme, room, draft, prepare, send, compact, narrow, focus }: {
  theme: Theme; room: Room; draft: Draft; prepare(draft: Draft | undefined): void; send(): void; compact: boolean; narrow: boolean; focus(on: boolean): void;
}) {
  const { faces, names } = readers([room]);
  const { own } = draft;
  const off = own && !draft.feeling.trim() ? 'Write a few words first.' : undefined;
  return (
    <ShareDock theme={theme} testID="crew-check-in" button={`Check in with ${room.group.title}`} text={`Check in with ${whole(room.group.title)}`} onPress={send} off={off} compact={compact}
      words={{
        value: (own ? draft.feeling : draft.note) ?? '', label: own ? 'How are you, in your own words?' : 'Add a few words, if you like',
        limit: own ? ownWords : 120, single: true, focus, change: text => prepare({ ...draft, [own ? 'feeling' : 'note']: text }), testID: 'check-in-words',
      }}
      note={(
        <View style={styles.readers}>
          {!narrow && <Faces who={faces.slice(0, 4)} size={together.dock.face} ring={theme.paper} />}
          <Words theme={theme} role="note" color={theme.muted} style={styles.shrink}>{names ? `${names} will see it from ${room.alias}.` : `Nobody else is here yet. It will show as ${room.alias}.`}</Words>
          <PressFeedback accessibilityLabel="Never mind, don’t check in" onPress={() => prepare(undefined)} style={styles.stop}><Icon name="x" size={21} color={theme.muted} /></PressFeedback>
        </View>
      )} />
  );
}

const styles = StyleSheet.create({
  ask: { gap: v3.space.s14, alignSelf: 'center', width: '100%', maxWidth: together.max },
  centered: { textAlign: 'center' },
  pill: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, minHeight: v3.size.touchMinimum, borderRadius: crew.radius.pill, paddingHorizontal: v3.space.s18 },
  pillWords: { fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt21, flexShrink: 1 },
  readers: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s10 },
  shrink: { flex: 1, minWidth: 0 },
  stop: { width: v3.size.touchMinimum, height: v3.size.touchMinimum, alignItems: 'center', justifyContent: 'center', marginRight: -v3.space.s10 },
});
