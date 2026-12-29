// The app's own look as plain CSS for this web-only set. Refined and clinical change type, spacing and corners a little.
export const CSS = `
.bmc,.bmc *{box-sizing:border-box;margin:0;-webkit-tap-highlight-color:transparent}
.bmc{--title:Bricolage700,sans-serif;--tw:700;--r:28px;--rb:30px;--g:22px;--s1:calc(17px*var(--fs));position:relative;display:flex;flex-direction:column;flex:1;width:100%;max-width:440px;height:100%;min-height:0;margin:0 auto;overflow:hidden;background:var(--paper);color:var(--ink);font:400 var(--s1)/1.42 AtkinsonNext400,sans-serif;text-align:left}
.bmc.refined{--title:Newsreader,serif;--tw:500;--g:26px;--r:22px;--rb:26px;--s1:calc(18px*var(--fs))}
.bmc.clinical{--title:AtkinsonNext700,sans-serif;--g:20px;--r:20px;--rb:18px;--s1:calc(16.5px*var(--fs))}
.bmc strong,.bmc b{font-family:AtkinsonNext700,sans-serif;font-weight:400}
.bmc button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:inherit}
.bmc button:focus-visible,.bmc input:focus-visible,.bmc textarea:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.bmc h1,.bmc h2{font-size:inherit;font-weight:400}
.bmc .h1{font:var(--tw) calc(31px*var(--fs))/1.12 var(--title);letter-spacing:-.01em;text-wrap:balance}
.bmc .h2{font:var(--tw) calc(23px*var(--fs))/1.18 var(--title);text-wrap:balance}
.bmc.refined .h1{font-size:calc(34px*var(--fs));line-height:1.14;letter-spacing:-.012em}.bmc.refined .h2{font-size:calc(26px*var(--fs))}
.bmc.clinical .h1{font-size:calc(27px*var(--fs));line-height:1.16}.bmc.clinical .h2{font-size:calc(20px*var(--fs))}
.bmc.big .h1{font-size:calc(24px*var(--fs))}.bmc.big .h2{font-size:calc(19px*var(--fs))}
.bmc .lead{font-size:calc(19px*var(--fs));line-height:1.36}.bmc .strong{font-family:AtkinsonNext600,sans-serif}.bmc .soft{color:var(--soft)}.bmc .mid{text-align:center}
.bmc .num{font-variant-numeric:tabular-nums}
.bmc .view{flex:1;min-height:0;display:flex;flex-direction:column;position:relative}
.bmc .scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 var(--g) 20px;display:flex;flex-direction:column}.bmc .scroll>*{flex-shrink:0}
.bmc .pad{padding-left:var(--g);padding-right:var(--g)}.bmc .fill{flex:1;min-height:0}.bmc .grow{flex:1}
.bmc .foot{padding:10px var(--g) max(18px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:4px;align-items:stretch}
.bmc .row{display:flex;align-items:center;gap:12px}
.bmc .top{display:flex;align-items:center;gap:8px;padding:max(28px,env(safe-area-inset-top)) 14px 6px}
.bmc .topmid{flex:1;min-width:0;text-align:center;font-family:AtkinsonNext600,sans-serif}.bmc .roundgap{width:46px}
.bmc .btn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:58px;padding:12px 22px 15px;border-radius:var(--rb);font:400 calc(18px*var(--fs))/1.2 AtkinsonNext700,sans-serif;text-align:center;transition:transform .09s,box-shadow .09s}
.bmc .btn.main{background:var(--accent);color:var(--on);box-shadow:inset 0 -4px 0 var(--lip)}.bmc .btn.quiet{background:var(--quiet);box-shadow:inset 0 -4px 0 var(--quietLip)}
.bmc .btn:active{transform:translateY(2px);box-shadow:inset 0 -1px 0 var(--lip)}.bmc .btn.quiet:active{box-shadow:inset 0 -1px 0 var(--quietLip)}.bmc .btn:disabled{opacity:.45}
.bmc.refined .btn,.bmc.clinical .btn{padding:12px 20px 14px;min-height:56px}.bmc.refined .btn.main,.bmc.clinical .btn.main{box-shadow:inset 0 -3px 0 var(--lip)}.bmc.refined .btn.quiet,.bmc.clinical .btn.quiet{box-shadow:inset 0 -3px 0 var(--quietLip)}
.bmc .btn.half{width:auto;flex:1;padding-left:12px;padding-right:12px}
.bmc .lnk{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:46px;padding:4px 6px;font-family:AtkinsonNext600,sans-serif;color:var(--accent);text-align:center}.bmc .lnk:active{opacity:.55}.bmc .lnk.left{justify-content:flex-start;padding-left:0;text-align:left}
.bmc .round{flex:none;width:46px;height:46px;border-radius:23px;display:grid;place-items:center;background:var(--quiet)}.bmc .round.on{background:#ffffffe0}.bmc .round:active{transform:scale(.94)}
.bmc .choices{display:flex;flex-wrap:wrap;gap:8px}.bmc .choice{min-height:48px;padding:10px 18px;border-radius:var(--rb);background:var(--quiet);font-family:AtkinsonNext600,sans-serif}.bmc .choice[aria-checked=true]{background:var(--ink);color:#fff}
.bmc .changed{display:flex;align-items:center;gap:12px;min-height:52px;padding:4px 6px 4px 18px;border-radius:var(--rb);background:var(--tint);animation:bmcin .28s ease-out}.bmc .changed>span{flex:1}
.bmc .undo{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 12px;color:var(--accent);font-family:AtkinsonNext700,sans-serif}
.bmc .sample .tag{display:inline-flex;align-items:center;gap:7px;min-height:44px;color:var(--soft);font-size:calc(16px*var(--fs))}.bmc .samplemore{font-size:calc(16px*var(--fs));color:var(--soft);padding-bottom:8px}.bmc .credit{display:block;margin-top:6px}
.bmc .pain{display:flex;flex-direction:column;gap:12px;padding:22px;border-radius:var(--r);background:var(--noteBg)}.bmc .pain .btn{margin-top:4px}
.bmc .person{position:relative;overflow:hidden}.bmc .person canvas{position:absolute;inset:0;width:100%;height:100%;display:block}.bmc .noperson{position:absolute;inset:0;display:grid;place-items:center;padding:20px;text-align:center;color:var(--soft)}
.bmc .clip{border-radius:var(--r)}
.bmc .hill{display:block;position:absolute;left:0;right:0;bottom:-1px;width:100%;height:30px;color:var(--paper);pointer-events:none}
.bmc .tabs{display:flex;padding:6px 6px max(14px,env(safe-area-inset-bottom));background:var(--paper)}.bmc .tab{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;min-height:54px;font-size:16px;line-height:1.2;color:var(--soft)}
.bmc .tab i{display:grid;place-items:center;width:54px;height:32px;border-radius:16px}.bmc .tab[aria-current]{color:var(--ink);font-family:AtkinsonNext700,sans-serif}.bmc .tab[aria-current] i{background:var(--quiet)}
.bmc .scrub{display:flex;align-items:center;gap:12px}.bmc .scrub input{flex:1;min-width:0;height:44px;margin:0;background:none;appearance:none;-webkit-appearance:none;cursor:pointer}
.bmc .scrub input::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(90deg,var(--accent) var(--at),var(--quietLip) var(--at))}.bmc .scrub input::-moz-range-track{height:6px;border-radius:3px;background:var(--quietLip)}
.bmc .scrub input::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-10px;border-radius:13px;background:#fff;border:3px solid var(--accent)}.bmc .scrub input::-moz-range-thumb{width:22px;height:22px;border-radius:13px;background:#fff;border:3px solid var(--accent)}
.bmc .oncam{position:absolute;left:12px;right:12px;padding:10px 16px;border-radius:20px;background:#fffffff0;color:var(--ink);text-align:center}
.bmc .in{animation:bmcin .32s ease-out}@keyframes bmcin{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.bmc textarea,.bmc input[type=text]{font:inherit;color:inherit;width:100%;min-height:52px;padding:13px 18px;border-radius:26px;border:1.5px solid var(--soft);background:var(--panel);resize:none}
.bmc.calm *,.bmc.calm{animation:none!important;transition:none!important}
`;
