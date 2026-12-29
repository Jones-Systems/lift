// The small Form app that all ten versions run in: its state, its screens, its tab bar and the phone's own question.
// Today, Workout, History and Settings are always here. Everything else depends on the parts that are on.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { StatusGlyph } from '../../../variants/a/art';
import type { IconName } from '../../shared/icons';
import { listed, part, PARTS, reduce, start, tabsOf, type Action, type Levels, type Need, type PartId, type State, type Tab } from './model';
import { SKINS, size, type SkinId, type Tone } from './tokens';
import { Btn, Icon, LookContext, lookFor, Rise, T, Tap, useLook, useX } from './ui';

export type Lift = { begun: boolean; move: number; set: number; reps: number; kg: number; logged: readonly { move: number; set: number; reps: number; kg: number }[] };
export const MOVES = [
  { name: 'Back squat', sets: 3, reps: 10, kg: 40, cue: 'Sit between your hips. Keep your whole foot on the floor.' },
  { name: 'Bench press', sets: 3, reps: 10, kg: 30, cue: 'Shoulder blades back and down. Lower the bar slowly.' },
  { name: 'Bent-over row', sets: 3, reps: 12, kg: 30, cue: 'Long back. Pull your elbows past your ribs.' },
  { name: 'Romanian deadlift', sets: 1, reps: 10, kg: 40, cue: 'Push your hips back until your hamstrings stop you.' },
  { name: 'Calf raise', sets: 1, reps: 12, kg: 8, cue: 'All the way up, then a slow count of three down.' },
] as const;
const FRESH: Lift = { begun: false, move: 0, set: 1, reps: 10, kg: 40, logged: [] };

export type Extra = Readonly<Record<string, unknown>>;
export type Start = { s: State; screen?: string; extra?: Extra; lift?: Lift };
export type Version = {
  n: number; title: string; skin: SkinId; Today: ComponentType;
  /** Screens of this version by name. `change` is the one Settings opens. */ screens: Record<string, ComponentType>;
  /** The row in Settings that leads there. */ setting: { title: string; line: string };
  /** A quiet full-screen tone while something is being changed. */ tone?: (app: { screen: string; extra: Extra }) => Tone;
  /** The parts that are here today, when that is not every part that is on. */ seen?: (app: { s: State; extra: Extra }) => Levels;
  /** How a part is turned off from its own page. */ WayOut: ComponentType<{ id: PartId }>;
  states: Record<string, () => Start>;
};
type App = {
  s: State; act: (a: Action) => void; screen: string; go: (screen: string) => void; back: () => void; open: (id: PartId) => void;
  extra: Extra; put: (patch: Extra) => void; lift: Lift; setLift: (l: Lift) => void; ask: (need: Need) => void; version: Version; size: { width: number; height: number }; pounds: boolean; setPounds: (on: boolean) => void;
};
const AppContext = createContext<App | null>(null);
export function useApp(): App { const app = useContext(AppContext); if (!app) throw new Error('This screen needs the app around it'); return app; }

const TABS: Record<Tab, { label: string; icon: IconName }> = {
  today: { label: 'Today', icon: 'house' }, workout: { label: 'Workout', icon: 'dumbbell' }, history: { label: 'History', icon: 'calendar-days' },
  coach: { label: 'Coach', icon: 'message-circle' }, community: { label: 'Community', icon: 'users-round' },
};
const isTab = (screen: string): screen is Tab => screen in TABS;

export function FormApp({ version, state, scale, calm, shared }: { version: Version; state?: string; scale: number; calm: boolean; shared: Record<string, ComponentType> }) {
  const [first] = useState<Start>(() => (version.states[state ?? 'start'] ?? version.states.start)());
  const [s, act] = useReducer(reduce, first.s ?? start()), [stack, setStack] = useState<readonly string[]>([first.screen ?? 'today']), [extra, setExtra] = useState<Extra>(first.extra ?? {});
  const [lift, setLift] = useState<Lift>(first.lift ?? FRESH), [asking, setAsking] = useState<Need | null>(null), [pounds, setPounds] = useState(false);
  const box = useWindowDimensions(), look = useMemo(() => lookFor(SKINS[version.skin], scale, calm), [version.skin, scale, calm]), screen = stack[stack.length - 1];
  const go = useCallback((next: string) => setStack((now) => (isTab(next) ? [next] : now[now.length - 1] === next ? now : [...now, next])), []);
  const back = useCallback(() => setStack((now) => (now.length > 1 ? now.slice(0, -1) : ['today'])), []);
  const open = useCallback((id: PartId) => go(id === 'coach' || id === 'community' ? id : `part:${id}`), [go]);
  const put = useCallback((patch: Extra) => setExtra((now) => ({ ...now, ...patch })), []);

  // The page that frames this one is told the version's name on load and on every screen change.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const tell = () => window.parent?.postMessage({ type: 'form-preview:screen', screen: version.title }, '*');
    tell(); const again = window.setTimeout(tell, 60); return () => window.clearTimeout(again);
  }, [screen, version.title]);

  const app: App = { s, act, screen, go, back, open, extra, put, lift, setLift, ask: setAsking, version, size: { width: box.width, height: box.height }, pounds, setPounds };
  const tone = version.tone?.({ screen, extra }) ?? 'paper';
  const Shown = screen === 'today' ? version.Today : version.screens[screen] ?? shared[screen] ?? shared.part;
  return (
    <LookContext.Provider value={look}>
      <AppContext.Provider value={app}>
        <View style={look.x(`fill bg-${tone} clip`)} testID={`cmo-v${version.n}`}>
          <Status />
          <View style={look.x('fill')} key={screen}><Shown /></View>
          <TabBar />
          {asking ? <PhoneQuestion need={asking} onAnswer={(yes) => { act({ type: 'answer', need: asking, answer: yes ? 'yes' : 'no' }); setAsking(null); }} /> : null}
        </View>
      </AppContext.Provider>
    </LookContext.Provider>
  );
}

function Status() {
  const { x, skin } = useLook(), ink = skin.color.ink;
  return (
    <View style={[x('row between px-26 pt-6'), { height: size.status }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <T k="tab">9:41</T><View style={x('row gap-5')}><StatusGlyph name="signal" color={ink} /><StatusGlyph name="wifi" color={ink} /><StatusGlyph name="battery" color={ink} /></View>
    </View>
  );
}
/** The first three tabs are always first. A part's tab joins after them and leaves with it. Each takes the room its word needs, so five fit. */
function TabBar() {
  const { s, screen, go, extra, version } = useApp(), { x } = useLook(), tabs = tabsOf(version.seen?.({ s, extra }) ?? s.level);
  return (
    <View style={x('pb-18 pt-4')}>
      <View accessibilityRole="tablist" style={[x('row px-6'), { height: size.tabs }]}>
        {tabs.map((id) => {
          const on = screen === id;
          return (
            <Tap key={id} role="tab" on={on} testID={`cmo-tab-${id}`} label={TABS[id].label} onPress={() => go(id)} style={x('grow center mid gap-2 minh-52')}>
              <View style={x(`round w-54 h-32 center mid ${on ? 'bg-deep' : ''}`)}><Icon name={TABS[id].icon} c={on ? 'ink' : 'soft'} /></View>
              <T k="tab" c={on ? 'ink' : 'soft'} lines={1}>{TABS[id].label}</T>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

const QUESTION: Record<Need, { title: string; text: string; no: string; yes: string }> = {
  notices: { title: '“Form” would like to send you notices', text: 'Reminders would arrive on the morning of a lifting day.', no: 'Don’t allow', yes: 'Allow' },
  camera: { title: '“Form” would like to use the camera', text: 'Only while a check is open. The picture stays on this phone.', no: 'Don’t allow', yes: 'Allow' },
  invite: { title: 'Join the Tuesday group?', text: 'Five people. They will see your first name and the days you lift, nothing else.', no: 'Not now', yes: 'Join' },
};
/** The phone's own question. Form shows it only after the person has asked for it. */
function PhoneQuestion({ need, onAnswer }: { need: Need; onAnswer: (yes: boolean) => void }) {
  const { x } = useLook(), q = QUESTION[need];
  return (
    <View style={x('cover bg-scrim center mid px-32 z-9')} accessibilityViewIsModal>
      <Rise style={x('bg-panel r-26 p-22 gap-10 wide maxw-330')} testID="cmo-question">
        <T k="strong" middle header>{q.title}</T><T k="small" c="soft" middle>{q.text}</T>
        <View style={x('gap-8 pt-8')}><Btn kind="quiet" label={q.yes} testID="cmo-allow" onPress={() => onAnswer(true)} /><Btn kind="quiet" label={q.no} testID="cmo-deny" onPress={() => onAnswer(false)} /></View>
      </Rise>
    </View>
  );
}

/* ---------------- pieces of a screen ---------------- */

/** A screen: an optional way back and title, what scrolls, and what stays at the foot above the tabs. */
export function Page({ title, children, foot, back = true, right, tight, line, scrollKey }: { title?: string; line?: string; children: ReactNode; foot?: ReactNode; back?: boolean; right?: ReactNode; tight?: boolean; scrollKey?: string }) {
  const { x } = useLook(), { back: leave } = useApp(), ref = useRef<ScrollView | null>(null);
  useEffect(() => { ref.current?.scrollTo({ y: 0, animated: false }); }, [scrollKey]);
  return (
    <View style={x('fill')}>
      {back || right ? <View style={x('row between px-g minh-46')}>
        {back ? <Tap testID="cmo-back" label="Back" onPress={leave} style={x('row gap-4 minh-44 pr-14 ml--6')}><Icon name="chevron-left" /><T k="note">Back</T></Tap> : <View />}{right}
      </View> : null}
      <ScrollView ref={ref} style={x('fill')} contentContainerStyle={x(`px-g pb-24 ${tight ? 'gap-12' : 'gap-18'}`)} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {title ? <View style={x('gap-6 pt-4')}><T k="title" header>{title}</T>{line ? <T c="soft">{line}</T> : null}</View> : null}
        {children}
      </ScrollView>
      {foot ? <View style={x('px-g pt-8 pb-8 gap-8')}>{foot}</View> : null}
    </View>
  );
}
export function Gear({ testID = 'cmo-settings' }: { testID?: string }) {
  const { go } = useApp(), x = useX();
  return <Tap testID={testID} label="Settings" onPress={() => go('settings')} style={x('w-44 h-44 center mid mr--10')}><Icon name="settings" /></Tap>;
}
/** Start stays where it is whatever is on or off. It opens the workout and never starts one by itself. */
export function StartButton({ label = 'Start' }: { label?: string }) {
  const { lift, go } = useApp();
  return <Btn testID="cmo-start" label={lift.begun ? 'Resume' : label} onPress={() => go('workout')} />;
}
export const DAY = 'Tuesday 29 December';
export const LIFT_TITLE = 'Full-body strength';
export const LIFT_LINE = '35 min · 11 sets';

/** What a change does to Today and to the tabs, in words. */
export function effects(ids: readonly PartId[], away: boolean): string {
  const tabs = ids.filter((id) => part(id).place === 'tab').map((id) => part(id).name), lines = ids.filter((id) => part(id).place === 'today').map((id) => part(id).inline), notices = ids.reduce((n, id) => n + part(id).notices, 0);
  const bits = [tabs.length ? `the ${listed(tabs)} ${tabs.length > 1 ? 'tabs' : 'tab'}` : '', lines.length ? `${listed(lines)} on Today` : '', ids.includes('reports') ? 'your week in History' : ''].filter(Boolean);
  const main = bits.length ? `${away ? 'What goes' : 'What comes'}: ${listed(bits)}.` : ''; return `${main}${notices ? ` ${away ? `${ids.length > 1 ? 'Their' : 'Its'} notices stop.` : `Up to ${notices} ${notices === 1 ? 'notice' : 'notices'} a week.`}` : ''}`.trim();
}
/** What stays saved when parts are off. */
export const keptLine = (ids: readonly PartId[]) => (ids.length === 1 ? `Kept on this phone: ${part(ids[0]).kept.replace(/^Your/, 'your')}.` : 'Everything saved in them is kept.');
export const allParts = PARTS;
