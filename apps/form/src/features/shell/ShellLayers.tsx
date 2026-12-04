// Layers of the signed-in shell. Home (and the workout it retains) is never unmounted while a pushed route covers it:
// covering hides it, uncovering plays a pop. Routes live in an always-mounted layer so the first push can animate
// (StackTransition never animates its first mount).
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ShellStack } from '../shared/foundation';
import { StackTransition, type StackDirection } from '../shared/motionTransitions';
import { t } from '../shared/tokens';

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

/** Retained Home under pushed routes. Pops play when Home is uncovered; covering is instant (hidden). */
export function HomeLayer({ covered, children, testID }: { covered: boolean; children: ReactNode; testID?: string }) {
  const was = useRef(covered);
  const direction: StackDirection = was.current && !covered ? 'pop' : 'none';
  useEffect(() => { was.current = covered; });
  return (
    <StackTransition routeKey={covered ? 'covered' : 'home'} direction={direction} testID={testID}
      style={[s.fill, covered && s.hidden]}>
      <View style={s.fill} accessibilityElementsHidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
    </StackTransition>
  );
}

/** Always-mounted route layer so the first push animates. Hidden (and touch-transparent) while Home is showing. */
export function RouteLayer({ covered, routeKey, depth, sessionKey, children }: {
  covered: boolean; routeKey: string; depth: number; sessionKey: string; children: ReactNode;
}) {
  return (
    <ShellStack routeKey={covered ? routeKey : 'home'} depth={covered ? depth : 1} resetKey={sessionKey}
      style={[s.layer, !covered && s.hidden]} testID="shell-route-layer">
      {children}
    </ShellStack>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: t.color.canvas },
  hidden: { display: 'none' },
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.color.canvas },
});
