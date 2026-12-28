// The look of every store. The colours, letters and corners are variables that each one sets (see render.ts):
// --p primary, --on-p text on it, --a primary readable as text, --bg, --s surface, --t text, --r corners.
export const STORE_CSS = `
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth;overflow-x:hidden}
body{margin:0;background:var(--bg);color:var(--t);font:400 16px/1.55 var(--bf);--line:color-mix(in srgb,var(--t) 15%,transparent);--soft:color-mix(in srgb,var(--t) 68%,var(--bg));-webkit-font-smoothing:antialiased;overflow-x:clip}
h1,h2,p,ul,ol,fieldset{margin:0;padding:0}ul,ol{list-style:none}fieldset{border:0;min-width:0}
h1,h2{font-family:var(--hf);font-weight:600;letter-spacing:-.025em;line-height:1.08;text-wrap:balance;overflow-wrap:break-word}
img{display:block;max-width:100%}a{color:inherit}button,input,select,textarea{font:inherit;color:inherit}button{cursor:pointer}
:focus-visible{outline:2.5px solid var(--a);outline-offset:3px}
.w{width:min(1240px,100% - 40px);margin-inline:auto}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.skip{position:absolute;left:-999px;top:0;z-index:99;background:var(--bg);padding:12px 18px}.skip:focus{left:8px;top:8px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:12px 28px;border:0;border-radius:min(var(--r),25px);background:var(--p);color:var(--on-p);font-weight:600;text-align:center;text-decoration:none;transition:filter .16s ease,transform .16s ease}
.btn:hover{filter:brightness(1.12)}.btn:active{transform:scale(.985)}
.btn.wide{width:100%}.btn.ghost{background:transparent;color:var(--t);box-shadow:inset 0 0 0 1.5px var(--line)}
.btn:disabled,.btn[disabled]{background:color-mix(in srgb,var(--t) 14%,var(--bg));color:var(--soft);cursor:not-allowed;filter:none}
.annc{background:var(--p);color:var(--on-p);text-align:center;font-size:14px;font-weight:500;padding:9px 20px}
.top{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--bg) 94%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.top .w{display:flex;align-items:center;gap:28px;height:72px}
.brand{font:600 24px/1.1 var(--hf);letter-spacing:-.035em;text-decoration:none;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.brand img{height:42px;width:auto;max-width:190px;object-fit:contain}
.nav{display:flex;gap:24px;flex:1;min-width:0;overflow:hidden}
.nav a{font-size:15px;text-decoration:none;white-space:nowrap;padding:6px 0;background:linear-gradient(currentColor,currentColor) 0 100%/0 1.5px no-repeat;transition:background-size .22s ease}
.nav a:hover{background-size:100% 1.5px}
.tools{display:flex;align-items:center;gap:4px;margin-left:auto}
.tools a,.burger summary{position:relative;display:grid;width:46px;height:46px;place-items:center;border-radius:50%}
.tools a:hover,.burger summary:hover{background:var(--s)}
.bag b{position:absolute;top:3px;right:1px;min-width:20px;height:20px;border-radius:10px;padding:0 5px;background:var(--p);color:var(--on-p);font:700 12px/20px var(--bf);text-align:center;font-variant-numeric:tabular-nums}
.burger{display:none}.burger summary{list-style:none;cursor:pointer}.burger summary::-webkit-details-marker{display:none}
.burger nav{position:absolute;left:0;right:0;top:100%;display:grid;background:var(--bg);border-bottom:1px solid var(--line);padding:8px 20px 22px;box-shadow:0 26px 40px -28px rgba(0,0,0,.4)}
.burger nav a{padding:14px 0;border-bottom:1px solid var(--line);font:500 20px/1.3 var(--hf);text-decoration:none}.burger nav a:last-child{border:0}

.hero{position:relative}
.hero h1{font-size:clamp(38px,5.6vw,80px)}
.hero-k{font-weight:600;color:var(--a);margin-bottom:14px}
.hero-p{max-width:46ch;margin-top:18px;font-size:clamp(16px,1.35vw,19px);color:var(--soft)}
.hero .btn{margin-top:28px}
.hero-img img{width:100%;height:100%;object-fit:cover}
.hero-foto{display:grid;min-height:min(80svh,760px)}
.hero-foto>*{grid-area:1/1}
.hero-foto .hero-img{position:absolute;inset:0;background:var(--s)}.hero-foto .hero-img img{object-position:72% 50%}
.hero-foto .hero-txt{position:relative;align-self:end;width:min(600px,100% - 40px);margin:0 0 clamp(20px,4vw,56px) max(20px,calc((100% - 1240px)/2));padding:clamp(24px,3vw,42px);background:var(--bg);border-radius:var(--r)}
.hero-foto h1{font-size:clamp(34px,4.4vw,62px)}
.hero-mitad{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);min-height:min(78svh,740px);background:var(--p);color:var(--on-p)}
.hero-mitad .hero-txt{align-self:center;justify-self:end;width:min(600px,100%);padding:56px clamp(28px,5vw,84px) 56px 20px}
.hero-mitad .hero-k,.hero-mitad .hero-p{color:inherit}.hero-mitad .hero-p{opacity:.86}
.hero-mitad .btn{background:var(--on-p);color:var(--p)}
.hero-mitad .hero-img{order:2;min-height:340px;background:var(--s)}
.hero-marco{width:min(1240px,100% - 40px);margin:20px auto 0}
.hero-marco .hero-img{height:min(58svh,560px);border-radius:var(--r);overflow:hidden;background:var(--s)}
.hero-marco .hero-txt{display:grid;grid-template:"k k" auto "h p" 1fr "h b" auto/minmax(0,1.5fr) minmax(0,1fr);column-gap:56px;padding:34px 0 8px}
.hero-marco .hero-k{grid-area:k}.hero-marco h1{grid-area:h}.hero-marco .hero-p{grid-area:p;align-self:end;margin:0}.hero-marco .btn{grid-area:b;justify-self:start;margin-top:20px}
.hero-letras{background:var(--p);color:var(--on-p);padding:clamp(56px,9vw,130px) 0 clamp(120px,14vw,190px)}
.hero-letras .hero-txt{width:min(1240px,100% - 40px);margin:auto}
.hero-letras h1{font-size:clamp(52px,11.5vw,168px);line-height:.93;letter-spacing:-.045em}
.hero-letras .hero-k,.hero-letras .hero-p{color:inherit}.hero-letras .btn{background:var(--on-p);color:var(--p)}
.hero-letras+#productos{margin-top:calc(-1*clamp(84px,10vw,140px));position:relative}
.hero-letras+#productos .sec-h{display:none}.hero-letras+#productos .aviso{position:relative}

.sec{padding-block:clamp(52px,6.5vw,92px)}
.sec h2,.story h2{font-size:clamp(28px,3.2vw,44px)}
.sec-h{display:flex;align-items:end;justify-content:space-between;gap:24px;margin-bottom:30px}.sec-h p{margin-top:10px;color:var(--soft);max-width:56ch}
.more{flex:none;font-weight:600;text-underline-offset:5px}
.sec>h2{margin-bottom:28px}
.perks{border-bottom:1px solid var(--line)}
.perks ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:22px 34px;padding-block:30px}
.perks li{display:flex;gap:14px}.perks svg{flex:none;color:var(--a);margin-top:1px}.perks b,.perks span{display:block}.perks b{font-weight:600}.perks span{font-size:14.5px;color:var(--soft)}
.cats{padding-bottom:0}.cats+.story,.cats+.faq{margin-top:clamp(52px,6.5vw,92px)}
.cats ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:18px}
.cats a{display:grid;gap:12px;font-weight:600;text-decoration:none}
.cat-img{display:block;aspect-ratio:1;border-radius:var(--r);overflow:hidden;background:var(--s)}
.cat-img img,.card-img img{width:100%;height:100%;object-fit:cover;transition:transform .5s cubic-bezier(.2,.8,.2,1)}
.cats a:hover img,.card a:hover .card-img img:first-child{transform:scale(1.035)}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:34px 20px}.grid.tres{grid-template-columns:repeat(3,minmax(0,1fr))}
.card a{display:block;height:100%;text-decoration:none}
.card-img{position:relative;display:grid;aspect-ratio:4/5;border-radius:var(--r);overflow:hidden;background:var(--s);place-items:stretch}
.card-img .alt{position:absolute;inset:0;opacity:0;transition:opacity .28s ease}
@media(hover:hover){.card a:hover .alt{opacity:1}}
.card-txt{display:grid;gap:4px;padding-top:14px}
.card-name{font-weight:500;line-height:1.35}
.card-price{display:flex;flex-wrap:wrap;gap:4px 10px;font-variant-numeric:tabular-nums}
.price{font-weight:600}.was{color:var(--soft);font-weight:400}
.tag{position:absolute;top:12px;left:12px;border-radius:min(var(--r),14px);padding:5px 11px;background:var(--p);color:var(--on-p);font-size:13px;font-weight:600;line-height:1.3}
.tag-out{background:var(--bg);color:var(--t)}.out .card-img img{opacity:.5}
.noimg{display:grid;width:100%;height:100%;min-height:100%;place-items:center;font:600 54px/1 var(--hf);color:color-mix(in srgb,var(--t) 30%,var(--s));background:var(--s)}
.c-caja .card a{border-radius:var(--r);background:var(--bg);box-shadow:0 0 0 1px var(--line);overflow:hidden}.c-caja .card-img{border-radius:0;aspect-ratio:1}.c-caja .card-txt{padding:16px 18px 20px}
.c-tono .card a{border-radius:var(--r);background:var(--s);padding:10px 10px 18px}.c-tono .card-img{border-radius:max(0px,calc(var(--r) - 8px));aspect-ratio:1}.c-tono .card-txt{padding:14px 8px 0}
.c-caja .grid,.c-tono .grid{gap:20px}
.story{background:var(--s)}
.story .w{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(32px,6vw,90px);align-items:center;padding-block:clamp(48px,6vw,88px)}
.story.solo .w{grid-template-columns:minmax(0,1fr)}.story.solo .w>div{max-width:760px}
.story-img{border-radius:var(--r);overflow:hidden;aspect-ratio:5/4}.story-img img{width:100%;height:100%;object-fit:cover}
.story p{margin-top:16px;max-width:58ch;color:var(--soft)}
.faq{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.7fr);gap:40px}
details.mas,.faq details{border-bottom:1px solid var(--line)}
.faq summary,.mas summary{display:flex;justify-content:space-between;gap:16px;padding:18px 0;font-weight:600;cursor:pointer;list-style:none}
.faq summary::-webkit-details-marker,.mas summary::-webkit-details-marker{display:none}
.faq summary::after,.mas summary::after{content:"+";font-size:22px;font-weight:400;line-height:1}
[open]>summary::after{content:"−"!important}
.faq details p,.mas p{padding-bottom:18px;color:var(--soft);max-width:66ch}
.foot{border-top:1px solid var(--line);margin-top:clamp(20px,4vw,50px)}
.foot .w{display:flex;flex-wrap:wrap;justify-content:space-between;gap:28px 60px;padding-block:44px 52px}
.foot-name{font:600 22px/1.2 var(--hf);letter-spacing:-.03em}.foot-a{max-width:420px}.foot-a p+p{margin-top:8px;color:var(--soft)}
.foot nav{display:grid;gap:10px;font-size:15px}.foot nav a{text-decoration:none}.foot nav a:hover{text-decoration:underline;text-underline-offset:4px}

.list{padding-top:44px}.list-h{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:20px;margin-bottom:22px}.list h1{font-size:clamp(32px,4vw,52px)}
.list form{display:flex;width:min(360px,100%);border:1.5px solid var(--line);border-radius:min(var(--r),25px);overflow:hidden;scroll-margin-top:100px}.list form:focus-within{border-color:var(--a)}
.list form input{flex:1;min-width:0;height:48px;border:0;background:transparent;padding:0 16px;outline:0;-webkit-appearance:none;appearance:none}.list form button{display:grid;width:50px;place-items:center;border:0;background:transparent}
.chips{display:flex;gap:8px;overflow-x:auto;margin:0 -20px 28px;padding:4px 20px;scrollbar-width:none}
.chips a{flex:none;border-radius:min(var(--r),22px);padding:10px 18px;background:var(--s);font-size:15px;font-weight:500;text-decoration:none}.chips a[aria-current]{background:var(--t);color:var(--bg)}
.aviso{border-radius:var(--r);padding:14px 18px;margin-bottom:22px;background:#fff3c4;color:#3b2f00;font-size:15px}
.vacio{padding:clamp(40px,7vw,90px) 0;color:var(--soft)}.vacio .btn{margin-top:20px}.vacio h1{color:var(--t);font-size:clamp(28px,3.6vw,46px)}

.prod{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:0 clamp(28px,5vw,76px);padding-top:22px}
.miga{grid-column:1/-1;display:flex;gap:8px;margin-bottom:20px;font-size:14.5px;color:var(--soft)}.miga a{text-decoration:none}.miga a:hover{text-decoration:underline}.miga a+a::before{content:"/";margin-right:8px;opacity:.6}
.gal{position:relative;display:grid;grid-template-columns:84px minmax(0,1fr);gap:14px;align-items:start;align-self:start;position:sticky;top:96px}.gal.una{grid-template-columns:minmax(0,1fr)}
.gal .tag{left:auto;right:12px}
.gal-main{order:2;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;border-radius:var(--r);background:var(--s);scrollbar-width:none;width:100%;min-width:0;height:min(76svh,780px)}.gal-main::-webkit-scrollbar,.chips::-webkit-scrollbar{display:none}
.gal-main>img,.gal-main>.noimg{flex:0 0 100%;width:100%;height:100%;object-fit:cover;scroll-snap-align:center}
.gal-min{display:grid;gap:10px}.gal-min a{display:block;aspect-ratio:1;border-radius:min(var(--r),14px);overflow:hidden;background:var(--s)}.gal-min img{width:100%;height:100%;object-fit:cover}.gal-min [aria-current]{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--t)}
.info h1{font-size:clamp(30px,3.4vw,46px)}.info-price{display:flex;flex-wrap:wrap;gap:10px;align-items:baseline;margin:14px 0 26px;font-size:22px;font-variant-numeric:tabular-nums}.info-price .was{font-size:17px}
.elige{display:grid;gap:22px}
.elige legend{font-weight:600;margin-bottom:10px}.elige legend span{font-weight:400;color:var(--soft);margin-left:8px}
.ops{display:flex;flex-wrap:wrap;gap:9px}
.ops label{position:relative;cursor:pointer}.ops input{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
.ops span{display:grid;min-width:52px;height:48px;place-items:center;border:1.5px solid var(--line);border-radius:min(var(--r),16px);padding:0 16px;font-weight:500;transition:border-color .14s ease}
.ops label:hover span{border-color:var(--t)}.ops :checked+span{background:var(--t);border-color:var(--t);color:var(--bg)}.ops :focus-visible+span{outline:2.5px solid var(--a);outline-offset:3px}
.ops .no span{color:var(--soft);background:linear-gradient(to top right,transparent calc(50% - 1px),var(--line) 50%,transparent calc(50% + 1px))}
.quedan{font-size:15px;font-weight:600;color:var(--a)}
.buy{display:flex;gap:12px}.buy .btn{flex:1}
.qty{display:inline-flex;align-items:center;height:50px;border:1.5px solid var(--line);border-radius:min(var(--r),25px);overflow:hidden}
.qty button{width:44px;height:100%;border:0;background:transparent;font-size:20px;line-height:1}.qty button:hover{background:var(--s)}.qty button:disabled{opacity:.3;cursor:not-allowed}
.qty input{width:44px;height:100%;border:0;background:transparent;text-align:center;font-weight:600;-moz-appearance:textfield;appearance:textfield}.qty input::-webkit-inner-spin-button,.qty input::-webkit-outer-spin-button{-webkit-appearance:none}.qty output{min-width:30px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}
.deliv{display:grid;gap:9px;margin-top:26px;font-size:15px;color:var(--soft)}.deliv li{display:flex;gap:10px}.deliv svg{flex:none;margin-top:2px;color:var(--a)}
.desc{margin:28px 0 12px}.desc p+p,.mas p+p{margin-top:12px}.mas p+p{margin-top:0}

.carro,.compra,.pedido,.texto{padding-block:44px 80px}
.carro h1,.compra h1,.pedido h1,.texto h1{font-size:clamp(32px,4vw,52px);margin-bottom:26px}
.carro-g{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(300px,1fr);gap:clamp(28px,4vw,64px);align-items:start}
.lineas li{display:grid;grid-template-columns:92px minmax(0,1fr) auto minmax(86px,auto) 40px;align-items:center;gap:18px;padding:18px 0;border-bottom:1px solid var(--line)}
.lin-img{display:grid;aspect-ratio:4/5;border-radius:min(var(--r),14px);overflow:hidden;background:var(--s)}.lin-img img{width:100%;height:100%;object-fit:cover}.lin-img .noimg{font-size:26px}
.lin-n{display:grid;gap:3px}.lin-n a{font-weight:600;text-decoration:none}.lin-n small{font-size:14.5px;color:var(--soft)}
.lin-t{text-align:right;font-variant-numeric:tabular-nums}.x{display:grid;width:40px;height:40px;place-items:center;border:0;border-radius:50%;background:transparent;color:var(--soft)}.x:hover{background:var(--s);color:var(--t)}
.lineas .qty{height:44px}.lineas .qty button{width:38px}
.caja{border-radius:var(--r);padding:26px;background:var(--s)}.carro-g .caja{position:sticky;top:96px}
.fila{display:flex;justify-content:space-between;gap:16px;padding:6px 0;font-variant-numeric:tabular-nums}.fila b{font-weight:600;text-align:right}.fila.total{margin-top:8px;padding-top:14px;border-top:1px solid var(--line);font-size:20px;font-weight:600}
.caja .btn{margin-top:16px}.nota{font-size:14.5px;color:var(--soft);margin-top:6px}
.seguir{display:block;margin-top:14px;text-align:center;font-size:15px;text-underline-offset:4px}
.falta{margin-bottom:18px}.falta span{display:block;height:7px;margin-top:10px;border-radius:9px;background:color-mix(in srgb,var(--t) 13%,transparent);overflow:hidden}.falta i{display:block;height:100%;background:var(--a);border-radius:9px}
.bien{display:flex;align-items:center;gap:10px;margin-bottom:18px;font-weight:600;color:var(--a)}
.error{border-radius:var(--r);padding:14px 18px;margin-bottom:22px;background:#ffe3dc;color:#7a1c05;font-weight:500}
.compra fieldset{padding-bottom:34px}.compra legend{font:600 22px/1.2 var(--hf);letter-spacing:-.02em;margin-bottom:16px}
.campo{display:grid;gap:6px;margin-bottom:14px}.campo label{font-size:15px;font-weight:500}.campo small{font-weight:400;color:var(--soft)}
.campo input{width:100%;height:52px;border:1.5px solid var(--line);border-radius:min(var(--r),16px);background:var(--bg);padding:0 16px}.campo input:focus{border-color:var(--a);outline:0;box-shadow:0 0 0 3px color-mix(in srgb,var(--a) 20%,transparent)}
.campo input::placeholder{color:color-mix(in srgb,var(--t) 58%,var(--bg))}
.radios{display:grid;gap:10px;margin-bottom:14px}.radios label{display:flex;align-items:center;gap:14px;min-height:58px;border:1.5px solid var(--line);border-radius:min(var(--r),16px);padding:10px 18px;cursor:pointer}
.radios label:has(:checked){border-color:var(--a);box-shadow:inset 0 0 0 1px var(--a)}.radios span{flex:1;font-weight:500}.radios small{display:block;font-weight:400;color:var(--soft);font-size:14px}.radios b{font-weight:600}
.radios input,.acepto input{width:20px;height:20px;margin:0;flex:none;accent-color:var(--a)}
.acepto{display:flex;gap:12px;font-size:15px;color:var(--soft)}
.res{display:grid;gap:14px;margin-bottom:18px;padding-bottom:18px;border-bottom:1px solid var(--line)}.res li{display:grid;grid-template-columns:58px minmax(0,1fr) auto;align-items:center;gap:14px;font-variant-numeric:tabular-nums}
.res-img{position:relative;display:grid;aspect-ratio:1;border-radius:min(var(--r),12px);background:var(--bg)}.res-img img,.res-img .noimg{width:100%;height:100%;min-height:0;object-fit:cover;border-radius:inherit}.res-img .noimg{font-size:20px}.res-img b{position:absolute;top:-7px;right:-7px;min-width:22px;height:22px;border-radius:11px;padding:0 6px;background:var(--t);color:var(--bg);font:600 12px/22px var(--bf);text-align:center}
.res-n{font-weight:500;line-height:1.35}.res-n small{display:block;font-weight:400;color:var(--soft)}
.pedido{max-width:640px}.ped-n{font-weight:600;color:var(--a);margin-bottom:8px}.pedido h1{margin-bottom:12px}.ped-t{color:var(--soft);font-size:18px;margin-bottom:26px;max-width:52ch}.pedido .caja{margin-top:28px}.pedido .datos h2{font-size:20px;margin-bottom:10px}.datos p+p{margin-top:8px}
.pasos{display:grid;grid-template-columns:repeat(4,1fr);margin-top:10px}.pasos li{position:relative;display:grid;gap:10px;font-size:14.5px;color:var(--soft)}.pasos i{position:relative;z-index:1;display:grid;width:28px;height:28px;place-items:center;border-radius:50%;background:var(--s);color:var(--on-p)}.pasos li::before{content:"";position:absolute;top:13px;left:0;right:0;height:3px;background:var(--s)}.pasos li:last-child::before{display:none}.pasos .ya{color:var(--t);font-weight:600}.pasos .ya i{background:var(--p)}.pasos .ya:not([aria-current])::before{background:var(--p)}
.ped-b{margin-top:24px}.ped-b .btn{width:100%}
.texto{max-width:760px}.texto h2{font-size:26px;margin:34px 0 12px}.texto p+p{margin-top:12px}.texto section{scroll-margin-top:90px}
@media(max-width:1020px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}.nav{display:none}.burger{display:block;margin-left:-12px}.top .w{gap:8px}.lineas li{grid-template-columns:84px minmax(0,1fr) 40px}.lineas .qty{grid-column:2;grid-row:2;justify-self:start}.lin-t{grid-column:3;grid-row:2;justify-self:end;white-space:nowrap}.lineas li>form:last-child{grid-column:3;grid-row:1;justify-self:end}.lin-img{grid-row:1/3}}
@media(max-width:760px){
.w,.hero-marco,.hero-letras .hero-txt{width:calc(100% - 32px)}
.top .w{height:62px}.brand{font-size:21px;flex:1}
.grid,.grid.tres{grid-template-columns:repeat(2,minmax(0,1fr));gap:26px 12px}.c-caja .grid,.c-tono .grid{gap:12px}.c-caja .card-txt{padding:12px 12px 16px}.c-tono .card a{padding:7px 7px 14px}.c-tono .card-txt{padding:10px 6px 0}.card-name{font-size:15px}
.cats ul{display:flex;overflow-x:auto;gap:12px;margin:0 -16px;padding:0 16px;scrollbar-width:none;scroll-snap-type:x proximity}.cats li{flex:0 0 42%;scroll-snap-align:start;scroll-margin-left:16px}
.hero-foto{min-height:0}.hero-foto .hero-img{position:relative;inset:auto;grid-area:auto;height:52svh;max-height:460px}.hero-foto .hero-txt{grid-area:auto;width:auto;margin:-34px 16px 0;padding:24px 22px 8px}
.hero-mitad{grid-template-columns:minmax(0,1fr);min-height:0}.hero-mitad .hero-img{order:0;height:46svh;max-height:420px;min-height:0}.hero-mitad .hero-txt{padding:34px 20px 42px;justify-self:stretch}
.hero-marco .hero-img{height:46svh;max-height:400px}.hero-marco .hero-txt{display:block;padding-top:24px}.hero-marco .hero-p{margin-top:14px}
.hero .btn{width:100%}.hero-marco .btn{justify-self:stretch}
.perks ul{grid-template-columns:minmax(0,1fr);gap:16px;padding-block:24px}
.story .w,.faq{grid-template-columns:minmax(0,1fr)}.faq{gap:10px}
.prod{grid-template-columns:minmax(0,1fr)}.gal{position:relative;top:auto;grid-template-columns:minmax(0,1fr);gap:10px;margin:0 -16px 24px}.gal-main{order:0;border-radius:0;height:auto;aspect-ratio:4/5}.gal-min{grid-auto-flow:column;grid-auto-columns:62px;overflow-x:auto;padding:4px 16px;scrollbar-width:none}.miga{margin-bottom:14px}
.k-prod .buy{position:sticky;bottom:0;z-index:10;margin:0 -16px;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));background:var(--bg);border-top:1px solid var(--line)}.elige{display:contents}.elige>*{margin-bottom:20px}.info{display:flex;flex-direction:column}
.carro-g{grid-template-columns:minmax(0,1fr)}.carro-g .caja{position:static}.carro,.compra,.pedido,.texto{padding-block:28px 56px}.lineas li{gap:10px 14px}
.compra .caja{margin:0 -16px;border-radius:0;padding:26px 16px 34px}
.pasos li{font-size:13px}.foot .w{padding-block:34px 44px}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
[data-f]{cursor:pointer}[data-f]:hover{outline:2px dashed #b5ff2b;outline-offset:4px}
`
  .replace(/\n/g, "");
