// Gallery page for the system (web: ?gallery=1&page=system). Every component appears in every state, with in-page
// switches for Mode (Basic or Advanced), Text size (Standard or Large), Reduce Motion and Reduce Transparency, so
// all four mode and size combinations can be viewed live. Two open owner choices are toggles that start off: the
// page key light (flat paper otherwise) and the card press (scale otherwise, settle when on). On web the starting
// state can be set in the address (`&mode=advanced&text=large&motion=reduced&transparency=reduced&workout=off&coach=on`
// and `&keylight=on&card=settle`). A composed Today shell shows the parts together. Synthetic values only; nothing
// here imports a product screen.
import { useMemo, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FoundationProvider } from '../foundation';
import { PaperFigure } from '../illustration';
import {
  AppHeader, Badge, Button, Card, Chip, ChipRow, EmptyState, IconButton, ListRow, PageBackdrop, SegmentedControl, SystemText, TabBar,
  WorkoutStrip, tabBarFootprint, tabsFor,
} from './components';
import { FormThemeProvider, useFormTheme, type FormMode, type TextSizePreference } from './theme';
import {
  chrome, density, elevation, highlight, press, pressClassOf, systemColor, textSizeThreshold, typeRamp,
  type CardPress, type SystemTypeRole, type TextSize,
} from './tokens';

type Settings = {
  mode: FormMode;
  text: TextSize;
  reduceMotion: boolean;
  reduceTransparency: boolean;
  running: boolean;
  /** The fifth tab. Off by default: the tab set is four. */
  coach: boolean;
  /** Open owner choice, off (flat paper). */
  keyLight: boolean;
  /** Open owner choice, `scale`. */
  cardPress: CardPress;
};

/** A home-indicator inset, to show the footprint helper at work. */
const SAMPLE_INSET = 34;

const MODES = [{ value: 'basic', label: 'Basic' }, { value: 'advanced', label: 'Advanced' }] as const;
const SIZES = [{ value: 'standard', label: 'Standard' }, { value: 'large', label: 'Large' }] as const;

/** Reads the starting state from the address on web; native and tests start at Basic, Standard. */
function initialSettings(): Settings {
  const base: Settings = {
    mode: 'basic', text: 'standard', reduceMotion: false, reduceTransparency: false, running: true, coach: false, keyLight: false, cardPress: press.card,
  };
  if (Platform.OS !== 'web' || typeof window === 'undefined') return base;
  const query = new URLSearchParams(window.location.search);
  return {
    ...base,
    mode: query.get('mode') === 'advanced' ? 'advanced' : 'basic',
    text: query.get('text') === 'large' ? 'large' : 'standard',
    reduceMotion: query.get('motion') === 'reduced',
    reduceTransparency: query.get('transparency') === 'reduced',
    running: query.get('workout') !== 'off',
    coach: query.get('coach') === 'on',
    keyLight: query.get('keylight') === 'on',
    cardPress: query.get('card') === 'settle' ? 'settle' : 'scale',
  };
}

export function SystemGallery() {
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const change = (patch: Partial<Settings>) => setSettings((current) => ({ ...current, ...patch }));
  const preference: TextSizePreference = settings.text;
  return (
    <FoundationProvider reduceMotion={settings.reduceMotion ? true : undefined}>
      <View style={s.fill}>
        <PageBackdrop keyLight={settings.keyLight} />
        <SafeScroll controls={<Controls settings={settings} change={change} />}>
          {/* The page below remounts when the text size changes so the provider starts from the new preference. */}
          <FormThemeProvider
            key={preference}
            mode={settings.mode}
            initialPreference={preference}
            reduceTransparency={settings.reduceTransparency}
            keyLight={settings.keyLight}
            cardPress={settings.cardPress}
          >
            <Showcase settings={settings} change={change} />
          </FormThemeProvider>
        </SafeScroll>
      </View>
    </FoundationProvider>
  );
}

function SafeScroll({ controls, children }: { controls: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      testID="system-gallery"
      stickyHeaderIndices={[0]}
      contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 48 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[s.sticky, { paddingTop: insets.top + 8 }]}>{controls}</View>
      {children}
    </ScrollView>
  );
}

/** The switches. They sit in their own provider pinned to Standard so the controls never change with the size under test. */
function Controls({ settings, change }: { settings: Settings; change: (patch: Partial<Settings>) => void }) {
  return (
    <FormThemeProvider mode="basic" initialPreference="standard" fontScale={1} reduceTransparency={false}>
      <View testID="system-gallery-controls" style={s.controls}>
        <View style={s.controlRow}>
          <View style={s.flex}>
            <SegmentedControl label="Mode" testID="system-gallery-mode" items={MODES} selected={settings.mode} onSelect={(mode) => change({ mode })} />
          </View>
          <View style={s.flex}>
            <SegmentedControl label="Text size" testID="system-gallery-text" items={SIZES} selected={settings.text} onSelect={(text) => change({ text })} />
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipScroll}>
          <Chip label="Reduce Motion" selected={settings.reduceMotion} onPress={() => change({ reduceMotion: !settings.reduceMotion })} testID="system-gallery-reduce-motion" />
          <Chip label="Reduce Transparency" selected={settings.reduceTransparency} onPress={() => change({ reduceTransparency: !settings.reduceTransparency })} testID="system-gallery-reduce-transparency" />
          <Chip label="Workout running" selected={settings.running} onPress={() => change({ running: !settings.running })} testID="system-gallery-running" />
          <Chip label="Coach" selected={settings.coach} onPress={() => change({ coach: !settings.coach })} testID="system-gallery-coach" />
          <Chip label="Key light" selected={settings.keyLight} onPress={() => change({ keyLight: !settings.keyLight })} testID="system-gallery-key-light" />
          <Chip label="Cards settle" selected={settings.cardPress === 'settle'} onPress={() => change({ cardPress: settings.cardPress === 'settle' ? 'scale' : 'settle' })} testID="system-gallery-card-settle" />
        </ScrollView>
      </View>
    </FormThemeProvider>
  );
}

/* ---------------- page ---------------- */

function Section({ title, note, press, children, testID }: { title: string; note?: string; press?: string; children: ReactNode; testID?: string }) {
  const { density: d } = useFormTheme();
  return (
    <View testID={testID} style={[s.section, { gap: d.stackGap, marginTop: d.sectionGap }]}>
      <SystemText role="sectionTitle" accessibilityRole="header">{title}</SystemText>
      {note ? <SystemText role="meta" tone="secondary">{note}</SystemText> : null}
      {press ? <SystemText role="caption" tone="secondary">{`Press: ${press}`}</SystemText> : null}
      {children}
    </View>
  );
}

function Label({ children }: { children: string }) {
  return <SystemText role="caption" tone="secondary">{children}</SystemText>;
}

function Showcase({ settings, change }: { settings: Settings; change: (patch: Partial<Settings>) => void }) {
  const theme = useFormTheme();
  return (
    <View testID={`system-gallery-page-${theme.mode}-${theme.textSize}`} style={[s.page, { paddingHorizontal: theme.density.gutter }]}>
      <SystemText role="pageTitle" accessibilityRole="header" style={s.title}>System</SystemText>
      <SystemText tone="secondary">
        {`Mode ${theme.mode}, text size ${theme.textSize}. Press feedback follows control frequency: repeated controls change colour, commit controls also move.`}
      </SystemText>
      <TodayShell settings={settings} change={change} />
      <ButtonsSection />
      <CardsSection />
      <ChipsSection />
      <SegmentedSection />
      <EmptySection />
      <HeaderSection />
      <TabsSection settings={settings} />
      <StripSection />
      <TokensSection />
    </View>
  );
}

/* ---------------- Today shell ---------------- */

function TodayShell({ settings, change }: { settings: Settings; change: (patch: Partial<Settings>) => void }) {
  const theme = useFormTheme();
  const { color, density: d, radius, advanced } = theme;
  const [tab, setTab] = useState('today');
  const [rest, setRest] = useState<number | null>(42);
  const tabs = useMemo(() => tabsFor(settings.coach), [settings.coach]);
  const strip = {
    movement: 'Goblet squat', set: 2, totalSets: 3, detail: '8 × 16 kg',
    onResume: () => setRest((current) => (current === null ? 42 : null)),
  };
  const active = tabs.some((item) => item.key === tab) ? tab : 'today';
  const title = tabs.find((item) => item.key === active)?.label;
  const rows = advanced
    ? [['Goblet squat', '3 × 8 · 16 kg'], ['Dumbbell floor press', '3 × 10 · 12 kg'], ['One-arm dumbbell row', '3 × 10 · 14 kg']]
    : [['Goblet squat', '3 sets'], ['Dumbbell floor press', '3 sets'], ['One-arm dumbbell row', '3 sets']];
  return (
    <Section title="Today shell" note="Header, session card, tab bar and workout strip composed. Tap a tab or the strip." testID="system-today-shell">
      <View style={[s.shell, { borderRadius: radius.card + 4, borderColor: color.line, backgroundColor: 'transparent', paddingTop: d.targetGap }]}>
        <AppHeader title={active === 'today' ? undefined : title} date="Wed, Oct 7" initial="A" />
        <View style={[s.shellBody, { paddingHorizontal: d.gutter, gap: d.stackGap, paddingTop: d.stackGap }]}>
          {active === 'today' ? (
            <>
              <SystemText role="pageTitle" accessibilityRole="header">Hello, Alex.</SystemText>
              <SystemText tone="secondary">Let’s make room to move.</SystemText>
              <View style={s.figure} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <PaperFigure movement="squat" state="still" size={Math.round(d.heroArt * 0.5)} />
              </View>
              <Card>
                <View style={{ gap: d.targetGap / 2 }}>
                  <SystemText role="meta" tone="secondary">Today · Wed 7 Oct</SystemText>
                  <SystemText role="exerciseTitle" accessibilityRole="header">Full-body strength</SystemText>
                  <SystemText role="meta" tone="secondary">{advanced ? '35 minutes · 5 movements · week 3 of 8 · 14 sets' : '35 minutes · 5 movements'}</SystemText>
                </View>
                <View style={{ marginTop: d.targetGap }}>
                  {rows.map(([label, value], i) => <ListRow key={label} ordinal={i + 1} label={label} value={value} />)}
                  <ListRow label="and 2 more movements" onPress={() => undefined} last />
                </View>
                <View style={{ gap: d.targetGap, marginTop: d.stackGap }}>
                  <Button label={settings.running ? 'Resume workout' : 'Start 35-minute workout'} icon="play" onPress={() => change({ running: true })} />
                  <Button label="Only have 20 minutes?" variant="tertiary" icon="clock" fullWidth />
                </View>
              </Card>
            </>
          ) : (
            <Card>
              <SystemText>{`This stands in for the ${title} tab. The header shows its title in the wordmark's place.`}</SystemText>
            </Card>
          )}
        </View>
        <View style={[s.shellBar, { paddingHorizontal: d.targetGap, paddingTop: d.stackGap }]}>
          <TabBar
            tabs={tabs}
            selected={active}
            onSelect={setTab}
            accessory={settings.running ? (
              rest === null
                ? <WorkoutStrip {...strip} />
                : <WorkoutStrip {...strip} restRemaining={rest} restTotal={60} />
            ) : undefined}
          />
        </View>
      </View>
    </Section>
  );
}

/* ---------------- sections ---------------- */

function ButtonsSection() {
  const { density: d } = useFormTheme();
  const [loading, setLoading] = useState(false);
  return (
    <Section title="Buttons" press="class B: colour and scale 0.97 (colour only under Reduce Motion)" testID="system-buttons">
      <Label>Primary: flat action fill, ink shadow, lit top edge</Label>
      <Button label="Start workout" icon="play" />
      <Button label="Start 35-minute full-body workout with a long label" />
      <Button label={loading ? 'Saving' : 'Confirm set'} icon="check" loading={loading} onPress={() => { setLoading(true); setTimeout(() => setLoading(false), 1800); }} />
      <Button label="Not available" disabled />
      <View style={[s.row, { gap: d.targetGap }]}>
        <Button label="Continue" fullWidth={false} />
        <Button label="Add set" icon="plus" fullWidth={false} />
      </View>
      <Label>Secondary and tertiary</Label>
      <Button label="Change workout" variant="secondary" />
      <Button label="Unavailable" variant="secondary" disabled />
      <Button label="Only have 20 minutes?" variant="tertiary" icon="clock" />
      <Button label="Delete workout" variant="tertiary" destructive icon="trash-2" />
      <Label>Solid destructive, inside a confirmation only</Label>
      <Button label="Delete" destructive fullWidth={false} />
      <Label>Pairing: side by side at Standard, stacked at Large</Label>
      <PairedButtons />
      <Label>Icon buttons: each with a spoken name</Label>
      <View style={[s.row, { gap: d.targetGap }]}>
        <IconButton icon="settings" label="Settings" />
        <IconButton icon="bell" label="Reminders, 1 new" dot />
        <IconButton icon="ellipsis" label="More" look="quiet" />
        <IconButton icon="x" label="Close" look="quiet" />
        <IconButton icon="trash-2" label="Remove" disabled />
      </View>
    </Section>
  );
}

function PairedButtons() {
  const { large, density: d } = useFormTheme();
  return (
    <View style={{ flexDirection: large ? 'column-reverse' : 'row', gap: d.targetGap }}>
      <View style={large ? undefined : s.flex}><Button label="Skip set" variant="secondary" /></View>
      <View style={large ? undefined : s.flex}><Button label="Confirm set" icon="check" /></View>
    </View>
  );
}

function CardsSection() {
  const { density: d } = useFormTheme();
  const [on, setOn] = useState(true);
  return (
    <Section title="Cards and rows" testID="system-cards">
      <Label>Plain card, e1</Label>
      <Card>
        <SystemText role="sectionTitle">Plain card</SystemText>
        <SystemText tone="secondary">White paper, an ink shadow and a lit top edge. No glow, no gradient.</SystemText>
      </Card>
      <Label>Tint card, e0</Label>
      <Card tone="tint" elevation="e0">
        <SystemText role="bodyStrong">A note</SystemText>
        <SystemText tone="secondary" role="meta">Used for hints and plain explanations.</SystemText>
      </Card>
      <Label>Pressable card: class B, colour plus scale 0.98 (or settle, with the Cards settle switch)</Label>
      <Card onPress={() => undefined} accessibilityLabel="Last session, 31 minutes, 11 sets" testID="system-card-press">
        <View style={s.rowSpread}>
          <View style={s.flex}>
            <SystemText role="bodyStrong">Last session</SystemText>
            <SystemText role="meta" tone="secondary">31 min · 11 sets</SystemText>
          </View>
          <Badge label="Done" tone="success" icon="check" />
        </View>
      </Card>
      <Label>List rows: icon, ordinal, value, chevron, control. Press is colour only (class A)</Label>
      <Card padded={false} style={{ paddingHorizontal: d.cardPadding }}>
        <ListRow icon="dumbbell" label="Goblet squat" detail="3 sets" onPress={() => undefined} />
        <ListRow ordinal={2} label="Dumbbell floor press" value="3 sets" />
        <ListRow label="Weekly goal" value="3 workouts" onPress={() => undefined} />
        <ListRow icon="timer" label="Rest timer" trailing={<Switch value={on} onValueChange={setOn} accessibilityLabel="Rest timer" trackColor={{ true: systemColor.action, false: systemColor.line }} thumbColor={systemColor.surface} />} last />
      </Card>
    </Section>
  );
}

function ChipsSection() {
  const [picked, setPicked] = useState<readonly string[]>(['All']);
  const [tags, setTags] = useState<readonly string[]>(['Dumbbells', 'Bench']);
  const toggle = (name: string) => setPicked((current) => (current.includes(name) ? current.filter((n) => n !== name) : [...current, name]));
  return (
    <Section title="Chips and badges" testID="system-chips" press="chips are class A: colour only; targets are 44 pt (56 at Large) around a smaller chip">
      <Label>Filter chips: selected adds a check and a 2 pt ring</Label>
      <ChipRow>
        {['All', 'Legs', 'Push', 'Pull', 'Core'].map((name) => <Chip key={name} label={name} selected={picked.includes(name)} onPress={() => toggle(name)} />)}
      </ChipRow>
      <Label>Removable and disabled</Label>
      <ChipRow>
        {tags.map((name) => <Chip key={name} label={name} removable onPress={() => setTags((current) => current.filter((n) => n !== name))} />)}
        <Chip label="Unavailable" disabled />
      </ChipRow>
      <Label>Status badges: an icon or the word, never colour alone</Label>
      <ChipRow>
        <Badge label="Done" tone="success" icon="check" />
        <Badge label="Planned" tone="info" icon="calendar-check" />
        <Badge label="Moved" tone="warning" icon="calendar-clock" />
        <Badge label="Not saved" tone="error" icon="octagon-alert" />
        <Badge label="Rest day" />
        <Badge label="Offline" icon="wifi-off" />
        <Badge label="Best" tone="success" icon="trending-up" />
        <Badge label="New" tone="info" />
      </ChipRow>
    </Section>
  );
}

function SegmentedSection() {
  const [two, setTwo] = useState('kg');
  const [three, setThree] = useState('automatic');
  return (
    <Section title="Segmented control" testID="system-segmented" press="segments are class A: colour only; the thumb slides on the snappy spring and jumps under Reduce Motion">
      <Label>Two choices</Label>
      <SegmentedControl label="Weight unit" items={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} selected={two} onSelect={setTwo} />
      <Label>Three choices: radio rows at Large</Label>
      <SegmentedControl
        label="Text size"
        items={[{ value: 'automatic', label: 'Automatic' }, { value: 'standard', label: 'Standard' }, { value: 'large', label: 'Large' }]}
        selected={three}
        onSelect={setThree}
      />
    </Section>
  );
}

function EmptySection() {
  return (
    <Section title="Empty states" testID="system-empty">
      <Card>
        <EmptyState title="Your first workout is ready" body="Start with something short. Nothing is recorded until you confirm a set." actionLabel="Start workout" onAction={() => undefined} secondaryLabel="See the plan" />
      </Card>
      <Card>
        <EmptyState icon="wifi-off" title="You’re offline" body="Your plan is saved on this phone. Changes sync when you reconnect." actionLabel="Try again" onAction={() => undefined} />
      </Card>
    </Section>
  );
}

function HeaderSection() {
  const { density: d } = useFormTheme();
  return (
    <Section title="Header" note="Wordmark on Today; other roots show their title in its place." testID="system-header">
      <View style={{ marginHorizontal: -d.gutter, gap: d.targetGap }}>
        <AppHeader testID="system-header-today" date="Wed, Oct 7" initial="A" />
        <AppHeader testID="system-header-plan" title="Plan" initial="A" />
      </View>
    </Section>
  );
}

function TabsSection({ settings }: { settings: Settings }) {
  const { density: d } = useFormTheme();
  const [five, setFive] = useState('today');
  const [four, setFour] = useState('plan');
  return (
    <Section title="Tab bar" note="Five tabs with Coach, four without. The slip slides on the snappy spring. At Large, hold a tab for the enlarged label; letting go selects it." press="tabs are class A: colour only" testID="system-tabs">
      <Label>Five tabs, workout strip in the accessory slot</Label>
      <TabBar
        testID="system-tabs-five"
        coachEnabled
        selected={five}
        onSelect={setFive}
        accessory={settings.running ? <WorkoutStrip movement="Dumbbell floor press" set={1} totalSets={3} restRemaining={null} onResume={() => undefined} testID="system-tabs-strip" /> : undefined}
      />
      <Label>Four tabs, no accessory</Label>
      <TabBar testID="system-tabs-four" selected={four} onSelect={setFour} />
      <Label>Bottom inset: the bar floats clear of it; the footprint is what content needs below it</Label>
      <SystemText role="meta" tone="secondary" testID="system-tabs-footprint">
        {`With a ${SAMPLE_INSET} pt inset the bar and strip occupy ${tabBarFootprint(d, SAMPLE_INSET, { accessory: true })} pt, the bar alone ${tabBarFootprint(d, SAMPLE_INSET)} pt.`}
      </SystemText>
    </Section>
  );
}

function StripSection() {
  return (
    <Section title="Workout strip" note="Movement, set and rest countdown. Resume returns to the workout. At Large the word Resume drops and the chevron stays." press="class B (navigation): colour and scale 0.98" testID="system-strip">
      <Label>Resting</Label>
      <WorkoutStrip movement="Goblet squat" set={2} totalSets={3} restRemaining={42} restTotal={60} detail="8 × 16 kg" onResume={() => undefined} testID="system-strip-rest" />
      <Label>Between sets</Label>
      <WorkoutStrip movement="One-arm dumbbell row" set={3} totalSets={3} onResume={() => undefined} testID="system-strip-set" />
    </Section>
  );
}

const SPECIMEN_ROLES: readonly SystemTypeRole[] = [
  'wordmark', 'display', 'pageTitle', 'exerciseTitle', 'sectionTitle', 'stat', 'value', 'numeral', 'body', 'bodyStrong', 'button', 'meta', 'caption', 'tab',
];

function TokensSection() {
  const theme = useFormTheme();
  const ramp = typeRamp[theme.textSize];
  const d = density[theme.textSize];
  return (
    <Section title="Tokens" note={`Automatic means Large from a system text scale of ${textSizeThreshold.large}; the Largest sub-tier starts at ${textSizeThreshold.largest}.`} testID="system-tokens">
      <Label>Type ramp at this size</Label>
      {SPECIMEN_ROLES.map((role) => (
        <View key={role} style={s.spec}>
          <SystemText role={role} numberOfLines={1}>{role === 'wordmark' ? 'form' : role === 'stat' || role === 'value' || role === 'numeral' ? '3,480' : role}</SystemText>
          <SystemText role="caption" tone="secondary">{`${role} · ${ramp[role].fontSize}/${ramp[role].lineHeight}`}</SystemText>
        </View>
      ))}
      <Label>Density at this size</Label>
      <SystemText role="meta" tone="secondary">
        {`pill ${d.pillHeight} · hit ${d.hitMin} · row ${d.rowMin} (Advanced ${d.rowMinAdvanced}) · chip ${d.chipHeight} · card padding ${d.cardPadding} · tab bar ${d.tabBarHeight}`}
      </SystemText>
      <Label>Elevation e0 to e3</Label>
      <View style={s.row}>
        {(['e0', 'e1', 'e2', 'e3'] as const).map((step) => (
          <View key={step} style={[s.swatch, { backgroundColor: systemColor.surface, borderRadius: theme.radius.control, boxShadow: `${highlight.surface}, ${elevation[step]}` }]}>
            <SystemText role="caption" tone="secondary">{step}</SystemText>
          </View>
        ))}
      </View>
      <Label>Press classes</Label>
      <SystemText role="meta" tone="secondary">
        {`button ${pressClassOf.button} · card ${pressClassOf.card} · row, chip, segment, tab ${pressClassOf.row}`}
      </SystemText>
      <Label>Colour roles</Label>
      <View style={s.swatches}>
        {(['canvas', 'surface', 'surfaceTint', 'selection', 'line', 'controlBorder', 'ink', 'secondary', 'action', 'actionPressed', 'success', 'warning', 'error', 'mat'] as const).map((name) => (
          <View key={name} style={s.swatchCell}>
            <View style={[s.dot, { backgroundColor: systemColor[name], borderColor: systemColor.controlBorder }]} />
            <SystemText role="caption" tone="secondary">{name}</SystemText>
          </View>
        ))}
      </View>
      <SystemText role="caption" tone="secondary">{`Tab bar paper ${chrome.tabBarTranslucent}, opaque under Reduce Transparency.`}</SystemText>
    </Section>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  content: { alignItems: 'stretch' },
  sticky: { alignSelf: 'stretch', backgroundColor: systemColor.canvas, paddingBottom: 8, boxShadow: `0 1px 0 ${systemColor.line}` },
  controls: { gap: 8, alignSelf: 'center', width: '100%', maxWidth: 480, paddingHorizontal: 20 },
  controlRow: { flexDirection: 'row', gap: 8 },
  chipScroll: { gap: 8, paddingRight: 20, alignItems: 'center' },
  page: { alignSelf: 'center', width: '100%', maxWidth: 480, paddingTop: 16 },
  title: { marginTop: 8 },
  section: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  rowSpread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  shell: { borderWidth: 1, overflow: 'hidden', minHeight: 720 },
  shellBody: { flex: 1 },
  shellBar: { justifyContent: 'flex-end' },
  figure: { alignItems: 'center' },
  spec: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  swatch: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', margin: 6 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatchCell: { alignItems: 'center', gap: 4, width: 78 },
  dot: { width: 36, height: 36, borderRadius: 18, borderWidth: 1 },
});
