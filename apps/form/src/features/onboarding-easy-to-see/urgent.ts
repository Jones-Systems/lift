import type { Explain } from './parts';

/** When to stop and get help. Same list and wording as features/onboarding. */
export const URGENT: Explain = {
  title: 'Get help now',
  body: ['Stop exercising and call 911 or go to an emergency department if you have any one of these:'],
  points: [
    'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
    'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
    'New numbness around your groin or buttocks, or new bladder or bowel problems',
    'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
    'A limb that looks deformed, or is cold, pale or numb',
  ],
  after: 'This app can’t assess symptoms. If you’re unsure, contact a clinician.',
  close: 'Close',
};
