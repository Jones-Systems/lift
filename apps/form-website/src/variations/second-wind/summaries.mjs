// One plain line per article for the lists. The articles themselves keep their reviewed wording.
const lines = {
  'a-clearance-note-is-not-a-training-program': 'What to ask your clinician before you train again, and what a clearance note does not tell you.',
  'a-movement-week-that-fits': 'A pen-and-paper way to plan your week around the time you really have.',
  'a-routine-map-without-a-weight-promise': 'Look at one everyday routine and find the part you can change. No scale needed.',
  'ask-about-access-before-a-visit': 'What to ask a gym or class before you go, so you know the place will work for you.',
  'before-your-first-strength-plan': 'New to strength? What to find out, and who to ask, before you follow a plan.',
  'keep-your-discharge-instructions-readable': 'Turn the papers from physical therapy into one page of notes and questions you can use.',
  'review-your-week-without-chasing-a-streak': 'A calm look back at the week: what got in the way, and one thing to change.'
};
export const summaryOf = article => lines[article.slug] ?? article.description;
/** The shared sample, in this design's words. */
export const plainSample = demo => demo.replace('Interactive example · synthetic data', 'A working example with made-up data');
