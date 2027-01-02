// The app's one small number control, for what the checks count: reps, single seconds, or inches. Minus and plus, tap to type, hold for a wheel.
import { Amount as Shared } from '../daylight/shared/training/Amount';

type Props = { value: number; min?: number; max: number; step?: number; /** "reps" */ unit: string; /** What it is, for a screen reader. */ label: string; onChange: (value: number) => void; testID?: string };
export const Amount = ({ value, min = 0, max, step = 1, unit, label, onChange, testID = 'amount' }: Props) => <Shared what="reps" value={value} unit={unit} testID={testID} own={{ step, min, max, name: label }} onChange={onChange} />;
