import { useState } from 'react';
import { StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon, type IconName } from '../../../../features/shared/icons';
import { haptic } from '../../../../features/shared/motion';
import { webChoice } from '../../../../features/shared/webChoice';
import type { Profile } from '../../../contract';
import { areas, equipment as gear, experience, goals, optionTitle, units, type Option } from '../../../intake/model';
import { DawnScroll, Rise, Tap } from '../motion';
import { useDawn } from '../state';
import { Button, d, Glow, Head, light, Sheet, Sun, theme, Txt, useGutter, useLarge } from '../ui';

type Key = 'goal' | 'experience' | 'equipment' | 'avoid' | 'unit' | 'name';
const dayLetters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const tiles: { key: Key; title: string; icon: IconName; ask: string; cut: keyof typeof d.cut }[] = [
  { key: 'goal', title: 'Working toward', icon: 'target', ask: 'What are you working toward?', cut: 'a' },
  { key: 'equipment', title: 'Equipment', icon: 'dumbbell', ask: 'What do you have?', cut: 'b' },
  { key: 'avoid', title: 'Go easy on', icon: 'heart', ask: 'Anything to go easy on?', cut: 'c' },
  { key: 'experience', title: 'Experience', icon: 'footprints', ask: 'Where are you starting from?', cut: 'a' },
  { key: 'unit', title: 'Weights in', icon: 'weight', ask: 'How do you count weight?', cut: 'b' },
  { key: 'name', title: 'Nickname', icon: 'user-round', ask: 'What should we call you?', cut: 'c' },
];
const equipment = gear.map(item => item.value === 'bodyweight' ? { ...item, title: 'Bodyweight only' } : item);
const avoid = areas.map(item => item.value === 'none' ? { ...item, title: 'Nothing right now' } : item);
const options = { goal: goals, equipment, avoid, experience, unit: units };

function valueOf(key: Key, profile: Profile) {
  if (key === 'name') return profile.name.trim() || 'Add one';
  return optionTitle<string>(options[key], profile[key]);
}

function Pick({ option, checked, onPress }: { option: Option<string>; checked: boolean; onPress(): void }) {
  return (
    <Tap accessibilityRole="radio" accessibilityLabel={option.detail ? `${option.title}. ${option.detail}` : option.title} accessibilityState={{ checked }}
      {...webChoice('radio', { checked })} onPress={onPress} style={[s.pick, checked && s.picked]}>
      <Sun size={d.settings.sun} level={checked ? 1 : 0} check />
      <View style={s.fill}>
        <Txt role="strong">{option.title}</Txt>
        {!!option.detail && <Txt role="small" tone="muted">{option.detail}</Txt>}
      </View>
    </Tap>
  );
}

function Chooser({ open, close }: { open: Key; close(): void }) {
  const { profile, setProfile, edited } = useDawn();
  const [name, setName] = useState(profile.name);
  const { ask } = tiles.find(tile => tile.key === open)!;
  if (open === 'name') {
    const keep = () => { setProfile({ ...profile, name: name.trim() }); close(); };
    return (
      <Sheet title={ask} detail="Only used to say hello." close={close} testID="settings-sheet" footer={<Button label="Save" onPress={keep} />}>
        <TextInput autoFocus value={name} onChangeText={setName} maxLength={24} onSubmitEditing={keep} returnKeyType="done"
          accessibilityLabel="Nickname, optional" style={s.input} />
      </Sheet>
    );
  }
  const rebuilt = open !== 'unit' && edited();
  return (
    <Sheet title={ask} close={close} testID="settings-sheet"
      detail={rebuilt ? 'This builds new workouts, so your own changes are set aside. You can undo it.' : open === 'unit' ? undefined : 'Your next workouts follow this.'}>
      <View accessibilityRole="radiogroup" accessibilityLabel={ask} style={s.picks}>
        {(options[open] as Option<string>[]).map(option => (
          <Pick key={option.value} option={option} checked={profile[open] === option.value} onPress={() => {
            haptic('selection');
            if (profile[open] !== option.value) setProfile({ ...profile, [open]: option.value });
            close();
          }} />
        ))}
      </View>
    </Sheet>
  );
}

export function Settings() {
  const { profile, go, active } = useDawn();
  const [open, setOpen] = useState<Key>();
  const gutter = useGutter();
  const large = useLarge();
  const { width } = useWindowDimensions();
  const [row, setRow] = useState(width - gutter * 2);
  const tile = large ? undefined : Math.floor((row - d.gap.md) / 2);
  const count = profile.days.length;
  const ways: { label: string; icon: IconName; press(): void }[] = [
    { label: 'Groups', icon: 'users-round', press: () => go.groups() },
    { label: 'Body proportions', icon: 'person-standing', press: go.body },
    { label: 'Account', icon: 'lock', press: go.account },
    ...(active ? [] : [{ label: 'Revisit setup', icon: 'rotate-ccw' as const, press: go.setup }]),
  ];
  return (
    <View style={s.fill}>
      <DawnScroll contentContainerStyle={s.page}>
        <Glow x={0.9} color={light.peach} />
        <Head title="Settings" back={go.back} />
        <View style={[s.body, { paddingHorizontal: gutter }]}>
          <Rise tilt={0} distance={d.gap.md}>
            <Tap accessibilityLabel={`Schedule. ${count} ${count === 1 ? 'day' : 'days'} a week, ${profile.minutes} minutes`} onPress={go.schedule} style={s.week}>
              <View style={s.weekHead}>
                <View style={s.fill}>
                  <Txt role="title">Schedule</Txt>
                  <Txt tone="muted">{`${count} ${count === 1 ? 'day' : 'days'} a week, ${profile.minutes} min`}</Txt>
                </View>
                <Icon name="chevron-right" size={22} color={theme.ink} />
              </View>
              <View style={s.days} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {dayLetters.map((letter, i) => (
                  <View key={i} style={s.day}><Sun size={d.settings.day} level={profile.days.includes(i) ? 1 : 0} /><Txt role="small">{letter}</Txt></View>
                ))}
              </View>
            </Tap>
          </Rise>
          <Txt role="title" header style={s.section}>About you</Txt>
          <View style={s.tiles} onLayout={event => setRow(event.nativeEvent.layout.width)}>
            {tiles.map(({ key, title, icon, cut }, i) => (
              <Rise key={key} index={i} tilt={0} distance={d.gap.md} style={[s.cell, tile ? { width: tile } : s.wide]}>
                <Tap accessibilityLabel={`${title}. ${valueOf(key, profile)}`} onPress={() => setOpen(key)} style={[s.tile, d.cut[cut], s.paper]}>
                  <View style={[s.badge, key === 'avoid' && s.badgeCare]}><Icon name={icon} size={22} color={key === 'avoid' ? theme.accent : theme.ink} /></View>
                  <View>
                    <Txt role="small" tone="muted">{title}</Txt>
                    <Txt role="strong">{valueOf(key, profile)}</Txt>
                  </View>
                </Tap>
              </Rise>
            ))}
          </View>
          <Txt role="title" header style={s.section}>More</Txt>
          <View style={s.ways}>
            {ways.map(({ label, icon, press }, i) => (
              <Rise key={label} index={i} tilt={0} distance={d.gap.md}><Button kind="soft" icon={icon} label={label} onPress={press} /></Rise>
            ))}
          </View>
          <Txt role="small" tone="muted">Looking for the exercises, sets or weights? They’re under Edit workout, on Today and Plan.</Txt>
          <Txt role="small" tone="muted">Form preview. Sample data stays in this session and clears when you reload.</Txt>
        </View>
      </DawnScroll>
      {open && <Chooser key={open} open={open} close={() => setOpen(undefined)} />}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, paddingBottom: d.gap.xxl },
  body: { gap: d.gap.md, paddingTop: d.gap.sm },
  week: { ...d.cut.a, backgroundColor: theme.card, padding: d.gap.lg, gap: d.gap.md, shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.lg, shadowOffset: { width: 0, height: d.gap.xs } },
  weekHead: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: d.gap.xs },
  section: { marginTop: d.gap.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.md },
  cell: { alignSelf: 'stretch' },
  tile: { flexGrow: 1, minHeight: d.settings.tile, padding: d.gap.lg, justifyContent: 'space-between', gap: d.gap.md },
  paper: { backgroundColor: theme.card, shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.lg, shadowOffset: { width: 0, height: d.gap.xs } },
  badge: { width: d.settings.badge, height: d.settings.badge, borderRadius: d.settings.badge, alignItems: 'center', justifyContent: 'center', backgroundColor: light.butter },
  badgeCare: { backgroundColor: light.peach },
  wide: { width: '100%' },
  ways: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  picks: { gap: d.gap.sm },
  pick: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.touch + d.gap.md, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.sm, borderRadius: d.round.lg, backgroundColor: theme.card },
  picked: { backgroundColor: light.butter },
  input: { minHeight: d.touch + d.gap.md, borderRadius: d.round.lg, borderWidth: v3.stroke.outline, borderColor: theme.action, backgroundColor: theme.card, paddingHorizontal: d.gap.lg, color: theme.ink, fontFamily: theme.body, ...d.type.lead, lineHeight: undefined },
});
