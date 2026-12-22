/* Voix unique du site : Google français (fr-FR), femme ou homme */
(function(){
if(!window.speechSynthesis)return;
var S=window.speechSynthesis,orig=S.speak.bind(S);
var NOTG=/microsoft|apple|siri|thomas|am[ée]lie|aur[ée]lie|audrey|marie|daniel|nicolas|hortense|julie|paul|denise|henri|eloise|vivienne|brigitte|claude|jacques|sylvie|virginie|celine|c[ée]line|mathieu|lea|léa/i;
function sex(){try{return localStorage.getItem('sews_vsex')==='m'?'m':'f';}catch(e){return 'f';}}
function voices(){var v=[];try{v=S.getVoices().filter(function(x){return /^fr/i.test(x.lang);});}catch(e){}
 var g=v.filter(function(x){return /google/i.test(x.name);});
 if(!g.length)g=v.filter(function(x){return !NOTG.test(x.name);}); /* Android : moteur Google sans « Google » dans le nom */
 g.sort(function(a,b){return (/fr[-_]FR/i.test(b.lang)?1:0)-(/fr[-_]FR/i.test(a.lang)?1:0);});return g;}
var MALE=/x-fr[bd]|\bmale\b|homme|masculin/i,FEM=/x-fr[ace]|female|femme/i;
function pick(){var g=voices(),m=sex()==='m',v=null;
 if(m)v=g.filter(function(x){return MALE.test(x.name)&&!/female/i.test(x.name);})[0];
 else v=g.filter(function(x){return FEM.test(x.name)||!MALE.test(x.name);})[0];
 return {v:v||g[0]||null,real:!!v&&m};}
window.SEWSV={sex:sex,voices:voices,ok:function(){return voices().length>0;},
 set:function(s){try{localStorage.setItem('sews_vsex',s==='m'?'m':'f');}catch(e){}},
 label:function(){var p=pick();return p.v?p.v.name+(sex()==='m'&&!p.real?' (grave)':''):'aucune voix Google français';}};
S.speak=function(u){try{var p=pick(),m=sex()==='m';
 u.lang=p.v?p.v.lang:'fr-FR';u.pitch=m?(p.real?1:0.55):1.08;u.rate=m?0.95:1;u._sv=p.v&&p.v.name;
 if(p.v)u.voice=p.v;}catch(e){}
 return orig(u);};
var warned=false;
window.addEventListener('load',function(){setTimeout(function(){try{if(!voices().length&&!warned){warned=true;
 var d=document.createElement('div');d.textContent='🔇 Voix « Google français » introuvable : ouvrez le site dans Google Chrome (PC ou Android).';
 d.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:60px;z-index:2147483001;background:#7a1f1f;color:#fff;padding:9px 14px;border-radius:9px;font:13px system-ui,sans-serif;max-width:90vw';
 document.body.appendChild(d);setTimeout(function(){d.remove();},7000);}}catch(e){}},2500);});
})();
