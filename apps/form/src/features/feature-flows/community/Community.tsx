// Community v7, on the cool Open Mat canvas (white cards, aqua mat-light, green action; no warm wash).
// Sharing starts with the audience mirror: the member card exactly as the group sees it, before any choice.
// Every sharing choice starts Off. A changed choice is marked “Not saved yet” and the mirror switches to a
// labelled preview, so what is saved and what is only proposed never look the same. A failed save keeps the
// choices and offers Retry beside Discard, in place. The group view keeps check-in to one choice and one
// button, and the request board to one Support control per request.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, semanticIcon, type IconName } from '../../shared/icons';
import {
  ActionButton, ActionRow, Card, Chip, ChipRow, Divider, Field, FlowScreen, LinkAction, Note, QuietButton, ScreenHeader, SectionTitle, Segmented,
  Stack, T, Tag, ToggleRow, useFlowEnv,
} from '../kit';
import { flow, t } from '../tokens';

export const COMMUNITY_STATES = [
  { id: 'sharing', label: 'Nothing shared' },
  { id: 'proposed', label: 'Proposed' },
  { id: 'save-error', label: 'Save failed' },
  { id: 'saved', label: 'Saved' },
  { id: 'group', label: 'Group' },
  { id: 'checked-in', label: 'Checked in' },
] as const;

export type CommunityState = (typeof COMMUNITY_STATES)[number]['id'];

/* ---------------- sample group (invented) ---------------- */

const GROUP = { name: 'Riverside Lifters', members: 5, alias: 'Juniper' } as const;

type ShareField = 'participation' | 'workout' | 'workoutMinutes' | 'planAdherence' | 'streakDays';
type ShareFlags = Readonly<Record<ShareField, boolean>>;

const NOTHING: ShareFlags = { participation: false, workout: false, workoutMinutes: false, planAdherence: false, streakDays: false };
const SAMPLE_CHOICE: ShareFlags = { ...NOTHING, participation: true, workout: true };

const FIELDS: readonly { id: ShareField; label: string; detail: string; requires?: ShareField; icon: IconName; seen: string }[] = [
  { id: 'participation', label: 'Showing up', detail: 'Whether you trained or checked in that day.', icon: 'calendar-check', seen: 'Showed up today' },
  { id: 'workout', label: 'Workouts', detail: 'That you finished a workout.', icon: 'dumbbell', seen: 'Finished a workout today' },
  { id: 'workoutMinutes', label: 'Workout minutes', detail: 'How long you trained.', requires: 'workout', icon: 'timer', seen: 'Trained for 42 minutes' },
  { id: 'planAdherence', label: 'Plan progress', detail: 'Whether you’re on track with your plan.', icon: 'target', seen: 'On track with the plan' },
  { id: 'streakDays', label: 'Streak', detail: 'Days in a row on plan.', requires: 'planAdherence', icon: 'repeat', seen: '4 days in a row' },
];

const labelOf = (id: ShareField) => FIELDS.find((field) => field.id === id)?.label ?? '';

type Tab = 'sharing' | 'group';
const TABS = [
  { value: 'sharing', label: 'What they see' },
  { value: 'group', label: 'Your group' },
] as const;

export function CommunityFlow({ state }: { state: CommunityState }) {
  const [tab, setTab] = useState<Tab>(state === 'group' || state === 'checked-in' ? 'group' : 'sharing');
  const tabs = <Segmented testID="community-tabs" label="Community view" items={TABS} value={tab} onChange={setTab} />;
  return tab === 'group'
    ? <GroupScreen tabs={tabs} checkedIn={state === 'checked-in'} />
    : <SharingScreen tabs={tabs} start={state === 'group' || state === 'checked-in' ? 'sharing' : state} />;
}

/* ---------------- sharing ---------------- */

type SaveStatus = 'idle' | 'saving' | 'error' | 'saved';

function SharingScreen({ tabs, start }: { tabs: ReactNode; start: 'sharing' | 'proposed' | 'save-error' | 'saved' }) {
  const { stacked } = useFlowEnv();
  const [saved, setSaved] = useState<ShareFlags>(start === 'saved' ? SAMPLE_CHOICE : NOTHING);
  const [draft, setDraft] = useState<ShareFlags>(start === 'sharing' ? NOTHING : SAMPLE_CHOICE);
  const [status, setStatus] = useState<SaveStatus>(start === 'save-error' ? 'error' : start === 'saved' ? 'saved' : 'idle');
  const [view, setView] = useState<'now' | 'after'>('after');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const changed = FIELDS.filter((field) => draft[field.id] !== saved[field.id]);
  const dirty = changed.length > 0;
  const saving = status === 'saving';

  const set = (id: ShareField, value: boolean) => {
    if (status !== 'idle') setStatus('idle');
    setView('after');
    setDraft((current) => {
      const next = { ...current, [id]: value };
      // Turning a choice off also turns off the detail that depends on it.
      if (!value) for (const field of FIELDS) if (field.requires === id) next[field.id] = false;
      return next;
    });
  };
  const save = () => {
    const committing = draft;
    setStatus('saving');
    timer.current = setTimeout(() => { setSaved(committing); setStatus('saved'); }, flow.mirror.saveMs);
  };
  const discard = () => { setDraft(saved); setStatus('idle'); };

  const showing = dirty && view === 'after' ? draft : saved;
  const preview = dirty && view === 'after';
  const saveLabel = saving ? 'Saving' : `Save ${changed.length} ${changed.length === 1 ? 'change' : 'changes'}`;

  return (
    <FlowScreen backdrop="mat" testID="community-sharing"
      dock={dirty ? (
        // Stacked (large text or a narrow column): one compact Save the full width, Discard as a text action
        // under it. The dock's text stops at the display cap, so Save keeps one line and the band stays slim.
        <View style={[s.saveBar, stacked && s.saveBarStacked]} testID="community-save-bar">
          <ActionButton label={saveLabel} loading={saving} onPress={save} testID="community-save" size={stacked ? 'compact' : 'regular'}
            style={stacked ? undefined : s.flex} />
          {stacked
            ? <LinkAction label="Discard changes" tone="ink" disabled={saving} onPress={discard} testID="community-discard" style={s.centre} />
            : <QuietButton label="Discard" disabled={saving} onPress={discard} testID="community-discard" />}
        </View>
      ) : undefined}>
      {tabs}
      <ScreenHeader eyebrow={`Community · ${GROUP.name}`} title="What your group sees" testID="community-title" />

      <Card level="e2" testID="community-mirror">
        <View style={s.mirrorHead}>
          <View style={s.flex}>
            <T role="bodyStrong" accessibilityRole="header">Your card in {GROUP.name}</T>
            <T role="meta" tone="secondary">{`All ${GROUP.members} members see this. Nobody outside the group does.`}</T>
          </View>
        </View>
        {dirty ? (
          <Segmented testID="community-mirror-view" label="Which card to show" value={view} onChange={setView}
            items={[{ value: 'now', label: 'Now' }, { value: 'after', label: 'After you save' }]} />
        ) : null}
        <MemberMirror flags={showing} saved={saved} preview={preview} />
        {preview && changed.some((field) => !draft[field.id]) ? (
          <T role="meta" tone="secondary" testID="community-mirror-removes">
            {`Stops showing: ${changed.filter((field) => !draft[field.id]).map((field) => field.label).join(', ')}.`}
          </T>
        ) : null}
      </Card>

      {status === 'error' ? (
        <Note tone="error" testID="community-save-error" title="Couldn’t save your choices"
          text={`${GROUP.name} still sees what it saw before. Your choices are kept below, and Retry sends the same ones.`}>
          <QuietButton size="compact" label="Retry" icon={semanticIcon.retry} onPress={save} testID="community-retry" />
          <QuietButton size="compact" label="Discard changes" onPress={discard} testID="community-error-discard" />
        </Note>
      ) : null}
      {status === 'saved' && !dirty ? (
        <Note tone="success" testID="community-saved" text={`Saved. ${GROUP.name} sees exactly the card above.`} />
      ) : null}

      <Stack gap="tight">
        <SectionTitle text="Choose what to share" detail="Each one is off until you turn it on. You can turn it off again whenever you like." />
        <Card testID="community-choices" style={s.choices}>
          {FIELDS.map((field, index) => {
            const locked = field.requires ? !draft[field.requires] : false;
            const on = draft[field.id];
            const differs = on !== saved[field.id];
            return (
              <View key={field.id}>
                {index > 0 ? <Divider /> : null}
                <ToggleRow testID={`community-share-${field.id}`} label={field.label} detail={field.detail} value={on}
                  disabled={locked || saving} onChange={(value) => set(field.id, value)}>
                  {locked ? (
                    <View style={s.requires}>
                      <Icon name="lock-keyhole" size="status" color={t.color.secondary} />
                      <T role="caption" tone="secondary" style={s.flex}>{`Turn on ${labelOf(field.requires as ShareField)} first.`}</T>
                    </View>
                  ) : differs ? (
                    <Tag tone="proposed" icon="pencil" label={`Not saved yet · saved as ${saved[field.id] ? 'On' : 'Off'}`} testID={`community-share-${field.id}-proposed`} />
                  ) : on ? (
                    <Tag tone="saved" icon="check" label="Saved" testID={`community-share-${field.id}-saved`} />
                  ) : null}
                </ToggleRow>
              </View>
            );
          })}
        </Card>
      </Stack>
    </FlowScreen>
  );
}

/** The member card as the group sees it. A preview is dashed and labelled; the saved card is solid. */
function MemberMirror({ flags, saved, preview }: { flags: ShareFlags; saved: ShareFlags; preview: boolean }) {
  const { stacked } = useFlowEnv();
  const visible = FIELDS.filter((field) => flags[field.id]);
  const summary = visible.length ? visible.map((field) => field.seen).join(', ') : 'nothing beyond your alias';
  return (
    <View testID="community-mirror-card" style={[s.mirror, preview ? s.mirrorPreview : s.mirrorSaved]}
      accessible accessibilityLabel={`${preview ? 'Preview, not saved yet' : 'Showing now'}. ${GROUP.alias}: ${summary}.`}>
      <Tag tone={preview ? 'proposed' : 'saved'} icon={preview ? 'eye' : 'check'} label={preview ? 'Preview · not saved yet' : 'Showing now'}
        testID="community-mirror-tag" />
      <View style={s.mirrorWho}>
        <Avatar name={GROUP.alias} />
        <View style={s.flex}>
          <T role="bodyStrong">{GROUP.alias}</T>
          <T role="meta" tone="secondary">Member</T>
        </View>
      </View>
      {visible.length ? (
        <View style={s.mirrorRows}>
          {visible.map((field) => (
            <View key={field.id} style={s.mirrorRow}>
              <View style={s.mirrorRowIcon}><Icon name={field.icon} size="inline" color={t.color.ink} /></View>
              {stacked ? (
                <View style={s.flex}>
                  <T role="meta">{field.seen}</T>
                  {preview && !saved[field.id] ? <Tag tone="proposed" label="New" /> : null}
                </View>
              ) : (
                <>
                  <T role="meta" style={s.flex}>{field.seen}</T>
                  {preview && !saved[field.id] ? <Tag tone="proposed" label="New" /> : null}
                </>
              )}
            </View>
          ))}
        </View>
      ) : (
        <T role="meta" tone="secondary" testID="community-mirror-empty">Nothing else. Your group sees your alias and that you’re a member.</T>
      )}
    </View>
  );
}

function Avatar({ name, small }: { name: string; small?: boolean }) {
  return (
    <View style={[s.avatar, small && s.avatarSmall]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <T role="bodyStrong" fixed style={s.avatarLetter}>{name.slice(0, 1)}</T>
    </View>
  );
}

/* ---------------- group: check-in and requests ---------------- */

type CheckIn = 'checking_in' | 'at_my_pace';
const CHECK_INS: readonly { value: CheckIn; label: string; detail: string }[] = [
  { value: 'checking_in', label: 'Checking in', detail: 'Let your group know you’re here.' },
  { value: 'at_my_pace', label: 'Going at my pace', detail: 'Show up without the pressure.' },
];

const TODAY: readonly { alias: string; status: string; when: string }[] = [
  { alias: 'Maple', status: 'Checking in', when: '7:40 am' },
  { alias: 'Orca', status: 'Going at my pace', when: '9:15 am' },
  { alias: 'Finch', status: 'Checking in', when: '12:05 pm' },
];

type Request = Readonly<{ id: string; title: string; status: string; statusIcon: IconName; supporters: number }>;
const REQUESTS: readonly Request[] = [
  { id: 'rest-timer', title: 'Rest timer on the lock screen', status: 'Planned', statusIcon: 'calendar-check', supporters: 48 },
  { id: 'warm-up', title: 'A shorter warm-up for busy days', status: 'Considering', statusIcon: 'eye', supporters: 31 },
  { id: 'group-goal', title: 'A shared weekly goal for a group', status: 'New', statusIcon: 'circle-dot', supporters: 9 },
];

function GroupScreen({ tabs, checkedIn }: { tabs: ReactNode; checkedIn: boolean }) {
  const { stacked, large } = useFlowEnv();
  const [choice, setChoice] = useState<CheckIn | null>(checkedIn ? 'at_my_pace' : null);
  const [shared, setShared] = useState(checkedIn);
  const [supported, setSupported] = useState<readonly string[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const [idea, setIdea] = useState('');
  const [sent, setSent] = useState(false);
  const chosen = CHECK_INS.find((item) => item.value === choice) ?? null;
  const toggleSupport = (id: string) => setSupported((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  return (
    <FlowScreen backdrop="mat" testID="community-group">
      {tabs}
      <ScreenHeader eyebrow="Community" title={GROUP.name} subtitle={`${GROUP.members} members · You appear as ${GROUP.alias}`} testID="community-group-title" />

      <Card level="e2" testID="community-checkin">
        {shared && chosen ? (
          <>
            <Note tone="success" testID="community-checked-in" title={`Checked in · ${chosen.label}`} text={`${GROUP.name} sees this today, shown as ${GROUP.alias}.`} />
            <LinkAction label="Remove today’s check-in" tone="ink" icon="x" testID="community-checkin-remove" onPress={() => { setShared(false); setChoice(null); }} />
          </>
        ) : (
          <>
            <T role="sectionTitle" accessibilityRole="header">Check in for today</T>
            <ChipRow label="How are you showing up today?" testID="community-checkin-choices">
              {CHECK_INS.map((item) => (
                <Chip key={item.value} label={item.label} selected={choice === item.value} testID={`community-checkin-${item.value}`} onPress={() => setChoice(item.value)} />
              ))}
            </ChipRow>
            <View style={s.audience}>
              <Icon name="eye" size="inline" color={t.color.secondary} />
              <T role="meta" tone="secondary" style={s.flex}>
                {chosen ? `${chosen.detail} Everyone in ${GROUP.name} sees it, shown as ${GROUP.alias}.` : `Everyone in ${GROUP.name} sees your check-in, shown as ${GROUP.alias}.`}
              </T>
            </View>
            <ActionButton label="Share check-in" testID="community-checkin-share" disabled={!chosen} reason="Choose one above to check in." onPress={() => setShared(true)} />
          </>
        )}
      </Card>

      <Stack gap="tight">
        <SectionTitle text="Today" detail={`${TODAY.length + (shared ? 1 : 0)} of ${GROUP.members} checked in`} />
        <Card testID="community-today" style={s.choices}>
          {(shared && chosen ? [{ alias: `${GROUP.alias} (you)`, status: chosen.label, when: 'Just now' }, ...TODAY] : TODAY).map((row, index) => (
            <View key={row.alias}>
              {index > 0 ? <Divider /> : null}
              <View style={s.person} accessible accessibilityLabel={`${row.alias}, ${row.status}, ${row.when}`}>
                <Avatar name={row.alias} small />
                <View style={s.flex}>
                  <T role="bodyStrong">{row.alias}</T>
                  <T role="meta" tone="secondary">{`${row.status} · ${row.when}`}</T>
                </View>
              </View>
            </View>
          ))}
        </Card>
      </Stack>

      <Stack gap="tight">
        <SectionTitle text="Feature requests" detail="Ideas from Form members. Support the ones you want most." />
        <Card testID="community-requests" style={s.choices}>
          {REQUESTS.map((request, index) => {
            const mine = supported.includes(request.id);
            const count = request.supporters + (mine ? 1 : 0);
            return (
              <View key={request.id}>
                {index > 0 ? <Divider /> : null}
                <View style={[s.request, stacked && s.requestStacked]} testID={`community-request-${request.id}`}>
                  <View style={s.requestText}>
                    <T role="bodyStrong">{request.title}</T>
                    <View style={s.requestMeta}>
                      <Tag label={request.status} icon={request.statusIcon} />
                      <T role="meta" tone="secondary">{`${count} supporters`}</T>
                    </View>
                  </View>
                  <QuietButton size="compact" label={mine ? 'Supported' : 'Support'} icon={mine ? 'check' : 'plus'} tone={mine ? 'action' : 'ink'}
                    accessibilityLabel={mine ? `Supported: ${request.title}. Remove your support.` : `Support: ${request.title}`}
                    testID={`community-support-${request.id}`} onPress={() => toggleSupport(request.id)} style={stacked ? s.supportStacked : undefined} />
                </View>
              </View>
            );
          })}
        </Card>
        {sent ? (
          <Note tone="success" testID="community-suggest-sent" text="Sent for review. It appears on the board once it’s approved." />
        ) : suggesting ? (
          <Card testID="community-suggest-form">
            <Field label="Your idea, in a sentence" value={idea} onChangeText={setIdea} placeholder="What would make Form better for you?" testID="community-suggest-input" multiline />
            <ActionRow>
              <ActionButton size="compact" label="Send suggestion" disabled={idea.trim().length < 4} reason="Write a few words first." testID="community-suggest-send"
                onPress={() => { setSent(true); setSuggesting(false); }} style={large ? undefined : s.flex} />
              <QuietButton size="compact" label="Cancel" onPress={() => setSuggesting(false)} testID="community-suggest-cancel" />
            </ActionRow>
          </Card>
        ) : (
          <QuietButton label="Suggest a feature" icon="plus" testID="community-suggest" onPress={() => setSuggesting(true)} />
        )}
      </Stack>
    </FlowScreen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  centre: { alignSelf: 'center' },
  saveBar: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: flow.dock.gap },
  saveBarStacked: { flexDirection: 'column', alignItems: 'stretch', gap: flow.dock.stackGap },
  mirrorHead: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.frame.blockGap },
  mirror: { borderRadius: flow.mirror.radius, borderCurve: 'continuous', padding: flow.mirror.padding, gap: flow.mirror.gap },
  mirrorSaved: { borderWidth: flow.mirror.borderWidth, borderColor: flow.color.hairline, backgroundColor: flow.color.matPage },
  mirrorPreview: { borderWidth: flow.mirror.dashWidth, borderColor: flow.color.proposed, borderStyle: 'dashed', backgroundColor: t.color.surface },
  mirrorWho: { flexDirection: 'row', alignItems: 'center', gap: flow.mirror.gap },
  mirrorRows: { gap: flow.mirror.rowGap },
  mirrorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.mirror.rowGap },
  mirrorRowIcon: { marginTop: flow.mirror.rowIconTop },
  avatar: {
    width: flow.mirror.avatar, height: flow.mirror.avatar, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center',
    backgroundColor: flow.color.matLight,
  },
  avatarSmall: { width: flow.board.avatar, height: flow.board.avatar },
  avatarLetter: { textAlign: 'center' },
  choices: { paddingVertical: flow.frame.hairGap },
  requires: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.tag.gap },
  audience: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.frame.tightGap },
  person: { flexDirection: 'row', alignItems: 'center', gap: flow.board.rowGap, minHeight: flow.row.minHeight, paddingVertical: flow.frame.tightGap },
  request: { flexDirection: 'row', alignItems: 'center', gap: flow.board.rowGap, paddingVertical: flow.board.rowY },
  requestStacked: { flexDirection: 'column', alignItems: 'stretch' },
  requestText: { flex: 1, minWidth: 0, gap: flow.board.textGap },
  requestMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: flow.board.metaGap },
  supportStacked: { alignSelf: 'flex-start' },
});
