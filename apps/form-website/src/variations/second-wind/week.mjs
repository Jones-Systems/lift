const tour = [
  ['today', 'Today', 'A sample day, and one place to begin.'],
  ['plan', 'Plan', 'A fictional week you can reshape.'],
  ['workout', 'Workout', 'The movements, with sets to mark.'],
  ['coach', 'Coach', 'Written answers about the example.'],
  ['progress', 'Progress', 'The sets you marked, shown plainly.']
];

export const week = ({demo}) => `<section class="sw-coach" aria-labelledby="sw-coach-title"><div class="v-container">
      <div class="sw-pull"><p class="sw-kicker">A conversation, in writing</p><blockquote><p>“My week changed. Can my plan change too?”</p></blockquote><p class="sw-coach-answer">Yes. Say what changed, and you will see what stayed, what moved and the reason for each.</p><p class="sw-fine">An illustrative exchange. No live coach or AI is connected on this page.</p></div>
      <div class="sw-tour">
        <div class="sw-tour-copy"><h2 id="sw-coach-title">Look around the rest of Form.</h2><p>Five rooms of the app, as a working example. Choose one to open it.</p><ol class="sw-tour-list">${tour.map(([id, name, line], index) => `<li><button type="button" data-demo-jump="${id}"${index === 0 ? ' aria-current="true"' : ''}><span class="sw-tour-number">${index + 1}</span><strong>${name}</strong><span>${line}</span></button></li>`).join('')}</ol></div>
        <div class="sw-coach-demo" id="demo">${demo}</div>
      </div>
    </div></section>`;
