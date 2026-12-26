import {kit} from '../../variation-kit.mjs';

export const line = () => `<section class="sw-adapt" id="adapt" aria-labelledby="sw-adapt-title" ${kit.scope()}>
      <div class="v-container">
        <header class="sw-section-head"><p class="sw-kicker">Try it</p><h2 id="sw-adapt-title">When the day gets shorter, the plan shows its working.</h2><p>Today’s example session is 35 minutes. Tell it you have 20, and see exactly what was kept, what was trimmed and why. If you change your mind, undo it.</p></header>
        <div class="sw-controls">
          <div class="sw-controls-main">${kit.shortcut()}<p class="sw-said"><span class="sw-said-bubble">“I only have 20 minutes today.”</span></p>${kit.undo({label: 'Undo the last change'})}</div>
          <div class="sw-controls-fine">${kit.minutes({legend: 'Time today'})}${kit.equipment({legend: 'Equipment'})}</div>
        </div>
        ${kit.status('Today’s example is 35 minutes with dumbbells. Nothing you change is saved.')}
        <div class="sw-bench">
          <article class="sw-session" aria-label="Example session">
            ${kit.heading({level: 3})}
            ${kit.timeline()}
            ${kit.blocks()}
            <p class="sw-fine">An illustration with fictional targets. Not exercise instruction or a personal plan.</p>
          </article>
          <div class="sw-ledger-wrap">${kit.ledger({level: 3})}<div class="sw-ledger-foot">${kit.reset({label: 'Back to 35 minutes'})}</div></div>
        </div>
      </div>
    </section>`;
