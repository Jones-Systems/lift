import { useApp } from '../app';
import { Figure } from '../parts/Figure';
import { Ornament } from '../parts/Ornament';
import { Button, Page, T } from '../parts/ui';
import { screens } from '../routes';
import { useTheme } from '../app';
export function Draft() {
  const { route, go } = useApp(); const { c } = useTheme();
  return <Page back title={screens[route.screen]}>
    <T role="title">{screens[route.screen]}</T>
    <T tone="soft">This page is being drawn.</T>
    <Figure move="goblet-squat" size={260} />
    <Ornament of={{ plan: [3, 3, 3, 3, 2], done: [3, 2, 0, 0, 0] }} size={220} fresh="1-1" tones={{ ink: c.chart, vein: c.page, outline: c.edge, accent: c.accent }} />
    <Button label="Today" onPress={() => go('today')} />
  </Page>;
}
