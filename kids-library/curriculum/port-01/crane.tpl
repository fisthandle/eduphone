<!doctype html>
<html lang="pl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>Dźwig w porcie</title>
<style>
*{box-sizing:border-box} body{margin:0;background:#e6eeed;color:#17384b;font:16px/1.35 system-ui,sans-serif}
main{width:min(100%,480px);margin:auto;background:#fbfaf4;min-height:100svh;padding:14px;display:grid;align-content:center;gap:12px}
header,footer,.pair{display:flex;align-items:center;gap:9px}header b{margin-right:auto;font-size:19px}
button{color:inherit;min-width:50px;min-height:50px;font:inherit;background:white;border:2px solid #d5e0dc;border-radius:17px;cursor:pointer;touch-action:manipulation;display:grid;place-items:center;padding:6px;flex:1}
header button,footer button{flex:0 0 52px;font-weight:650}button:active{transform:scale(.97)}
button[aria-pressed=true]{background:#dcf4ea;border-color:#14786a}
button:focus-visible{outline:3px solid #cd531c}
button svg{width:34px;height:32px}.pair svg{width:100%;height:62px}#scene{border-radius:24px;width:100%;display:block}
#say{font-size:17px;min-height:3.95em;font-weight:600;display:flex;align-items:center;padding:0 6px}
footer #next{background:#166a65;color:white;border-color:#166a65;flex:1}#mode{color:#576976;text-align:center;font-size:12px}
[hidden]{display:none!important}
#body,#hoist,#left,#right{transition:transform .32s ease}#body{transform-origin:182px 240px}#body.tilt{transform:rotate(5deg)}
#results{display:flex;justify-content:center;gap:8px}#results span{width:9px;height:9px;border-radius:9px;background:#b8cac9}#results .now{width:22px;background:#13675d}
@media(max-height:700px){main{gap:7px;padding:8px}.pair svg{height:44px}#say{font-size:15px;min-height:3.2em}#scene{max-height:36svh}}
@media(orientation:landscape) and (min-width:570px){main{width:min(100%,870px);grid-template-columns:1.1fr 1fr;grid-template-rows:auto auto auto auto auto auto;gap:6px}header,#results,#mode{grid-column:1/-1}#scene{grid-column:1;grid-row:2/6;align-self:center}#say,.pair,footer{grid-column:2}.pair svg{height:42px}#say{font-size:15px;min-height:3em}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
<main>
<header><b>Port • Dźwig</b>
<button id="speak" aria-label="Powtórz głos">
<svg viewBox="0 0 32 32" fill="#17384b"><path d="M3 11H9L17 4V28L9 21H3Z"/><path d="M21 10Q27 16 21 22M25 5Q35 16 25 27" fill="none" stroke="#17384b" stroke-width="2.6" stroke-linecap="round"/></svg></button>
<button id="language" aria-label="Zmień język">PL</button></header>
<svg id="scene" viewBox="0 0 400 270" role="img" aria-label="Dźwig, podpory i zawieszona skrzynia">
<defs>
<pattern id="strip" patternUnits="userSpaceOnUse" width="13" height="14" patternTransform="rotate(32)"><path fill="#fcb743" d="M0 0H7V14H0Z"/></pattern>
<pattern id="truss" width="36" height="18" patternUnits="userSpaceOnUse"><path d="M0 18L18 0L36 18" fill="none" stroke="#ad5b17" stroke-width="3"/></pattern>
</defs>
<rect width="400" height="270" fill="#d9efef"/>
<circle cx="308" cy="50" r="31" fill="#ffe4a8"/>
<path fill="#fff" opacity=".8" d="M15 66Q15 52 33 51Q46 25 66 49Q86 46 92 66Z M220 35Q218 25 233 23Q248 3 260 25Q277 20 279 35Z"/>
<path fill="#a2c9ca" d="M0 196V146H32V178H55V160L80 146V166L103 146V196H274V157H318V178H365V144H400V226H0Z"/>
<path fill="#86c2c7" d="M0 199H400V241H0Z"/><path d="M4 213H34M251 216H298M73 221H104M366 205H392" stroke="#e1f3f5" stroke-width="3" stroke-linecap="round"/>
<path fill="#cfb997" d="M0 240H400V270H0Z"/><path stroke="#17384b" stroke-width="5" d="M0 242H400"/>
<g id="mirrorView"><g id="body">
<path stroke="#17384b" fill="none" stroke-width="3" d="M45 77L150 40L345 77"/>
<rect x="142" y="38" width="16" height="158" rx="4" fill="#17384b"/>
<rect x="132" y="93" width="36" height="84" rx="6" fill="#ec9a24"/>
<path d="M140 107H160L140 125H160L140 143H160" fill="none" stroke="#ac5717" stroke-width="4" stroke-linejoin="round"/>
<rect x="36" y="71" width="326" height="20" rx="4" fill="#ffb535"/>
<rect x="38" y="72" width="322" height="18" fill="url(#truss)"/>
<rect x="38" y="91" width="46" height="23" rx="3" fill="#17384b"/>
<g id="hoist" style="transform:translateX(342px)">
<rect x="-15" y="82" width="30" height="15" rx="5" fill="#17384b"/>
<path d="M0 94V146L-20 162H20L0 146" stroke="#17384b" stroke-width="3" fill="none"/>
<rect x="-22" y="160" width="44" height="39" rx="4" fill="#ce572d" stroke="#8b3f1c" stroke-width="2"/>
<path d="M-13 166V193 M0 166V193 M13 166V193" stroke="#ffac59" stroke-width="6"/>
</g>
<rect x="87" y="149" width="48" height="51" rx="9" fill="#167369"/>
<path fill="#d9f9f9" d="M95 158H123V180H95Z"/><path fill="#a2d4d7" d="M95 158H113L95 175Z"/>
<rect x="77" y="188" width="109" height="24" rx="5" fill="#17384b"/>
<rect x="79" y="188" width="106" height="10" rx="2" fill="url(#strip)"/>
<path id="bar" d="M118 211H182" stroke="#167369" stroke-width="10" stroke-linecap="round"/>
<g id="left" style="transform:translateX(118px)"><path d="M0 208V235" stroke="#17384b" stroke-width="9"/><rect x="-8" y="232" width="16" height="8" rx="3" fill="#167369"/></g>
<g id="right" style="transform:translateX(182px)"><path d="M0 208V235" stroke="#17384b" stroke-width="9"/><rect x="-8" y="232" width="16" height="8" rx="3" fill="#167369"/></g>
</g></g></svg>
<div id="say" aria-live="polite"></div>
<div class="pair" id="span"></div><div class="pair" id="reach"></div>
<footer>
<button id="reset" aria-label="Zacznij próbę od nowa"><svg viewBox="0 0 32 32" stroke="currentColor" fill="none" stroke-width="3" stroke-linejoin="round"><path d="M6 13A11 11 0 1 1 7 23M5 4V14H15"/></svg></button>
<button id="hint" aria-label="Podpowiedź"><svg viewBox="0 0 32 32" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path fill="#ffcb64" d="M12 23C12 18 6 18 6 11A10 10 0 0 1 26 11C26 18 20 19 20 23Z"/><path d="M12 26H20M14 30H18"/></svg></button>
<button id="next" aria-label="Następny wariant"><svg viewBox="0 0 34 32" fill="none" stroke="currentColor" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16H29M18 5L29 16L18 27"/></svg></button>
</footer>
<div id="results" aria-hidden="true"></div><div id="mode"></div>
</main>
<script>
'use strict';
const [pack,clips]=@@CONTENT@@;
const el=id=>document.getElementById(id);
let index=Math.max(0,pack.variants.findIndex(v=>v.id===location.hash.slice(1))),v,x,s,lang='pl',key,player,trial=0,hinted=false,token=0;
const model=pack.model;
const nextIcon=el('next').innerHTML;
const finishIcon='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 28V4H27L22 11L27 18H5"/></svg>';
const stable=()=>Math.abs(x)*model.load_mass < s*(model.base_mass+model.load_mass);
function send(type,extra={}){
 let detail={type,week:pack.id,concept:pack.concept,variant:v.id,lang,x,s,trial,hinted,...extra};
 document.dispatchEvent(new CustomEvent('edu:event',{detail}));
}
function stop(){token++;if(player){player.pause();player=null}}
function speak(k,play=true){
 stop();key=k;let line=pack.voice[k][lang],clip=clips[k+'.'+lang+'.mp3'];
 el('say').textContent=line;
 el('mode').textContent=clip?'':(lang==='pl'?'Podgląd bez nagrania • tekst dla dorosłego':'Preview without recording • read aloud');
 if(!play)return;
 const event=new CustomEvent('edu:voice',{cancelable:true,detail:{key:k,lang,text:line}});
 if(!document.dispatchEvent(event))return;
 let n=token;
 const fallback=()=>{if(n===token)el('mode').textContent=lang==='pl'?'Odczytaj kwestię lub włącz głos ponownie.':'Read aloud or tap the speaker again.'};
 if(clip){player=new Audio(clip);player.play().catch(fallback);return}
 // Nie korzystamy z głosu chmurowego ani automatycznego wyboru dostawcy.
}
function render(){
 el('hoist').style.transform='translateX('+(150+x*32)+'px)';
 el('left').style.transform='translateX('+(150-s*32)+'px)';
 el('right').style.transform='translateX('+(150+s*32)+'px)';
 el('bar').setAttribute('d','M'+(150-s*32)+' 211H'+(150+s*32));
 el('body').classList.toggle('tilt',!stable());
 el('mirrorView').setAttribute('transform',v.mirror?'translate(400 0) scale(-1 1)':'translate(0 0)');
 for(let group of ['span','reach']){
  el(group).hidden=!(v.kind===group||v.kind==='both');
  for(let b of el(group).children)b.setAttribute('aria-pressed',String((group==='span'?s:x)===Number(b.dataset.value)));
 }
 el('results').innerHTML=pack.variants.map((item,i)=>i===index?'<span class="now"></span>':'<span></span>').join('');
}
function choose(group,value){
 let before=[x,s],was=stable();
 if(group==='span')s=value;else x=value;
 trial++;
 render();
 send('try',{before,outcome:stable()?'steady':'tilt',changed:before[0]!==x||before[1]!==s});
 speak(!stable()?'tilt':!was?(group==='span'?'span_ok':'reach_ok'):'steady');
}
function choices(id,values,names){
 let box=el(id);box.replaceChildren();
 const order=v.mirror?[1,0]:[0,1];
 for(let i of order){
  let b=document.createElement('button');b.dataset.value=values[i];
  b.setAttribute('aria-label',names[i]);let d=i?40:14, a=i?91:53;
  let icon=id==='span'?
   '<path d="M'+(60-d)+' 48V25H'+(60+d)+'V48M60 25V9" stroke="#17384b" stroke-width="8" fill="none"/><path d="M'+(51-d)+' 50h18M'+(51+d)+' 50h18" stroke="#14786a" stroke-width="9"/><rect x="40" y="4" width="40" height="17" rx="4" fill="#f7ad38"/>':
   '<path d="M10 55H36M23 52V10H101" stroke="#17384b" stroke-width="8" fill="none"/><path d="M'+a+' 10V36" stroke="#17384b" stroke-width="3"/><rect x="'+(a-13)+'" y="30" width="26" height="24" fill="#cc542a" rx="4"/>';
  b.innerHTML='<svg viewBox="0 0 120 62"><g transform="'+(v.mirror?'translate(120 0) scale(-1 1)':'translate(0 0)')+'">'+icon+'</g></svg>';
  b.onclick=()=>choose(id,values[i]);box.appendChild(b);
 }
}
function init(play=true){
 v=pack.variants[index];[x,s]=v.start;trial=0;hinted=false;
 choices('span',model.half_span,['Wąsko','Szeroko']);choices('reach',model.reach,['Blisko','Daleko']);
 el('next').innerHTML=index===pack.variants.length-1?finishIcon:nextIcon;
 el('next').setAttribute('aria-label',index===pack.variants.length-1?'Zakończ':'Następny wariant');
 render();speak(v.voice,play);send('open');
}
el('hint').onclick=()=>{hinted=true;send('hint');speak(stable()?'steady':'hint_'+v.kind)};
el('speak').onclick=()=>speak(key);
el('language').onclick=()=>{lang=lang==='pl'?'en':'pl';el('language').textContent=lang.toUpperCase();el('say').lang=lang;speak(key)};
el('reset').onclick=()=>{[x,s]=v.start;render();speak(v.voice);send('reset')};
el('next').onclick=()=>{send('leave');if(index<pack.variants.length-1){index++;init();return}
 stop();send('finish');
 const finish=document.createElement('main');
 const title=document.createElement('h2');
 title.textContent=lang==='pl'?'Koniec próby':'All done';
 const again=document.createElement('button');
 again.textContent=lang==='pl'?'↻   Jeszcze raz':'↻   Try again';
 again.onclick=()=>location.reload();
 finish.append(title,again);document.querySelector('main').replaceWith(finish)};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
window.addEventListener('pagehide',stop);
init(false);
</script>
</html>
