// Gallery page for the secondary signature flows (web: ?gallery=1&page=feature-flows). It lists four flows:
// Body (form review and measurements), Voice coaching v3, Community v7, and Report a problem with Membership.
// Each opens full height in its own phone column. A 44 pt bar above it names the flow and screen and opens
// the choices (flow, screen, text size); `&chrome=0` hides the bar for clean captures. Sample data only.
import { useCallback, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from '../shared/icons';
import { FoundationProvider } from '../shared/foundation';
import { BODY_STATES, BodyFlow, type BodyState } from './body/BodyFlow';
import { COMMUNITY_STATES, CommunityFlow, type CommunityState } from './community/Community';
import { Card, Chip, ChipRow, FlowColumn, FlowScreen, IconButton, LinkAction, QuietButton, ScreenHeader, Stack, T, Tag } from './kit';
import {
  FLOW_IDS, LIST, mergeQuery, parseSelection, resolveState, SIZE_IDS, type FlowId, type Selection, type SizeId,
} from './galleryModel';
import { MARGIN_STATES, type MarginState } from './margin/MarginNote';
import { MEMBERSHIP_STATES, type MembershipState } from './membership/Membership';
import { ReportAndMembership } from './ReportAndMembership';
import { flow, t } from './tokens';
import { VOICE_STATES, VoiceCoach, type VoiceState } from './voice/VoiceCoach';

type Screen = Readonly<{ id: string; label: string; group?: string }>;

type FlowSpec = Readonly<{
  id: FlowId;
  title: string;
  summary: string;
  icon: IconName;
  screens: readonly Screen[];
  render: (screen: string) => ReactNode;
}>;

const MARGIN_PREFIX = 'margin-';
const MEMBERSHIP_PREFIX = 'membership-';

export const FLOWS: readonly FlowSpec[] = [
  {
    id: 'body-form-review',
    title: 'Body scan and form review',
    summary: 'Replay a recorded set from the side with its bar path, then log a body measurement on a tape and see the trend.',
    icon: 'activity',
    screens: BODY_STATES,
    render: (screen) => <BodyFlow state={screen as BodyState} />,
  },
  {
    id: 'voice-coach-v3',
    title: 'Voice coaching v3',
    summary: 'Ask the coach out loud or by typing. The action dock stays fixed and the answer comes before the question.',
    icon: 'mic',
    screens: VOICE_STATES,
    render: (screen) => <VoiceCoach state={screen as VoiceState} />,
  },
  {
    id: 'community-v7',
    title: 'Community v7',
    summary: 'See the card your group sees before anything is shared. Saved and proposed choices never look alike.',
    icon: 'users-round',
    screens: COMMUNITY_STATES,
    render: (screen) => <CommunityFlow state={screen as CommunityState} />,
  },
  {
    id: 'margin-note-membership',
    title: 'Report a problem and Membership',
    summary: 'Tap the part that went wrong, say what happened and send it. Then membership: what you have, and what form plus adds, with examples to try.',
    icon: 'pencil',
    screens: [
      ...MARGIN_STATES.map((item) => ({ id: `${MARGIN_PREFIX}${item.id}`, label: item.label, group: 'Report a problem' })),
      ...MEMBERSHIP_STATES.map((item) => ({ id: `${MEMBERSHIP_PREFIX}${item.id}`, label: item.label, group: 'Membership' })),
    ],
    render: (screen) => (screen.startsWith(MEMBERSHIP_PREFIX)
      ? <ReportAndMembership membership={screen.slice(MEMBERSHIP_PREFIX.length) as MembershipState} />
      : <ReportAndMembership report={screen.slice(MARGIN_PREFIX.length) as MarginState} />),
  },
];

const SIZES: Readonly<Record<SizeId, { label: string; scale: number | undefined }>> = {
  system: { label: 'System', scale: undefined },
  ax2: { label: 'AX2', scale: flow.textScale.ax2 },
  large: { label: 'Largest', scale: flow.textScale.large },
};

const WEB = Platform.OS === 'web' && typeof window !== 'undefined';

export const findFlow = (id: FlowId | null): FlowSpec | null => FLOWS.find((item) => item.id === id) ?? null;

export function FeatureFlowsGallery() {
  const [selection, setSelection] = useState<Selection>(() => (WEB ? parseSelection(window.location.search) : LIST));
  // Bumped to start the same screen over: the flow remounts and returns to its first state.
  const [round, setRound] = useState(0);
  const [choices, setChoices] = useState(false);

  const go = useCallback((next: Selection) => {
    setSelection(next);
    setChoices(false);
    if (WEB) window.history.replaceState(null, '', mergeQuery(window.location.search, next));
  }, []);

  return (
    <FoundationProvider>
      <GalleryBody selection={selection} choices={choices} round={round} onGo={go} onChoices={setChoices} onRestart={() => { setRound((n) => n + 1); setChoices(false); }} />
    </FoundationProvider>
  );
}

function GalleryBody({ selection, choices, round, onGo, onChoices, onRestart }: {
  selection: Selection; choices: boolean; round: number; onGo: (next: Selection) => void; onChoices: (open: boolean) => void; onRestart: () => void;
}) {
  const insets = useSafeAreaInsets();
  const spec = findFlow(selection.flow);
  const screen = spec ? resolveState(spec.screens, selection.state) : null;
  const size = SIZES[selection.size];
  const label = spec && screen ? spec.screens.find((item) => item.id === screen)?.label ?? '' : '';

  return (
    <View testID="feature-flows" style={[s.page, { paddingTop: insets.top }]}>
      {spec && screen && selection.chrome ? (
        <Bar title={spec.title} screen={label} open={choices} onList={() => onGo(LIST)} onToggle={() => onChoices(!choices)} />
      ) : null}
      <View style={s.stage}>
        {spec && screen ? (
          <FlowColumn key={`${spec.id}:${screen}:${round}`} textScale={size.scale} testID="feature-flows-column">
            {spec.render(screen)}
          </FlowColumn>
        ) : (
          <FlowColumn testID="feature-flows-column"><FlowList onOpen={(id) => onGo({ ...selection, flow: id, state: null })} /></FlowColumn>
        )}
        {spec && screen && choices ? (
          <Choices spec={spec} screen={screen} size={selection.size}
            onFlow={(id) => onGo({ ...selection, flow: id, state: null })}
            onScreen={(id) => onGo({ ...selection, state: id })}
            onSize={(next) => onGo({ ...selection, size: next })}
            onRestart={onRestart} />
        ) : null}
      </View>
    </View>
  );
}

/* ---------------- list of flows ---------------- */

function FlowList({ onOpen }: { onOpen: (id: FlowId) => void }) {
  return (
    <FlowScreen testID="feature-flows-list">
      <ScreenHeader eyebrow="Gallery" title="Feature flows" subtitle="Sample data only. Open a flow to step through every screen of it." testID="feature-flows-title" />
      <Stack gap="block">
        {FLOWS.map((item) => (
          <Pressable key={item.id} testID={`feature-flow-${item.id}`} accessibilityRole="button" accessibilityLabel={item.title}
            accessibilityHint={item.summary} onPress={() => onOpen(item.id)}>
            <Card>
              <T role="bodyStrong" accessibilityRole="header">{item.title}</T>
              <T role="meta" tone="secondary">{item.summary}</T>
              <Tag label={`${item.screens.length} screens`} />
            </Card>
          </Pressable>
        ))}
      </Stack>
    </FlowScreen>
  );
}

/* ---------------- bar and choices ---------------- */

function Bar({ title, screen, open, onList, onToggle }: { title: string; screen: string; open: boolean; onList: () => void; onToggle: () => void }) {
  return (
    <View testID="feature-flows-bar" style={s.bar}>
      <IconButton icon="chevron-left" label="All flows" testID="feature-flows-back" onPress={onList} />
      <View style={s.barTitle} accessible accessibilityLabel={`${title}. ${screen}`}>
        <T role="bodyStrong" numberOfLines={1}>{title}</T>
        <T role="caption" tone="secondary" numberOfLines={1}>{screen}</T>
      </View>
      <QuietButton size="compact" label={open ? 'Close' : 'Choices'} icon={open ? 'x' : 'list'} testID="feature-flows-choices" onPress={onToggle} />
    </View>
  );
}

function Choices({ spec, screen, size, onFlow, onScreen, onSize, onRestart }: {
  spec: FlowSpec; screen: string; size: SizeId; onFlow: (id: FlowId) => void; onScreen: (id: string) => void; onSize: (size: SizeId) => void; onRestart: () => void;
}) {
  const groups = [...new Set(spec.screens.map((item) => item.group ?? ''))];
  return (
    <View testID="feature-flows-drawer" style={s.drawer}>
      <ScrollView style={s.drawerScroll} contentContainerStyle={s.drawerContent} keyboardShouldPersistTaps="handled">
        <Group title="Flow">
          <ChipRow label="Flow" testID="feature-flows-flows">
            {FLOWS.map((item) => (
              <Chip key={item.id} label={item.title} testID={`feature-flows-flow-${item.id}`} selected={item.id === spec.id} onPress={() => onFlow(item.id)} />
            ))}
          </ChipRow>
        </Group>
        {groups.map((group) => (
          <Group key={group || 'screens'} title={group ? `Screen · ${group}` : 'Screen'}>
            <ChipRow label={group ? `Screen, ${group}` : 'Screen'} testID={`feature-flows-screens${group ? `-${group.split(' ')[0].toLowerCase()}` : ''}`}>
              {spec.screens.filter((item) => (item.group ?? '') === group).map((item) => (
                <Chip key={item.id} label={item.label} testID={`feature-flows-screen-${item.id}`} selected={item.id === screen} onPress={() => onScreen(item.id)} />
              ))}
            </ChipRow>
          </Group>
        ))}
        <Group title="Text size">
          <ChipRow label="Text size" testID="feature-flows-sizes">
            {SIZE_IDS.map((id) => (
              <Chip key={id} label={SIZES[id].label} testID={`feature-flows-size-${id}`} selected={id === size} onPress={() => onSize(id)} />
            ))}
          </ChipRow>
        </Group>
        <LinkAction label="Start this screen over" icon="rotate-ccw" tone="ink" testID="feature-flows-restart" onPress={onRestart} />
      </ScrollView>
    </View>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={s.group}>
      <T role="caption" tone="secondary">{title}</T>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: flow.color.page },
  stage: { flex: 1 },
  bar: {
    minHeight: flow.bar.minHeight, flexDirection: 'row', alignItems: 'center', gap: flow.bar.gap, paddingHorizontal: flow.bar.paddingX,
    paddingVertical: flow.bar.paddingY, backgroundColor: t.color.surface, borderBottomWidth: flow.dock.borderWidth, borderBottomColor: flow.color.hairline,
  },
  barTitle: { flex: 1, minWidth: 0 },
  drawer: {
    position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: t.color.surface, borderBottomWidth: flow.dock.borderWidth,
    borderBottomColor: flow.color.hairline, boxShadow: flow.shadow.floating,
  },
  drawerScroll: { maxHeight: flow.bar.drawerMaxHeight },
  drawerContent: { padding: flow.bar.drawerPadding, gap: flow.bar.drawerGap },
  group: { gap: flow.frame.tightGap },
});
