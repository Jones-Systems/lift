// One shared workout, exactly as it stands in the chat: who, when, and a card with their words at its top. The page that
// prepares it, the page after sending and the chat all draw it from here, so none of them can promise something else.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { chat } from './chat.tokens';
import { Words } from './lettering';
import { WorkoutCard, type WorkoutCardProps } from './WorkoutCard';

/** Who said it and when, over everything anyone puts in the chat. */
export function Byline({ theme, who, when, own, ink }: {
  theme: Theme; who: string; when: string; own: boolean;
  /** For a name that stands on a dark sky instead of the page. */
  ink?: string;
}) {
  return (
    <View style={[styles.byline, own && styles.end]}>
      <Words theme={theme} role="noteStrong" color={ink}>{own ? 'You' : who}</Words>
      <Words theme={theme} role="note" color={ink ?? theme.muted}>{when}</Words>
    </View>
  );
}

export function WorkoutPost({ who, when, own = false, ink, around = card => card, ...card }: WorkoutCardProps & {
  who: string; when: string; ink?: string;
  /** What the chat puts around a card, such as the light behind one that just arrived. */
  around?(card: ReactNode): ReactNode;
}) {
  return (
    <View testID="workout-post">
      <Byline theme={card.theme} who={who} when={when} own={own} ink={ink} />
      <View style={own && styles.own}>{around(<WorkoutCard {...card} own={own} />)}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  byline: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s8, paddingBottom: v3.space.s5 },
  end: { justifyContent: 'flex-end', alignItems: 'flex-end' },
  own: { marginLeft: chat.bubble.ownInset },
});
