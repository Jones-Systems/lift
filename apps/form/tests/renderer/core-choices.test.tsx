import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import { CoreLab, type Visit } from '../../src/coreLab';
import type { Direction } from '../../src/coreLab/contract';
import { dawn } from '../../src/coreLab/dawn';
import { Groups } from '../../src/coreLab/groups';
import { pace } from '../../src/coreLab/pace';
import * as typeScale from '../../src/coreLab/typeScale';

const open = (at: Visit) => render(<CoreLab launch={{ edition: 'dawn', at, still: true }} />);
const press = (name: string | RegExp, role: 'button' | 'radio' | 'checkbox' | 'tab' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name, disabled: false }));

describe('CoreLab groups', () => {
  const win = 'I gave something new a try.';
  const direction: Direction = dawn;
  const own = direction.Groups;
  beforeEach(() => {
    jest.useFakeTimers();
    // Dawn has its own group screens, covered in dawn-groups.test.tsx. These cover the shared ones.
    direction.Groups = undefined;
  });
  afterEach(() => {
    direction.Groups = own;
    jest.useRealTimers();
  });
  const settle = () => act(async () => { jest.advanceTimersByTime(500); });

  test('a fresh guest can browse groups and decline to join, without inheriting sample membership', async () => {
    await open('quick');
    await press('See workout');
    await press('Go to Today');
    expect(screen.queryByText(/Morning Crew/)).toBeNull();
    await press(/Groups.*Find a group or start your own/);
    expect(screen.queryByRole('button', { name: /^Open .*Joined/ })).toBeNull();
    await press(/^Preview Morning Crew\./);
    expect(screen.getByText(/Joining never shares a workout/)).toBeTruthy();
    await press('Back');
    expect(screen.getByRole('button', { name: /^Preview Morning Crew\./ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Open .*Joined/ })).toBeNull();
  });

  async function previewWin() {
    jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 5, 10, 12).getTime());
    await open('recap');
    expect(screen.getByText('Full-body strength')).toBeTruthy();
    await press('Share a win with a group');
    await press('Choose Morning Crew. Post as Bluebird');
    await press(win, 'radio');
    await press('Preview post');
    expect(screen.getByText(/Only members of Morning Crew, including anyone who joins later, can see this win from Bluebird/)).toBeTruthy();
    expect(screen.getByText('Bluebird')).toBeTruthy();
    expect(screen.getByText(win)).toBeTruthy();
    expect(screen.queryByText(/Alex|Full-body strength|\d+ (sets|reps)/)).toBeNull();
  }

  test.each(['dawn', 'pace', 'grove'] as const)('%s keeps check-ins whole on the Groups row and speaks the plain words', async edition => {
    await render(<CoreLab launch={{ edition, at: 'today', still: true }} />);
    // A word joiner after the hyphen stops a wrap inside check-ins. The label stays plain text.
    const row = screen.getByRole('button', { name: /^Morning Crew\. 4 of 5 group check-ins$|^Groups\. Morning Crew +· +4 of 5 group check-ins$/ });
    const shown = screen.getByText(/4 of 5 group check-\u2060ins$/);
    expect(row.props.accessibilityLabel).not.toContain('\u2060');
    expect(shown.props.children).not.toMatch(/check-ins/);
  });

  test('Back keeps the draft, but canceling the preview returns to the recap without a post', async () => {
    await previewWin();
    await press('Back');
    expect(screen.getByRole('radio', { name: win, checked: true })).toBeTruthy();
    await press('Preview post');
    await press('Cancel');
    expect(screen.getByText('Full-body strength')).toBeTruthy();
    await press('Done');
    await press('Groups. Morning Crew · 4 of 5 group check-ins');
    await press('Open Morning Crew. Joined. 4 posts.');
    expect(screen.getByRole('tab', { name: 'Activity', selected: true })).toBeTruthy();
    expect(screen.queryByText(win)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Undo share' })).toBeNull();
  });

  test('a confirmed win appears once under the alias and can be removed without changing check-ins', async () => {
    await previewWin();
    await press('Share with Morning Crew');
    await settle();
    expect(screen.getByText('Win shared')).toBeTruthy();
    await press('Back to recap');
    await press('Done');
    await press('Groups. Morning Crew · Your win is in Activity');
    await press('Open Morning Crew. Joined. 5 posts.');
    expect(screen.getByText('Bluebird (you)')).toBeTruthy();
    expect(screen.getByText(win)).toBeTruthy();
    expect(screen.queryByText(/Alex|Full-body strength|\d+ (sets|reps)/)).toBeNull();
    await press('Together', 'tab');
    expect(screen.getByRole('progressbar', { name: 'Group check-ins', value: { now: 4, max: 5 } })).toBeTruthy();
    await press('Activity', 'tab');
    await press('Undo share');
    expect(screen.queryByText(win)).toBeNull();
    await press('Groups');
    expect(screen.getByRole('button', { name: 'Open Morning Crew. Joined. 4 posts.' })).toBeTruthy();
  });

  test('Grove reopens a win in Activity even after a newer check-in, and undo frees that audience', async () => {
    jest.spyOn(typeScale, 'useStudioFontScale').mockReturnValue(2);
    await render(<CoreLab launch={{ edition: 'grove', at: 'recap', still: true }} />);
    await press('Share a win');
    await press('Choose Morning Crew. Post as Bluebird');
    await press(win, 'radio');
    await press('Preview post');
    await press('Share with Morning Crew');
    await settle();
    await press('View in Activity');
    await press('Check in');
    await press('Post check-in');
    await press('Back to recap');
    await press('Share a win');
    expect(screen.getByText('Already shared')).toBeTruthy();
    expect(screen.getByText('Morning Crew')).toBeTruthy();
    expect(screen.getByText(win)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Choose Morning Crew/ })).toBeNull();
    expect(screen.queryByText(/Alex|Full-body strength|example-/)).toBeNull();
    await press('View in Activity');
    expect(screen.getByRole('tab', { name: 'Activity', selected: true })).toBeTruthy();
    expect(screen.getByText('Your shared win')).toBeTruthy();
    expect(screen.getByText(win)).toBeTruthy();
    await press('Undo share');
    expect(screen.queryByText(win)).toBeNull();
    await press('Together', 'tab');
    expect(screen.getByRole('progressbar', { name: 'Group check-ins', value: { now: 5, max: 5 } })).toBeTruthy();
    await press('Back to recap');
    await press('Share a win');
    expect(screen.queryByText('Already shared')).toBeNull();
    await press('Choose Morning Crew. Post as Bluebird');
    expect(screen.getByRole('button', { name: 'Preview post' })).toBeTruthy();
  });

  test('Pace accepts rapid confirmation once and keeps identical notes from different recaps separate', async () => {
    const onSummary = jest.fn();
    const groups = (shareId: string) => <Groups design={pace} reduced shareId={shareId} onSummary={onSummary} back={jest.fn()} />;
    const view = await render(groups('private-one'));
    await press('Choose Morning Crew. Post as Bluebird');
    await press('Preview post');
    const confirm = screen.getByRole('button', { name: 'Share with Morning Crew' }).props.onClick as () => void;
    await act(async () => { confirm(); confirm(); });
    // The next tap would land on the new Activity link in the same spot.
    await press('View in Activity');
    await press('Undo share');
    expect(screen.getByText('Win shared')).toBeTruthy();
    expect(onSummary).toHaveBeenCalledTimes(1);
    expect(onSummary).toHaveBeenCalledWith('Morning Crew', 'Your win is in Activity');
    await view.rerender(groups('private-two'));
    await press('Choose Morning Crew. Post as Bluebird');
    await press('Preview post');
    await press('Share with Morning Crew');
    await settle();
    await press('Undo share');
    // The next post reuses the removed post's local number.
    await view.rerender(groups('private-three'));
    await press('Choose Morning Crew. Post as Bluebird');
    await press(win, 'radio');
    await press('Preview post');
    await press('Share with Morning Crew');
    await settle();
    await view.rerender(groups('private-one'));
    expect(screen.getByText('I made time for myself today.')).toBeTruthy();
    expect(screen.queryByText(win)).toBeNull();
    await press('View in Activity');
    expect(screen.getByText('I made time for myself today.')).toBeTruthy();
    expect(screen.getByText(win)).toBeTruthy();
    expect(screen.queryByText(/private-one|private-two|private-three/)).toBeNull();
    await view.rerender(groups('private-two'));
    expect(screen.queryByText('Already shared')).toBeNull();
    expect(screen.getByRole('button', { name: /^Choose Morning Crew/ })).toBeTruthy();
  });

  test('Dawn confirms the same note separately for another group and forgets only the group left', async () => {
    await previewWin();
    await press('Share with Morning Crew');
    await settle();
    await press('Back to recap');
    await press('Share a win with a group');
    await press('Find another group');
    await press(/^Preview Steady Steps\./);
    await press('Firefly', 'radio');
    await press('Join group');
    await press(win, 'radio');
    await press('Preview post');
    expect(screen.getByText(/Only members of Steady Steps.*from Firefly/)).toBeTruthy();
    await press('Change group');
    expect(screen.getByRole('button', { name: 'View in Activity' })).toBeTruthy();
    await press('Choose Steady Steps. Post as Firefly');
    expect(screen.getByRole('radio', { name: win, checked: true })).toBeTruthy();
    await press('Preview post');
    await press('Share with Steady Steps');
    await settle();
    await press('Back to recap');
    await press('Share a win with a group');
    expect(screen.getAllByText(win)).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'View in Activity · Morning Crew' })).toBeTruthy();
    await press('View in Activity · Steady Steps');
    expect(screen.getByText('Firefly (you)')).toBeTruthy();
    await press('Manage');
    await press('Leave group');
    await press('Leave group');
    await press('Share a win with a group');
    expect(screen.queryByText(/Steady Steps|Firefly/)).toBeNull();
    await press('View in Activity');
    expect(screen.getByText('Bluebird (you)')).toBeTruthy();
    expect(screen.getByText(win)).toBeTruthy();
  });

  test('joining from a recap carries the group into the draft and Activity returns to the same private recap', async () => {
    await open('partial');
    await press('Share a win with a group');
    await press('Find another group');
    await press(/^Preview Steady Steps\./);
    await press('Firefly', 'radio');
    await press('Join group');
    expect(screen.getByText('You joined Steady Steps. Nothing posted.')).toBeTruthy();
    expect(screen.getByText('For Steady Steps, as Firefly.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Share with/ })).toBeNull();
    await press(win, 'radio');
    await press('Preview post');
    expect(screen.getByText(/Only members of Steady Steps, including anyone who joins later, can see this win from Firefly/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'View in Activity' })).toBeNull();
    await press('Share with Steady Steps');
    await settle();
    await press('View in Activity');
    expect(screen.getByRole('tab', { name: 'Activity', selected: true })).toBeTruthy();
    expect(screen.getByText('Steady Steps')).toBeTruthy();
    expect(screen.getByText('Firefly (you)')).toBeTruthy();
    expect(screen.getByText(win)).toBeTruthy();
    await press('Undo share');
    expect(screen.queryByText(win)).toBeNull();
    await press('Back to recap');
    expect(screen.getByRole('button', { name: 'Resume workout' })).toBeTruthy();
    await press('Done');
    await press('Groups. Steady Steps · 2 of 5 group check-ins');
    await press('Open Steady Steps. Joined. 2 posts.');
    expect(screen.queryByText(win)).toBeNull();
  });

  test('only the active reply composer can post, and only check-ins advance the shared goal', async () => {
    await open('groups');
    await press(/^Open Morning Crew\./);
    await press('Reply to Acorn');
    await press('Reply to Otter');
    expect(screen.getByRole('button', { name: 'Reply to Acorn', expanded: false })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel reply to Otter', expanded: true })).toBeTruthy();
    expect(screen.getByText(/Only members of Morning Crew, including anyone who joins later, can see this reply from Bluebird/)).toBeTruthy();
    await press('Post reply. Cheering you on!');
    expect(screen.getByText('Cheering you on!')).toBeTruthy();
    await press('Together', 'tab');
    const progress = (now: number) => screen.getByRole('progressbar', { name: 'Group check-ins', value: { now, max: 5 } });
    expect(progress(4)).toBeTruthy();
    await press('Check in');
    await press('One small step at a time today.', 'radio');
    expect(screen.getByText(/Only members of Morning Crew, including anyone who joins later, can see this check-in from Bluebird/)).toBeTruthy();
    await press('Post check-in');
    expect(progress(5)).toBeTruthy();
    expect(screen.getByText('Your hello helped the group reach five!')).toBeTruthy();
    await press('Activity', 'tab');
    expect(screen.getByText('Your hello made five! The group reached its goal.')).toBeTruthy();
    expect(screen.getByText('One small step at a time today.')).toBeTruthy();
    await press('Undo check-in');
    await press('Undo reply to Otter');
    await press('Together', 'tab');
    expect(progress(4)).toBeTruthy();
    expect(screen.queryByText('Your hello helped the group reach five!')).toBeNull();
  });

  test('group controls wire web keys to the checked and selected items, including stacked tabs at 200%', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    jest.spyOn(typeScale, 'useStudioFontScale').mockReturnValue(2);
    await open('groups');
    await press(/^Preview Steady Steps\./);
    expect(screen.getByLabelText('Your alias in this group').props.accessibilityRole).toBe('radiogroup');

    async function keyDown(role: 'radio' | 'checkbox' | 'tab', index: number, key: string) {
      const controls = screen.getAllByRole(role);
      const group = { querySelectorAll: (): unknown[] => nodes };
      const nodes = controls.map(control => ({
        getAttribute: (name: string) => name === 'role' ? role : null,
        closest: () => group,
        focus: jest.fn(),
        click: () => (control.props.onClick as () => void)(),
      }));
      const target = nodes[index];
      const preventDefault = jest.fn();
      await fireEvent(controls[index], 'keyDown', { key, target, currentTarget: target, preventDefault, stopPropagation: jest.fn() });
      expect(preventDefault).toHaveBeenCalled();
      return nodes;
    }

    expect(screen.getByRole('radio', { name: 'Bluebird', checked: true }).props.tabIndex).toBe(0);
    expect(screen.getByRole('radio', { name: 'Firefly', checked: false }).props.tabIndex).toBe(-1);
    const aliases = await keyDown('radio', 0, 'ArrowRight');
    expect(aliases[1].focus).toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'Firefly', checked: true }).props.tabIndex).toBe(0);
    await keyDown('checkbox', 0, ' ');
    expect(screen.getByRole('checkbox', { name: 'List my alias in Members', checked: true })).toBeTruthy();
    await press('Join group');
    const tabs = screen.getByLabelText('Group sections');
    expect(tabs.props.accessibilityRole).toBe('tablist');
    expect(tabs.props['aria-orientation']).toBe('vertical');
    expect(StyleSheet.flatten(tabs.props.style as ViewStyle).flexDirection).toBe('column');
    const sections = await keyDown('tab', 0, 'ArrowUp');
    expect(sections[2].focus).toHaveBeenCalled();
    expect(screen.getByRole('tab', { name: 'Members', selected: true }).props.tabIndex).toBe(0);
    expect(screen.getByText('Firefly (you)')).toBeTruthy();
    await press('Manage');
    await keyDown('checkbox', 1, ' ');
    expect(screen.getByRole('checkbox', { name: 'Mute group', checked: true })).toBeTruthy();
    await press('Save changes');
    expect(screen.getByText(/Joined as Firefly · Muted/)).toBeTruthy();
  });

  test('joining keeps the alias off the roster until saved, and leaving needs confirmation', async () => {
    await open('groups');
    await press(/^Preview Steady Steps\./);
    await press('Firefly', 'radio');
    expect(screen.getByRole('checkbox', { name: 'List my alias in Members', checked: false })).toBeTruthy();
    await press('Join group');
    expect(screen.getByText(/^Joined as Firefly/)).toBeTruthy();
    await press('Members', 'tab');
    expect(screen.getByText('Otter')).toBeTruthy();
    expect(screen.queryByText('Firefly (you)')).toBeNull();
    await press('Edit my listing');
    await press('List my alias in Members', 'checkbox');
    await press('Save changes');
    expect(screen.getByText('Firefly (you)')).toBeTruthy();
    await press('Invite a sample member');
    await press('Add Bumblebee');
    expect(screen.getByText('Bumblebee')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Invite a sample member' })).toBeNull();

    await press('Manage');
    await press('Leave group');
    expect(screen.getByText('Leave Steady Steps?')).toBeTruthy();
    await press('Stay in group');
    await press('Back');
    expect(screen.getByText('Firefly (you)')).toBeTruthy();
    await press('Manage');
    await press('Leave group');
    await press('Leave group');
    expect(screen.queryByRole('button', { name: /^Open Steady Steps\./ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Preview Steady Steps\./ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Open Morning Crew\./ })).toBeTruthy();
  });
});

describe('CoreLab private body preview', () => {
  async function expectConsentRequired() {
    const blocked = () => screen.getByRole('button', { name: 'Continue', disabled: true });
    await fireEvent.press(blocked());
    expect(blocked()).toBeTruthy();
  }

  test('the demo requires both choices and retakes recover from cropped or conflicting samples', async () => {
    await open('body');
    await press('Try the photo demo');
    await expectConsentRequired();
    await press('Use the sample views', 'checkbox');
    await expectConsentRequired();
    await press('Show sample lengths', 'checkbox');
    expect(screen.getByRole('button', { name: 'Continue', disabled: false })).toBeTruthy();
    await press('Use the sample views', 'checkbox');
    await expectConsentRequired();
    await press('Use the sample views', 'checkbox');
    await press('Continue');
    await press('Use sample front view');
    await press('Confirm all three dots');
    await press('Try a cropped sample');
    expect(screen.getByText('The feet are cut off')).toBeTruthy();
    expect(screen.getByText(/Your front view is still ready/)).toBeTruthy();
    expect(screen.queryByText('Sample ranges')).toBeNull();
    await press('Retake right side view');
    await press('Use sample right side');
    expect(screen.getByText('Check the right side')).toBeTruthy();
    await press('Confirm all three dots');
    expect(screen.getByLabelText('Upper arm, 30 to 36 centimeters')).toBeTruthy();
    await press('Edit elbow dot');
    await press('Place the dot a little lower', 'checkbox');
    await press('Update sample');
    expect(screen.getByLabelText('Upper arm, 33 to 39 centimeters')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Undo edit' })).toBeTruthy();
    await press('Try views that disagree');
    expect(screen.getByText(/no combined result/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Upper arm,/)).toBeNull();
    await press('Retake right side view');
    await press('Use sample right side');
    await press('Confirm all three dots');
    expect(screen.getByLabelText('Upper arm, 30 to 36 centimeters')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo edit' })).toBeNull();
  });

  test('manual entry requires consent, accepts a corrected sample and clears on exit', async () => {
    await open('profile');
    await press('Body proportions');
    await press('Enter measurements');
    await expectConsentRequired();
    await press('Use my entries for this session only', 'checkbox');
    await press('Continue');
    await press('Fill with sample numbers');
    const height = () => screen.getByLabelText('Standing height in centimeters');
    await fireEvent.changeText(height(), '168.25');
    await press('Compare lengths');
    expect(screen.getByText('Use at most one decimal place.')).toBeTruthy();
    expect(screen.queryByText('Height and reach')).toBeNull();
    await fireEvent.changeText(height(), '168.5');
    await press('Compare lengths');
    expect(screen.getByText('The two entries differ by 3.5 cm.')).toBeTruthy();
    expect(screen.getByLabelText('Arm span, 172 centimeters')).toBeTruthy();
    await press('Clear and finish');
    await press('Body proportions');
    await press('Enter measurements');
    await expectConsentRequired();
    await press('Use my entries for this session only', 'checkbox');
    await press('Continue');
    expect(height().props.value).toBe('');
    expect(screen.getByLabelText('Arm span in centimeters').props.value).toBe('');
  });
});

describe('CoreLab Coach', () => {
  test('opening Coach pauses the workout and locks edits while keeping help and the pending set available', async () => {
    await open('workout');
    const clock = jest.spyOn(performance, 'now').mockReturnValue(1000);
    try {
      await press('Confirm set');
      clock.mockReturnValue(1600);
      await press('Skip rest');
    } finally { clock.mockRestore(); }
    await press('Increase reps');
    await press('Coach');
    expect(screen.queryByRole('tab', { name: 'Plan' })).toBeNull();
    expect(screen.getByRole('button', { name: 'My time changed', disabled: true })).toBeTruthy();
    await press('Something felt hard');
    expect(screen.getByRole('button', { name: /^There were too many sets/, disabled: true })).toBeTruthy();
    await press('I have pain or feel unwell');
    expect(screen.getByText('Stop exercising now.')).toBeTruthy();
    expect(screen.getByText(/It’s still open/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Apply changes' })).toBeNull();
    await press('Close Coach');
    expect(screen.getByText('Workout paused')).toBeTruthy();
    await press('Resume workout');
    expect(screen.getByText('Set 2 of 3')).toBeTruthy();
    expect(screen.getByRole('button', { name: '9 reps' })).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Confirmed sets', value: { now: 1, max: 7 } })).toBeTruthy();
  });

  async function reviewShorterPlan() {
    await open('coach');
    await press('My time changed');
    expect(screen.getByRole('button', { name: 'Review changes', disabled: true })).toBeTruthy();
    await press('10 minutes. 3 sets', 'radio');
    await press('Review changes');
    expect(screen.getByText('20 min · Dumbbells · 7 sets')).toBeTruthy();
    expect(screen.getByText('10 min · Dumbbells · 3 sets')).toBeTruthy();
  }

  test('reporting symptoms from a proposed movement interrupts review and discards the proposal', async () => {
    await reviewShorterPlan();
    await press(/\bSquat\b/);
    expect(screen.getByRole('button', { name: 'Back to review' })).toBeTruthy();
    await press('I have pain or feel unwell');
    expect(screen.getByText('Stop exercising now.')).toBeTruthy();
    expect(screen.getByText(/Your plan hasn’t changed/)).toBeTruthy();
    await press('Back');
    expect(screen.getByText('20 min · Dumbbells')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Apply changes' })).toBeNull();
    await press('Plan', 'tab');
    expect(screen.getByText('3 movements · 7 sets')).toBeTruthy();
  });

  test('applying a shorter plan changes the set count and undo restores the original workout', async () => {
    await reviewShorterPlan();
    await press('Apply changes');
    expect(screen.getByText('Plan updated.')).toBeTruthy();
    expect(screen.getByText('10 min · Dumbbells · 3 sets')).toBeTruthy();
    await press('Undo changes');
    expect(screen.getByText('Change undone.')).toBeTruthy();
    expect(screen.getByText('20 min · Dumbbells · 7 sets')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo changes' })).toBeNull();
    await press('Done');
    await press('Start workout');
    expect(screen.getByText('Move 1 of 3')).toBeTruthy();
    expect(screen.getByText('0 of 7 sets')).toBeTruthy();
  });
});
