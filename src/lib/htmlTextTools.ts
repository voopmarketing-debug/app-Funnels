import { FONT_OPTIONS } from "@/lib/websiteContent";

// The look of a text of the owner's HTML, changed from the editor: colour, letter, size, bold, italic… The text (or the
// words selected in it) is wrapped in the code as <fl-x style="…">: an element of our own, so no rule the page has for
// its spans touches it, and the code can still be read, edited and taken elsewhere.

const VALUE: Record<string, RegExp> = {
  color: /^#[0-9a-f]{6}$/,
  "-webkit-text-fill-color": /^#[0-9a-f]{6}$/,
  "font-family": /^'[A-Za-z0-9 ]{2,40}',(?:sans-)?serif$/,
  "font-size": /^[0-9](?:\.[0-9]{1,2})?em$/,
  "font-weight": /^(?:400|700)$/,
  "font-style": /^(?:normal|italic)$/,
  "text-decoration": /^(?:underline|none)$/,
  "text-transform": /^(?:uppercase|none)$/,
};

/** The style as it can go into the code, or null when it holds anything that is not one of ours. "" takes the look off. */
export function cleanTextStyle(style: string): string | null {
  const out: string[] = [];
  for (const part of style.split(";")) {
    if (!part.trim()) continue;
    const at = part.indexOf(":");
    const prop = part.slice(0, at).trim();
    const value = part.slice(at + 1).trim();
    if (at < 1 || !VALUE[prop]?.test(value)) return null;
    out.push(`${prop}:${value}`);
  }
  return out.join(";");
}

/** The fonts chosen for some text that the page may not load by itself. */
export function textFontsLink(code: string): string {
  const used = new Set([...code.matchAll(/<fl-x style="[^"]*font-family:'([A-Za-z0-9 ]+)'/g)].map((m) => m[1]).filter((f) => (FONT_OPTIONS as readonly string[]).includes(f)));
  if (used.size === 0) return "";
  return `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${[...used].map((f) => `family=${f.replace(/ /g, "+")}:wght@400;700`).join("&amp;")}&amp;display=swap">`;
}

/**
 * The bar over the text being edited (builder's frame only). It draws the change at once and tells the builder, which
 * saves it in the code with the same rules (see styleEditableText in lib/htmlText.ts). `window.__flText` is what the
 * editing script of lib/htmlBlock.ts uses.
 */
export function textToolsScript(section: number): string {
  return `<script>(function(){var S=${Math.max(0, Math.floor(section))},FONTS=${JSON.stringify(FONT_OPTIONS)};${TOOLS}})();</script>`;
}

const TOOLS = String.raw`
var d=document,cur=null,orig="",range=null,scale=1,bar=d.createElement("div"),css=d.createElement("style");
css.setAttribute("data-fl-own","");css.textContent="[data-fl-bar]{all:initial;position:fixed;z-index:2147483646;left:0;top:0;display:none;align-items:center;gap:3px;max-width:calc(100vw - 12px);box-sizing:border-box;padding:6px;border-radius:16px;background:#0b0d0b;box-shadow:0 0 0 1.5px #b5ff2b,0 16px 44px rgba(0,0,0,.45);transform-origin:0 0;font:600 14px/1 Inter,system-ui,sans-serif;color:#fff}[data-fl-bar] *{all:unset;box-sizing:border-box;font:600 14px/1 Inter,system-ui,sans-serif;color:#fff}[data-fl-bar] :is(button,label){display:inline-flex;height:36px;min-width:36px;align-items:center;justify-content:center;border-radius:11px;padding:0 9px;cursor:pointer;position:relative}[data-fl-bar] :is(button,label):hover{background:#2b312b}[data-fl-bar] .k{background:#b5ff2b;color:#0b0d0b;white-space:nowrap;padding:0 13px;margin-right:3px}[data-fl-bar] .k:hover{background:#c8ff63}[data-fl-bar] button[aria-pressed=true]{background:#b5ff2b;color:#0b0d0b}[data-fl-bar] :is(button,select,input):focus-visible{outline:2px solid #b5ff2b;outline-offset:1px}[data-fl-bar] select{height:36px;width:148px;border-radius:11px;padding:0 26px 0 10px;line-height:36px!important;background:#20241f url(\"data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 fill=%27none%27 stroke=%27white%27 stroke-width=%272%27%3E%3Cpath d=%27m2 4 4 4 4-4%27/%3E%3C/svg%3E\") right 9px center no-repeat;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}[data-fl-bar] option,[data-fl-bar] optgroup{all:revert;color:#0b0d0b;background:#fff}[data-fl-bar] input[type=color]{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}[data-fl-bar] i{width:20px;height:20px;border-radius:50%;box-shadow:0 0 0 2px #fff}[data-fl-bar] hr{width:1px;height:22px;margin:0 4px;background:#444b43}[data-fl-bar] output{min-width:44px;text-align:center;font-variant-numeric:tabular-nums}[data-fl-bar] .m{display:inline-flex;gap:3px}[data-fl-bar] .m button{min-width:26px;padding:0}[data-fl-bar] .m i{width:18px;height:18px;box-shadow:0 0 0 1.5px rgba(255,255,255,.55)}";
bar.setAttribute("data-fl-own","");bar.setAttribute("data-fl-bar","");bar.setAttribute("role","toolbar");bar.setAttribute("aria-label","Formato del texto");
function el(t,a,h){var e=d.createElement(t);for(var k in a)e.setAttribute(k,a[k]);if(h!==undefined)e.innerHTML=h;return e;}
var lk=el("button",{type:"button","class":"k",title:"Cambiar a dónde lleva este botón"},"Cambiar link"),font=el("select",{"aria-label":"Tipo de letra",title:"Tipo de letra"}),less=el("button",{type:"button",title:"Más pequeño","aria-label":"Más pequeño"},"A−"),size=el("output",{}),more=el("button",{type:"button",title:"Más grande","aria-label":"Más grande"},"A+"),
  color=el("label",{title:"Color"},"<i></i>"),pick=el("input",{type:"color","aria-label":"Color del texto"}),swatches=el("span",{"class":"m",role:"group","aria-label":"Colores de tu página"}),
  B=el("button",{type:"button",title:"Negrita","aria-label":"Negrita"},"B"),I=el("button",{type:"button",title:"Cursiva","aria-label":"Cursiva"},"I"),U=el("button",{type:"button",title:"Subrayado","aria-label":"Subrayado"},"U"),T=el("button",{type:"button",title:"Mayúsculas","aria-label":"Mayúsculas"},"TT"),off=el("button",{type:"button",title:"Quitar el formato"},"Quitar"),ok=el("button",{type:"button",title:"Guardar el texto"},"Listo");
B.style.fontWeight="900";I.style.fontStyle="italic";U.style.textDecoration="underline";
color.appendChild(pick);[lk,font,less,size,more,el("hr"),color,swatches,el("hr"),B,I,U,T,el("hr"),off,ok].forEach(function(x){bar.appendChild(x);});
d.head.appendChild(css);d.documentElement.appendChild(bar);

function hex(c){var m=/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/.exec(c);if(!m||m[4]==="0")return "";return "#"+[m[1],m[2],m[3]].map(function(n){return (+n+256).toString(16).slice(1);}).join("");}
function mine(){var s=d.fonts?Array.from(d.fonts).map(function(f){return f.family.replace(/["']/g,"");}):[];return s.filter(function(f,i){return /^[A-Za-z0-9 ]{2,40}$/.test(f)&&s.indexOf(f)===i;}).slice(0,12);}
function fonts(){
  var own=mine();font.textContent="";font.appendChild(new Option("Letra de la página",""));
  function group(n,l){if(!l.length)return;var g=el("optgroup",{label:n});l.forEach(function(f){g.appendChild(new Option(f,f));});font.appendChild(g);}
  group("De tu página",own);group("Otras",FONTS.filter(function(f){return own.indexOf(f)<0;}));
}
function palette(){
  var n={};Array.prototype.slice.call(d.querySelectorAll("body *"),0,700).forEach(function(e){if(e.closest("[data-fl-own]"))return;var c=getComputedStyle(e);[hex(c.color),hex(c.backgroundColor)].forEach(function(h){if(h)n[h]=(n[h]||0)+1;});});
  var top=Object.keys(n).sort(function(a,b){return n[b]-n[a];}).slice(0,5);swatches.textContent="";
  top.forEach(function(h){var b=el("button",{type:"button",title:h,"aria-label":"Color "+h},"<i></i>");b.firstChild.style.background=h;b.addEventListener("click",function(){set({color:h,"-webkit-text-fill-color":h});});swatches.appendChild(b);});
}
function link(f){if(FONTS.indexOf(f)<0||mine().indexOf(f)>-1||d.querySelector('link[data-f="'+f+'"]'))return;var l=el("link",{rel:"stylesheet","data-f":f,"data-fl-own":"",href:"https://fonts.googleapis.com/css2?family="+f.replace(/ /g,"+")+":wght@400;700&display=swap"});d.head.appendChild(l);}

/* The wrapper that holds exactly this text, if it already has a look of its own. */
function wrap(e){var p=e.parentNode;return p&&p.tagName==="FL-X"&&p.childNodes.length===1?p:null;}
function read(w){var m={};(w&&w.getAttribute("style")||"").split(";").forEach(function(x){var i=x.indexOf(":");if(i>0)m[x.slice(0,i)]=x.slice(i+1);});return m;}
function write(m){return Object.keys(m).map(function(k){return k+":"+m[k];}).join(";");}
function picked(){
  var n=(cur.textContent||"").length;if(!range||range[0]===range[1])return[0,n];return range;
}
function piece(){
  var t=cur.textContent||"",p=picked(),a=p[0],b=p[1];while(a<b&&/\s/.test(t[a]))a++;while(b>a&&/\s/.test(t[b-1]))b--;
  return{t:t,a:a,b:b,whole:!t.slice(0,a).trim()&&!t.slice(b).trim()};
}
function hold(a,b){
  cur.focus({preventScroll:true});var t=cur.firstChild,r=d.createRange();if(!t||t.nodeType!==3)r.selectNodeContents(cur);else{r.setStart(t,Math.min(a,t.length));r.setEnd(t,Math.min(b,t.length));}
  var g=getSelection();g.removeAllRanges();g.addRange(r);
}
function set(patch,clear){
  if(!cur)return;var p=piece();if(p.a>=p.b)return;
  var w=p.whole?wrap(cur):null,m=clear?{}:read(w),k;for(k in patch){if(patch[k]===null)delete m[k];else m[k]=patch[k];}
  var style=write(m),changed=p.t!==orig;
  if(!style&&!w&&!changed)return;
  var index=+cur.getAttribute("data-fl-t");
  try{top.postMessage({flHtmlStyle:true,section:S,index:index,text:p.t,changed:changed,from:p.a,to:p.b,style:style},"*");}catch(x){}
  if(w){if(style)w.setAttribute("style",style);else{w.parentNode.insertBefore(cur,w);w.remove();}}
  else if(style){
    var x=d.createElement("fl-x");x.setAttribute("style",style);
    if(p.whole){cur.parentNode.insertBefore(x,cur);x.appendChild(cur);}
    else{
      var left=p.t.slice(0,p.a),right=p.t.slice(p.b),extra=(left.trim()?1:0)+(right.trim()?1:0),box=cur.parentNode,next;
      d.querySelectorAll("[data-fl-t]").forEach(function(e){var i=+e.getAttribute("data-fl-t");if(i>index)e.setAttribute("data-fl-t",i+extra);});
      function part(t,i){if(!t)return null;if(!t.trim())return d.createTextNode(t);var s=d.createElement("span");s.setAttribute("data-fl-t",i);s.textContent=t;return s;}
      var n=index,l=part(left,n);if(l&&l.nodeType===1)n++;
      if(l)box.insertBefore(l,cur);box.insertBefore(x,cur);next=part(right,n+1);if(next)box.insertBefore(next,cur.nextSibling);
      cur.textContent=p.t.slice(p.a,p.b);cur.setAttribute("data-fl-t",n);x.appendChild(cur);range=null;
    }
  }
  /* Moving the text in the page takes the cursor out of it: back, with the same letters selected. */
  hold(p.whole?p.a:0,p.whole?p.b:cur.textContent.length);
  orig=cur.textContent;window.__flText.saved(orig);show();
}
function show(){
  if(!cur)return;var c=getComputedStyle(cur),m=read(wrap(cur)),em=parseFloat(m["font-size"]||"1"),h=hex(c.webkitTextFillColor)||hex(c.color)||"#000000";
  B.setAttribute("aria-pressed",+c.fontWeight>=600);I.setAttribute("aria-pressed",c.fontStyle==="italic");U.setAttribute("aria-pressed",m["text-decoration"]==="underline");T.setAttribute("aria-pressed",c.textTransform==="uppercase");
  size.textContent=Math.round(em*100)+"%";color.firstChild.style.background=h;pick.value=h;
  var f=/^'([^']+)'/.exec(m["font-family"]||"");font.value=f?f[1]:"";off.style.display=wrap(cur)?"":"none";lk.style.display=window.__flText.hasLink(cur)?"":"none";place();
}
function place(){
  if(!cur)return;bar.style.display="inline-flex";bar.style.transform="scale("+1/scale+")";
  var r=cur.getBoundingClientRect(),b=bar.getBoundingClientRect(),y=r.top-b.height-12;if(y<6)y=r.bottom+12;if(y+b.height>innerHeight-6)y=Math.max(6,Math.min(innerHeight-b.height-6,r.top-b.height-12));
  bar.style.left=Math.max(6,Math.min(innerWidth-b.width-6,r.left))+"px";bar.style.top=y+"px";
}
function step(by){var em=parseFloat(read(piece().whole?wrap(cur):null)["font-size"]||"1"),n=Math.round(Math.min(4,Math.max(.4,em+by))*100)/100;set({"font-size":n===1?null:n+"em"});}
function flip(k,on,offv){return function(){var now=this.getAttribute("aria-pressed")==="true",o={};o[k]=now?offv:on;set(o);};}
bar.addEventListener("mousedown",function(e){if(!e.target.closest("select,input"))e.preventDefault();});
less.addEventListener("click",function(){step(-.1);});more.addEventListener("click",function(){step(.1);});
B.addEventListener("click",flip("font-weight","700","400"));I.addEventListener("click",flip("font-style","italic","normal"));U.addEventListener("click",flip("text-decoration","underline",null));T.addEventListener("click",flip("text-transform","uppercase","none"));
off.addEventListener("click",function(){set({},true);});ok.addEventListener("click",function(){window.__flText.done();});lk.addEventListener("click",function(){window.__flText.link();});
font.addEventListener("change",function(){var f=font.value;if(f)link(f);set({"font-family":f?"'"+f+"',sans-serif":null});cur&&cur.focus();});
pick.addEventListener("input",function(){color.firstChild.style.background=pick.value;var w=cur&&piece().whole&&wrap(cur);if(w){w.style.color=pick.value;w.style.webkitTextFillColor=pick.value;}});
pick.addEventListener("change",function(){var w=cur&&wrap(cur);if(w){var m=read(w);delete m["-webkit-text-fill-color"];delete m.color;["-webkit-text-fill-color","color"].forEach(function(k){w.style.removeProperty(k);});}set({color:pick.value,"-webkit-text-fill-color":pick.value});});
d.addEventListener("selectionchange",function(){
  if(!cur)return;var g=getSelection();if(!g.rangeCount)return;var r=g.getRangeAt(0);if(!cur.contains(r.startContainer)||!cur.contains(r.endContainer))return;
  function at(n,o){var x=d.createRange();x.selectNodeContents(cur);x.setEnd(n,o);return x.toString().length;}
  range=[at(r.startContainer,r.startOffset),at(r.endContainer,r.endOffset)];
});
addEventListener("scroll",place,{passive:true,capture:true});addEventListener("resize",place);
addEventListener("message",function(e){if(e.data&&typeof e.data.flZoom==="number"&&e.data.flZoom>.2){scale=e.data.flZoom;place();}});
var ready=0;
window.__flText={saved:function(){},done:function(){},link:function(){},hasLink:function(){return false;},
  open:function(e){cur=e;orig=e.textContent||"";range=null;if(!ready){ready=1;fonts();palette();}show();},
  close:function(){cur=null;bar.style.display="none";},
  has:function(n){return !!(n&&n.closest&&n.closest("[data-fl-bar]"));}};
`;
