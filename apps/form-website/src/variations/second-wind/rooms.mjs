// Two places on the walk home: three weather instruments along one breeze, then the house itself,
// with an open window for each starting point. Everything is drawn here in its finished state.
import {sundial, shutter, linen, blind, steam, rest, ajar, examples} from '../../../public/second-wind-rooms.mjs';
import {phone} from '../../../public/second-wind-app.mjs';

const art = (name, box, inside) => `<svg class="${name}" viewBox="${box}" aria-hidden="true" focusable="false">${inside}</svg>`;
const leaf = (x, y, rx, ry, turn, fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${x} ${y})" fill="${fill}"/>`;
const sprig = (x, y, size, tone = 0) => {
  const greens = [['#5f7f73', '#7f9a8c', '#3f6256'], ['#7f9a8c', '#86a394', '#5f7f73']][tone];
  return `<g class="sw-sprig" transform="translate(${x} ${y}) scale(${size})"><g data-lean><path d="M0 0C-2-26 2-52 12-76M0-18C-10-30-20-38-30-42M2-34C12-44 22-50 34-52" stroke="#3f6256" stroke-width="3" stroke-linecap="round" fill="none"/>${[[13, -84, 8, 12, 16, 0], [-3, -62, 8, 12, -34, 1], [21, -66, 7, 11, 58, 2], [-36, -46, 7, 11, -62, 0], [-20, -28, 6, 10, -20, 2], [40, -55, 7, 11, 70, 1], [19, -36, 6, 10, 30, 0]].map(([a, b, c, d, e, f]) => leaf(a, b, c, d, e, greens[f])).join('')}</g></g>`;
};
const dumbbell = (x, y, size) => `<g transform="translate(${x} ${y}) scale(${size})"><rect x="-66" y="-7" width="132" height="14" rx="7" fill="#3f1c36"/><rect x="-92" y="-37" width="36" height="74" rx="13" fill="#5b2a4e"/><rect x="56" y="-37" width="36" height="74" rx="13" fill="#5b2a4e"/><rect x="-114" y="-25" width="24" height="50" rx="10" fill="#7a4069"/><rect x="90" y="-25" width="24" height="50" rx="10" fill="#7a4069"/></g>`;
const shoe = (x, y, size, upper, stripe, sole = '#fffdf8') => `<g transform="translate(${x} ${y}) scale(${size})"><path d="M5-10C1-26 4-38 9-46 17-40 29-39 37-46 45-36 56-27 72-24 90-21 98-16 98-8Z" fill="${upper}"/><path d="M9-46C17-40 29-39 37-46L42-39C30-31 15-32 6-37Z" fill="${stripe}"/><path d="M46-35l-8 9M55-29l-8 9M64-25l-7 8" stroke="${sole}" stroke-width="3.6" stroke-linecap="round"/><path d="M18-10C22-20 30-23 40-20L33-10Z" fill="${stripe}"/><path d="M5-12H97C104-12 104 0 96 0H9C0 0 0-12 5-12Z" fill="${sole}"/><path d="M5-3H100" stroke="#dcc7a5" stroke-width="2.4" stroke-linecap="round"/></g>`;

// 1. Weather instruments -------------------------------------------------------------------------
const light = sundial(rest.part);
const spot = (turn, reach) => { const a = turn * Math.PI / 180; return [Math.round((250 + 150 * reach * Math.cos(a)) * 10) / 10, Math.round((262 + 43 * reach * Math.sin(a)) * 10) / 10]; };
const hours = Array.from({length: 24}, (_, index) => { const [a, b] = spot(index * 15, 1), [c, d] = spot(index * 15, index % 3 ? .93 : .84); return `M${a} ${b}L${c} ${d}`; }).join('');
const dial = art('sw-dial', '0 0 500 470', `<path d="M36 262A214 196 0 0 1 464 262" fill="none" stroke="#e0a33b" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 13" opacity=".9"/>
<g data-sun transform="translate(${light.sun.join(' ')})"><circle r="66" fill="#f3c768" opacity=".26"/><circle r="50" fill="#efb954" opacity=".42"/><circle r="35" fill="#e0a33b"/></g>
<g data-ground transform="${light.ground}"><ellipse cx="250" cy="446" rx="150" ry="15" fill="#3f1c36" opacity=".13"/></g>
<path d="M196 290H304C300 330 286 352 286 388 286 408 300 416 306 426H194C200 416 214 408 214 388 214 352 200 330 196 290Z" fill="#ecd9b8"/><path d="M196 290H304L301 312C270 324 230 324 199 312Z" fill="#c9ab7d" opacity=".7"/><path d="M182 424H318C326 424 330 430 330 437V446H170V437C170 430 174 424 182 424Z" fill="#dfc597"/>
<g data-left opacity="${light.left}"><path d="M196 290H236C232 330 236 352 236 388 236 408 232 416 230 446H170V437C170 430 174 424 182 424H194C200 416 214 408 214 388 214 352 200 330 196 290Z" fill="#b68d55" opacity=".34"/></g><g data-right opacity="${light.right}"><path d="M304 290H264C268 330 264 352 264 388 264 408 268 416 270 446H330V437C330 430 326 424 318 424H306C300 416 286 408 286 388 286 352 300 330 304 290Z" fill="#b68d55" opacity=".34"/></g>
<path d="M74 262V276C74 308 153 332 250 332S426 308 426 276V262Z" fill="#3f6256"/><ellipse cx="250" cy="262" rx="176" ry="55" fill="#5f7f73"/><ellipse cx="250" cy="262" rx="160" ry="47" fill="#fff6e0"/><path d="${hours}" stroke="#7a4069" stroke-width="3.4" stroke-linecap="round"/>
<path data-shadow d="${light.shadow}" fill="#3a1731" opacity=".3"/><path d="M226 268L282 252V160C262 190 240 226 226 268Z" fill="#5b2a4e"/><path d="M282 252V160L290 166V256Z" fill="#7a4069"/>
${sprig(352, 448, .95)}${sprig(150, 450, .72, 1)}`);

const patch = art('sw-patch', '0 0 500 400', '<path d="M42 62C96 6 214 26 306 20S474 40 484 128 458 292 386 342 214 388 128 356 12 262 14 182 14 92 42 62Z" fill="#f5e7cb"/>');
const pegs = [[96, 'machine'], [250, 'dumbbell'], [404, 'just you']];
const rail = art('sw-rail', '0 0 500 400', `<g transform="rotate(-2 250 110)"><rect x="24" y="70" width="456" height="86" rx="22" fill="#b57f3f" opacity=".55"/><rect x="22" y="60" width="456" height="86" rx="22" fill="#dcae74"/><path d="M44 78C150 70 260 84 456 74M40 134C160 126 300 140 460 130" stroke="#c08c4c" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".7"/><path d="M300 104c30-8 60-8 88 0" stroke="#c08c4c" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".5"/>
${pegs.map(([x, name]) => `<text x="${x}" y="100" text-anchor="middle" class="sw-peg-name">${name}</text>`).join('')}</g>
${pegs.map(([x], index) => `<g transform="translate(${x} ${135 - index * 5})"><ellipse cx="5" cy="7" rx="14" ry="12" fill="#7a4e22" opacity=".4"/></g>`).join('')}
<g transform="translate(96 137)"><g data-swing="machine"><g transform="scale(.88)"><path d="M0 0V44" stroke="#3f1c36" stroke-width="6"/><rect x="-10" y="38" width="20" height="34" rx="10" fill="none" stroke="#3f1c36" stroke-width="6"/><path d="M-3 68L-48 144M3 68L48 144" stroke="#3f6256" stroke-width="11" stroke-linecap="round"/><path d="M-3 68L-48 144" stroke="#5f7f73" stroke-width="11" stroke-linecap="round"/><rect x="-60" y="134" width="120" height="26" rx="13" fill="#e0a33b"/><path d="M-30 136v22M-15 136v22M0 136v22M15 136v22M30 136v22" stroke="#c4862a" stroke-width="3"/><rect x="-66" y="131" width="16" height="32" rx="7" fill="#3f1c36"/><rect x="50" y="131" width="16" height="32" rx="7" fill="#3f1c36"/></g></g></g>
<g transform="translate(250 131)"><g data-swing="dumbbell"><path d="M0 0L-32 162M0 0L32 162" stroke="#b57f3f" stroke-width="6" stroke-linecap="round"/>${dumbbell(0, 172, .84)}<path d="M-32 160v24M32 160v24" stroke="#8a560c" stroke-width="14" stroke-linecap="round"/><path d="M-32 160v22M32 160v22" stroke="#dcae74" stroke-width="11" stroke-linecap="round"/></g></g>
${pegs.map(([x], index) => `<g transform="translate(${x} ${135 - index * 5})"><circle r="12" fill="#a5682c"/><circle cx="-2" cy="-3" r="8.5" fill="#f0d3a2"/></g>`).join('')}`);

const vane = art('sw-vane', '-190 -178 380 352', `<path d="M0-4V900" stroke="#3f1c36" stroke-width="9"/>
<path d="M-128 66C-90 58-40 66 0 66S90 58 128 66" stroke="#3f1c36" stroke-width="6" stroke-linecap="round" fill="none"/><circle cy="66" r="11" fill="#e0a33b"/><path d="M-30 66C-30 92-12 104 0 106 12 104 30 92 30 66" stroke="#3f1c36" stroke-width="4" fill="none"/>
<g transform="translate(-118 64)"><g class="sw-signpost" data-sign="calm"><g data-swing="calm"><path d="M-22 0V18M22 0V18" stroke="#3f1c36" stroke-width="3"/><path d="M-44 16C-20 11 20 13 44 16 50 28 49 44 44 56 18 60-20 59-45 55-50 42-50 28-44 16Z" fill="#2f5547"/><text y="44" text-anchor="middle" class="sw-sign">calm</text></g></g></g>
<g transform="translate(116 64)"><g class="sw-signpost is-now" data-sign="strength"><g data-swing="strength"><path d="M-30 0V18M30 0V18" stroke="#3f1c36" stroke-width="3"/><path d="M-60 16C-24 12 22 12 60 15 66 28 65 44 60 56 24 60-24 60-60 55-66 42-66 28-60 16Z" fill="#7a4069"/><text y="44" text-anchor="middle" class="sw-sign">strength</text></g></g></g>
<g data-turn><path d="M-124 0H124" stroke="#3f1c36" stroke-width="8" stroke-linecap="round"/><path d="M112-20C126-12 140-6 156 0 140 6 126 12 112 20 118 8 118-8 112-20Z" fill="#e0a33b"/><path d="M-158-20C-142-22-124-18-114-14L-102 0-114 14C-124 18-142 22-158 20L-144 0Z" fill="#5f7f73"/>
<path d="M-8-24V-2M14-24V-2" stroke="#c4862a" stroke-width="5" stroke-linecap="round"/>
<path d="M-34-66C-36-112-58-150-98-156-80-140-76-118-82-92-86-70-54-52-34-66Z" fill="#7a4069"/><path d="M-42-58C-58-106-92-134-132-122-108-112-94-94-92-68-88-44-58-40-42-58Z" fill="#e0a33b"/><path d="M-44-50C-66-88-104-100-138-78-116-76-100-62-90-42-76-24-54-30-44-50Z" fill="#5f7f73"/>
<path d="M52-140C70-140 78-128 78-114 78-96 70-86 68-70 64-34 34-16 4-16-32-16-54-38-62-66-46-72-34-78-24-84-6-72 6-72 18-88 28-104 26-140 52-140Z" fill="#5b2a4e"/><path d="M-26-64C-10-78 20-74 34-58 20-34-14-30-26-64Z" fill="#7a4069"/><path d="M-12-58C2-62 14-60 24-54M-6-47C4-50 12-49 19-45" stroke="#a8789a" stroke-width="3" stroke-linecap="round" fill="none"/>
<path d="M40-136C32-152 44-160 52-150 52-166 68-166 69-150 80-158 88-146 78-130 68-140 52-144 40-136Z" fill="#e0a33b"/><path d="M76-120L98-111 77-103Z" fill="#c4862a"/><path d="M70-101C80-100 82-84 74-80 66-84 65-96 70-101Z" fill="#e0a33b"/><circle cx="62" cy="-118" r="4.4" fill="#fffaf0"/></g><circle r="8" fill="#3f1c36"/>`);

const moves = '<svg class="sw-tell" viewBox="0 0 40 24" aria-hidden="true" focusable="false"><path d="M2 15C10 7 17 8 23 13S35 18 34 10 24 4 25 11" fill="none" stroke="#e0a33b" stroke-width="3.4" stroke-linecap="round"/></svg>';
const holds = '<svg class="sw-tell" viewBox="0 0 40 24" aria-hidden="true" focusable="false"><path d="M20 21V11" stroke="#2f5547" stroke-width="3" stroke-linecap="round"/><path d="M20 13C10 13 6 8 6 2 15 1 20 5 20 13ZM20 11C20 4 25 0 33 1 34 8 29 12 20 11Z" fill="#5f7f73"/><path d="M6 22H34" stroke="#2f5547" stroke-width="3" stroke-linecap="round"/></svg>';
const shapes = [
  ['time', 'Time', 'How long you have today.', 'The number of sets, and whether the finisher is today or another day.', 'The movement patterns you train.', dial],
  ['gear', 'Equipment', 'What is within reach.', 'Which version of each movement you do: machine, dumbbell or bodyweight.', 'The order of the session, and what it is for.', patch + rail],
  ['day', 'The day itself', 'How you are arriving.', 'Whether today is a strength day or a calmer mobility day.', 'The shape of your week. Strength moves, it does not disappear.', vane]
];
const air = (name, box, paths) => `<svg class="sw-draught ${name}" viewBox="${box}"${name.includes('near') ? ' preserveAspectRatio="none"' : ''} aria-hidden="true" focusable="false" data-air>${paths.map(d => `<path pathLength="1" d="${d}"/>`).join('')}</svg>`;
// On a narrow page each instrument has its own stretch of the breeze.
const near = {
  time: ['M-160 206C-60 170 56 190 130 172S290 96 380 88 480 66 560 56', 'M-160 222C-40 186 70 204 160 184S340 126 560 106'],
  gear: ['M-160 200C-30 140 70 186 150 212S290 236 330 180 296 122 280 168 380 210 560 112', 'M-160 226C-10 190 100 222 190 240S360 232 560 156'],
  day: ['M-160 200C-60 170 40 210 120 180S250 60 330 70 350 130 300 118 330 20 560 30', 'M-160 236C-40 214 70 240 160 214S300 130 560 90']
};
const instrument = ([id, name, hint, changes, stays, picture]) => `<article class="sw-gauge sw-gauge-${id}">
          ${air(`sw-draught-near sw-draught-${id}`, '0 0 390 300', near[id])}
          <div class="sw-gauge-art" data-gauge="${id}">${picture}</div>
          <div class="sw-gauge-copy"><div class="sw-gauge-name"><h3>${name}</h3><p>${hint}</p></div>
            <dl><div class="sw-shifts"><dt>${moves}Changes</dt><dd>${changes}</dd></div><div class="sw-holds"><dt>${holds}Stays</dt><dd>${stays}</dd></div></dl></div>
        </article>`;

// 2. The house -----------------------------------------------------------------------------------
const board = (side, wide, tall) => { const now = shutter({side, wide, tall, open: rest.shutters}); return `<g data-shutter="${side}"><path d="${now.board}" fill="#527568" stroke="#3f6256" stroke-width="3" stroke-linejoin="round"/><path d="${now.panel}" fill="#6b8b7e"/><path d="${now.slats}" fill="#3f6256"/><path d="${now.board}" fill="#1f3a30" opacity="${now.shade}"/></g>`; };
const jacket = `<g transform="translate(92 176)"><path d="M0-14V4" stroke="#8a560c" stroke-width="5" stroke-linecap="round"/><g data-swing="jacket"><path d="M-14 5C-46 14-60 60-60 132L-36 137-26 62ZM14 5C46 14 60 60 60 132L36 137 26 62Z" fill="#5b2a4e"/><path d="M-60 116V132L-36 137-34 121ZM60 116V132L36 137 34 121Z" fill="#e0a33b"/><path d="M-16 3C-6 12 6 12 16 3L36 16C32 60 36 104 38 144 14 151-14 151-38 144-36 104-32 60-36 16Z" fill="#7a4069"/><path d="M-37 134C-14 141 14 141 37 134L38 144C14 151-14 151-38 144Z" fill="#5b2a4e"/><path d="M-16 3C-6 12 6 12 16 3L22 13C8 26-8 26-22 13Z" fill="#e0a33b"/><path d="M0 21V148" stroke="#f1e2eb" stroke-width="2.6"/><path d="M-27 90l15 5M27 90l-15 5" stroke="#5b2a4e" stroke-width="4" stroke-linecap="round"/></g></g>`;
const longBreak = art('sw-pane', '-110 -30 520 510', `<defs><linearGradient id="sw-hall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdf0d2"/><stop offset="1" stop-color="#f4cf8b"/></linearGradient><clipPath id="sw-arch-a"><path d="M0 430V150a150 150 0 0 1 300 0v280z"/></clipPath></defs>
<g clip-path="url(#sw-arch-a)"><rect width="300" height="430" fill="url(#sw-hall)"/><g data-morning opacity="1"><path d="M112 62L196 34V140L112 176ZM208 30L286 4V104L208 134ZM112 192L196 156V262L112 306ZM208 150L286 118V216L208 256Z" fill="#fffbe9" opacity=".72"/></g>
<path d="M0 352H300V430H0Z" fill="#e3bd8b"/><path d="M0 344H300V354H0Z" fill="#fffaf0"/><path d="M210 352V170C210 160 216 154 226 154H300V352Z" fill="#fffaf0"/><path d="M224 340V172H300M224 262H300" stroke="#ead2a6" stroke-width="4" fill="none"/><circle cx="224" cy="262" r="6" fill="#c4862a"/>
<path d="M30 162H156" stroke="#c98f57" stroke-width="11" stroke-linecap="round"/><circle cx="140" cy="164" r="6" fill="#8a560c"/>${jacket}
<ellipse cx="88" cy="392" rx="82" ry="8" fill="#7a4e22" opacity=".25"/>${shoe(22, 384, .8, '#86a394', '#3f6256')}${shoe(70, 396, .8, '#86a394', '#3f6256')}</g>
<path d="M0 430V150a150 150 0 0 1 300 0v280z" fill="none" stroke="#fffdf8" stroke-width="16"/>
${board('left', 300, 430)}${board('right', 300, 430)}
<path d="M-26 442H326" stroke="#c9d8cf" stroke-width="16" stroke-linecap="round"/><path d="M-28 433H328" stroke="#fffdf8" stroke-width="20" stroke-linecap="round"/>
<ellipse cx="222" cy="427" rx="76" ry="6" fill="#3f1c36" opacity=".2"/>${dumbbell(222, 399, .66)}`);

const cloth = linen(ajar.linen).map(({d, fill, opacity}) => `<path d="${d}" fill="${fill}" opacity="${opacity}"${opacity === 1 ? ` stroke="${fill}"` : ''}/>`).join('');
const newPath = art('sw-pane', '-38 -14 318 524', `<defs><linearGradient id="sw-hillday" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe0d6"/><stop offset=".6" stop-color="#fbeecb"/><stop offset="1" stop-color="#f6d596"/></linearGradient><clipPath id="sw-arch-b"><path d="M0 470V120a120 120 0 0 1 240 0v350z"/></clipPath></defs>
<g clip-path="url(#sw-arch-b)"><rect width="240" height="470" fill="url(#sw-hillday)"/><circle cx="84" cy="212" r="62" fill="#f3c768" opacity=".32"/><circle cx="84" cy="212" r="46" fill="#efb954" opacity=".45"/><circle cx="84" cy="212" r="32" fill="#e0a33b"/>
<path d="M0 268C34 238 76 232 116 250S196 262 240 226V470H0Z" fill="#b3c8ba"/><path d="M122 251C134 258 130 266 120 272 110 280 112 290 120 304H138C126 290 126 282 134 276 146 268 146 258 132 254Z" fill="#fdf0d2"/>
<path d="M0 318C46 276 100 270 146 292S212 300 240 280V470H0Z" fill="#86a394"/><path d="M111 281C122 290 134 298 124 308 112 320 92 324 90 350L120 352C118 330 136 322 144 310 152 298 142 291 129 285Z" fill="#fdf0d2"/>
<path d="M0 372C52 330 116 330 164 350S222 350 240 340V470H0Z" fill="#5f7f73"/><path d="M90 335.500C112 344 142 360 130 386 116 414 66 426 52 470H152C156 436 186 420 182 384 178 354 150 345 124 338.500Z" fill="#fdf0d2"/>
<g fill="#3f6256"><path d="M30 344c-11-19-7-40 4-52 11 12 15 33 4 52zM52 350c-8-14-5-28 3-36 8 8 11 22 3 36zM204 340c-9-16-6-33 3-42 9 9 13 26 4 42z"/></g></g></g>
<path d="M0 122H240M120 2V122M36 36L120 122 204 36" stroke="#fffdf8" stroke-width="8" fill="none"/><path d="M0 470V120a120 120 0 0 1 240 0v350" fill="none" stroke="#fffdf8" stroke-width="16"/>
<path d="M6 134H234" stroke="#7a4069" stroke-width="6" stroke-linecap="round"/><circle cx="4" cy="134" r="7" fill="#e0a33b"/><circle cx="236" cy="134" r="7" fill="#e0a33b"/><g data-linen>${cloth}</g>
<path d="M-24 484H266C276 484 280 490 280 498V508H-38V498C-38 490-34 484-24 484Z" fill="#e6d3b1"/><path d="M-16 468H256C264 468 268 474 268 480V488H-28V480C-28 474-24 468-16 468Z" fill="#fff6e4"/>
<ellipse cx="76" cy="477" rx="72" ry="6" fill="#3f1c36" opacity=".18"/>${shoe(4, 466, .82, '#e0a33b', '#7a4069')}${shoe(58, 477, .82, '#e0a33b', '#7a4069')}`);

const shade = blind(ajar.blind);
const calmChair = art('sw-pane', '-34 -24 268 330', `<defs><clipPath id="sw-arch-c"><path d="M0 256V100a100 100 0 0 1 200 0v156z"/></clipPath></defs>
<g clip-path="url(#sw-arch-c)"><rect width="200" height="256" fill="#f1dfe8"/><path d="M116 40L186 14V120L116 150Z" fill="#fff7ee" opacity=".7"/><path d="M0 216H200V256H0Z" fill="#dcb9a4"/>
<path d="M84 230V244M182 230V244" stroke="#7a4e22" stroke-width="7" stroke-linecap="round"/><path d="M86 226V146C86 112 104 100 132 100S180 112 180 146V226Z" fill="#c4862a"/><path d="M96 200V148C96 122 110 112 132 112S170 122 170 148V200Z" fill="#e0a33b"/><path d="M92 190H174V222H92Z" fill="#efc27a"/><path d="M76 176C76 164 100 164 100 178V232H76ZM166 178C166 164 190 164 190 176V232H166Z" fill="#c4862a"/><path d="M104 112C118 104 146 104 158 110L150 168C140 164 126 164 112 170Z" fill="#fffdf8"/><path d="M107 126C122 120 142 120 156 124M109 146C124 140 140 140 153 144" stroke="#7a4069" stroke-width="4" fill="none"/>
<g data-blind><path d="${shade.cloth}" fill="#fff6e4"/><path d="${shade.trim}" stroke="#e0a33b" stroke-width="4"/></g></g>
<path d="M0 256V100a100 100 0 0 1 200 0v156z" fill="none" stroke="#fffdf8" stroke-width="14"/><g data-pull transform="${shade.pull}"><path d="M0 0V22" stroke="#8a560c" stroke-width="2.4"/><circle cy="27" r="6" fill="none" stroke="#c4862a" stroke-width="4"/></g>
<path d="M-18 268H218" stroke="#c9d8cf" stroke-width="13" stroke-linecap="round"/><path d="M-20 260H220" stroke="#fffdf8" stroke-width="17" stroke-linecap="round"/>
<path data-steam d="${steam()}" stroke="#fffdf8" stroke-width="4" stroke-linecap="round" fill="none"/><ellipse cx="50" cy="254" rx="38" ry="5" fill="#3f1c36" opacity=".18"/><path d="M36 248H60V253H36Z" fill="#5b2a4e"/><path d="M26 210H70C70 234 64 250 48 250S26 234 26 210Z" fill="#7a4069"/><path d="M69 218C84 214 84 238 66 238" stroke="#7a4069" stroke-width="5" fill="none"/><path d="M26 210H70L69 218H27Z" fill="#a8789a"/>
<ellipse cx="136" cy="254" rx="40" ry="5" fill="#3f1c36" opacity=".18"/><path d="M104 252L112 198 158 192 154 252Z" fill="#fffdf8"/><path d="M154 252L158 192 172 246Z" fill="#dcc7a5"/><path d="M119 212L148 208M118 224L149 221M117 236L138 234" stroke="#7a4069" stroke-width="3.4" stroke-linecap="round"/><path d="M106 252L114 198" stroke="#e6d3b1" stroke-width="2"/>`);

const starts = [
  ['long', 'everyday-strength', 'After a long break', 'It has been months, or years. See how a plan could stay easy to follow when all you have is a short session.', longBreak],
  ['path', 'movement-after-weight-loss', 'After weight loss', 'When a lot has changed, an old plan can feel out of date. Explore a new routine and better questions. No weight or clinical results are promised.', newPath],
  ['chair', 'returning-to-movement', 'After illness or injury', 'Your clinician’s guidance comes first. Form does not replace care or judge readiness. It is being built to keep clearance notes and their context clear.', calmChair]
];
const underline = '<svg class="sw-chosen-line" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M3 8C44 3 120 2 197 7"/></svg>';
const opening = ([kind, id, name, text, picture], index) => `<article class="sw-opening sw-opening-${kind}${index ? '' : ' is-chosen'}" data-opening="${kind}">
          <h3><button type="button" data-start="${kind}" aria-pressed="${!index}" aria-describedby="sw-about-${kind}"><span class="sw-opening-art">${picture}</span><span class="sw-opening-name" id="sw-name-${kind}">${name}${underline}</span></button></h3>
          <div class="sw-opening-copy"><p id="sw-about-${kind}">${text}</p><a href="/variations/second-wind/use-cases/${id}/" id="sw-more-${kind}" aria-labelledby="sw-more-${kind} sw-name-${kind}">Read more about this</a></div>
        </article>`;
// The air that goes in at a window comes out by the phone. Only the chosen one is drawn.
const carry = `<svg class="sw-carry" viewBox="0 0 1200 760" aria-hidden="true" focusable="false">${[['long', 'M-900 330C-600 230-60 290 190 344S420 300 540 330 660 396 740 372 800 286 850 318 838 408 792 382 830 330 1010 372'], ['path', 'M-900 380C-500 480 160 420 420 390S600 330 690 372 780 300 846 316 852 404 800 388 840 330 1010 372'], ['chair', 'M-900 180C-400 260 300 250 520 214S640 310 720 300 800 240 850 272 838 362 792 336 830 284 1010 330']].map(([kind, d]) => `<path data-carry="${kind}" pathLength="1" d="${d}"${kind === 'long' ? ' class="is-chosen"' : ''}/>`).join('')}</svg>`;

// A shallow gable. The two slopes meet under the weather vane.
const tile = (x, y, fill) => `<path d="M${x} ${y}h48v22c0 13-10 22-24 22s-24-9-24-22z" fill="${fill}"/>`;
const tones = ['#e6b566', '#dda552', '#ecc27d', '#d99c49', '#e8ba70', '#e2ad5c'];
const roof = `<div class="sw-roof-line"><svg class="sw-roof" viewBox="-1800 -40 3600 320" aria-hidden="true" focusable="false"><defs><pattern id="sw-tiles" width="288" height="72" patternUnits="userSpaceOnUse">${tones.map((fill, index) => tile(index * 48, 26, fill)).join('')}<path d="M0 0H288V30H0Z" fill="#7a4e22" opacity=".18"/>${[-1, 0, 1, 2, 3, 4, 5].map(index => tile(index * 48 + 24, -4, tones[(index + 10) % 6])).join('')}</pattern></defs>
<path d="M-1800 172L0 10 1800 172V280H-1800Z" fill="#dde9e2"/><path d="M-1800 226L0 64 1800 226V244L0 88-1800 244Z" fill="#2f5547" opacity=".13"/>
<g transform="rotate(-5.15)"><rect x="-1800" width="1804" height="71" fill="url(#sw-tiles)"/><path d="M-1800 2H2" stroke="#b57f3f" stroke-width="13" stroke-linecap="round"/></g><g transform="rotate(5.15)"><rect x="-4" width="1804" height="71" fill="url(#sw-tiles)"/><path d="M-2 2H1800" stroke="#b57f3f" stroke-width="13" stroke-linecap="round"/></g>
<path d="M-24 14C-22-10-12-22 0-22S22-10 24 14Z" fill="#b57f3f"/><circle cy="-22" r="9" fill="#e0a33b"/></svg></div>`;

export const rooms = () => `<section class="sw-shapes" aria-labelledby="sw-shapes-title" data-sw-rooms>
      <div class="sw-shapes-field v-container">
        ${air('sw-draught-wide', '0 0 1200 600', ['M-420 300C-220 250-70 280 60 300S250 352 356 344 520 356 620 398 780 440 830 330 846 142 912 104 1020 74 1036 122 962 166 954 116 1070 24 1190 50 1480 104 1700 30', 'M-420 340C-240 312-60 322 90 344S320 384 440 386 640 452 770 420 880 206 1000 166 1300 158 1700 104'])}
        <header class="sw-section-head"><p class="sw-kicker">Nothing hidden</p><h2 id="sw-shapes-title">Three things shape a session. You can see all of them.</h2><p>Tell Form how today looks. Something changes, and something always stays.</p></header>
        ${shapes.map(instrument).join('')}
        <p class="sw-fine sw-shapes-note"><span>This describes the intended experience.</span> <span>Personalized recommendations are not available in this preview.</span></p>
      </div>
    </section>

    <section class="sw-returns" aria-labelledby="sw-returns-title">${roof}
      ${art('sw-wallfoot', '0 0 1440 200', `${sprig(40, 200, 1.6)}${sprig(92, 206, 1.1, 1)}${sprig(-10, 206, 1.2, 1)}${sprig(436, 208, 1.05)}${sprig(476, 210, .78, 1)}${sprig(1392, 204, 1.7)}${sprig(1440, 208, 1.3, 1)}${sprig(1346, 210, .95, 1)}`)}
      <div class="sw-wall v-container">
        <header class="sw-section-head"><p class="sw-kicker">Starting points</p><h2 id="sw-returns-title">Pick the one that sounds like you.</h2><p>Open a window, and the example on the phone changes with it.</p></header>
        ${carry}
        ${starts.map(opening).join('')}
        <div class="sw-starting-app" data-starting-app><p class="sw-fine" role="status" data-starting-says>${examples.long.says}</p>${phone(examples.long.html(), {label: 'The Form app, showing the example for the chosen window'})}</div>
      </div>
    </section>`;
