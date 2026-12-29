import {initial} from '../../public/hf-model.mjs';
import {heroPage, phone, controls} from './page.mjs';

export const notes = [
  ['day', 'Today changes when your day does', 'A sore knee, a hotel room, fifteen minutes. Say so, and the list rearranges.'],
  ['set', 'One set, then a proper rest', 'One cue and one button. Then the light comes up as you recover.'],
  ['coach', 'A coach who answers with the plan', 'The change arrives with a reason, and Undo beside it.'],
  ['muscles', 'See which muscles work', 'Turn the person to any side. Tap a muscle to see only that one.'],
  ['progress', 'What adds up', 'Weight, minutes, workouts. Tap any week, even the ones that dipped.'],
  ['yours', 'Set up the way you like it', 'Plain words or full detail, larger text, your own order.'],
];
const note = ([id, title, line], i) => `<li class="op-note op-note-${i + 1}"><button type="button" data-note="${id}" aria-pressed="${i === 0}"><strong>${title}</strong><span>${line}</span><i aria-hidden="true"></i></button></li>`;

export const onePhone = () => heroPage('hero-one-phone', {
  title: 'A plan that moves with your day', description: 'form is a strength and movement app for adults. Watch its main features work inside one phone, then try them yourself.',
  body: `<section class="op-stage" aria-labelledby="op-title">
    <div class="op-light" aria-hidden="true"></div>
    <div class="op-intro"><h1 id="op-title">A plan that moves with your day.</h1><p>Strength for the years ahead, planned around the day you are actually having.</p></div>
    <ul class="op-notes" data-notes aria-label="What form does">${notes.map(note).join('')}</ul>
    <div class="op-phone" data-phone>${phone(initial())}${controls('Choose a note, or use the phone yourself.')}</div>
    <div class="hf-strip" data-strip hidden></div>
  </section>`,
  ending: `<div data-plain><h2>One plan, and it listens.</h2><p class="hf-lead">These pictures come from the app we are making. With scripts turned on, the phone on this page works.</p></div>
    <div class="op-end" data-live hidden><div><h2>The phone on this page works.</h2><p class="hf-lead">Change today’s plan, log a set, write to the coach. Undo is beside every change to the plan.</p><a class="hf-button" href="#op-title" data-try>Use the phone</a></div>
    <div><p class="op-say-first" id="op-say">Or start with something you might say:</p><ul class="op-says" aria-labelledby="op-say">${[['short', 'I only have 15 minutes'], ['back', 'My back is sore'], ['hotel', 'I’m in a hotel']].map(([id, text]) => `<li><button type="button" data-ask="${id}">${text}</button></li>`).join('')}</ul></div></div>`,
});
