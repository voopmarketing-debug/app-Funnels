// What the owner's own HTML needs to behave inside its isolated frame as it does when the file is opened alone.
// The frame has no origin of its own (that is what keeps its code away from the platform), and that breaks things
// pages do every day: reading localStorage throws and stops the rest of the script (no sliders, no animations), links to
// a section open a new tab, and YouTube refuses to play. This script goes first in the frame's document and fixes that.
// Fixed text: nothing of the page goes into it.

/** What the page's frame may do besides running its code. */
export const FRAME_ALLOW = "autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; accelerometer; gyroscope; web-share";

export const FRAME_RUNTIME = String.raw`<script data-fl-runtime>(function(){
var d=document,w=window;
function mem(){var m={};return{getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null;},setItem:function(k,v){m[String(k)]=String(v);},removeItem:function(k){delete m[String(k)];},clear:function(){m={};},key:function(i){return Object.keys(m)[i]||null;},get length(){return Object.keys(m).length;}};}
["localStorage","sessionStorage"].forEach(function(n){try{w[n].length;}catch(e){try{Object.defineProperty(w,n,{value:mem(),configurable:true});}catch(x){}}});
try{void d.cookie;}catch(e){var jar={};try{Object.defineProperty(d,"cookie",{configurable:true,get:function(){return Object.keys(jar).map(function(k){return k+"="+jar[k];}).join("; ");},set:function(v){var p=String(v).split(";")[0],i=p.indexOf("=");if(i>0)jar[p.slice(0,i).trim()]=p.slice(i+1);}});}catch(x){}}

w.addEventListener("click",function(e){
  if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey)return;
  var a=e.target&&e.target.closest?e.target.closest("a[href]"):null;if(!a)return;
  var h=a.getAttribute("href")||"";if(h.charAt(0)!=="#")return;
  e.preventDefault();jump(h);
});
function jump(h){
  var id=h.slice(1);try{id=decodeURIComponent(id);}catch(x){}
  var el=id?d.getElementById(id)||d.getElementsByName(id)[0]:null;
  if(!el){if(!id||id==="top"){w.scrollTo(0,0);go(0);}return;}
  try{if(w.location.hash!==h)w.location.hash=h;}catch(x){}
  el.scrollIntoView();go(el.getBoundingClientRect().top+w.scrollY);
}
function go(y){try{if(w.parent!==w)w.parent.postMessage({flGo:y},"*");}catch(x){}}
w.addEventListener("message",function(e){var m=e.data;if(m&&typeof m.flVh==="number"&&m.flVh>0)d.documentElement.style.setProperty("--fl-vh",(m.flVh/100)+"px");});

function rules(el){
  var out="";
  function walk(list){for(var i=0;i<list.length;i++){var r=list[i];if(r.type===1){try{if(el.matches(r.selectorText))out+=r.style.cssText+";";}catch(x){}}else if(r.type===4){if(w.matchMedia(r.media.mediaText).matches)walk(r.cssRules);}else if(r.type!==7&&r.cssRules)walk(r.cssRules);}}
  for(var i=0;i<d.styleSheets.length;i++){try{walk(d.styleSheets[i].cssRules);}catch(x){}}
  return out;
}

var CLIP=/\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i;
function play(v){v.muted=true;v.setAttribute("muted","");v.setAttribute("playsinline","");try{var p=v.play();if(p&&p.catch)p.catch(function(){});}catch(x){}}
function clip(im){
  var s=im.getAttribute("src")||"";if(im.__fl||!CLIP.test(s)||!im.parentNode)return;im.__fl=1;
  var v=d.createElement("video"),own="",box=im.parentNode;
  v.setAttribute("data-fl-clip","");v.__flOf=im;im.__flClip=v;v.className=im.className;if(im.alt)v.setAttribute("aria-label",im.alt);
  v.loop=true;v.autoplay=true;v.setAttribute("loop","");v.setAttribute("autoplay","");v.preload="auto";v.src=s;
  function inline(){var t="";for(var i=0;i<im.style.length;i++){var k=im.style[i];if(k!=="display")t+=k+":"+im.style.getPropertyValue(k)+";";}return t;}
  function paint(){v.style.cssText="object-fit:cover;max-width:100%;"+own+inline();}
  function read(){own=rules(im);paint();}
  read();box.insertBefore(v,im);
  im.style.setProperty("display","none","important");im.removeAttribute("srcset");im.setAttribute("data-fl-src",s);im.removeAttribute("src");
  v.addEventListener("loadeddata",function(){im.dispatchEvent(new Event("load"));setTimeout(read,30);setTimeout(read,1200);},{once:true});
  if(w.MutationObserver){new MutationObserver(paint).observe(im,{attributes:true,attributeFilter:["style"]});new MutationObserver(read).observe(box,{attributes:true,attributeFilter:["class"]});}
  w.addEventListener("resize",read);play(v);
}
w.addEventListener("error",function(e){if(e.target&&e.target.__fl)e.stopImmediatePropagation();},true);

var PLAYER=/^(?:https?:)?\/\/(?:www\.)?(?:youtube(?:-nocookie)?\.com\/embed\/|player\.vimeo\.com\/video\/|fast\.wistia\.(?:net|com)\/embed\/iframe\/|loom\.com\/embed\/)/i;
function size(n){return /^\d+$/.test(n)?n+"px":n;}
function player(f){
  var s=f.getAttribute("src")||"";if(f.__fl||!PLAYER.test(s)||!f.parentNode)return;f.__fl=1;
  if(s.indexOf("//")===0)s="https:"+s;
  var b=d.createElement("button"),y=/youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})/i.exec(s),W=f.getAttribute("width"),H=f.getAttribute("height");
  b.type="button";b.__flPlayer=1;b.className=f.className;b.setAttribute("aria-label","Reproducir video"+(f.title?": "+f.title:""));
  b.style.cssText="display:inline-block;border:0;padding:0;"+(W?"width:"+size(W)+";":"width:300px;")+(W&&H&&/^\d+$/.test(W+H)?"aspect-ratio:"+W+"/"+H+";":"height:"+(H?size(H):"150px")+";")+"max-width:100%;"+rules(f)+f.style.cssText+";cursor:pointer;background:#0b0b0f"+(y?" url(https://i.ytimg.com/vi/"+y[1]+"/hqdefault.jpg) center/cover":"")+";";
  b.innerHTML='<svg viewBox="0 0 68 68" width="68" height="68" aria-hidden="true" style="display:block;margin:auto;filter:drop-shadow(0 4px 14px rgba(0,0,0,.45))"><circle cx="34" cy="34" r="32" fill="#fff"/><path d="M28 22v24l19-12Z" fill="#0b0b0f"/></svg>';
  b.addEventListener("click",function(){try{w.parent.postMessage({flVideo:s},"*");}catch(x){}});
  f.parentNode.replaceChild(b,f);
}

/* Pictures and clips the owner changed from the editor: the code stays as it was and the new one takes its place. */
var swaps=w.__flSwaps||[];try{delete w.__flSwaps;}catch(x){}
function key(u){if(/^data:/i.test(u))return "data:"+u.length+":"+u.slice(-40);try{return new URL(u,d.baseURI).href;}catch(x){return u;}}
function mine(e){return e.hasAttribute("data-fl-t")||e.hasAttribute("data-fl-own")||e.hasAttribute("data-fl-clip");}
function path(el){
  var out=[];
  while(el&&el!==d.documentElement){
    if(el.id&&!/\d{4}/.test(el.id)&&d.getElementById(el.id)===el){out.unshift("#"+el.id);break;}
    var n=0,s=el;while((s=s.previousElementSibling))if(s.tagName===el.tagName&&!mine(s))n++;
    out.unshift(el.tagName.toLowerCase()+":"+n);el=el.parentElement;
  }
  return out.join(">");
}
function find(p){
  var parts=p.split(">"),el=d.documentElement,i=0;
  if(parts[0].charAt(0)==="#"){el=d.getElementById(parts[0].slice(1));i=1;}
  for(;el&&i<parts.length;i++){var q=parts[i].split(":"),n=+q[1],c=el.firstElementChild;el=null;for(;c;c=c.nextElementSibling)if(c.tagName.toLowerCase()===q[0]&&!mine(c)&&n--===0){el=c;break;}}
  return el;
}
function swap(k,u,p){var all=null;for(var i=0;i<swaps.length;i++){var s=swaps[i];if(s.k===k&&s.u===u){if(s.p===p)return s.t;if(!s.p)all=s.t;}}return all;}
function put(el,k){
  var a=el.getAttribute("src"),from=null;
  if(!a&&k==="video"){from=el.querySelector("source[src]");a=from&&from.getAttribute("src");}
  if(!a||a===el.__flT)return;
  el.__flK=k;el.__flU=key(a);el.__flA=a;el.__flT=null;
  var t=swaps.length?swap(k,el.__flU,path(el)):null;if(!t)return;
  el.__flT=t;
  if(el.hasAttribute("srcset")){el.__flSet=el.getAttribute("srcset");el.removeAttribute("srcset");}
  if(el.parentNode&&el.parentNode.tagName==="PICTURE")Array.prototype.forEach.call(el.parentNode.querySelectorAll("source"),function(x){x.setAttribute("data-fl-set",x.getAttribute("srcset")||"");x.removeAttribute("srcset");});
  el.setAttribute("src",t);if(k==="video"){el.load();if(el.hasAttribute("autoplay"))play(el);}
}
function back(el){
  if(el.__flClip){el.__flClip.remove();el.__flClip=null;el.__fl=0;el.style.removeProperty("display");}
  if(el.__flT||!el.getAttribute("src")){el.__flT=null;if(el.__flSet){el.setAttribute("srcset",el.__flSet);el.__flSet=null;}el.setAttribute("src",el.__flA);}
}
var BG={bg:null,before:"::before",after:"::after"},sheet=null;
function urls(v){var m,out=[],re=/url\("((?:[^"\\]|\\.)*)"\)/g;while((m=re.exec(v)))out.push([m[0],m[1]]);return out;}
function backs(){
  swaps.forEach(function(s,i){
    if(!(s.k in BG)||s.done)return;var el=find(s.p);if(!el)return;
    var v=getComputedStyle(el,BG[s.k]).backgroundImage,hit=urls(v).filter(function(x){return key(x[1])===s.u;})[0];if(!hit)return;
    s.done=1;el.__flB=el.__flB||{};el.__flB[s.k]={u:s.u,t:s.t};
    if(!sheet){sheet=d.createElement("style");sheet.setAttribute("data-fl-own","");(d.head||d.documentElement).appendChild(sheet);}
    var id=(el.getAttribute("data-fl-bg")||"")+" "+i;el.setAttribute("data-fl-bg",id.trim());
    var sel='[data-fl-bg~="'+i+'"]'+(BG[s.k]||"");
    if(CLIP.test(s.t)&&s.k==="bg"){
      var rest=v.replace(hit[0],"none"),box=d.createElement("div"),c=d.createElement("video");
      box.setAttribute("data-fl-own","");box.style.cssText="position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none;border-radius:inherit";
      c.loop=true;c.setAttribute("loop","");c.setAttribute("autoplay","");c.src=s.t;c.style.cssText="width:100%;height:100%;object-fit:cover;display:block";
      var veil=d.createElement("div");veil.style.cssText="position:absolute;inset:0";veil.style.backgroundImage=rest;
      box.appendChild(c);box.appendChild(veil);el.insertBefore(box,el.firstChild);el.style.isolation="isolate";if(getComputedStyle(el).position==="static")el.style.position="relative";el.__flBox=box;play(c);
      sheet.textContent+=sel+"{background-image:none!important}";
    }else sheet.textContent+=sel+"{background-image:"+v.replace(hit[0],'url("'+s.t+'")')+"!important}";
  });
}
function apply(list){
  Array.prototype.forEach.call(d.querySelectorAll("img,video"),function(el){if(el.__flK)back(el);});
  Array.prototype.forEach.call(d.querySelectorAll("[data-fl-bg]"),function(el){el.removeAttribute("data-fl-bg");el.__flB=null;if(el.__flBox){el.__flBox.remove();el.__flBox=null;}});
  if(sheet)sheet.textContent="";
  swaps=list;scan(d);backs();
}
/* How opaque it is on screen, 0 to 1: of two photos fading into each other, the one that shows more is the one meant. */
function seen(el){if(getComputedStyle(el).visibility==="hidden")return 0;for(var o=1;el&&el!==d.documentElement;el=el.parentElement)o*=parseFloat(getComputedStyle(el).opacity);return o;}
/* What picture, clip or background an element shows; null when none. */
function media(el){
  if(mine(el))return null;
  if(el.__flOf)el=el.__flOf;
  if((el.tagName==="IMG"||el.tagName==="VIDEO")&&el.__flK)return{el:el,box:el.__flClip||el,k:el.__flK,u:el.__flU,now:el.__flT||key(el.__flA),changed:!!el.__flT};
  for(var k in BG){var v=getComputedStyle(el,BG[k]).backgroundImage,b=el.__flB&&el.__flB[k],x=v&&urls(v)[0];if(b||x)return{el:el,box:el,k:k,u:b?b.u:key(x[1]),now:b?b.t:key(x[1]),changed:!!b};}
  return null;
}

/* Where the buttons go, when the owner chose it from the editor. The page's scripts often set the addresses as it opens
   (or draw the button later): whatever they put, the chosen one stays. */
var hrefs=w.__flLinks||[];try{delete w.__flLinks;}catch(x){}
function linkable(el){return !!el&&(el.tagName==="A"||el.tagName==="BUTTON")&&!el.__flPlayer&&!mine(el)&&el.id!=="fl-steps-btn";}
function href(el){return el.tagName==="BUTTON"?"button":(el.getAttribute("href")||"").trim()||"#";}
function aim(el){
  if(!linkable(el))return;var u=href(el),t=null,p;
  if(u!=="button"&&el.__flLT&&u===el.__flLT)return;
  p=path(el);for(var i=0;i<hrefs.length;i++){var s=hrefs[i];if(s.u===u){if(s.p===p){t=s.t;break;}if(!s.p)t=s.t;}}
  el.__flLU=t?u:null;el.__flLT=t;if(!t||u==="button")return;
  if(el.__flTg===undefined)el.__flTg=el.getAttribute("target");
  if(/^https?:/i.test(t)){el.setAttribute("target","_blank");el.setAttribute("rel","noopener");}else el.removeAttribute("target");
  el.setAttribute("href",t);
}
function aimAll(list){
  var l=d.querySelectorAll("a,button");
  Array.prototype.forEach.call(l,function(el){if(!el.__flLT)return;if(el.tagName==="A"){el.setAttribute("href",el.__flLU);if(el.__flTg)el.setAttribute("target",el.__flTg);else el.removeAttribute("target");}el.__flLT=el.__flLU=null;});
  hrefs=list;Array.prototype.forEach.call(l,aim);
}
/* A button that did something in the page (or a "#" its script listens to) only goes to its link now. */
w.addEventListener("click",function(e){
  if(w.__flEditing||e.button||!e.target||!e.target.closest)return;
  var a=e.target.closest("a,button"),t=a&&a.__flLT;if(!t)return;
  var was=a.__flLU,here=t.charAt(0)==="#";
  if(was!=="button"&&!/^(#|javascript:)/i.test(was)||here&&/^#./.test(was))return;
  e.stopImmediatePropagation();
  if(here){e.preventDefault();jump(t);}
  else if(a.tagName==="BUTTON"){e.preventDefault();var x=d.createElement("a");x.setAttribute("data-fl-own","");x.href=t;if(/^https?:/i.test(t))x.target="_blank";x.rel="noopener";d.body.appendChild(x);x.click();x.remove();}
},true);
w.__flMedia={media:media,seen:seen,path:path,apply:apply,linkable:linkable,aim:aimAll,was:function(a){return a.__flLU||href(a);},goes:function(a){return a.__flLT||href(a);},aimed:function(a){return !!a.__flLT;}};

function each(n,q,fn){if(n.matches&&n.matches(q))fn(n);if(n.querySelectorAll)Array.prototype.forEach.call(n.querySelectorAll(q),fn);}
function scan(n){each(n,"img",function(x){if(!x.__fl)put(x,"img");clip(x);});each(n,"video",function(x){if(!x.closest("[data-fl-own]")&&!x.__flOf)put(x,"video");});each(n,"iframe",player);each(n,"video[autoplay]",play);if(hrefs.length)each(n,"a,button",aim);if(swaps.length)backs();}
if(w.MutationObserver)new MutationObserver(function(l){l.forEach(function(m){if(m.type==="attributes")scan(m.target);else Array.prototype.forEach.call(m.addedNodes,function(n){if(n.nodeType===1)scan(n);});});}).observe(d,{childList:true,subtree:true,attributes:true,attributeFilter:["src","href"]});
d.addEventListener("DOMContentLoaded",function(){scan(d);});w.addEventListener("load",backs);
})();</script>`;

/** The changes of pictures and links of a block, before the runtime (which reads them as it starts). */
export function swapsScript(swaps: { k: string; u: string; p: string; t: string }[] | undefined, hrefs?: { u: string; p: string; t: string }[]): string {
  const json = (list: object[]) => JSON.stringify(list).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  const code = (swaps?.length ? `window.__flSwaps=${json(swaps.map(({ k, u, p, t }) => ({ k, u, p, t })))};` : "") + (hrefs?.length ? `window.__flLinks=${json(hrefs.map(({ u, p, t }) => ({ u, p, t })))};` : "");
  return code && `<script data-fl-runtime>${code}</script>`;
}

/**
 * For a frame that grows to the height of its content: there "100vh" means the height of the frame, so a full-screen
 * section makes the frame grow, which makes the section grow… The visitor's real screen is used instead (`--fl-vh`).
 */
export function screenUnits(code: string): string {
  const swap = (css: string) => css.replace(/(\d*\.?\d+)([sdl]?)vh\b/gi, "calc(var(--fl-vh,8px)*$1)");
  return code
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, a: string, css: string, z: string) => a + swap(css) + z)
    .replace(/(\sstyle=")([^"]*)(")/gi, (_, a: string, css: string, z: string) => a + swap(css) + z);
}

/**
 * On a phone a whole page only goes up and down. Pages say so with `overflow-x: hidden` on their body, but an iPhone does
 * not listen to that inside a frame: anything a little wider than the screen lets the page slide sideways under the
 * finger. Cut at the body (`clip`, which keeps sticky headers working), there is nothing left to slide to. While the page
 * holds its own scroll (a menu or a window open), it is left alone.
 */
export const PHONE_WIDTH = `<style data-fl-own>@media(max-width:1024px){html:not(:has(>body[style*="overflow"])){overflow-x:hidden!important;overscroll-behavior-x:none}html:not(:has(>body[style*="overflow"]))>body{overflow-x:clip!important}}</style>`;

/**
 * A page that asks whether the device wants less motion gets a "no": its own animations always run. Only when the owner
 * chose it for the page, and in the editor (where they have to see what they made, whatever their computer is set to).
 */
export const MOTION_SCRIPT = String.raw`<script data-fl-runtime>(function(){var m=window.matchMedia;if(!m)return;window.matchMedia=function(q){return m.call(window,String(q).replace(/\(\s*prefers-reduced-motion\s*(?::\s*(reduce|no-preference)\s*)?\)/gi,function(_,v){return v&&v.toLowerCase()==="no-preference"?"(min-width:0px)":"(max-width:0px)";}));};})();</script>`;

/** The same for the styles of the page. */
export function alwaysMoving(code: string): string {
  return code.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, a: string, css: string, z: string) =>
    a + css.replace(/\(\s*prefers-reduced-motion\s*(?::\s*(reduce|no-preference)\s*)?\)/gi, (_m, v?: string) => (v?.toLowerCase() === "no-preference" ? "(min-width:0px)" : "(max-width:0px)")) + z,
  );
}
