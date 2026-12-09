// Entry controls: a snapping wheel and a number field that replace ±1 steppers, plus the pure unit helpers.
export { NumberField, numberFieldTarget, type NumberFieldProps } from './NumberField';
export {
  WheelPicker, spokenValue, wheelRowHeight, wheelVisibleRows, type EntrySize, type WheelColumn, type WheelPickerProps,
} from './WheelPicker';
export {
  applyGesture, checkTyped, countOf, flingDistance, holdRepeat, indexOfValue, maxRowsPerGesture, parseTyped, planGestures,
  rangeMessage, settleIndex, valueAtIndex, wheelMotion, type WheelGesture,
} from './model';
export {
  bodyLimits, clamp, clampFeetInches, clampHeightCm, clampWeightKg, cmToFeetInches, cmToInches, decimalsOf, feetInchesToCm,
  feetInchesToInches, formatFeetInches, formatNumber, formatWeight, heightInchLimits, inchesToFeetInches, kgToLb, lbToKg,
  roundTo, snapToStep, spokenFeetInches, stepCount, weightLbLimits, CM_PER_IN, IN_PER_FT, KG_PER_LB,
  type FeetInches, type UnitSystem,
} from './units';
