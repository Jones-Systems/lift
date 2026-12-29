import {initial, run} from '../../public/hf-model.mjs';
import {heroPage, phone, controls, icon} from './page.mjs';

/** The four parts that leave the phone. Each has its own tone and its own arrangement; the phone beside it shows the same app. */
const scenes = [
  {id: 'person', h: 'h1', title: 'Try form at full size.', line: 'Drag to turn the person. Tap a muscle to see only that one at work.', plain: 'See a movement from any side, with the muscles that do the work.',
    state: () => initial({screen: 'moves', move: 'back-squat', clock: '6:48'}), part: 'The person', more: true},
  {id: 'rest', h: 'h2', title: 'Rest until the light is back.', line: 'It comes up as you recover. Take fifteen seconds more, or start when you are ready.',
    state: () => run(initial({clock: '6:55'}), [{act: 'start'}, {act: 'log'}]), part: 'The rest timer', say: 'Shown faster than real time.'},
  {id: 'coach', h: 'h2', title: 'Say what is sore. See what changes.', line: 'Your coach answers with the changed plan, the reason for it, and Undo.',
    state: () => run(initial({screen: 'coach', clock: '6:41'}), [{act: 'ask', v: 'knee'}, {act: 'answer', v: 'knee'}]), part: 'The coach’s answer', more: true},
  {id: 'chart', h: 'h2', title: 'Twelve weeks, dips included.', line: 'Choose any week in this example. A travel week counts too.', plain: 'Every week counts in this example, a travel week too.',
    state: () => initial({screen: 'progress', clock: '8:15'}), part: 'The chart'},
];
const scene = ({id, h, title, line, plain, state, part, more, say = ''}) => `<section class="os-scene os-${id}" id="${id}" data-scene="${id}" data-where="in" aria-labelledby="os-${id}-title">
    <div class="os-light" aria-hidden="true"></div>
    <div class="os-stage" data-stage>
      <div class="os-words"><${h} id="os-${id}-title">${title}</${h}><p>${plain ? `<span data-plain>${plain}</span><span data-live hidden>${line}</span>` : line}</p></div>
      <div class="os-bar"><button type="button" class="os-lift" data-lift hidden><span class="os-when-out">${icon('back')}Put it back</span><span class="os-when-in">${icon('back')}Lift it out</span></button>${controls(say || ' ')}</div>
      <div class="os-slot" role="group" aria-label="${part}, at full size"><div class="os-part" data-part></div></div>
      ${more ? '<div class="os-more" data-more></div>' : ''}
      <div class="os-phone" data-phone>${phone(state())}</div>
    </div>
    <div class="hf-strip" data-strip hidden></div>
  </section>`;

export const outOfTheScreen = () => heroPage('hero-out-of-the-screen', {
  title: 'Try form at full size', tone: '#dfeae7', description: 'form is a strength and movement app for adults. Its most useful parts leave the phone here, so you can try them at full size.',
  body: scenes.map(scene).join(''),
  ending: `<h2>It all fits back in your pocket.</h2><p class="hf-lead">The plan, the workout, the coach and the weeks are one app. Change something in one place and the rest follows.</p><p class="os-end-plain" data-plain>These pictures come from the app we are making. With scripts turned on, its parts leave the phone and work on this page.</p><a class="hf-button" href="#main" data-again data-live hidden>Try it again from the top</a>`,
});
