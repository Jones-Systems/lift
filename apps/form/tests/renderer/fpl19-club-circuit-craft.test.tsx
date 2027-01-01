// FPL-19 Club Circuit (B) craft: tab selection choreography (and its Reduce Motion swap), accessibility-size
// segment stacking, wrapping status labels and tabular numerals in numeric columns and steppers.
import 'react-native-gesture-handler/jestSetup';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, type TextStyle } from 'react-native';
import VariantApp from '../../src/variants/b';
import { Chart, NumericEntry, OutlineAction, Segment, SetRow, StatusLabel, WeekRow } from '../../src/variants/b/components';
import { HomeChrome, StatusChrome } from '../../src/variants/b/chrome';
import { ACTIVE_DATE, initialState, reducer, weeklySummary, type Action, type State } from '../../src/variants/b/model';
import { tokens } from '../../src/variants/b/generatedtokens';
import { EnvProvider, type Env } from '../../src/variants/b/theme';

type Recorded = { kind: 'spring' | 'timing'; to: unknown; config: unknown };
const mockAnimations: Recorded[] = [];
const mockDelays: number[] = [];

jest.mock('react-native-reanimated', () => {
  const base = jest.requireActual<Record<string, unknown>>('react-native-reanimated/mock');
  const record = (kind: 'spring' | 'timing') => (to: unknown, config?: unknown, done?: (finished?: boolean) => void) => {
    mockAnimations.push({ kind, to, config });
    done?.(true);
    return to;
  };
  const delay = (ms: number, animation: unknown) => { mockDelays.push(ms); return animation; };
  return { ...base, withSpring: record('spring'), withTiming: record('timing'), withDelay: delay };
});

const settle = () => act(async () => { await Promise.resolve(); });
const flat = (style: unknown): TextStyle => StyleSheet.flatten(style as Parameters<typeof StyleSheet.flatten>[0]) ?? {};
const ENV: Env = { stacked: false, webLarge: false, reduceMotion: false, highContrast: false };
const AX2: Env = { ...ENV, stacked: true, webLarge: true };
const { duration, opacity } = tokens.motion;
// Underline moves: motion.duration.state timings toward fully drawn (visible) or withdrawn (hidden).
const markMoves = () => mockAnimations.filter((a) => a.kind === 'timing' && (a.config as { duration?: number }).duration === duration.state
  && (a.to === opacity.visible || a.to === opacity.hidden));

beforeEach(() => { mockAnimations.length = 0; mockDelays.length = 0; });

describe('Club Circuit tab selection', () => {
  test('the outgoing underline draws in while the incoming one draws out over motion.duration.state', async () => {
    await render(<VariantApp initialScreen="today" />);
    await settle();
    mockAnimations.length = 0;
    await fireEvent.press(screen.getByTestId('b.tab.progress'));
    const moves = markMoves();
    expect(moves).toContainEqual(expect.objectContaining({ to: opacity.visible }));
    expect(moves).toContainEqual(expect.objectContaining({ to: opacity.hidden }));
    expect(screen.getByTestId('b.tab.progress').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByTestId('b.tab.today').props.accessibilityState).toEqual({ selected: false });
  });

  test('under Reduce Motion the underline swaps immediately', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await render(<VariantApp initialScreen="today" />);
    await settle();
    mockAnimations.length = 0;
    await fireEvent.press(screen.getByTestId('b.tab.coach'));
    expect(markMoves()).toHaveLength(0);
    expect(screen.getByTestId('b.screen.coach')).toBeTruthy();
  });
});

describe('Club Circuit at accessibility text sizes', () => {
  const segment = (env: Env) => (
    <EnvProvider value={env}>
      <Segment label="Measure" id="seg" selected="sets" items={[{ value: 'sets', label: 'Sets', id: 'seg.sets' }, { value: 'sessions', label: 'Sessions', id: 'seg.sessions' }]} />
    </EnvProvider>
  );

  test('the metric segment stacks into two full-width radio rows (CMP-09) and stays a row otherwise', async () => {
    const { rerender } = await render(segment(ENV));
    expect(flat(screen.getByTestId('seg').props.style).flexDirection).toBe('row');

    await rerender(segment(AX2));
    expect(flat(screen.getByTestId('seg').props.style).flexDirection).toBe('column');
    for (const id of ['seg.sets', 'seg.sessions']) expect(flat(screen.getByTestId(id).props.style).width).toBe('100%');
    expect(screen.getByTestId('seg.sets').props.accessibilityState).toEqual({ checked: true });
  });

  test('a long status label wraps inside its label instead of overflowing the row', async () => {
    await render(<EnvProvider value={AX2}><StatusLabel tone="recorded" icon="check" text="Partial workout, 2 sets recorded" id="label" /></EnvProvider>);
    const text = within(screen.getByTestId('label')).getByText('Partial workout, 2 sets recorded');
    expect(flat(text.props.style).flexShrink).toBe(1);
  });

  test('a suggested question longer than the line wraps inside its outline instead of running past the screen edge', async () => {
    await render(<EnvProvider value={AX2}><OutlineAction label="Why these exercises?" id="prompt" /></EnvProvider>);
    expect(flat(screen.getByTestId('prompt').props.style).maxWidth).toBe('100%');
    const text = within(screen.getByTestId('prompt')).getByText('Why these exercises?');
    expect(flat(text.props.style).flexShrink).toBe(1);
  });
});

describe('Club Circuit tabular numerals', () => {
  const tabular = (style: unknown) => flat(style).fontVariant;

  test('the numeric entry keeps one advance per digit so stepping does not shift the value', async () => {
    await render(
      <EnvProvider value={ENV}>
        <NumericEntry label="Weight" hint="Per hand" value="9" unit="kg" id="kg" decLabel="Decrease weight" incLabel="Increase weight"
          canDec canInc keyboard="decimal-pad" step={1} />
      </EnvProvider>,
    );
    expect(tabular(screen.getByTestId('kg').props.style)).toEqual(['tabular-nums']);
  });

  test('set ordinals and chart values align as tabular columns', async () => {
    const weeks = weeklySummary(initialState()).map((week, i) => ({ ...week, sets: [8, 11, 4, 0][i] }));
    await render(
      <EnvProvider value={ENV}>
        <SetRow ordinal={1} title="10 reps × 12 kg" status={{ tone: 'recorded', icon: 'check', text: 'Recorded' }} id="set" />
        <Chart weeks={weeks} metric="sets" selected={weeks[1].weekStart} max={tokens.dataVisual.setMax} unit="sets" id="chart" />
      </EnvProvider>,
    );
    // Both sit inside rows that speak as one item, so their visual text is hidden from assistive technology.
    const hidden = { includeHiddenElements: true } as const;
    expect(tabular(within(screen.getByTestId('set')).getByText('1', hidden).props.style)).toEqual(['tabular-nums']);
    expect(tabular(within(screen.getByTestId('chart')).getByText('11', hidden).props.style)).toEqual(['tabular-nums']);
    expect(tabular(within(screen.getByTestId('chart')).getByText('8', hidden).props.style)).toEqual(['tabular-nums']);
  });
});

describe('Club Circuit completion ticks', () => {
  const recorded = { tone: 'recorded', icon: 'check', text: 'Recorded' } as const;
  const currentStatus = { tone: 'current', text: 'Current' } as const;
  const row = (status: typeof recorded | typeof currentStatus, env: Env = ENV) => (
    <EnvProvider value={env}><SetRow ordinal={1} title="10 reps × 12 kg" status={status} id="set" /></EnvProvider>
  );
  // The drawn check is a stroke timing to fully drawn over motion.duration.state.
  const draws = () => mockAnimations.filter((a) => a.kind === 'timing' && a.to === opacity.visible && (a.config as { duration?: number }).duration === duration.state);

  test('a set that becomes recorded while on screen draws its check over motion.duration.state', async () => {
    const { rerender } = await render(row(currentStatus));
    expect(draws()).toHaveLength(0);
    await rerender(row(recorded));
    expect(draws()).toHaveLength(1);
    expect(mockDelays).toHaveLength(0);
    // The words are there on the same frame; the tick never replaces them.
    expect(within(screen.getByTestId('set')).getByText('Recorded', { includeHiddenElements: true })).toBeTruthy();
  });

  test('a set that was already recorded when the row appeared rests', async () => {
    await render(row(recorded));
    expect(draws()).toHaveLength(0);
  });

  test('under Reduce Motion the check simply appears', async () => {
    const reduced: Env = { ...ENV, reduceMotion: true };
    const { rerender } = await render(row(currentStatus, reduced));
    await rerender(row(recorded, reduced));
    expect(mockAnimations).toHaveLength(0);
  });
});

describe('Club Circuit week ledger filing', () => {
  const run = (state: State, ...actions: Action[]) => actions.reduce(reducer, state);
  const finishedWorkout = () => run(initialState('workout'), { type: 'start-workout' }, { type: 'confirm-set' }, { type: 'open-finish' }, { type: 'finish-keep' });
  const rowId = `b.today.week.${ACTIVE_DATE}`;
  const filing = (kind: 'travel' | 'fade') => mockAnimations.filter((a) => a.kind === 'timing' && (a.config as { duration?: number }).duration === duration.filing
    && a.to === (kind === 'travel' ? tokens.motion.travel.reduced : opacity.visible));

  test('Finish marks the session for the ledger; the first ledger visit keeps the mark and leaving it clears it', () => {
    const finished = finishedWorkout();
    expect(finished.finished).not.toBeNull();
    expect(finished.ledgerFiling).toBe(finished.finished?.id);
    const today = run(finished, { type: 'nav', to: 'today' });
    expect(today.ledgerFiling).toBe(finished.finished?.id);
    // Any action taken from the ledger page means the row has been seen: it never files twice.
    expect(run(today, { type: 'nav', to: 'coach' }).ledgerFiling).toBeNull();
    expect(run(today, { type: 'nav', to: 'coach' }, { type: 'nav', to: 'today' }).ledgerFiling).toBeNull();
    // A page that is not a ledger does not consume the mark.
    expect(run(finished, { type: 'nav', to: 'coach' }, { type: 'nav', to: 'plan' }).ledgerFiling).toBe(finished.finished?.id);
  });

  test('the finished session slides into its row on Today, then its check is drawn', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    await render(<VariantApp initialScreen="workout" />);
    await settle();
    await fireEvent.press(screen.getByTestId('b.workout.start-workout'));
    await fireEvent.press(screen.getByTestId('b.workout.confirm-set'));
    await fireEvent.press(screen.getByTestId('b.workout.finish'));
    await fireEvent.press(screen.getByTestId('b.workout.finish-keep'));
    mockAnimations.length = 0;
    mockDelays.length = 0;
    await fireEvent.press(screen.getByTestId('b.workout.back-today'));
    expect(screen.getByTestId(`${rowId}.filing`)).toBeTruthy();
    // Travel to rest and fade to visible, both over motion.duration.filing; the check waits for the row to land.
    expect(filing('travel')).toHaveLength(1);
    expect(filing('fade')).toHaveLength(1);
    expect(mockDelays).toEqual([duration.filing]);
    expect(within(screen.getByTestId(rowId)).getByText(/recorded/i, { includeHiddenElements: true })).toBeTruthy();

    // Returning to Today later shows the row at rest.
    await fireEvent.press(screen.getByTestId('b.tab.coach'));
    mockAnimations.length = 0;
    mockDelays.length = 0;
    await fireEvent.press(screen.getByTestId('b.tab.today'));
    expect(filing('travel')).toHaveLength(0);
    expect(filing('fade')).toHaveLength(0);
    expect(mockDelays).toHaveLength(0);
  });

  test('Reduce Motion files the row as a 120 ms crossfade with no travel and no drawn check', async () => {
    const info = { date: ACTIVE_DATE, day: 'Wed', longDay: 'Wednesday', dateLabel: '30', longDate: 'Wednesday, September 30', kind: 'recorded', sessionId: 'session-x',
      isToday: true, title: 'Full-body strength', fact: '1 set recorded', status: { tone: 'recorded', icon: 'check', text: 'Recorded' } } as const;
    await render(<EnvProvider value={{ ...ENV, reduceMotion: true }}><WeekRow info={info as never} id="row" filing /></EnvProvider>);
    expect(mockAnimations).toEqual([{ kind: 'timing', to: opacity.visible, config: expect.objectContaining({ duration: duration.reduced }) }]);
    expect(mockDelays).toHaveLength(0);
    expect(flat(screen.getByTestId('row.filing').props.style).transform).toEqual([{ translateY: tokens.motion.travel.reduced }]);
  });
});

describe('Club Circuit simulated device chrome', () => {
  test('native draws no status bar or home indicator: the device owns them', async () => {
    await render(<EnvProvider value={ENV}><StatusChrome /><HomeChrome /></EnvProvider>);
    expect(screen.queryByTestId('b.chrome.status', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('b.chrome.home', { includeHiddenElements: true })).toBeNull();
  });
});
