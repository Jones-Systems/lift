import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon } from '../../../../features/shared/icons';
import { haptic } from '../../../../features/shared/motion';
import { webChoice } from '../../../../features/shared/webChoice';
import type { Profile } from '../../../contract';
import { areas, equipment as gear, experience, goals, optionTitle, units, type Option } from '../../../intake/model';
import { countOf } from '../model';
import { DawnScroll, Tap } from '../motion';
import { useDawn } from '../state';
import { Changed, useChanged } from '../today/Changed';
import { daysText } from '../today/days';
import { t } from '../today/tokens';
import { BodyCredit } from '../Turnable';
import { Button, d, Done, Head, Leaf, Row, Sheet, Txt, useGround, useGutter, useLarge } from '../ui';
import { face } from '../tokens';

type Key = 'goal' | 'experience' | 'equipment' | 'avoid' | 'unit' | 'name';
const asks: Record<Key, { title: string; ask: string }> = {
  goal: { title: 'Working toward', ask: 'What are you working toward?' },
  equipment: { title: 'Equipment', ask: 'What do you have?' },
  avoid: { title: 'Go easy on', ask: 'Anything to go easy on?' },
  experience: { title: 'Experience', ask: 'Where are you starting from?' },
  unit: { title: 'Weights in', ask: 'How do you count weight?' },
  name: { title: 'Nickname', ask: 'What should we call you?' },
};
const equipment = gear.map(item => item.value === 'bodyweight' ? { ...item, title: 'Bodyweight only' } : item);
const avoid = areas.map(item => item.value === 'none' ? { ...item, title: 'Nothing right now' } : item);
const options = { goal: goals, equipment, avoid, experience, unit: units };

function valueOf(key: Key, profile: Profile) {
  if (key === 'name') return profile.name.trim() || 'Not added';
  return optionTitle<string>(options[key], profile[key]);
}

function Pick({ option, checked, onPress }: { option: Option<string>; checked: boolean; onPress(): void }) {
  const ground = useGround();
  return (
    <Tap accessibilityRole="radio" accessibilityLabel={option.detail ? `${option.title}. ${option.detail}` : option.title} accessibilityState={{ checked }}
      {...webChoice('radio', { checked })} onPress={onPress} style={[s.pick, checked && { backgroundColor: ground.panelOn }]}>
      <View style={s.grow}>
        <Txt role={checked ? 'strong' : 'body'}>{option.title}</Txt>
        {!!option.detail && <Txt role="small" tone="muted">{option.detail}</Txt>}
      </View>
      <Done level={checked ? 1 : 0} />
    </Tap>
  );
}

/** What a new choice does. The row above already says what was chosen. */
function saidOf(key: Key, value: string, rebuilt: boolean) {
  if (value === 'pause') return 'Nothing is planned until you resume.';
  if (key === 'unit') return 'Every weight follows this now.';
  return rebuilt ? 'Your workouts follow this now. Your own changes are kept for when you change back.' : 'Your workouts follow this now.';
}

type Said = (text: string, undo: () => void) => void;
function Chooser({ open, said, close }: { open: Key; /** Says what changed under the row that changed. */ said: Said; close(): void }) {
  const { profile, setProfile, edited } = useDawn();
  const [name, setName] = useState(profile.name);
  const { ask } = asks[open];
  if (open === 'name') {
    const keep = () => {
      const next = name.trim();
      if (next !== profile.name) said(next ? 'Your nickname is saved.' : 'Your nickname is removed.', setProfile({ ...profile, name: next }, true));
      close();
    };
    return (
      <Sheet title={ask} detail="Only used inside the app." close={close} testID="settings-sheet" footer={<Button label="Save" onPress={keep} />}>
        <NameField value={name} onChange={setName} done={keep} />
      </Sheet>
    );
  }
  const rebuilt = open !== 'unit' && edited();
  return (
    <Sheet title={ask} close={close} testID="settings-sheet"
      detail={rebuilt ? 'This makes new workouts. Your own changes are kept for when you change back.' : open === 'unit' ? undefined : 'Your next workouts follow this.'}>
      <View accessibilityRole="radiogroup" accessibilityLabel={ask}>
        {(options[open] as Option<string>[]).map(option => (
          <Pick key={option.value} option={option} checked={profile[open] === option.value} onPress={() => {
            haptic('selection');
            if (profile[open] !== option.value) {
              said(saidOf(open, option.value, rebuilt), setProfile({ ...profile, [open]: option.value }, true));
            }
            close();
          }} />
        ))}
      </View>
    </Sheet>
  );
}

function NameField({ value, onChange, done }: { value: string; onChange(value: string): void; done(): void }) {
  const ground = useGround();
  return (
    <TextInput autoFocus value={value} onChangeText={onChange} maxLength={24} onSubmitEditing={done} returnKeyType="done"
      accessibilityLabel="Nickname, optional" style={[s.input, { borderColor: ground.action, backgroundColor: ground.panel, color: ground.ink, outlineColor: ground.action }]} />
  );
}

export function Settings() {
  const { profile, go, active, group } = useDawn();
  const [open, setOpen] = useState<Key>();
  const changed = useChanged<Key>();
  const gutter = useGutter();
  const count = profile.days.length;
  const week = `${countOf(count, 'day')} a week, ${profile.minutes} minutes`;
  const choice = (key: Key) => (
    <View>
      <Row title={asks[key].title} detail={valueOf(key, profile)} onPress={() => setOpen(key)} />
      <Changed at={key} changed={changed} />
    </View>
  );
  return (
    <View style={s.fill}>
      <DawnScroll contentContainerStyle={s.page}>
        <Head title="Settings" back={go.back} />
        <WeekRow days={daysText(profile.days)} detail={week} gutter={gutter} press={go.schedule} />
        <Leaf rise style={[s.body, { paddingHorizontal: gutter }]}>
          <Group title="Your training">{choice('goal')}{choice('equipment')}{choice('avoid')}{choice('experience')}</Group>
          <Group title="About you">
            {choice('name')}
            {choice('unit')}
            <Row title="Body proportions" label="Body proportions" hint="Height and build of the person shown" detail="Height and build of the person shown" onPress={go.body} />
          </Group>
          <Group title="Account and group">
            <Row title="Groups" label="Groups" detail={group.title === 'Groups' ? group.update : group.title} onPress={() => go.groups()} />
            <Row title="Account" label="Account" hint="Sign in and privacy" detail="Sign in and privacy" onPress={go.account} />
            {!active && <Row title="Revisit setup" label="Revisit setup" hint="The first questions, answers filled in" detail="The first questions, answers filled in" onPress={go.setup} />}
          </Group>
          <View style={s.notes}>
            <Txt role="small" tone="muted">Exercises, sets and weights are under Edit workout, on Today and Plan.</Txt>
            <Txt role="small" tone="muted">Form preview. Sample data stays in this session and clears when you reload.</Txt>
            <BodyCredit />
          </View>
        </Leaf>
      </DawnScroll>
      {open && <Chooser key={open} open={open} said={(text, undo) => changed.said(open, text, undo)} close={() => setOpen(undefined)} />}
    </View>
  );
}

/** The training week comes first and largest, because it is what people change most. */
function WeekRow({ days, detail, gutter, press }: { days: string; detail: string; gutter: number; press(): void }) {
  const ground = useGround();
  const large = useLarge();
  return (
    <Tap accessibilityLabel={`Schedule. ${detail}. ${days}`} onPress={press} style={[s.week, { paddingHorizontal: gutter }]}>
      <View style={s.grow}>
        <Txt tone="accent" role="strong">Schedule</Txt>
        <Txt role={large ? 'title' : 'big'}>{days}</Txt>
        <Txt tone="muted">{detail}</Txt>
      </View>
      <Icon name="chevron-right" size={d.icon.row} color={ground.ink} />
    </Tap>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <View><Txt role="title" header style={s.title}>{title}</Txt>{children}</View>;
}

const s = StyleSheet.create({
  fill: { flex: 1, minHeight: 0 },
  page: { flexGrow: 1 },
  grow: { flex: 1, gap: d.gap.hair },
  week: { flexDirection: 'row', alignItems: 'center', gap: d.gap.lg, paddingTop: d.gap.md, paddingBottom: d.gap.xxl },
  body: { gap: d.gap.xxl },
  title: { marginBottom: d.gap.xs },
  notes: { gap: d.gap.sm },
  pick: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.touch + d.gap.md, marginHorizontal: -d.gap.md, paddingHorizontal: d.gap.md, paddingVertical: d.gap.sm, borderRadius: d.round.md },
  input: { minHeight: t.field.height, borderRadius: d.round.md, borderWidth: v3.stroke.outline, paddingHorizontal: d.gap.lg, fontFamily: face.regular, ...d.type.lead, lineHeight: undefined },
});
