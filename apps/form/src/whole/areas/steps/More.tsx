// Everything else, as one short list of plain names.
import { soreNames } from '../../core/care';
import { useForm } from '../../core/store';
import { Row, Rows } from '../../kit';
import { StepPage } from './parts';

export function More() {
  const { s, go } = useForm(), sore = soreNames(s);
  return <StepPage testID="more" title="More">
    <Rows>
      <Row icon="calendar-days" testID="more-week" title="My week" onPress={() => go('steps-week')} />
      <Row icon="dumbbell" testID="more-library" title="All exercises" onPress={() => go('library')} />
      <Row icon="heart" testID="more-body" title="Sore or unwell" sub={s.profile.onHold ? 'Workouts are on hold' : sore.length ? `Going easy: ${sore.join(', ')}` : undefined} onPress={() => go('body')} />
      <Row icon="users-round" testID="more-people" title="People" onPress={() => go('people')} />
      <Row icon="bell" testID="more-reminders" title="Reminders" onPress={() => go('reminders')} />
    </Rows>
    <Rows>
      <Row icon="list" testID="more-how-much" title="Show more on each screen" onPress={() => go('how-much')} />
      <Row icon="settings" testID="more-settings" title="Settings" onPress={() => go('settings')} />
      <Row icon="user-round" testID="more-account" title="Your account" onPress={() => go('account')} />
      <Row icon="circle-question-mark" testID="more-help" title="Help" onPress={() => go('help')} />
    </Rows>
  </StepPage>;
}
