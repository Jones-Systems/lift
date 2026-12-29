import type { SkinId } from './tokens';
/** The ten ideas, one line each. No two can be described by the same sentence. */
export const VERSIONS: readonly { title: string; skin: SkinId; idea: string }[] = [
  { title: '1. Standard: follow one thing you want to do', skin: 'standard', idea: 'Pick an ordinary act, such as going down stairs, and answer one question about it a day; the act tells the story, not a pain score.' },
  { title: '2. Standard: one body that remembers', skin: 'standard', idea: 'Touch the place on a 3D person, then drag through the weeks to see every mark grow, fade and settle together.' },
  { title: '3. Standard: a sentence you keep true', skin: 'standard', idea: 'What Form knows is one short paragraph in your own words; change a word when it stops being true, and the changed words are the history.' },
  { title: '4. Standard: asks once, the morning after', skin: 'standard', idea: 'You never open a log: Form asks the morning after training, shows every question it plans to ask, and lets ordinary soreness go by itself.' },
  { title: '5. Refined: starts with the appointment', skin: 'refined', idea: 'The page for the physio is the feature: it fills itself from your notes, you fill the gaps, hand over the phone, then keep what they said.' },
  { title: '6. Refined: the quiet days', skin: 'refined', idea: 'Counts how long it has been quiet and only takes a note when it isn’t; weeks are pages, and a settled spot is a closed chapter.' },
  { title: '7. Refined: beside the last bad days', skin: 'refined', idea: 'On a bad day it opens the bad days before it, lined up day by day, so you see how long they lasted and when this one is going on too long.' },
  { title: '8. Clinical: lay one thing over another', skin: 'clinical', idea: 'Three weeks on one strip, with lunges, drives, short nights or stairs laid over it to see which days they share.' },
  { title: '9. Clinical: what the plan changed', skin: 'clinical', idea: 'The plan is the record: every movement eased or left out, why, since when, and a way to accept it, put it back or look again.' },
  { title: '10. Clinical: show the moment', skin: 'clinical', idea: 'Slide a 3D person through the lift and mark the exact point where you feel it; the marks move over the weeks, and the plan can stop short of them.' },
];
