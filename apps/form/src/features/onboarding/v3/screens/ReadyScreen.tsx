// The three ways onboarding ends. Ready shows only a plan that was read back from the server; Unavailable says
// the answers are saved and offers a retry when one is possible; Existing says the account was left alone.
import type { Ref } from 'react';
import { View, type Text } from 'react-native';
import { Txt } from '../../../../variants/a/primitives';
import { PlainAction } from '../../../shared/ui';
import { COPY } from '../copy';
import { ScreenBody, ScreenHead } from '../controls';
import { ReadyCard } from '../ReadyCard';
import type { ReadySummary } from '../readyModel';

export type ExitView =
  | { kind: 'ready'; summary: ReadySummary; unfold: boolean }
  | { kind: 'unavailable'; canRetry: boolean }
  | { kind: 'existing' };

export function ReadyScreen({ view, name, titleRef, onToday }: {
  view: ExitView; name: string; titleRef?: Ref<Text>;
  /** The third action, shown in the body when the footer's pill is something else (Unavailable with a retry). */
  onToday?: () => void;
}) {
  if (view.kind === 'ready') {
    return (
      <View testID="a-ready">
        <ScreenHead display title={COPY.ready.title(name)} titleRef={titleRef} titleTestID="a-ready-title" />
        <ScreenBody><ReadyCard summary={view.summary} unfold={view.unfold} /></ScreenBody>
      </View>
    );
  }
  if (view.kind === 'existing') {
    return (
      <View testID="a-ready-existing">
        <ScreenHead display title={COPY.existing.title(name)} sub={COPY.existing.body} titleRef={titleRef} titleTestID="a-ready-title" />
      </View>
    );
  }
  return (
    <View testID="a-ready-unavailable">
      <ScreenHead display title={COPY.unavailable.title(name)} sub={COPY.unavailable.body} titleRef={titleRef} titleTestID="a-ready-title" />
      {onToday ? <ScreenBody><PlainAction label={COPY.unavailable.today} captureId="a-go-today" chevron={null} placement="centered" onPress={onToday} /></ScreenBody> : null}
    </View>
  );
}
