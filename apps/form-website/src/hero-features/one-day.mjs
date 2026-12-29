import {initial} from '../../public/hf-model.mjs';
import {heroPage, phone, controls} from './page.mjs';

/** One day, in the order it is lived: what changes in the morning and at noon is what is trained in the afternoon and counted in the evening. */
export const moments = [
  ['morning', '6:40', 'AM', 'You wake up in a hotel.', 'Say where you are and how long you have. The list changes and says why.'],
  ['coach', '12:30', 'PM', 'Between meetings, a sore shoulder.', 'Write it the way you would say it. The coach answers with the changed plan.'],
  ['set', '5:40', 'PM', 'Back in the room, the first set.', 'One person to follow, one cue, one button. The muscles at work are a tap away.'],
  ['rest', '5:42', 'PM', 'Rest, and the light comes up.', 'It rises as you recover. Take fifteen seconds more whenever you want them.'],
  ['evening', '8:15', 'PM', 'Today is already counted.', 'Nothing to fill in. Tap any week to compare, even the one that dipped.'],
];
const time24 = (t, half) => { const [h, m] = t.split(':').map(Number); return `${String(h % 12 + (half === 'PM' ? 12 : 0)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
const moment = ([id, t, half, title, line], i) => `<li class="od-moment od-${id}${i ? '' : ' is-now'}" id="${id}" data-moment="${id}"><div class="od-words"><p class="od-time"><time class="hf-sr" datetime="${time24(t, half)}">${t} ${half}</time><span class="od-clock" aria-hidden="true"><b data-clock="${t}">${t}</b> <i data-half="${half}">${half}</i></span></p><h2>${title}</h2><p class="od-line">${line}</p></div><div class="hf-strip" data-strip hidden></div></li>`;
const jump = ([id, t, half], i) => `<li><button type="button" data-jump="${id}"${i ? '' : ' aria-current="step"'}>${t}<span class="od-half"> ${half}</span></button></li>`;

export const oneDay = () => heroPage('hero-one-day', {
  title: 'One day with form', tone: '#dfe8ea', description: 'form is a strength and movement app for adults. Follow one phone through a single day, from the morning plan to the workout to the evening.',
  body: `<section class="od-day" data-day data-now="0" aria-labelledby="od-title">
    <div class="od-pin" data-pin>
      <div class="od-light" aria-hidden="true">${moments.map(([id], i) => `<i class="od-light-${id}${i ? '' : ' is-on'}"></i>`).join('')}<i class="od-rise"></i></div>
      <div class="od-intro"><h1 id="od-title">One day with form.</h1><p>An ordinary Tuesday, from the first look at the plan to the last.</p></div>
      <div class="od-phone" data-phone>${phone(initial())}</div>
      <ol class="od-moments">${moments.map(moment).join('')}</ol>
      <div class="od-bar" data-bar hidden><ol class="od-index" aria-label="Times of the day"><li class="od-here" aria-hidden="true"></li>${moments.map(jump).join('')}<li><button type="button" data-jump="later">Later</button></li></ol></div>
      ${controls()}
    </div>
  </section>
  <section class="od-later" id="later" aria-labelledby="od-later-title">
    <div class="od-later-words"><p class="od-soon">Coming later</p><h2 id="od-later-title">The same hour,<br>each on your own plan.</h2><p class="od-line">Train alongside people you know. Everyone starts together, and everyone keeps the movements that suit them.</p></div>
    <div class="od-together" data-together hidden aria-hidden="true"></div>
  </section>`,
  ending: `<h2>Now try it with your own day.</h2><p class="hf-lead">The phone on this page works. Make a plan in it, then scroll: the rest of the day follows what you chose.</p><a class="hf-button" href="#od-title" data-try>Use the phone</a><a class="od-again" href="#od-title" data-try tabindex="-1" aria-hidden="true" hidden></a>`,
});
