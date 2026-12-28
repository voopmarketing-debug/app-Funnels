// The only script of a store. Everything works without it; with it, choosing is quicker.
export const STORE_SCRIPT = `(function(){
var d=document;function $(s,c){return (c||d).querySelector(s);}function all(s,c){return Array.prototype.slice.call((c||d).querySelectorAll(s));}
d.addEventListener("click",function(e){var b=$(".burger[open]");if(b&&!b.contains(e.target))b.removeAttribute("open");});
var main=$(".gal-main"),min=all("[data-foto]");
function mark(i){min.forEach(function(a,n){if(n===i)a.setAttribute("aria-current","true");else a.removeAttribute("aria-current");});}
min.forEach(function(a,i){a.addEventListener("click",function(e){e.preventDefault();main.scrollTo({left:main.clientWidth*i,behavior:"smooth"});mark(i);});});
if(main&&min.length)main.addEventListener("scroll",function(){mark(Math.round(main.scrollLeft/Math.max(1,main.clientWidth)));},{passive:true});
var f=$(".elige");
if(f){
  var q=$("#cant",f),add=$("[data-add]",f),note=$("[data-quedan]",f),sets=all("fieldset",f),stock=null,top=q?+q.max:1;
  try{stock=JSON.parse(f.getAttribute("data-stock"));}catch(x){}
  function pick(){return sets.map(function(s){var c=$("input:checked",s);return c?c.value:null;});}
  function units(vals){if(!stock)return top;var k=vals.join("|");for(var i=0;i<stock.length;i++)if(stock[i][0]===k)return Math.min(50,stock[i][1]);return 0;}
  function paint(){
    var v=pick(),full=v.every(function(x){return x!==null;});
    sets.forEach(function(s,i){var o=$("[data-elegido]",s);if(o)o.textContent=v[i]||"";
      if(stock)all("label",s).forEach(function(l){var t=v.slice();t[i]=$("input",l).value;var some=stock.some(function(x){var p=x[0].split("|");return x[1]>0&&p.every(function(y,n){return t[n]===null||t[n]===y;});});l.className=some?"":"no";});});
    if(!q)return;var n=full?units(v):top;q.max=Math.max(1,n);if(+q.value>+q.max)q.value=q.max;
    if(add){add.disabled=full&&n<1;add.textContent=full&&n<1?"Agotado":"Agregar al carrito";}
    if(note&&stock){note.hidden=!(full&&n>0&&n<=5);note.textContent=n===1?"Queda la última unidad":"Quedan "+n+" unidades";}
  }
  f.addEventListener("change",paint);paint();
  function step(by){return function(){q.value=Math.min(+q.max,Math.max(1,(+q.value||1)+by));};}
  var less=$("[data-less]",f),more=$("[data-more]",f);if(less){less.addEventListener("click",step(-1));more.addEventListener("click",step(1));}
}
var c=$("[data-compra]");
if(c){
  var sub=+c.getAttribute("data-sub"),env=$("[data-envio]"),tot=$("[data-total]"),aparte=$("[data-aparte]"),pay=$("[data-pagar]"),model=tot.textContent;
  function cash(n){var s=String(Math.round(n)),sep=/^US/.test(model)?",":".";return model.replace(/[0-9][0-9.,]*/,s.replace(/\\B(?=(\\d{3})+(?!\\d))/g,sep));}
  function sum(){
    var s=$("[name=ship]:checked",c),m=$("[name=method]:checked",c),p=s?s.getAttribute("data-price"):"",take=!!s&&s.hasAttribute("data-recoge"),dir=$(".dir",c);
    env.textContent=p===""?"Por acordar":+p===0?"Gratis":cash(+p);tot.textContent=cash(sub+(+p||0));aparte.hidden=p!=="";
    dir.hidden=take;all("[data-dir]",dir).forEach(function(i){i.required=!take;});
    if(m&&!pay.disabled)pay.textContent=pay.getAttribute(m.value==="online"?"data-pagar":"data-pedir");
  }
  c.addEventListener("change",sum);sum();
  c.addEventListener("submit",function(){setTimeout(function(){pay.disabled=true;pay.textContent="Un momento…";},0);});
  addEventListener("pageshow",function(e){if(e.persisted)location.reload();});
}
if(parent!==window&&$("[data-f]"))d.addEventListener("click",function(e){var t=e.target.closest?e.target.closest("[data-f]"):null;if(!t)return;e.preventDefault();e.stopPropagation();parent.postMessage({tienda:t.getAttribute("data-f")},location.origin);},true);
})();`;
