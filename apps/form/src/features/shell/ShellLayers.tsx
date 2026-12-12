// Layers of the signed-in shell, composed like a native navigation stack. Home (and the workout it retains) is never
// unmounted while a pushed route covers it. Every layer keeps the screen it shows on screen while it moves:
//  - push: the incoming route slides in from the trailing edge over the outgoing layer, which parallaxes a quarter of
//    the width toward the leading edge and dims; once covered, the outgoing layer is hidden.
//  - pop: the top route slides back out while the layer under it returns from the leading edge and undims.
// Reduce Motion replaces all travel with a short crossfade, and turning it on mid-flight snaps every layer to where it
// was going. Only routes in RETAINED_ROUTES stay mounted under a deeper push, so Back returns to them with their state
// and scroll intact; every other route is unmounted once it is covered (as before) and rebuilt on Back.
//
// Focus follows the stack: a pushed route takes VoiceOver focus when it lands; a pop returns focus to the control that
// marked itself with `useFocusReturn` (Coach and Settings rows do), or else to the revealed screen.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, {
  cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import { fadeTiming, motionDistance, motionDuration, springConfig } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { focusAccessibility, useFocusReturn } from '../shared/shellChrome';
import { light, t } from '../shared/tokens';

/** A pushed route as far as the layers care: its name and the identity that makes two routes of one name different. */
export type LayerRoute = { name: string; back?: string; exerciseId?: string; planId?: string | null };

/** Titles a pushed screen shows in the Back control of the screen above it. */
export const ROUTE_TITLE: Readonly<Record<string, string>> = {
  settings: 'Settings', account: 'Account', plans: 'Plans', 'plan-edit': 'Plan', 'cues-index': 'Movements', access: 'Form access',
  body: 'Body assessment', community: 'Community', activity: 'Activity', 'feature-requests': 'Feature requests',
  membership: 'Membership', health: 'Health', 'account-security': 'Sign-in & security', 'source-plan-detail': 'Plan',
  'context-confirmation': 'Review',
};

/**
 * Routes that stay mounted (hidden) under a deeper push, so Back returns to them with their state and scroll. Each one
 * renders only from props the shell refreshes on return and holds no admission, command custody, voice scope or
 * session-bound renderer that must end when it stops being the top route. Everything else is rebuilt on Back.
 */
export const RETAINED_ROUTES: ReadonlySet<string> = new Set(['settings', 'account', 'plans', 'cues-index']);

/**
 * Back label for a screen pushed over `top`: Home reads "Today"; Cues reads the movement it shows; every other route
 * reads its own title. `exerciseName` supplies the movement's display name.
 */
export function defaultBack(top: LayerRoute, exerciseName: (exerciseId: string) => string | undefined = () => undefined): string {
  if (top.name === 'home') return 'Today';
  if (top.name === 'cues') return (top.exerciseId ? exerciseName(top.exerciseId) : undefined) ?? 'Cues';
  return ROUTE_TITLE[top.name] ?? 'Back';
}

/** Distinguishes routes that share a name: the movement for cues, the plan for plan-edit. */
export function routeIdentity(route: LayerRoute): string {
  if (route.name === 'cues') return route.exerciseId ?? '';
  if (route.name === 'plan-edit') return route.planId ?? 'new';
  return '';
}

/* ---------------- one stack layer ---------------- */

/** Where a layer is: the visible top, covered by a deeper push, or leaving after a pop. */
export type LayerPhase = 'top' | 'under' | 'exiting';
/** How a freshly mounted layer arrives: pushed in, revealed by a pop, swapped in place (focus only), or already there. */
export type LayerEntry = 'push' | 'reveal' | 'replace' | 'none';

/** How far a covered layer sinks toward the leading edge, as a fraction of the width (the outgoing page offset). */
const UNDER_SHIFT = motionDistance.pushUnder;
/** Strength of the scrim over a covered layer, as a fraction of the scrim colour (a light depth cue, not a modal). */
const UNDER_DIM = t.opacity.scrim;

type Pose = { x: number; dim: number; fade: number };

/** The pose a layer starts from when it mounts. */
export function mountPose(phase: LayerPhase, entry: LayerEntry, reduce: boolean, span: number): Pose {
  if (phase === 'under') return { x: reduce ? 0 : -UNDER_SHIFT * span, dim: reduce ? 0 : 1, fade: 0 };
  if (phase === 'exiting') return { x: 0, dim: 0, fade: 1 };
  if (entry === 'push') return reduce ? { x: 0, dim: 0, fade: 0 } : { x: span, dim: 0, fade: 1 };
  if (entry === 'reveal' && !reduce) return { x: -UNDER_SHIFT * span, dim: 1, fade: 1 };
  return { x: 0, dim: 0, fade: 1 };
}

/**
 * One full-screen layer. Mounts in its `entry` pose and moves whenever `phase` changes; a change mid-flight retargets
 * from where the layer is instead of restarting. Only the top layer is touchable or visible to assistive technology.
 * `onCovered` runs once a covered layer has finished sinking (it is then hidden); `onExited` once a popped layer is off
 * screen (the owner unmounts it).
 */
export function StackLayer({ phase, entry = 'none', elevated = false, testID, onCovered, onExited, children }: {
  phase: LayerPhase;
  entry?: LayerEntry;
  /** Route layers cast the theme's elevation over the layer they slide across; the base Home layer does not. */
  elevated?: boolean;
  testID?: string;
  onCovered?: () => void;
  onExited?: () => void;
  children?: ReactNode;
}) {
  const reduce = useReduceMotion();
  const window = useWindowDimensions();
  const focusReturn = useFocusReturn();
  const span = useRef(window.width);
  const focusTarget = useRef<View>(null);
  const [initial] = useState(() => mountPose(phase, entry, reduce, window.width));
  const x = useSharedValue(initial.x);
  const dim = useSharedValue(initial.dim);
  const fade = useSharedValue(initial.fade);
  const callbacks = useRef({ onCovered, onExited });
  callbacks.current = { onCovered, onExited };
  const current = useRef<{ phase: LayerPhase; reduce: boolean } | null>(null);
  /** An arrival still in flight; it hands focus over when it lands (or when Reduce Motion lands it early). */
  const arriving = useRef<LayerEntry | null>(null);

  /** The layer reached the top: move VoiceOver focus into it, or back to the control that opened what just left. */
  const landed = useCallback((how: LayerEntry) => {
    if (arriving.current !== how) return;
    arriving.current = null;
    if (how === 'push' || how === 'replace') focusAccessibility(focusTarget);
    else if (how === 'reveal' && !focusReturn.restore()) focusAccessibility(focusTarget);
  }, [focusReturn]);
  const covered = useCallback(() => { fade.value = 0; callbacks.current.onCovered?.(); }, [fade]);
  const exited = useCallback(() => { callbacks.current.onExited?.(); }, []);

  useLayoutEffect(() => {
    const previous = current.current;
    current.current = { phase, reduce };
    const width = span.current;
    const page = springConfig('page', reduce);
    if (previous === null) {
      // First mount: the pose is already in place; play the arrival.
      if (phase !== 'top' || entry === 'none') return;
      arriving.current = entry;
      if (entry === 'replace') { landed('replace'); return; }
      if (reduce) {
        if (entry === 'push') fade.value = withTiming(1, fadeTiming(true), done => { if (done) runOnJS(landed)('push'); });
        else landed(entry);
        return;
      }
      x.value = withSpring(0, page, done => { if (done) runOnJS(landed)(entry); });
      if (entry === 'reveal') dim.value = withSpring(0, page);
      return;
    }
    if (previous.phase === phase) return;
    arriving.current = phase === 'top' ? 'reveal' : null;
    if (phase === 'under') {
      if (reduce) {
        x.value = 0; dim.value = 0;
        // Stay visible under the incoming crossfade, then hide.
        fade.value = withDelay(motionDuration.reduced, withTiming(1, { duration: motionDuration.instant }, done => { if (done) runOnJS(covered)(); }));
        return;
      }
      x.value = withSpring(-UNDER_SHIFT * width, page, done => { if (done) runOnJS(covered)(); });
      dim.value = withSpring(1, page);
      return;
    }
    if (phase === 'top') {
      // Revealed by a pop: a hidden layer shows again where it sank to, then returns.
      fade.value = 1;
      if (reduce) { x.value = 0; dim.value = 0; landed('reveal'); return; }
      x.value = withSpring(0, page, done => { if (done) runOnJS(landed)('reveal'); });
      dim.value = withSpring(0, page);
      return;
    }
    // Exiting.
    if (reduce) {
      fade.value = withTiming(0, fadeTiming(true), done => { if (done) runOnJS(exited)(); });
      return;
    }
    dim.value = 0;
    x.value = withSpring(width, page, done => { if (done) runOnJS(exited)(); });
    // Phase changes only: `entry` shapes the first mount alone, and a Reduce Motion change is the next effect's job.
  }, [phase]);

  // Reduce Motion turned on mid-flight: nothing keeps travelling. Every value lands where it was going.
  useEffect(() => {
    const state = current.current;
    if (!state || state.reduce === reduce) return;
    state.reduce = reduce;
    if (!reduce) return;
    cancelAnimation(x); cancelAnimation(dim); cancelAnimation(fade);
    x.value = 0; dim.value = 0;
    if (state.phase === 'exiting') { fade.value = 0; exited(); }
    else if (state.phase === 'under') covered();
    else {
      fade.value = 1;
      if (arriving.current) landed(arriving.current);
    }
  }, [reduce, x, dim, fade, exited, covered, landed]);

  const motion = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ translateX: x.value }] }));
  const shade = useAnimatedStyle(() => ({ opacity: dim.value * UNDER_DIM }));
  const onLayout = (event: LayoutChangeEvent) => { span.current = event.nativeEvent.layout.width || span.current; };
  const top = phase === 'top';
  return (
    <Reanimated.View testID={testID} onLayout={onLayout} pointerEvents={top ? 'auto' : 'none'}
      accessibilityElementsHidden={!top} importantForAccessibility={top ? 'auto' : 'no-hide-descendants'}
      style={[s.layer, elevated && s.elevated, motion]}>
      <View ref={focusTarget} collapsable={false} style={s.fill}>{children}</View>
      <Reanimated.View pointerEvents="none" style={[s.shade, shade]} />
    </Reanimated.View>
  );
}

/* ---------------- Home ---------------- */

/** Retained Home under pushed routes: it sinks under the first push and returns on the last pop. */
export function HomeLayer({ covered, children, testID }: { covered: boolean; children: ReactNode; testID?: string }) {
  return (
    <View style={s.base}>
      <StackLayer phase={covered ? 'under' : 'top'} testID={testID}>{children}</StackLayer>
    </View>
  );
}

/* ---------------- routes ---------------- */

/** One route layer the stack holds: the top, a covered one, or one leaving. */
export type PlacedLayer = {
  /** React identity: a re-push of a route that is still leaving gets a new layer. */
  id: number;
  key: string;
  depth: number;
  retain: boolean;
  phase: LayerPhase;
  entry: LayerEntry;
  /** The element the layer last showed while it was the top route (the top layer reads the live children instead). */
  node: ReactNode;
};
export type RouteStack = Readonly<{ signature: string; serial: number; layers: readonly PlacedLayer[] }>;
export type RouteInput = Readonly<{ covered: boolean; routeKey: string; depth: number; retain: boolean }>;

export const EMPTY_STACK: RouteStack = { signature: 'home', serial: 0, layers: [] };
const signatureOf = (input: RouteInput) => (input.covered ? `${input.depth}|${input.routeKey}` : 'home');
const zOrder = (a: PlacedLayer, b: PlacedLayer) => a.depth - b.depth || Number(a.phase !== 'exiting') - Number(b.phase !== 'exiting');

/**
 * The next route stack for the shell's current top route. Pure and idempotent: the same input twice is no change.
 * `outgoing` is the element the previous top route last rendered; it is kept so that route can keep showing while it is
 * covered or leaves. Deeper → push (the old top is covered); a retained layer's key → reveal it, and everything above
 * it leaves; shallower and new → the new layer is revealed while the old top leaves; same depth → swapped in place.
 */
export function nextRouteStack(stack: RouteStack, input: RouteInput, outgoing: ReactNode): RouteStack {
  const signature = signatureOf(input);
  if (signature === stack.signature) return stack;
  const frozen = stack.layers.map(layer => (layer.phase === 'top' ? { ...layer, node: outgoing } : layer));
  if (!input.covered) {
    // Back to Home: the visible route leaves, covered ones go at once.
    const layers = frozen.flatMap(layer => (layer.phase === 'top' ? [{ ...layer, phase: 'exiting' as const }]
      : layer.phase === 'exiting' ? [layer] : []));
    return { signature, serial: stack.serial, layers };
  }
  const top = frozen.find(layer => layer.phase === 'top');
  const topDepth = top?.depth ?? 1;
  const retained = frozen.find(layer => layer.phase === 'under' && layer.key === input.routeKey && layer.depth === input.depth);
  if (retained) {
    const layers = frozen.flatMap((layer): PlacedLayer[] => {
      if (layer === retained) return [{ ...layer, phase: 'top', retain: input.retain }];
      if (layer.depth <= retained.depth || layer.phase === 'exiting') return [layer];
      return layer.phase === 'top' ? [{ ...layer, phase: 'exiting' }] : [];
    });
    return { signature, serial: stack.serial, layers: layers.sort(zOrder) };
  }
  const id = stack.serial + 1;
  const pushing = input.depth > topDepth;
  const layers = frozen.flatMap((layer): PlacedLayer[] => {
    if (layer.phase === 'exiting') return [layer];
    if (layer.depth < input.depth) return [layer.phase === 'top' ? { ...layer, phase: 'under' } : layer];
    // At or above the new depth: a popped-past top leaves; a same-depth top is swapped; covered ones go.
    return layer.phase === 'top' && layer.depth > input.depth ? [{ ...layer, phase: 'exiting' }] : [];
  });
  const entry: LayerEntry = pushing ? 'push' : input.depth < topDepth ? 'reveal' : 'replace';
  layers.push({ id, key: input.routeKey, depth: input.depth, retain: input.retain, phase: 'top', entry, node: null });
  return { signature, serial: id, layers: layers.sort(zOrder) };
}

/** Layers that finished moving, by id: the phase each one settled in ('under' once covered, 'exiting' once gone). */
export type SettledLayers = ReadonlyMap<number, LayerPhase>;

/** Whether a layer is finished with: it left, or it was covered and the stack does not retain it. */
const finished = (layer: PlacedLayer, settled: SettledLayers) => settled.get(layer.id) === layer.phase
  && (layer.phase === 'exiting' || (layer.phase === 'under' && !layer.retain));

/** The stack without its finished layers. */
export function pruneRouteStack(stack: RouteStack, settled: SettledLayers): RouteStack {
  return stack.layers.some(layer => finished(layer, settled))
    ? { ...stack, layers: stack.layers.filter(layer => !finished(layer, settled)) } : stack;
}

/**
 * The pushed routes over Home. Always mounted and touch-transparent where no layer is, so the first push animates and
 * Home stays reachable while the last route leaves. `children` is the current top route's screen (null on Home).
 */
export function RouteLayer({ covered, routeKey, depth, retain = false, children }: {
  covered: boolean; routeKey: string; depth: number; retain?: boolean; children: ReactNode;
}) {
  const input: RouteInput = { covered, routeKey, depth, retain };
  // The stack changes only while rendering, when the top route changes. Layers that finish moving are recorded in a
  // separate hook: React can drop a render-phase update from a hook that also holds a pending ordinary update, and
  // the stack would then replay a transition it already made.
  // A layer that is already there when the stack mounts (a new session opening on a route) does not animate in.
  const [stack, setStack] = useState<RouteStack>(() => {
    const first = nextRouteStack(EMPTY_STACK, input, null);
    return { ...first, layers: first.layers.map(layer => ({ ...layer, entry: 'none' as const })) };
  });
  const [settled, setSettled] = useState<SettledLayers>(() => new Map());
  // What each layer last rendered while it was the top route, so it keeps showing that once covered or leaving.
  const lastShown = useRef(new Map<number, ReactNode>());
  let shown = pruneRouteStack(stack, settled);
  if (signatureOf(input) !== stack.signature) {
    const top = shown.layers.find(layer => layer.phase === 'top');
    shown = nextRouteStack(shown, input, top ? lastShown.current.get(top.id) ?? null : null);
    setStack(shown);
  }
  const topId = covered ? shown.layers.find(layer => layer.phase === 'top')?.id : undefined;
  useLayoutEffect(() => {
    if (topId !== undefined) lastShown.current.set(topId, children);
    for (const id of lastShown.current.keys()) if (!stack.layers.some(layer => layer.id === id)) lastShown.current.delete(id);
    // Forget a record once its layer is gone or has moved on (a covered layer revealed again).
    const stale = (id: number, phase: LayerPhase) => !stack.layers.some(layer => layer.id === id && layer.phase === phase);
    if ([...settled].some(([id, phase]) => stale(id, phase))) {
      setSettled(current => new Map([...current].filter(([id, phase]) => !stale(id, phase))));
    }
  });
  const settle = useCallback((id: number, phase: LayerPhase) => {
    setSettled(current => (current.get(id) === phase ? current : new Map(current).set(id, phase)));
  }, []);
  return (
    <View style={s.routes} pointerEvents="box-none" testID="shell-route-layer">
      {shown.layers.map(layer => (
        <StackLayer key={layer.id} phase={layer.phase} entry={layer.entry} elevated testID={`shell-route-${layer.key}`}
          onCovered={() => settle(layer.id, 'under')} onExited={() => settle(layer.id, 'exiting')}>
          {layer.phase === 'top' && covered ? children : layer.node}
        </StackLayer>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  base: { flex: 1, backgroundColor: t.color.canvas },
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.color.canvas },
  elevated: { boxShadow: light.elevation.e2 },
  shade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.color.scrim },
  routes: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
});
