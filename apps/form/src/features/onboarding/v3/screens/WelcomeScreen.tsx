import type { Ref } from 'react';
import type { Text } from 'react-native';
import { COPY } from '../copy';
import { ScreenHead } from '../controls';

/** Welcome: the title and one line. The figure, the primary and the sign-in link belong to the stage and footer. */
export function WelcomeScreen({ titleRef }: { titleRef?: Ref<Text> }) {
  return <ScreenHead display title={COPY.welcome.title} sub={COPY.welcome.body} titleRef={titleRef} />;
}
