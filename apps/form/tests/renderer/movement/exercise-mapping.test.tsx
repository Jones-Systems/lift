import { describe, expect, test } from '@jest/globals';
import { EXERCISE_KIND_OPTIONS, mapExerciseKind } from '../../../src/features/movement/exerciseMapping';
import { EXERCISE_KINDS } from '../../../src/pose';

describe('mapExerciseKind', () => {
  test.each([
    ['Back Squat', 'squat'], ['Barbell back squat', 'squat'], ['Front squat', 'squat'], ['High-bar squat', 'squat'],
    ['Low bar squat', 'squat'], ['Box Squat', 'squat'], ['Goblet squat', 'squat'], ['Safety bar squat', 'squat'], ['Squats', 'squat'],
    ['Hack Squat', 'hack_squat'], ['Hack squat machine', 'hack_squat'],
    ['Romanian Deadlift', 'rdl'], ['RDL', 'rdl'], ['Barbell RDL', 'rdl'], ['Stiff-leg deadlift', 'rdl'], ['Stiff legged deadlift', 'rdl'],
    ['Deadlift', 'deadlift'], ['Conventional deadlift', 'deadlift'], ['Sumo Deadlift', 'deadlift'], ['Trap-bar deadlift', 'deadlift'],
    ['Dead lift', 'deadlift'],
    ['Bench Press', 'bench_press'], ['Barbell bench press', 'bench_press'], ['Incline bench press', 'bench_press'],
    ['Paused bench', 'bench_press'], ['Close-grip bench press', 'bench_press'],
    ['Overhead Press', 'overhead_press'], ['OHP', 'overhead_press'], ['Military press', 'overhead_press'],
    ['Standing shoulder press', 'overhead_press'], ['Push press', 'overhead_press'], ['Strict press', 'overhead_press'],
  ])('%s → %s', (name, kind) => {
    expect(mapExerciseKind(name)).toBe(kind);
  });

  test.each([
    'Bulgarian split squat', 'Split squat', 'Pistol squat', 'Jump squat', 'Leg press', 'Dumbbell bench press', 'DB shoulder press',
    'Kettlebell deadlift', 'Push-up', 'Cable row', 'Dumbbell row', 'Plank', 'Smith machine squat', 'Single-leg RDL', 'Good morning',
    'Shoulder press machine', 'Chest press machine', 'Band overhead press', '', '   ',
  ])('%s is not a reviewed barbell lift', name => {
    expect(mapExerciseKind(name)).toBeNull();
  });

  test('a known exercise id wins over the display name', () => {
    expect(mapExerciseKind('Lower body day', 'back-squat')).toBe('squat');
    expect(mapExerciseKind('Main lift', 'ex_bench_press')).toBe('bench_press');
    expect(mapExerciseKind('Hinge', 'romanian_deadlift')).toBe('rdl');
    expect(mapExerciseKind('Row', 'row')).toBeNull();
  });

  test('is deterministic and tolerant of case, punctuation and missing input', () => {
    for (let i = 0; i < 3; i += 1) expect(mapExerciseKind('  BACK–SQUAT!! ')).toBe('squat');
    expect(mapExerciseKind(null)).toBeNull();
    expect(mapExerciseKind(undefined)).toBeNull();
  });

  test('the manual picker offers exactly the six reviewed lifts', () => {
    expect(EXERCISE_KIND_OPTIONS.map(o => o.value)).toEqual([...EXERCISE_KINDS]);
    expect(EXERCISE_KIND_OPTIONS.every(o => o.label.length > 0)).toBe(true);
  });
});
