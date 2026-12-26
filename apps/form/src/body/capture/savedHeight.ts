import { FormResources } from '../../api/resources';

export type HeightUnit = 'cm' | 'ft-in';
/** The height already in the person's profile. It only fills in the field; nothing is written back. */
export type SavedHeight = Readonly<{ heightCm: number | null; unit: HeightUnit }>;

/** Read for exactly this sign-in. Null when it cannot be read: height is optional, so that is not an error. */
export async function readSavedHeight(isCurrent: () => boolean): Promise<SavedHeight | null> {
  try {
    const { profile, preferences } = await new FormResources().boundTo(isCurrent).account();
    const { heightCm } = profile;
    return { heightCm: typeof heightCm === 'number' && heightCm >= 50 && heightCm <= 260 ? heightCm : null,
      unit: preferences.heightUnit === 'ft-in' ? 'ft-in' : 'cm' };
  } catch { return null; }
}
