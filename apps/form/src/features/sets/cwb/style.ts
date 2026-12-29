// The stylesheet every version shares: three skins (standard, refined, clinical) over one set of parts. This set is a
// website, so it is plain CSS. Sizes are in rem, so larger text in the browser makes everything larger.
export const BASE_CSS = `
.cwb{position:absolute;inset:0;overflow:auto;background:var(--bg);color:var(--ink);font-family:var(--t4);font-size:var(--size);line-height:1.5;-webkit-font-smoothing:antialiased;scroll-behavior:smooth}
.cwb *,.cwb *::before,.cwb *::after{box-sizing:border-box}
.cwb h1,.cwb h2,.cwb h3,.cwb p,.cwb ul,.cwb ol,.cwb dl,.cwb dd,.cwb figure{margin:0;padding:0;font-weight:400}
.cwb ul,.cwb ol{list-style:none}
.cwb b,.cwb strong{font-family:var(--t6);font-weight:400}
.cwb.std{--bg:#fcfbf7;--ink:#193d38;--soft:#4a655f;--go:#0b6957;--on:#fff;--quiet:#e4ecee;--tint:#f1f4f0;--mid:#a5c1bb;--line:#c9d6d5;--title:Bricolage700;--num:Bricolage700;--t4:AtkinsonNext400;--t6:AtkinsonNext600;--t7:AtkinsonNext700;--size:1.0625rem;--r:1.25rem}
.cwb.ref{--bg:#faf7f0;--ink:#20393a;--soft:#52645f;--go:#1f4b52;--on:#fffdf8;--quiet:#ece8dc;--tint:#f4f0e6;--mid:#b9bfae;--line:#d8d3c4;--title:Newsreader;--num:Newsreader;--t4:AtkinsonNext400;--t6:AtkinsonNext600;--t7:AtkinsonNext700;--size:1.1875rem;--r:.75rem}
.cwb.cli{--bg:#f7fafb;--ink:#1d3846;--soft:#4b6473;--go:#1f6394;--on:#fff;--quiet:#e3ecf1;--tint:#eef3f6;--mid:#a4bccb;--line:#c8d5dd;--title:SchibstedGrotesk_600SemiBold;--num:SchibstedGrotesk_600SemiBold;--t4:AtkinsonNext400;--t6:AtkinsonNext600;--t7:AtkinsonNext700;--size:1.0625rem;--r:1rem}
.cwb .title{font-family:var(--title);font-size:2rem;line-height:1.12;letter-spacing:-.015em;text-wrap:balance}
.cwb.wide .title{font-size:2.75rem}
.cwb.ref .title{letter-spacing:-.01em;font-variation-settings:"wght" 460}
.cwb.ref.wide .title{font-size:3rem}
.cwb.cli .title{font-size:1.625rem;letter-spacing:-.02em}
.cwb.cli.wide .title{font-size:2.125rem}
.cwb .h{font-family:var(--t6);font-size:1.1875rem;line-height:1.3}
.cwb.ref .h{font-family:var(--title);font-variation-settings:"wght" 520;font-size:1.4375rem}
.cwb.cli .h{font-family:var(--title);font-size:1.0625rem}
.cwb .big{font-family:var(--num);font-size:2rem;line-height:1.05;letter-spacing:-.02em}
.cwb.ref .big{font-size:2.25rem;font-variation-settings:"wght" 440}
.cwb.cli .big{font-size:2.125rem}
.cwb .soft{color:var(--soft)}
.cwb .small{font-size:1rem;line-height:1.4}
.cwb .say{max-width:34em;text-wrap:pretty}
.cwb button,.cwb input,.cwb textarea,.cwb select{font:inherit;color:inherit}
.cwb button{border:0;background:none;cursor:pointer;padding:0;text-align:inherit;-webkit-tap-highlight-color:transparent}
.cwb button:disabled{cursor:default}
.cwb :focus-visible{outline:3px solid var(--go);outline-offset:3px;border-radius:.5rem}
.cwb .btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-height:2.875rem;padding:.4375rem 1.25rem;border-radius:1.5rem;font-family:var(--t6);line-height:1.25;background:var(--quiet);transition:background .16s,color .16s,transform .16s}
.cwb .btn:hover{background:color-mix(in srgb,var(--quiet),var(--ink) 9%)}
.cwb .btn.go{background:var(--go);color:var(--on)}
.cwb .btn.go:hover{background:color-mix(in srgb,var(--go),#000 16%)}
.cwb.std .btn.go{box-shadow:inset 0 -3px 0 #084d3f}
.cwb .btn.go:active{transform:translateY(1px)}
.cwb .btn.bare{background:none;padding-inline:.75rem;margin-inline:-.75rem;color:var(--go)}
.cwb .btn.bare:hover{background:var(--quiet)}
.cwb .btn.on{background:var(--ink);color:var(--bg)}
.cwb .btn.sm{min-height:2.75rem;padding:.375rem 1rem;font-size:1rem}
.cwb .btn:disabled{opacity:.45}
.cwb .iconb{display:inline-flex;align-items:center;justify-content:center;width:2.75rem;height:2.75rem;border-radius:50%;flex:none;transition:background .16s}
.cwb .iconb:hover{background:color-mix(in srgb,var(--quiet),var(--ink) 9%)}
.cwb .iconb:disabled{opacity:.3}
.cwb .iconb svg{width:1.25rem;height:1.25rem}
.cwb .row{display:flex;flex-wrap:wrap;align-items:center;gap:.625rem}
.cwb .stack{display:flex;flex-direction:column;gap:1rem}
.cwb .grow{flex:1 1 auto;min-width:0}
.cwb input.field,.cwb textarea.field{width:100%;min-height:3.25rem;padding:.75rem 1.25rem;border:1.5px solid color-mix(in srgb,var(--ink),transparent 45%);border-radius:1.75rem;background:color-mix(in srgb,var(--bg),#fff 60%);font-size:1.125rem}
.cwb input.field::placeholder,.cwb textarea.field::placeholder{color:var(--soft);opacity:1}
.cwb .undo{display:inline-flex;flex-wrap:wrap;align-items:center;gap:.25rem .75rem;min-height:3.25rem;width:fit-content;max-width:100%;padding:.25rem .5rem .25rem 1.125rem;border-radius:1.625rem;background:var(--ink);color:var(--bg);font-size:1rem;line-height:1.3;animation:cwb-in .24s ease-out}
.cwb .undo button{min-height:2.75rem;padding:0 .75rem;border-radius:1.25rem;font-family:var(--t7);text-decoration:underline;text-underline-offset:.2em}
.cwb .undo :focus-visible{outline-color:var(--bg);outline-offset:-3px}
@keyframes cwb-in{from{opacity:0;transform:translateY(.375rem)}to{opacity:1;transform:none}}
.cwb .arrive{animation:cwb-in .32s ease-out}
.cwb .vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}

.cwb .top{display:flex;align-items:center;gap:.25rem 1.5rem;padding:.75rem 1.25rem;flex-wrap:wrap}
.cwb.wide .top{padding:1rem 3rem;flex-wrap:nowrap}
.cwb .brand{font-family:var(--title);font-size:1.375rem;letter-spacing:-.02em;min-height:2.75rem;display:inline-flex;align-items:center}
.cwb .tabs{display:flex;flex-wrap:wrap;gap:.125rem;order:3;flex:1 0 100%;margin-inline:-.75rem}
.cwb.wide .tabs{order:0;flex:1 1 auto;margin:0}
.cwb .tab{min-height:2.75rem;padding:.25rem .875rem;border-radius:1.375rem;white-space:nowrap;color:var(--soft);font-family:var(--t6);display:inline-flex;align-items:center;font-size:1.0625rem}
.cwb .tab:hover{background:var(--quiet);color:var(--ink)}
.cwb .tab[aria-current]{color:var(--ink);background:var(--quiet)}
.cwb .me{margin-left:auto;position:relative;display:flex;align-items:center;gap:.75rem}
.cwb .samp{font-size:1rem;color:var(--soft);white-space:nowrap}
.cwb.slim .samp{order:4;flex:1 0 100%}
.cwb .go-now{position:relative}
.cwb .go-now .btn{min-height:2.75rem;font-size:1.0625rem}
.cwb .gopanel{position:absolute;right:0;top:3.25rem;z-index:40;width:24rem;max-width:calc(100vw - 2.5rem);padding:1.5rem;border-radius:1.5rem;background:var(--bg);box-shadow:0 1rem 3rem color-mix(in srgb,var(--ink),transparent 78%),0 0 0 1px color-mix(in srgb,var(--ink),transparent 90%);animation:cwb-in .2s ease-out;display:flex;flex-direction:column;gap:1rem}
.cwb.slim .gopanel{right:-3.75rem}
.cwb .gopanel .fix{display:flex;align-items:center;gap:.5rem;justify-content:space-between;background:var(--quiet);border-radius:1.25rem;padding:.5rem}
.cwb .face{width:2.75rem;height:2.75rem;border-radius:50%;background:var(--quiet);display:inline-flex;align-items:center;justify-content:center;font-family:var(--t6)}
.cwb .menu{position:absolute;right:0;top:3.25rem;z-index:30;min-width:16rem;padding:.5rem;border-radius:var(--r);background:var(--bg);box-shadow:0 1rem 3rem color-mix(in srgb,var(--ink),transparent 78%),0 0 0 1px color-mix(in srgb,var(--ink),transparent 90%);animation:cwb-in .18s ease-out}
.cwb .menu button{display:flex;width:100%;min-height:2.875rem;align-items:center;padding:.25rem .875rem;border-radius:.75rem}
.cwb .menu button:hover{background:var(--quiet)}

.cwb .plot{display:block;position:relative;outline-offset:6px}
.cwb .read{min-height:1.5rem;font-size:1rem;line-height:1.5;color:var(--soft)}
.cwb .read b{color:var(--ink)}
.cwb .bars{display:flex;align-items:flex-end;gap:2px;height:var(--tall,8rem)}
.cwb :is(.bars,.dots,.wide-bars) i{min-width:0}
.cwb .bars i{flex:1;height:100%;display:flex;align-items:flex-end;padding-inline:min(1%,.375rem)}
.cwb .bars i::before{content:"";display:block;width:100%;height:max(2px,var(--v));background:var(--mid);border-radius:4px 4px 0 0;transition:height .4s ease-out,background .12s}
.cwb .bars i.now::before{background:var(--go)}
.cwb .bars i.at::before{background:var(--ink)}
.cwb .bars i.out::before{opacity:.35}
.cwb .axis{display:flex;justify-content:space-between;font-size:1rem;line-height:1.4;color:var(--soft);padding-top:.375rem}
.cwb .dots{display:flex;align-items:flex-end;gap:2px;min-height:var(--tall,6rem)}
.cwb .dots i{flex:1;display:flex;flex-direction:column-reverse;align-items:center;justify-content:flex-start;gap:3px;align-self:stretch}
.cwb .dots u{display:block;width:min(.75rem,86%);aspect-ratio:1;border-radius:50%;background:var(--mid)}
.cwb .dots i.now u{background:var(--go)}
.cwb .dots i.at u{background:var(--ink)}
.cwb .dots u.none{background:none;box-shadow:inset 0 0 0 1.5px var(--mid)}
.cwb .rows{display:grid;grid-template-columns:auto 1fr;gap:.4375rem .875rem;align-items:center;font-size:1rem;line-height:1.3}
.cwb .rows .fill{display:flex;align-items:center;gap:.5rem}
.cwb .rows .fill::before{content:"";height:.875rem;width:calc((100% - 2.5rem)*var(--v));background:var(--mid);border-radius:0 4px 4px 0;transition:width .4s ease-out}
.cwb .rows .first .fill::before,.cwb .rows .fill.first::before{background:var(--go)}
.cwb .lines{position:relative;height:var(--tall,8rem);margin:1.5rem .5rem 1.375rem .5rem}
.cwb .lines svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.cwb .lines .pt.open{background:var(--bg)!important;border:2.5px solid var(--soft)}
.cwb .lines .pt{position:absolute;width:.625rem;height:.625rem;margin:-.3125rem;border-radius:50%;box-shadow:0 0 0 2px var(--bg)}
.cwb .lines .lab{position:absolute;font-size:1rem;line-height:1;font-family:var(--t6);white-space:nowrap;transform:translate(-.375rem,.625rem)}
.cwb .lines .lab.end{transform:translate(calc(-100% + .375rem),-1.625rem)}
.cwb .nums{display:flex;flex-wrap:wrap;gap:.125rem 1.25rem;font-size:1rem;padding-top:.5rem}
.cwb details.numbers summary{cursor:pointer;min-height:2.75rem;display:inline-flex;align-items:center;color:var(--go);font-family:var(--t6);font-size:1rem;list-style:none}
.cwb details.numbers summary::-webkit-details-marker{display:none}
.cwb .days{display:flex;gap:.5rem;overflow-x:auto;scrollbar-width:none;padding-bottom:.25rem}
.cwb .days>*{flex:1 0 5.25rem;display:flex;flex-direction:column;gap:.125rem;font-size:1rem;line-height:1.3;min-width:0}
.cwb .days .bar{height:.375rem;border-radius:3px;background:var(--quiet);margin-bottom:.5rem}
.cwb .days .train .bar{background:var(--go)}
.cwb .days .align .bar{background:var(--mid)}
.cwb.slim :is(.flow,.stacks,.cols,.two,.three,.versus,.pair,.duo,.desk,.lay,.arr,.twoup,.setup,.did){grid-template-columns:minmax(0,1fr)}
.cwb :is(.stack,.part,.show,.lens,.versus)>*{min-width:0;max-width:100%}
.cwb.slim .days{flex-direction:column;gap:.75rem;overflow:visible}
.cwb.slim .days>*{flex:none;display:grid;grid-template-columns:.375rem 4.25rem minmax(0,1fr) auto;gap:0 .75rem;align-items:center;font-size:1.0625rem}
.cwb.slim .days .bar{height:100%;min-height:1.75rem;margin:0}
.cwb .ends{justify-content:flex-end}
.cwb.slim .ends{justify-content:flex-start;padding-bottom:1.25rem!important}
.cwb .stacks{display:grid;gap:2.5rem}
.cwb.wide .stacks{grid-template-columns:var(--split,1fr 1fr);gap:0 var(--gap,3.5rem);align-items:start}
.cwb .stacks>div{display:flex;flex-direction:column;gap:2.25rem;min-width:0}
.cwb .empty{color:var(--soft);display:flex;flex-direction:column;gap:.25rem}
.cwb .other{max-width:70rem;margin:0 auto;padding:1.5rem 1.25rem 5rem;display:flex;flex-direction:column;gap:2rem}
.cwb.wide .other{padding:2.5rem 3rem 5rem}
.cwb .twoup{display:grid;gap:2.5rem}
.cwb.wide .twoup{grid-template-columns:1.2fr 1fr;gap:4.5rem}
.cwb .bubble{max-width:32em;padding:1rem 1.25rem;border-radius:var(--r);background:var(--quiet)}
.cwb .bubble.mine{align-self:flex-end;background:var(--ink);color:var(--bg)}
.cwb .out{min-height:100%;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:1.25rem;padding:2rem 1.25rem;max-width:34rem;margin:auto}
@media (prefers-reduced-motion:reduce){.cwb{scroll-behavior:auto}.cwb *,.cwb *::before,.cwb *::after{animation:none!important;transition:none!important}}
`;
