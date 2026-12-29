// The app's own look as plain CSS for this web-only set. Refined and clinical change type, spacing and corners a little.
export const CSS = `
.bbs,.bbs *{box-sizing:border-box;margin:0;-webkit-tap-highlight-color:transparent}
.bbs{--title:Bricolage700,sans-serif;--tw:700;--r:28px;--rb:30px;--g:22px;--s1:calc(17px*var(--fs));position:relative;display:flex;flex-direction:column;flex:1;width:100%;max-width:440px;height:100%;min-height:0;margin:0 auto;overflow:hidden;background:var(--paper);color:var(--ink);font:400 var(--s1)/1.42 AtkinsonNext400,sans-serif;text-align:left}
.bbs.refined{--title:Newsreader,serif;--tw:500;--g:26px;--r:22px;--rb:26px;--s1:calc(18px*var(--fs))}
.bbs.clinical{--title:AtkinsonNext700,sans-serif;--g:20px;--r:20px;--rb:18px;--s1:calc(16.5px*var(--fs))}
.bbs strong,.bbs b{font-family:AtkinsonNext700,sans-serif;font-weight:400}
.bbs button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:inherit}
.bbs button:focus-visible,.bbs input:focus-visible,.bbs textarea:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.bbs h1,.bbs h2{font-size:inherit;font-weight:400}
.bbs .h1{font:var(--tw) calc(31px*var(--fs))/1.12 var(--title);letter-spacing:-.01em;text-wrap:balance}
.bbs .h2{font:var(--tw) calc(23px*var(--fs))/1.18 var(--title);text-wrap:balance}
.bbs.refined .h1{font-size:calc(34px*var(--fs));line-height:1.14;letter-spacing:-.012em}.bbs.refined .h2{font-size:calc(26px*var(--fs))}
.bbs.clinical .h1{font-size:calc(27px*var(--fs));line-height:1.16}.bbs.clinical .h2{font-size:calc(20px*var(--fs))}
.bbs.big .h1{font-size:calc(24px*var(--fs))}.bbs.big .h2{font-size:calc(19px*var(--fs))}
.bbs .lead{font-size:calc(19px*var(--fs));line-height:1.36}.bbs .strong{font-family:AtkinsonNext600,sans-serif}.bbs .soft{color:var(--soft)}.bbs .mid{text-align:center}
.bbs .num{font-variant-numeric:tabular-nums}
.bbs .view{flex:1;min-height:0;display:flex;flex-direction:column;position:relative}
.bbs .scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 var(--g) 20px;display:flex;flex-direction:column}.bbs .scroll>*{flex-shrink:0}
.bbs .pad{padding-left:var(--g);padding-right:var(--g)}.bbs .fill{flex:1;min-height:0}.bbs .grow{flex:1}
.bbs .foot{padding:10px var(--g) max(18px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:4px;align-items:stretch}
.bbs .row{display:flex;align-items:center;gap:12px}
.bbs .top{display:flex;align-items:center;gap:8px;padding:max(28px,env(safe-area-inset-top)) 14px 6px}
.bbs .topmid{flex:1;min-width:0;text-align:center;font-family:AtkinsonNext600,sans-serif}.bbs .roundgap{width:46px}
.bbs .btn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:58px;padding:12px 22px 15px;border-radius:var(--rb);font:400 calc(18px*var(--fs))/1.2 AtkinsonNext700,sans-serif;text-align:center;transition:transform .09s,box-shadow .09s}
.bbs .btn.main{background:var(--accent);color:var(--on);box-shadow:inset 0 -4px 0 var(--lip)}.bbs .btn.quiet{background:var(--quiet);box-shadow:inset 0 -4px 0 var(--quietLip)}
.bbs .btn:active{transform:translateY(2px);box-shadow:inset 0 -1px 0 var(--lip)}.bbs .btn.quiet:active{box-shadow:inset 0 -1px 0 var(--quietLip)}.bbs .btn:disabled{opacity:.45}
.bbs.refined .btn,.bbs.clinical .btn{padding:12px 20px 14px;min-height:56px}.bbs.refined .btn.main,.bbs.clinical .btn.main{box-shadow:inset 0 -3px 0 var(--lip)}.bbs.refined .btn.quiet,.bbs.clinical .btn.quiet{box-shadow:inset 0 -3px 0 var(--quietLip)}
.bbs .btn.half{width:auto;flex:1;padding-left:12px;padding-right:12px}
.bbs .lnk{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:46px;padding:4px 6px;font-family:AtkinsonNext600,sans-serif;color:var(--accent);text-align:center}.bbs .lnk:active{opacity:.55}.bbs .lnk.left{justify-content:flex-start;padding-left:0;text-align:left}
.bbs .round{flex:none;width:46px;height:46px;border-radius:23px;display:grid;place-items:center;background:var(--quiet)}.bbs .round.on{background:#ffffffe0}.bbs .round:active{transform:scale(.94)}
.bbs .choices{display:flex;flex-wrap:wrap;gap:8px}.bbs .choice{min-height:48px;padding:10px 18px;border-radius:var(--rb);background:var(--quiet);font-family:AtkinsonNext600,sans-serif}.bbs .choice[aria-checked=true]{background:var(--ink);color:#fff}
.bbs .changed{display:flex;align-items:center;gap:12px;min-height:52px;padding:4px 6px 4px 18px;border-radius:var(--rb);background:var(--tint);animation:bbsin .28s ease-out}.bbs .changed>span{flex:1}
.bbs .undo{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 12px;color:var(--accent);font-family:AtkinsonNext700,sans-serif}
.bbs .sample .tag{display:inline-flex;align-items:center;gap:7px;min-height:44px;color:var(--soft);font-size:calc(16px*var(--fs))}.bbs .samplemore{font-size:calc(16px*var(--fs));color:var(--soft);padding-bottom:8px}.bbs .credit{display:block;margin-top:6px}
.bbs .pain{display:flex;flex-direction:column;gap:12px;padding:22px;border-radius:var(--r);background:var(--noteBg)}.bbs .pain .btn{margin-top:4px}
.bbs .person{position:relative;overflow:hidden}.bbs .person canvas{position:absolute;inset:0;width:100%;height:100%;display:block}.bbs .noperson{position:absolute;inset:0;display:grid;place-items:center;padding:20px;text-align:center;color:var(--soft)}
.bbs .clip{border-radius:var(--r)}
.bbs .hill{display:block;position:absolute;left:0;right:0;bottom:-1px;width:100%;height:30px;color:var(--paper);pointer-events:none}
.bbs .tabs{display:flex;padding:6px 6px max(14px,env(safe-area-inset-bottom));background:var(--paper)}.bbs .tab{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;min-height:54px;font-size:16px;line-height:1.2;color:var(--soft)}
.bbs .tab i{display:grid;place-items:center;width:54px;height:32px;border-radius:16px}.bbs .tab[aria-current]{color:var(--ink);font-family:AtkinsonNext700,sans-serif}.bbs .tab[aria-current] i{background:var(--quiet)}
.bbs .scrub{display:flex;align-items:center;gap:12px}.bbs .scrub input{flex:1;min-width:0;height:44px;margin:0;background:none;appearance:none;-webkit-appearance:none;cursor:pointer}
.bbs .scrub input::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(90deg,var(--accent) var(--at),var(--quietLip) var(--at))}.bbs .scrub input::-moz-range-track{height:6px;border-radius:3px;background:var(--quietLip)}
.bbs .scrub input::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-10px;border-radius:13px;background:#fff;border:3px solid var(--accent)}.bbs .scrub input::-moz-range-thumb{width:22px;height:22px;border-radius:13px;background:#fff;border:3px solid var(--accent)}
.bbs .oncam{position:absolute;left:12px;right:12px;padding:10px 16px;border-radius:20px;background:#fffffff0;color:var(--ink);text-align:center}
.bbs .in{animation:bbsin .32s ease-out}@keyframes bbsin{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.bbs textarea,.bbs input[type=text]{font:inherit;color:inherit;width:100%;min-height:52px;padding:13px 18px;border-radius:26px;border:1.5px solid var(--soft);background:var(--panel);resize:none}
.bbs .small{font-size:calc(16px*var(--fs));line-height:1.38}.bbs .spread{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.bbs .x{position:absolute;right:16px;top:max(26px,env(safe-area-inset-top));z-index:2}
.bbs .pair{display:grid;grid-template-columns:auto 1fr;gap:8px 12px;align-items:center;font-size:calc(16px*var(--fs))}.bbs .pair i{position:relative;height:16px}.bbs .pair b{position:absolute;left:0;top:0;height:16px;border-radius:8px;background:var(--quietLip);transition:width .4s ease-out}
.bbs .pair .two{background:var(--accent);border-radius:8px 0 0 8px}.bbs .pair .maybe{background:linear-gradient(90deg,var(--accent) 60%,transparent);opacity:.42}
.bbs .ratio>button{display:flex;align-items:center;gap:8px;width:100%;min-height:52px}.bbs .ratio>button>span:first-child{flex:1}.bbs .ratiomore{display:flex;flex-direction:column;gap:8px;padding:2px 0 14px}
.bbs .cant .tag{display:inline-flex;align-items:center;gap:6px;min-height:46px;color:var(--accent);font-family:AtkinsonNext600,sans-serif}
.bbs .take{display:flex;flex-direction:column;gap:6px}.bbs .take .btn,.bbs .take .changed{margin-top:6px}
.bbs .shoot{flex:1;min-height:0;display:flex;flex-direction:column}.bbs .shoot .cam{flex:1;min-height:0}.bbs .shoot .say{gap:8px;padding-top:16px}.bbs .shoot .say .btn{margin-top:4px}.bbs .shoot .hold{height:62px}
.bbs .shoot.full .cam{border-radius:0 0 30px 30px}.bbs .shoot.card .cam{margin:max(26px,env(safe-area-inset-top)) var(--g) 0;border-radius:var(--r)}.bbs .shoot.card .x{top:12px;right:12px}.bbs .shoot.card .which{top:12px;left:12px}
.bbs .which{position:absolute;left:16px;top:max(29px,env(safe-area-inset-top));padding:7px 15px;border-radius:20px;background:#fffffff0;font-family:AtkinsonNext600,sans-serif}
.bbs .count{position:absolute;left:0;right:0;bottom:16px;text-align:center;font:var(--tw) 132px/1 var(--title);color:var(--ink);font-variant-numeric:tabular-nums}
.bbs .ok{position:absolute;left:50%;bottom:22px;width:60px;height:60px;margin-left:-30px;border-radius:30px;display:grid;place-items:center;background:var(--accent);color:var(--on)}
.bbs .ticks{position:absolute;left:14px;bottom:14px;margin:0;padding:8px 18px 8px 10px;list-style:none;border-radius:20px;background:#fffffff0}.bbs .ticks li{display:flex;align-items:center;gap:10px;min-height:32px;color:var(--soft)}.bbs .ticks svg{opacity:.18}.bbs .ticks .yes{color:var(--ink);font-family:AtkinsonNext600,sans-serif}.bbs .ticks .yes svg{opacity:1;color:var(--accent)}
.bbs .tape{display:flex;flex-direction:column;gap:16px}.bbs .tape .spread .lnk{padding-left:0}.bbs .tape section{display:flex;flex-direction:column;gap:8px}.bbs .tape .two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.bbs.big .tape .two{grid-template-columns:1fr}
.bbs .tape label{display:flex;flex-direction:column;gap:2px}.bbs .tape label>.small{flex:1}.bbs .field{position:relative;display:block;margin-top:4px}.bbs .field input{padding-right:62px}.bbs .field em{position:absolute;right:18px;top:0;height:100%;display:flex;align-items:center;font-style:normal;color:var(--soft)}
.bbs .field.bad input{border-color:var(--note)}.bbs .wrong{color:var(--note);font-size:calc(16px*var(--fs));line-height:1.3}.bbs .result{padding:12px 16px;border-radius:18px;background:var(--tint)}
.bbs .forget{display:flex;flex-direction:column;gap:10px;padding:18px;border-radius:var(--r);background:var(--quiet)}.bbs .forget .choice[aria-checked=false],.bbs .forget .btn.quiet{background:var(--panel)}
@media (max-height:720px){.bbs .count{font-size:96px}.bbs .shoot .say{gap:5px;padding-top:12px;padding-bottom:12px}.bbs .shoot .cam{min-height:230px}}
.bbs.big .shoot{overflow-y:auto}.bbs.big .shoot .cam{flex:0 0 300px}
.bbs.calm *,.bbs.calm{animation:none!important;transition:none!important}
`;
