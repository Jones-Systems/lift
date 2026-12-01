import { describe, expect, test } from '@jest/globals';
import {
  bodyLimits, clamp, clampFeetInches, clampHeightCm, clampWeightKg, cmToFeetInches, cmToInches, decimalsOf, feetInchesToCm,
  feetInchesToInches, formatFeetInches, formatNumber, formatWeight, heightInchLimits, inchesToFeetInches, kgToLb, lbToKg, roundTo,
  snapToStep, spokenFeetInches, stepCount, weightLbLimits,
} from '../../src/features/shared/entry/units';

describe('height conversion', () => {
  test('170 cm is 5 ft 7 in and comes back as 170 cm', () => {
    expect(cmToFeetInches(170)).toEqual({ feet: 5, inches: 7 });
    expect(feetInchesToCm({ feet: 5, inches: 7 })).toBe(170);
    expect(feetInchesToCm(cmToFeetInches(170))).toBe(170);
  });

  test('inches carry into feet: 182 cm is 6 ft 0 in, never 5 ft 12 in', () => {
    expect(cmToFeetInches(182)).toEqual({ feet: 6, inches: 0 });
    expect(inchesToFeetInches(71.6)).toEqual({ feet: 6, inches: 0 });
    expect(inchesToFeetInches(11)).toEqual({ feet: 0, inches: 11 });
  });

  test('every whole centimetre is stable: one trip to feet and inches and back is a fixed point', () => {
    for (let cm = bodyLimits.heightCm.min; cm <= bodyLimits.heightCm.max; cm += 1) {
      const first = cmToFeetInches(cm);
      const back = feetInchesToCm(first);
      // The trip moves a value by at most half an inch (1.27 cm) and then never again.
      expect(Math.abs(back - cm)).toBeLessThanOrEqual(1.27);
      expect(cmToFeetInches(back)).toEqual(first);
      expect(feetInchesToCm(cmToFeetInches(back))).toBe(back);
    }
  });

  test('every whole inch in range survives a trip to centimetres and back exactly', () => {
    for (let inches = heightInchLimits.min; inches <= heightInchLimits.max; inches += 1) {
      const pair = inchesToFeetInches(inches);
      expect(feetInchesToInches(cmToFeetInches(feetInchesToCm(pair)))).toBe(inches);
    }
  });

  test('limits: 50 cm is 1 ft 8 in and 260 cm is 8 ft 6 in', () => {
    expect(heightInchLimits).toEqual({ min: 20, max: 102 });
    expect(cmToFeetInches(bodyLimits.heightCm.min)).toEqual({ feet: 1, inches: 8 });
    expect(cmToFeetInches(bodyLimits.heightCm.max)).toEqual({ feet: 8, inches: 6 });
    expect(cmToInches(bodyLimits.heightCm.min)).toBe(heightInchLimits.min);
  });

  test('clamps keep a height in range, and carry after clamping', () => {
    expect(clampHeightCm(10)).toBe(50);
    expect(clampHeightCm(400)).toBe(260);
    expect(clampHeightCm(170.4)).toBe(170);
    expect(clampFeetInches({ feet: 0, inches: 3 })).toEqual({ feet: 1, inches: 8 });
    expect(clampFeetInches({ feet: 9, inches: 0 })).toEqual({ feet: 8, inches: 6 });
    expect(clampFeetInches({ feet: 5, inches: 7 })).toEqual({ feet: 5, inches: 7 });
  });

  test('formats for the screen and for speech', () => {
    expect(formatFeetInches({ feet: 5, inches: 7 })).toBe('5′ 7″');
    expect(spokenFeetInches({ feet: 5, inches: 7 })).toBe('5 feet 7 inches');
    expect(spokenFeetInches({ feet: 1, inches: 1 })).toBe('1 foot 1 inch');
  });
});

describe('weight conversion', () => {
  test('70 kg is 154.3 lb and 154.3 lb is 70 kg', () => {
    expect(kgToLb(70)).toBe(154.3);
    expect(lbToKg(154.3)).toBe(70);
    expect(kgToLb(72.5)).toBe(159.8);
    expect(kgToLb(70, 0)).toBe(154);
  });

  test('every whole pound survives a trip to kilograms and back', () => {
    for (let lb = weightLbLimits.min; lb <= weightLbLimits.max; lb += 1) {
      const kg = lbToKg(lb);
      expect(kgToLb(kg, 0)).toBe(lb);
      expect(kg).toBeGreaterThanOrEqual(bodyLimits.weightKg.min);
      expect(kg).toBeLessThanOrEqual(bodyLimits.weightKg.max);
    }
  });

  test('every half-kilogram is a fixed point after one trip through pounds', () => {
    for (let kg = bodyLimits.weightKg.min; kg <= bodyLimits.weightKg.max; kg += 0.5) {
      const once = lbToKg(kgToLb(kg));
      expect(Math.abs(once - kg)).toBeLessThanOrEqual(0.1);
      expect(lbToKg(kgToLb(once))).toBe(once);
    }
  });

  test('pound limits are the whole pounds that stay inside the kilogram limits', () => {
    expect(weightLbLimits).toEqual({ min: 33, max: 1102 });
    expect(lbToKg(weightLbLimits.min - 1)).toBeLessThan(bodyLimits.weightKg.min);
    expect(lbToKg(weightLbLimits.max + 1)).toBeGreaterThan(bodyLimits.weightKg.max);
    expect(clampWeightKg(3)).toBe(15);
    expect(clampWeightKg(900)).toBe(500);
    expect(clampWeightKg(72.5)).toBe(72.5);
  });

  test('formats a weight in either unit', () => {
    expect(formatWeight(70, 'lb')).toBe('154.3 lb');
    expect(formatWeight(72.5, 'kg')).toBe('72.5 kg');
    expect(formatWeight(70, 'kg')).toBe('70.0 kg');
  });
});

describe('rounding and clamping', () => {
  test('roundTo rounds half away from zero and absorbs binary noise', () => {
    expect(roundTo(2.5)).toBe(3);
    expect(roundTo(-2.5)).toBe(-3);
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(0.1 + 0.2, 1)).toBe(0.3);
    expect(roundTo(Number.NaN)).toBeNaN();
  });

  test('clamp limits a value and turns a non-number into the minimum', () => {
    expect(clamp(5, 1, 3)).toBe(3);
    expect(clamp(-5, 1, 3)).toBe(1);
    expect(clamp(2, 1, 3)).toBe(2);
    expect(clamp(Number.NaN, 1, 3)).toBe(1);
  });

  test('decimalsOf reads how many places a step needs', () => {
    expect(decimalsOf(1)).toBe(0);
    expect(decimalsOf(5)).toBe(0);
    expect(decimalsOf(0.5)).toBe(1);
    expect(decimalsOf(2.5)).toBe(1);
    expect(decimalsOf(0.25)).toBe(2);
    expect(decimalsOf(0)).toBe(0);
  });

  test('snapToStep lands on the grid from the minimum, inside the range, with no floating-point drift', () => {
    expect(snapToStep(0.30000000000000004, 0, 1, 0.1)).toBe(0.3);
    expect(snapToStep(13.4, 13, 120)).toBe(13);
    expect(snapToStep(200, 13, 120)).toBe(120);
    expect(snapToStep(-4, 13, 120)).toBe(13);
    expect(snapToStep(7, 0, 100, 5)).toBe(5);
    expect(snapToStep(8, 0, 100, 5)).toBe(10);
    expect(snapToStep(99, 0, 100, 5)).toBe(100);
    expect(snapToStep(71.3, 15, 500, 0.5)).toBe(71.5);
  });

  test('stepCount counts both ends', () => {
    expect(stepCount(13, 120)).toBe(108);
    expect(stepCount(15, 500, 0.5)).toBe(971);
    expect(stepCount(0, 11)).toBe(12);
    expect(stepCount(5, 1)).toBe(1);
  });

  test('formatNumber writes exactly the decimals the step needs', () => {
    expect(formatNumber(12)).toBe('12');
    expect(formatNumber(12, 0.5)).toBe('12.0');
    expect(formatNumber(12.5, 0.5)).toBe('12.5');
    expect(formatNumber(12.25, 0.25)).toBe('12.25');
  });
});
