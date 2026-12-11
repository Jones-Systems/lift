// FPL-19 Club Circuit (B) craft: tab selection choreography (and its Reduce Motion swap), accessibility-size
// segment stacking, wrapping status labels and tabular numerals in numeric columns and steppers.
import 'react-native-gesture-handler/jestSetup';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, type TextStyle } from 'react-native';
import VariantApp from '../../src/variants/b';
import { Chart, NumericEntry, Segment, SetRow, StatusLabel } from '../../src/variants/b/components';
import { initialState, weeklySummary } from '../../src/variants/b/model';
import { tokens } from '../../src/variants/b/generatedtokens';
import { EnvProvider, type Env } from '../../src/variants/b/theme';

type Recorded = { kind: 'spring' | 'timing'; to: unknown; config: unknown };
const mockAnimations: Recorded[] = [];

jest.mock('react-native-reanimated', () => {
  const base = jest.requireActual<Record<string, unknown>>('react-native-reanimated/mock');
  const record = (kind: 'spring' | 'timing') => (to: unknown, config?: unknown, done?: (finished?: boolean) => void) => {
    mockAnimations.push({ kind, to, config });
    done?.(true);
    return to;
  };
  return { ...base, withSpring: record('spring'), withTiming: record('timing') };
});

const settle = () => act(async () => { await Promise.resolve(); });
const flat = (style: unknown): TextStyle => StyleSheet.flatten(style as Parameters<typeof StyleSheet.flatten>[0]) ?? {};
const ENV: Env = { stacked: false, webLarge: false, reduceMotion: false, highContrast: false };
const AX2: Env = { ...ENV, stacked: true, webLarge: true };
const { duration, opacity } = tokens.motion;
// Underline moves: motion.duration.state timings toward fully drawn (visible) or withdrawn (hidden).
const markMoves = () => mockAnimations.filter((a) => a.kind === 'timing' && (a.config as { duration?: number }).duration === duration.state
  && (a.to === opacity.visible || a.to === opacity.hidden));

beforeEach(() => { mockAnimations.length = 0; });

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
