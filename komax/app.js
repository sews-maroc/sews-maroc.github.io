'use strict';
/* ====== utilitaires ====== */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LS={get(k,d){try{const v=localStorage.getItem('cons2_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('cons2_'+k,JSON.stringify(v))}catch(e){}}};
const hhmm=()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

let USER=null, EX=null, ST=null, DB=null, TTS=null;
const PEN={faute:5,incident:10,accident:25};

/* ====== base de données (historique) ====== */
const API=(window.CONSIG_API||'').trim();let KSID=null;
function devName(){const u=navigator.userAgent;const os=/Android/i.test(u)?'Android':/iPhone|iPad/i.test(u)?'iPhone/iPad':/Windows/i.test(u)?'Windows':/Mac/i.test(u)?'Mac':/Linux/i.test(u)?'Linux':'Autre';return os+' · Komax'+(innerWidth<700?' (mobile)':'');}
function post(type,o){if(!API||!USER)return;try{fetch(API,{method:'POST',mode:'no-cors',keepalive:true,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({type,sid:KSID,u:USER.key,dev:devName()},o||{}))}).catch(()=>{});}catch(e){}}
async function logEvent(type,extra){
  const ev=Object.assign({type,login:USER.key,name:USER.name,at:new Date().toISOString()},extra||{});
  const loc=LS.get('hist',[]);loc.unshift(ev);LS.set('hist',loc.slice(0,300));
  if(type==='login'){KSID='k'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);post('login',{scen:'Komax / postes HT',prog:'',acc:0,inc:0,err:0});}
  else if(type==='result')post('update',{scen:extra.exoT,prog:extra.score+'/100',acc:extra.accidents,inc:0,err:extra.faults});
}
async function getDB(){return null}
/* ====== connexion ====== */
function logout(){stopHelp();location.href='../?menu';}
function show(id){$$('.screen').forEach(s=>s.hidden=s.id!==id);window.scrollTo(0,0)}

/* ====== accueil ====== */
function showHome(){
  stopHelp();show('home');
  $('#uname').textContent=USER.name;$('#btnAdmin').hidden=!USER.admin;
  const best=LS.get('best_'+USER.key,{});
  const card=e=>{const b=best[e.id];return `<button class="card" onclick="openExo('${e.id}')">
     <img src="img/${e.img}.jpg" alt="" loading="lazy"><div class="cbody"><b>${esc(e.t)}</b><span>${esc(e.sub)}</span>
     <em class="tag ${e.kind==='at'?'tat':e.deco?'tdeco':'tcons'}">${e.kind==='at'?'Autorisation de travail':e.deco?'Déconsignation':'Consignation'}</em>
     ${b!=null?`<i class="best ${b>=80?'ok':b>=50?'mid':'ko'}">${b}/100</i>`:''}</div></button>`};
  $('#gk').innerHTML=EXOS.filter(e=>e.g==='komax').map(card).join('');
  $('#gh').innerHTML=EXOS.filter(e=>e.g==='ht').map(card).join('');
}

/* ====== exercice ====== */
function openExo(id){
  stopHelp();EX=EXOS.find(e=>e.id===id);
  ST={cur:0,score:100,faults:[],state:JSON.parse(JSON.stringify(EX.init||{})),done:[],epi:false,epiTried:false,cor:false,t0:Date.now(),docs:{}};
  show('exo');
  $('#xt').textContent=EX.t;$('#xs').textContent=EX.sub;
  $('#sit').innerHTML=`<p><b>${esc(EX.lieu)}</b></p><p>${esc(EX.sit)}</p>`+teamHTML();
  $('#schema').src='img/'+EX.img+'.jpg';
  $('#gen').innerHTML=GEN.map(a=>`<button class="gbtn" id="g-${a}" onclick="tryAct('*','${a}',this)">${esc(ACTS[a])}</button>`).join('');
  renderHS();renderFiche();renderProg();$('#log').innerHTML='';
  note('info',EX.kind==='at'?'Aucune consignation possible : préparez les mesures de sécurité et l’autorisation de travail.':EX.deco?'Déconsignation : suivez l’ordre inverse, en commençant par l’avis de fin de travail.':'Commencez par vérifier vos EPI, puis réalisez la consignation dans l’ordre.');
  setTimeout(()=>{if(!ST.epi)epiOpen()},400);
}
function teamHTML(){const t=EX.team,r=[];
  if(t.cc)r.push(['Chargé de consignation (vous)',t.cc]);if(t.ce)r.push(['Chargé d’exploitation (vous)',t.ce]);
  r.push([EX.kind==='at'?(EX.at.role==='essais'?'Chargé d’essais':'Chargé de travaux'):'Chargé de travaux (CT)',t.ct]);
  t.ex.forEach(x=>r.push(['Exécutant',x]));
  return '<table class="team">'+r.map(x=>`<tr><td>${esc(x[0])}</td><td>${esc(x[1][0])} <small>mle ${esc(x[1][1])}</small></td></tr>`).join('')+'</table>'}
function devOf(id){return EX.devs.find(d=>d.id===id)}
function renderHS(){
  const box=$('#hs');box.innerHTML='';
  EX.devs.forEach(d=>{const s=ST.state[d.id]||{};
    const b=document.createElement('button');b.className='hs'+(d.ov?' ov':'')+(s.o?' st-o':'')+(s.m?' st-m':'');b.id='hs-'+d.id;
    b.style.left=d.x+'%';b.style.top=d.y+'%';b.title=d.l;
    const badges=(s.o?'<i class="bo" title="ouvert / séparé">O</i>':'')+(s.c?'<i title="condamné">🔒</i>':'')+(s.p?'<i title="plaque">🏷</i>':'')+(s.cmd?'<i title="commande condamnée">⛔</i>':'')+(s.v?'<i title="VAT faite">✓</i>':'')+(s.m?'<i title="mis à la terre">⏚</i>':'');
    b.innerHTML=`<span class="dot"></span><span class="lab">${esc(d.ov?d.l:d.id)}</span>${badges?`<span class="bdg">${badges}</span>`:''}`;
    b.onclick=()=>openMenu(d.id);box.appendChild(b)});
  ST.done.forEach((m,i)=>{const d=devOf(m.d);if(!d)return;const k=document.createElement('span');
    k.className='mk '+m.kind;k.textContent=m.n;const off=ST.done.filter((x,j)=>j<i&&x.d===m.d).length;
    k.style.left=`calc(${d.x}% + ${14+off*20}px)`;k.style.top=`calc(${d.y}% - 22px)`;box.appendChild(k)});
}
function actsFor(id){const d=devOf(id);const s=new Set(KACTS[d.k]||[]);EX.steps.forEach(st=>{if(st.d===id||(st.ds||[]).includes(id))s.add(st.a)});return shuffle([...s])}
function openMenu(id){
  const d=devOf(id);
  sheet(`<h3>${esc(d.l)}</h3><p class="mut">Choisissez l’opération à réaliser :</p><div class="acts">`+
    actsFor(id).map(a=>`<button class="abtn" data-a="${a}" onclick="closeSheet();tryAct('${id}','${a}')">${esc(ACTS[a])}</button>`).join('')+'</div>');
}
function matchStep(s,dev,a){return s&&s.a===a&&(s.d===dev||(s.ds||[]).includes(dev))}
const DOCS=['act','at','jetons_r','act_r'];
function tryAct(dev,a){
  if(!ST||ST.cur>=EX.steps.length)return;
  if(!ST.epi&&dev!=='*'&&!ST.epiTried){ST.epiTried=true;fault('faute','EPI non vérifiés : contrôlez votre équipement avant toute manœuvre.');epiOpen();return}
  const s=EX.steps[ST.cur];
  if(matchStep(s,dev,a)){if(DOCS.includes(a))return openDoc(a);return success()}
  const lab=dev==='*'?ACTS[a]:(devOf(dev).l);
  // déjà réalisé ?
  if(EX.steps.slice(0,ST.cur).some(x=>matchStep(x,dev,a)))return note('info','Déjà réalisé : '+ACTS[a]+(dev==='*'?'':' sur '+dev)+'.');
  const bad=EX.bad[dev]||(dev!=='*'&&EX.bad['*']);
  const j=EX.steps.findIndex((x,i)=>i>ST.cur&&matchStep(x,dev,a));
  if(j>0){
    const between=EX.steps.slice(ST.cur,j), d=devOf(dev);
    if(['ouvrir','ouvrir_c'].includes(a)&&d&&d.k==='sect'&&between.some(x=>x.a==='ouvrir'&&devOf(x.d)&&devOf(x.d).k==='disj'))
      return fault('accident',`Ouverture de ${dev} en charge : arc électrique ! Un sectionneur ne coupe pas le courant. Ouvrez d’abord le disjoncteur.`);
    if(['malt','maltcc'].includes(a)&&between.some(x=>x.a==='vat'))
      return fault('accident','Mise à la terre avant la VAT : si l’ouvrage est encore sous tension, court-circuit franc et arc. Faites toujours la VAT avant la MALT.');
    if(['fermer','fermer_r'].includes(a)&&between.some(x=>x.a==='ouvrir_r'))
      return fault('accident','Fermeture alors que la MALT est encore en place : remise sous tension sur un court-circuit !');
    if(['fermer','fermer_r','cmd_r','vanne_r'].includes(a)&&between.some(x=>['avis','jetons_r','act_r'].includes(x.a)))
      return fault('accident','Remise sous tension sans avis de fin de travail ni restitution des jetons : du personnel peut encore être sur l’ouvrage !');
    if(a==='vat'&&between.some(x=>['ouvrir','ouvrir_c','cmd','fus','debrancher','arreter','separer'].includes(x.a)))
      return fault('faute','VAT trop tôt : l’ouvrage n’est pas encore complètement séparé.');
    return fault('faute',`Ordre incorrect : « ${ACTS[a]} »${dev==='*'?'':' sur '+dev} vient plus tard. Une opération doit être faite avant.`);
  }
  if(bad)return fault(bad.a,bad.m);
  const d=devOf(dev);
  if(d&&d.k==='cont'&&['ouvrir','condamner'].includes(a))return fault('faute',CONT_BAD.m);
  if(['malt','maltcc'].includes(a))return fault('accident',`MALT posée au mauvais endroit (${lab}) : cet ouvrage n’est pas séparé, risque de court-circuit.`);
  return fault('faute',`Opération inutile ou inadaptée : « ${ACTS[a]} »${dev==='*'?'':' sur '+lab}.`);
}
const APPLY={ouvrir:{o:1},ouvrir_c:{o:1,c:1,p:1},condamner:{c:1,p:1},cmd:{cmd:1,p:1},fermer:{o:0},fermer_r:{o:0,c:0,p:0},cmd_r:{cmd:0,p:0},
  vat:{v:1},malt:{m:1,c:1,p:1},maltcc:{m:1,p:1},ouvrir_r:{m:0,c:0,p:0},debrancher:{o:1,p:1},fus:{o:1,p:1},separer:{o:1,p:1},arreter:{o:1,p:1},
  vanne:{o:1,c:1,p:1},vanne_r:{o:0,c:0,p:0},ouvrir_fus:{o:1,c:1,p:1},bloquer:{p:1},cc_tc:{p:1},verrouiller:{c:1}};
function success(){
  const s=EX.steps[ST.cur],n=s.n||String(ST.cur+1);
  const devs=s.d==='*'?[]:(s.ds||[s.d]);
  devs.forEach(id=>{const o=ST.state[id]=ST.state[id]||{};Object.assign(o,APPLY[s.a]||{});Object.keys(o).forEach(k=>{if(!o[k])delete o[k]})});
  const kind=s.a==='vat'?'kv':['malt','maltcc','ouvrir_r'].includes(s.a)?'km':'kn';
  if(devs.length)ST.done.push({d:s.d,n,kind});
  ST.docs.fiche=ST.docs.fiche||[];ST.docs.fiche.push({n,r:s.r,t:s.t,cp:s.cp||'',h:hhmm()});
  ST.cur++;renderHS();renderFiche();renderProg();
  note('ok',`Étape ${n} : ${s.t}. — ${s.w}`);
  if(ST.cur>=EX.steps.length)setTimeout(finish,700);
}
function fault(level,msg){
  ST.score=Math.max(0,ST.score-PEN[level]);ST.faults.push({level,msg});renderProg();
  note(level,(level==='accident'?'⚠️ ACCIDENT — ':level==='incident'?'Incident d’exploitation — ':'Faute — ')+msg);
  if(level==='accident'){const f=$('#flash');f.classList.remove('on');void f.offsetWidth;f.classList.add('on')}
}
function note(cls,msg){
  const l=$('#log');const p=document.createElement('div');p.className='msg '+cls;p.textContent=msg;l.prepend(p);
  const t=$('#toast');t.className='toast '+cls;t.textContent=msg;t.hidden=false;clearTimeout(note.tm);note.tm=setTimeout(()=>t.hidden=true,cls==='accident'?6500:4200);
}
function renderProg(){const n=EX.steps.length;$('#prog').style.width=(ST.cur/n*100)+'%';
  $('#pinfo').textContent=`Étape ${Math.min(ST.cur+1,n)}/${n} · Score ${ST.score}/100 · Fautes ${ST.faults.length}`}
function renderFiche(){
  const r=(ST.docs.fiche||[]);
  $('#fiche').innerHTML=`<table class="tb"><thead><tr><th>N°</th><th>Repère</th><th>Opération</th><th>C/P</th><th>Heure</th></tr></thead><tbody>`+
   (r.length?r.map(x=>`<tr><td>${esc(x.n)}</td><td>${esc(x.r)}</td><td>${esc(x.t)}</td><td>${esc(x.cp)}</td><td>${esc(x.h)}</td></tr>`).join(''):'<tr><td colspan="5" class="mut">La fiche se remplit au fur et à mesure de vos opérations.</td></tr>')+'</tbody></table>';
}
function finish(){
  const sec=Math.round((Date.now()-ST.t0)/1000), sc=ST.score;
  const best=LS.get('best_'+USER.key,{});if(best[EX.id]==null||sc>best[EX.id])best[EX.id]=sc;LS.set('best_'+USER.key,best);
  logEvent('result',{exo:EX.id,exoT:EX.t,score:sc,faults:ST.faults.length,accidents:ST.faults.filter(f=>f.level==='accident').length,sec,cor:ST.cor,helped:!!ST.helped});
  modal(`<h2>${sc>=80?'✅ Exercice réussi':sc>=50?'🟠 Exercice terminé, à améliorer':'❌ Exercice à refaire'}</h2>
   <p class="big">${sc}/100</p><p>${ST.faults.length} faute(s) dont ${ST.faults.filter(f=>f.level==='accident').length} accident(s) · durée ${Math.floor(sec/60)} min ${sec%60} s${ST.cor?' · corrigé consulté':''}${ST.helped?' · assistant utilisé':''}</p>
   ${ST.faults.length?'<ul class="fl">'+ST.faults.map(f=>`<li class="${f.level}">${esc(f.msg)}</li>`).join('')+'</ul>':''}
   <div class="row"><button class="b2" onclick="closeModal();openDocs('fiche')">Voir les documents</button><button class="b2" onclick="closeModal();openCor()">Corrigé</button><button class="b2" onclick="closeModal();openExo('${EX.id}')">Recommencer</button><button class="b1" onclick="closeModal();showHome()">Exercices</button></div>`);
  speak(sc>=80?'Bravo, exercice réussi.':'Exercice terminé. Consultez vos fautes et le corrigé.');
}

/* ====== feuille / modale ====== */
function sheet(h){$('#sheetIn').innerHTML=h;$('#sheet').hidden=false}
function closeSheet(){$('#sheet').hidden=true}
function modal(h,wide){$('#modalIn').innerHTML='<button class="x" onclick="closeModal()" aria-label="Fermer">✕</button>'+h;$('#modalIn').classList.toggle('wide',!!wide);$('#modal').hidden=false;$('#modalIn').scrollTop=0}
function closeModal(){$('#modal').hidden=true}

/* ====== EPI ====== */
const EPI=[
 ['casque','⛑️','Casque avec écran facial anti-UV',{bt:'req',ht:'req'}],
 ['vet','🦺','Vêtement de travail ignifugé (coton)',{bt:'req',ht:'req'}],
 ['chaus','🥾','Chaussures de sécurité isolantes',{bt:'req',ht:'req'}],
 ['gbt','🧤','Gants isolants BT (classe 00)',{bt:'req',ht:'ok'}],
 ['ght','🧤','Gants isolants HT (classe 3) + surgants',{bt:'ok',ht:'req'}],
 ['vatbt','🔦','VAT BT (vérificateur bipolaire normalisé)',{bt:'req',ht:'ok'}],
 ['vatht','📡','Perche détectrice de tension HT',{bt:['bad','Détecteur HT inadapté à la basse tension : il ne détecte pas une tension BT.'],ht:'req'}],
 ['perche','🦯','Perche de manœuvre isolante',{bt:'ok',ht:'req'}],
 ['maltcc','⏚','Dispositif de MALT-CC portable',{bt:'ok',ht:'req'}],
 ['cad','🔒','Cadenas personnels + plaques de condamnation',{bt:'req',ht:'req'}],
 ['tapis','🟫','Tapis ou tabouret isolant',{bt:'ok',ht:'req'}],
 ['outil','🪛','Outils isolés 1000 V',{bt:'req',ht:'ok'}],
 ['bal','🚧','Balisage (chaînette, panneaux)',{bt:'ok',ht:'ok'}],
 ['lun','🥽','Lunettes de protection',{bt:'ok',ht:'ok'}],
 ['bij','💍','Bague, montre, chaîne métallique',{bt:['bad','Retirez les objets métalliques : ils sont conducteurs.'],ht:['bad','Retirez les objets métalliques : ils sont conducteurs.']}],
 ['syn','👕','Vêtement synthétique (polyester)',{bt:['bad','Le synthétique fond et colle à la peau en cas d’arc.'],ht:['bad','Le synthétique fond et colle à la peau en cas d’arc.']}],
 ['cuir','🧤','Gants de manutention en cuir seuls',{bt:['bad','Ne protègent pas contre le choc électrique.'],ht:['bad','Ne protègent pas contre le choc électrique.']}],
 ['multi','📟','Multimètre à la place du VAT',{bt:['bad','Un multimètre n’est pas un VAT normalisé (erreur de calibre, pile).'],ht:['bad','Un multimètre n’est pas un VAT et n’est pas utilisable en HT.']}]];
function epiOpen(){
  const dom=EX.dom, sel=ST.epiSel||[];
  modal(`<h2>Matériel avant intervention</h2><p class="mut">${dom==='ht'?'Poste HT 60/22 kV':'Machine basse tension 400 V'} — cochez les EPI et le matériel adaptés au travail.</p>
   <div class="epi">${EPI.map(e=>`<label class="et ${sel.includes(e[0])?'on':''}" id="epi-${e[0]}"><input type="checkbox" value="${e[0]}" ${sel.includes(e[0])?'checked':''} onchange="this.parentNode.classList.toggle('on',this.checked)"><span class="ei">${e[1]}</span><span>${esc(e[2])}</span></label>`).join('')}</div>
   <div id="epiR"></div><div class="row"><button class="b1" id="epiOk" onclick="epiCheck()">Valider l’équipement</button></div>`);
}
function epiCheck(){
  const sel=$$('.epi input:checked').map(i=>i.value);ST.epiSel=sel;const dom=EX.dom,err=[];
  EPI.forEach(e=>{const r=e[3][dom];if(r==='req'&&!sel.includes(e[0]))err.push('Manquant : '+e[2]);if(Array.isArray(r)&&sel.includes(e[0]))err.push(e[2]+' — '+r[1])});
  if(err.length){$('#epiR').innerHTML='<ul class="fl">'+err.map(x=>`<li class="faute">${esc(x)}</li>`).join('')+'</ul>';
    if(!ST.epiFault){ST.epiFault=true;ST.score=Math.max(0,ST.score-5);ST.faults.push({level:'faute',msg:'Choix des EPI incorrect.'});renderProg()}return}
  ST.epi=true;ST.epiTried=true;closeModal();note('ok','Équipement correct : vous pouvez commencer.');
}

/* ====== documents ====== */
function openDocs(tab){
  tab=tab||'fiche';const tabs=[['fiche','Fiche de manœuvres']];
  if(EX.act)tabs.push(['act','ACT']);if(EX.at)tabs.push(['at','Autorisation de travail']);tabs.push(['jetons','Fiche des jetons']);
  modal(`<div class="tabs">${tabs.map(t=>`<button class="${t[0]===tab?'on':''}" onclick="openDocs('${t[0]}')">${t[1]}</button>`).join('')}</div><div id="docBody"></div>`,true);
  const b=$('#docBody');
  if(tab==='fiche'){b.innerHTML=docHead('FICHE DE MANŒUVRES')+$('#fiche').innerHTML+`<p class="mut">Établie par : ${esc(USER.name)} — C = condamnation, P = plaque.</p>`}
  else if(tab==='act'){b.innerHTML=ST.docs.act?actView():'<p class="mut">L’ACT sera établie à l’étape « Établir l’ACT et remettre les jetons ».</p>'}
  else if(tab==='at'){b.innerHTML=ST.docs.at?atView():'<p class="mut">L’autorisation de travail sera délivrée à la dernière étape.</p>'}
  else b.innerHTML=jetView();
}
function docHead(t){return `<div class="dh"><b>${t}</b><div>${esc(EX.lieu)}</div><div>Objet : ${esc(EX.objet)} — ${esc(EX.date)}</div></div>`}
function consOpts(){return EX.devs.filter(d=>['disj','inter','sect','conn','fus','vanne','usv','tsa'].includes(d.k))}
function persons(){const t=EX.team;return [t.ct].concat(t.ex)}
function openDoc(a){
  if(a==='act')return actForm();if(a==='at')return atForm();
  if(a==='jetons_r'){const p=persons();
    return modal(`<h2>Restitution des jetons</h2>${docHead('FICHE DES JETONS')}<table class="tb"><tr><th>Jeton</th><th>Intervenant</th><th>Restitué</th></tr>${p.map((x,i)=>`<tr><td>n° ${i+1}</td><td>${esc(x[0])}</td><td><input type="checkbox" class="jr"></td></tr>`).join('')}</table>
      <p class="mut">Contrôlez chaque jeton : le nombre restitué doit être égal au nombre délivré (${p.length}).</p><div id="dErr"></div><div class="row"><button class="b1" id="docOk" onclick="valJr()">Valider</button></div>`)}
  if(a==='act_r')return modal(`<h2>Reprise de l’ACT n° ${esc((EX.act||{}).no||'2026/0147')}</h2>${docHead('ATTESTATION DE CONSIGNATION — FIN DE TRAVAIL')}
    <label class="ck"><input type="checkbox" class="ar"> Date et heure de fin de travail renseignées (${esc(EX.date)} — ${hhmm()})</label>
    <label class="ck"><input type="checkbox" class="ar"> Signature du chargé de travaux (${esc(EX.team.ct[0])})</label>
    <label class="ck"><input type="checkbox" class="ar"> Signature du chargé de consignation (${esc(EX.team.cc[0])})</label>
    <div id="dErr"></div><div class="row"><button class="b1" id="docOk" onclick="valAr()">Valider</button></div>`);
}
function valJr(){if($$('.jr').some(c=>!c.checked)){$('#dErr').innerHTML='<p class="err">Un jeton n’est pas restitué : la remise sous tension est interdite.</p>';return fault('faute','Jetons non contrôlés en totalité.')}
  ST.docs.jr=persons().map((x,i)=>({n:i+1,nom:x[0],h:hhmm()}));closeModal();success()}
function valAr(){if($$('.ar').some(c=>!c.checked)){$('#dErr').innerHTML='<p class="err">Toutes les rubriques de fin de travail doivent être remplies.</p>';return}ST.docs.ar=hhmm();closeModal();success()}
const HABS=['B0','B1','B2','B2V','BC','BR','H0','H1','H2','HC','V (voisinage)'];
function actForm(){
  const A=EX.act,cons=shuffle(consOpts()),malt=shuffle(A.malt.concat(A.maltx)),trav=shuffle([A.trav].concat(A.travx)),p=persons();
  modal(`<h2>Attestation de consignation (ACT)</h2>${docHead('ATTESTATION DE CONSIGNATION POUR TRAVAUX — n° '+A.no)}
  <form id="fAct" onsubmit="valAct(event)">
   <fieldset><legend>Ouvrages consignés</legend>${cons.map(d=>`<label class="ck"><input type="checkbox" name="cons" value="${d.id}"> ${esc(d.l)}</label>`).join('')}</fieldset>
   <fieldset><legend>Mises à la terre et en court-circuit</legend>${malt.map(m=>`<label class="ck"><input type="checkbox" name="malt" value="${esc(m)}"> ${esc(m)}</label>`).join('')}</fieldset>
   <fieldset><legend>Travaux autorisés</legend>${trav.map(t=>`<label class="ck"><input type="radio" name="trav" value="${esc(t)}"> ${esc(t)}</label>`).join('')}</fieldset>
   <div class="grid2"><label>Remise au chargé de travaux<select name="ct"><option value="">—</option>${p.map(x=>`<option>${esc(x[0])}</option>`).join('')}</select></label>
   <label>Habilitation exigée du CT<select name="hab"><option value="">—</option>${HABS.map(h=>`<option>${h}</option>`).join('')}</select></label>
   <label>Heure limite (fin prévue par le chef d’exploitation : ${A.lim})<input type="time" name="lim"></label></div>
   <label class="ck"><input type="checkbox" name="nc"> Tout ouvrage non cité ci-dessus est à considérer comme sous tension.</label>
   <fieldset><legend>Fiche des jetons (un jeton par intervenant)</legend>${p.map((x,i)=>`<div class="jl">Jeton n° ${i+1} <select name="j${i}"><option value="">—</option>${p.map(y=>`<option>${esc(y[0])}</option>`).join('')}</select></div>`).join('')}</fieldset>
   <div id="dErr"></div><div class="row"><button class="b1" id="docOk">Signer et remettre l’ACT</button></div></form>`,true);
}
function valAct(ev){
  ev&&ev.preventDefault();const f=$('#fAct'),A=EX.act,err=[],p=persons();
  const cons=$$('#fAct input[name=cons]:checked').map(i=>i.value).sort(),want=A.cons.slice().sort();
  const miss=want.filter(x=>!cons.includes(x)),extra=cons.filter(x=>!want.includes(x));
  if(miss.length)err.push('Ouvrage consigné oublié : '+miss.join(', '));if(extra.length)err.push('Ouvrage non consigné coché : '+extra.join(', '));
  const malt=$$('#fAct input[name=malt]:checked').map(i=>i.value);
  if(A.malt.some(m=>!malt.includes(m))||A.maltx.some(m=>malt.includes(m)))err.push('Points de MALT incorrects.');
  if((f.trav.value||'')!==A.trav)err.push('Travaux autorisés incorrects.');
  if(f.ct.value!==EX.team.ct[0])err.push('L’ACT se remet au chargé de travaux : '+EX.team.ct[0]+'.');
  if(f.hab.value!==A.hab)err.push('Habilitation du chargé de travaux incorrecte.');
  if(f.lim.value!==A.lim)err.push('Heure limite incorrecte.');
  if(!f.nc.checked)err.push('La mention « tout ouvrage non cité est sous tension » est obligatoire.');
  const js=p.map((x,i)=>f['j'+i].value);if(js.some(v=>!v)||new Set(js).size!==p.length)err.push('Fiche des jetons : un jeton par intervenant, sans doublon.');
  if(err.length){$('#dErr').innerHTML='<ul class="fl">'+err.map(x=>`<li class="faute">${esc(x)}</li>`).join('')+'</ul>';return fault('faute','ACT incomplète ou incorrecte.')}
  ST.docs.act={cons,malt,trav:A.trav,ct:f.ct.value,hab:f.hab.value,lim:f.lim.value,h:hhmm()};ST.docs.jet=p.map((x,i)=>({n:i+1,nom:js[i],h:hhmm()}));
  closeModal();success();
}
function actView(){const A=EX.act,D=ST.docs.act;return docHead('ATTESTATION DE CONSIGNATION POUR TRAVAUX — n° '+A.no)+
  `<table class="tb"><tr><th>Ouvrages consignés</th><td>${D.cons.map(id=>esc((devOf(id)||{}).l||id)).join('<br>')}</td></tr><tr><th>MALT</th><td>${D.malt.map(esc).join('<br>')}</td></tr><tr><th>Travaux</th><td>${esc(D.trav)}</td></tr><tr><th>Remise à</th><td>${esc(D.ct)} (habilitation ${esc(D.hab)})</td></tr><tr><th>Délivrée / limite</th><td>${esc(D.h)} — ${esc(D.lim)}</td></tr></table>
  <p><b>Tout ouvrage non cité ci-dessus est à considérer comme sous tension.</b></p><p>Chargé de consignation : ${esc(EX.team.cc[0])} · signé.</p>`}
function atForm(){
  const T=EX.at,st=shuffle(T.st.concat(T.stx)),mes=shuffle(T.mes.concat(T.mesx)),p=persons();
  modal(`<h2>Autorisation de travail (AT)</h2>${docHead('AUTORISATION DE TRAVAIL — n° '+T.no)}<form id="fAt" onsubmit="valAt(event)">
   <p><b>Travaux :</b> ${esc(T.trav)}</p>
   <div class="grid2"><label>Rôle du bénéficiaire<select name="role"><option value="">—</option><option value="essais">Chargé d’essais</option><option value="travaux">Chargé de travaux</option><option value="consign">Chargé de consignation</option></select></label>
   <label>Bénéficiaire<select name="ct"><option value="">—</option>${p.map(x=>`<option>${esc(x[0])}</option>`).join('')}</select></label>
   <label>Habilitation exigée<select name="hab"><option value="">—</option>${HABS.map(h=>`<option>${h}</option>`).join('')}</select></label>
   <label>Durée<select name="dur"><option value="">—</option>${['2 h','1 journée','1 semaine'].map(x=>`<option>${x}</option>`).join('')}</select></label></div>
   <fieldset><legend>Ouvrages restant sous tension</legend>${st.map(m=>`<label class="ck"><input type="checkbox" name="st" value="${esc(m)}"> ${esc(m)}</label>`).join('')}</fieldset>
   <fieldset><legend>Mesures de sécurité</legend>${mes.map(m=>`<label class="ck"><input type="checkbox" name="mes" value="${esc(m)}"> ${esc(m)}</label>`).join('')}</fieldset>
   <fieldset><legend>Fiche des jetons</legend>${p.map((x,i)=>`<div class="jl">Jeton n° ${i+1} <select name="j${i}"><option value="">—</option>${p.map(y=>`<option>${esc(y[0])}</option>`).join('')}</select></div>`).join('')}</fieldset>
   <div id="dErr"></div><div class="row"><button class="b1" id="docOk">Délivrer l’autorisation</button></div></form>`,true);
}
function valAt(ev){
  ev&&ev.preventDefault();const f=$('#fAt'),T=EX.at,err=[],p=persons();
  if(f.role.value!==T.role)err.push('Rôle incorrect : il s’agit d’un '+(T.role==='essais'?'chargé d’essais':'chargé de travaux')+'.');
  if(f.ct.value!==EX.team.ct[0])err.push('L’AT se délivre à '+EX.team.ct[0]+'.');
  if(f.hab.value!==T.hab)err.push('Habilitation incorrecte.');
  if(f.dur.value!==T.dur)err.push('Durée incorrecte.');
  const st=$$('#fAt input[name=st]:checked').map(i=>i.value),mes=$$('#fAt input[name=mes]:checked').map(i=>i.value);
  if(T.st.some(m=>!st.includes(m))||T.stx.some(m=>st.includes(m)))err.push('Liste des ouvrages sous tension incorrecte.');
  if(T.mes.some(m=>!mes.includes(m))||T.mesx.some(m=>mes.includes(m)))err.push('Mesures de sécurité incorrectes (une mesure dangereuse est cochée ou une mesure manque).');
  const js=p.map((x,i)=>f['j'+i].value);if(js.some(v=>!v)||new Set(js).size!==p.length)err.push('Fiche des jetons : un jeton par intervenant.');
  if(err.length){$('#dErr').innerHTML='<ul class="fl">'+err.map(x=>`<li class="faute">${esc(x)}</li>`).join('')+'</ul>';return fault('faute','Autorisation de travail incorrecte.')}
  ST.docs.at={role:f.role.value,ct:f.ct.value,hab:f.hab.value,dur:f.dur.value,st,mes,h:hhmm()};ST.docs.jet=p.map((x,i)=>({n:i+1,nom:js[i],h:hhmm()}));
  closeModal();success();
}
function atView(){const T=EX.at,D=ST.docs.at;return docHead('AUTORISATION DE TRAVAIL — n° '+T.no)+`<table class="tb"><tr><th>Travaux</th><td>${esc(T.trav)}</td></tr><tr><th>Bénéficiaire</th><td>${esc(D.ct)} — ${D.role==='essais'?'chargé d’essais':'chargé de travaux'} (${esc(D.hab)})</td></tr><tr><th>Sous tension</th><td>${D.st.map(esc).join('<br>')}</td></tr><tr><th>Mesures</th><td>${D.mes.map(esc).join('<br>')}</td></tr><tr><th>Durée</th><td>${esc(D.dur)} — délivrée à ${esc(D.h)}</td></tr></table><p>Délivrée par : ${esc((EX.team.ce||EX.team.cc)[0])}</p>`}
function jetView(){
  const p=persons(),j=ST.docs.jet,r=ST.docs.jr;
  if(EX.deco)return docHead('FICHE DES JETONS')+`<table class="tb"><tr><th>Jeton</th><th>Intervenant</th><th>Délivré</th><th>Restitué</th></tr>${p.map((x,i)=>`<tr><td>n° ${i+1}</td><td>${esc(x[0])}</td><td>(exercice précédent)</td><td>${r?esc(r[i].h):'—'}</td></tr>`).join('')}</table>`;
  return docHead('FICHE DES JETONS')+(j?`<table class="tb"><tr><th>Jeton</th><th>Intervenant</th><th>Délivré à</th><th>Restitué</th></tr>${j.map(x=>`<tr><td>n° ${x.n}</td><td>${esc(x.nom)}</td><td>${esc(x.h)}</td><td>—</td></tr>`).join('')}</table>`:'<p class="mut">Les jetons sont remis avec l’ACT ou l’AT.</p>');
}

/* ====== corrigé ====== */
function openCor(){
  ST.cor=true;
  modal(`<h2>Corrigé — ${esc(EX.t)}</h2><img class="corimg" src="img/${EX.cor}.jpg" alt="Schéma annoté du corrigé">
   <p class="mut">Repères : cercle rouge = manœuvre, losange orange = VAT, carré bleu = MALT.</p>
   <table class="tb"><thead><tr><th>N°</th><th>Repère</th><th>Opération</th><th>C/P</th><th>Pourquoi</th></tr></thead><tbody>${EX.steps.map((s,i)=>`<tr><td>${esc(s.n||i+1)}</td><td>${esc(s.r)}</td><td>${esc(s.t)}</td><td>${esc(s.cp||'')}</td><td>${esc(s.w)}</td></tr>`).join('')}</tbody></table>`,true);
}

/* ====== voix ====== */
const VOICE=Object.assign({lang:'dar',eng:'web',name:'',cv:'airy'},LS.get('voice2',{}));
const LET={A:'آ',B:'بي',C:'سي',D:'دي',E:'أُو',F:'إيف',G:'جي',H:'آش',I:'إي',J:'جي',K:'كا',L:'إيل',M:'إيم',N:'إين',O:'أو',P:'بي',Q:'كي',R:'إير',S:'إيس',T:'تي',U:'يو',V:'في',W:'دوبل في',X:'إيكس',Y:'إيغريك',Z:'زيد'};
function frSpeech(t){return t.replace(/n°/g,'numéro').replace(/\bkVA\b/g,'kilovoltampères').replace(/\bMVA\b/g,'mégavoltampères').replace(/\bkV\b/g,'kilovolts').replace(/(\d)\s?V\b/g,'$1 volts').replace(/(\d)\s?A\b/g,'$1 ampères')
  .replace(/MALT-CC/g,'malte C C').replace(/\bMALT\b/g,'malte').replace(/\b([A-Z]{2,4})(\d+)?\b/g,(m,l,d)=>['ACS','USV'].includes(l)&&!d?l.split('').join(' '):l.split('').join(' ')+(d?' '+d:''))
  .replace(/\b([A-Z])(\d+)\b/g,'$1 $2').replace(/[«»—–]/g,',').replace(/\s+/g,' ')}
const DAR={accord:['nakhdo l-accord dyal chef w nwaqfo l-machine','ناخدو لاكور ديال الشّاف و نوقّفو المَشين'],ouvrir:['n7ello','نحلّو'],ouvrir_c:['n7ello w n7etto cadenas w plaque','نحلّو و نحطّو الكادنا و البلاك'],
 fermer:['nseddo','نسدّو'],fermer_r:['nseddo w n7iydo cadenas w plaque','نسدّو و نحيّدو الكادنا و البلاك'],condamner:['n7etto cadenas w plaque 3la','نحطّو الكادنا و البلاك على'],cmd:['nbloquiw la commande dyal','نبلوكيو لاكوموند ديال'],
 cmd_r:['nrj3o la commande dyal','نرجعو لاكوموند ديال'],controler:['nt2akdo belli m7loul','نتأكدو بلّي محلول'],debrancher:['nfeslo connecteur','نفصلو الكونيكتور'],fus:['n7iydo les fusibles','نحيّدو الفيزيبل'],
 identifier:['nt2akdo m3a CT mn','نتأكدو مع سي تي من'],attendre:['ntsnaw tafriigh dyal condensateurs','نتسناو تفريغ ديال الكوندونساتور'],vat:['ndiro VAT bach nt2akdo ma kayench tension f','نديرو في آ تي باش نتأكدو ماكاينش التونسيون ف'],
 malt:['nseddo MALT w n7etto cadenas','نسدّو المالت و نحطّو الكادنا'],maltcc:['n7etto MALT CC 3la','نحطّو المالت سي سي على'],ouvrir_r:['n7ello MALT w n7iydo cadenas','نحلّو المالت و نحيّدو الكادنا'],bloquer:['nbloquiw l-arbre dyal','نبلوكيو لاربر ديال'],
 cc_tc:['ndiro court-circuit l secondaires dyal','نديرو كور سيركوي للسوكوندير ديال'],separer:['nfeslo','نفصلو'],arreter:['ntfiw w nfeslo batterie dyal','نطفيو و نفصلو الباتري ديال'],vanne:['nseddo vanne d air w npurgiw','نسدّو لافان دير و نبورجيو'],
 vanne_r:['n7ello vanne d air','نحلّو لافان دير'],eteint:['nt2akdo belli kolchi tfa f','نتأكدو بلّي كلشي طفا ف'],couper_src:['nt2akdo belli m9tou3 mn l-alimentation dyalo','نتأكدو بلّي مقطوع من لاليمونتاسيون ديالو'],
 essai:['njerbo démarrage w arrêt d urgence','نجرّبو الديماراج و لاريه دورجونس'],report:['ndiro report de charge 3la','نديرو روبور دو شارج على'],verrouiller:['nseddo w nverrouilliw','نسدّو و نفيرويو'],
 baliser:['nbalisiw zone','نباليزيو الزون'],ecran:['n7etto écran isolant 9dam','نحطّو ليكران إيزولون قدّام'],act:['n3mro ACT w n3tiw les jetons','نعمّرو آ سي تي و نعطيو الجيتون'],at:['n3tiw autorisation de travail w les jetons','نعطيو أوتوريزاسيون دو ترافاي و الجيتون'],
 avis:['nakhdo avis de fin de travail mn CT','ناخدو لافي دو فان دو ترافاي من سي تي'],jetons_r:['njm3o les jetons w nt2akdo menhom kamlin','نجمعو الجيتون و نتأكدو منهم كاملين'],act_r:['nrj3o ACT w nsignew','نرجعو آ سي تي و نسينيو'],
 info:['n3elmo chef w nakhdo l-accord bach nrj3o tension','نعلمو الشّاف و ناخدو لاكور باش نرجعو التونسيون'],remettre:['nrj3o l-ouvrage l-exploitation','نرجعو لوفراج للإكسبلواتاسيون'],surveillant:['n3iyno surveillant de sécurité','نعيّنو سورفايون دو سيكوريتي'],ouvrir_fus:['n7ello w n7iydo fusibles BT','نحلّو و نحيّدو الفيزيبل بي تي']};
function arId(id){return id.replace(/[A-Z]/g,c=>' '+(LET[c]||c)+' ').replace(/\s+/g,' ').trim()}
function darija(s){const d=DAR[s.a]||['',''];const id=s.d==='*'||!s.d?'':s.d;return {txt:d[0]+(id?' '+id:''),ar:d[1]+(id?' '+arId(id):'')}}
let WV=[];function loadV(){try{WV=speechSynthesis.getVoices()}catch(e){WV=[]}}try{loadV();speechSynthesis.onvoiceschanged=loadV}catch(e){}
function pickWeb(lang){const L=WV.filter(v=>v.lang&&v.lang.toLowerCase().startsWith(lang));if(VOICE.name){const v=L.find(v=>v.name===VOICE.name);if(v)return v}
  const F=/mouna|salma|zariyah|hoda|amany|laila|layla|fatima|rana|sana|iman|noura|reem|amina|denise|eloise|vivienne|brigitte|hortense|julie|celeste|coralie|am[ée]lie|audrey|google fran|female|femme/i,M=/henri|paul|jamal|hamed|thomas|claude|daniel|r[ée]my|maged|shakir|\bmale\b/i,nat=v=>/natural|online|neural|premium|enhanced/i.test(v.name)?1:0;
  return L.slice().sort((a,b)=>((F.test(b.name)?4:0)+nat(b)*2-(M.test(b.name)?5:0))-((F.test(a.name)?4:0)+nat(a)*2-(M.test(a.name)?5:0)))[0]||null}
function webSpeak(text,lang){return new Promise(res=>{try{const u=new SpeechSynthesisUtterance(text);const v=pickWeb(lang);if(v)u.voice=v;u.lang=v?v.lang:(lang==='ar'?'ar-MA':'fr-FR');u.rate=v&&/natural|online|neural/i.test(v.name)?1:0.95;u.pitch=1.05;u.onend=u.onerror=()=>res();speechSynthesis.speak(u);setTimeout(res,Math.min(30000,text.length*110+2000))}catch(e){res()}})}
async function speak(fr,dar){
  if(VOICE.lang==='off')return;
  let isAr=VOICE.lang==='dar'&&dar;
  if(isAr&&!pickWeb('ar')&&!(window.claude&&window.claude.use)){if(!speak.w){speak.w=1;note('info','Aucune voix arabe dans ce navigateur : ouvrez le site dans Microsoft Edge pour la voix Darija (Mouna). En attendant, l’assistante parle en français.');}isAr=false;}
  const text=isAr?dar:frSpeech(fr), lang=isAr?'ar':'fr';
  if(VOICE.eng==='claude'&&!(isAr&&pickWeb('ar'))){
    try{if(TTS===null){const c=window.claude;TTS=c&&c.use?await Promise.race([c.use('tts'),sleep(4000).then(()=>undefined)]):undefined;if(TTS===undefined)TTS=null;else TTS=TTS||false}}catch(e){TTS=false}
    if(TTS){try{await Promise.race([TTS.speak(text,{voice:VOICE.cv,language:lang,rate:1}),sleep(Math.min(40000,text.length*120+3000))]);return}catch(e){}}
  }
  await webSpeak(text,lang);
}
function stopSpeak(){try{speechSynthesis.cancel()}catch(e){}try{TTS&&TTS.stop()}catch(e){}}
function voicePick(){
  loadV();const fr=WV.filter(v=>/^fr/i.test(v.lang)),ar=WV.filter(v=>/^ar/i.test(v.lang));
  modal(`<h2>Voix de l’assistante</h2>
   <label>Langue<select id="vl"><option value="fr">Français</option><option value="dar">Darija marocaine (termes techniques en français)</option><option value="off">Muet (texte seulement)</option></select></label>
   <label>Moteur<select id="ve"><option value="claude">Voix Claude</option><option value="web">Voix du navigateur</option></select></label>
   <label>Voix Claude<select id="vc">${['rounded','buttery','glassy','airy'].map(v=>`<option>${v}</option>`).join('')}</select></label>
   <label>Voix du navigateur<select id="vn"><option value="">Automatique (voix féminine naturelle si disponible)</option>${fr.concat(ar).map(v=>`<option value="${esc(v.name)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select></label>
   <p class="mut">${ar.length?'Voix arabe disponible : la Darija sera lue par le navigateur.':'Aucune voix arabe dans ce navigateur : pour la Darija, ouvrez la page dans Microsoft Edge (voix « Mouna Online (Natural) », arabe du Maroc).'}</p>
   <div class="row"><button class="b2" onclick="saveVoice();speak('Bonjour, je suis votre assistant de consignation.','مرحبا، أنا المساعدة ديالك ف الكونسينياسيون.')">Tester</button><button class="b1" onclick="saveVoice();closeModal()">Enregistrer</button></div>`);
  $('#vl').value=VOICE.lang;$('#ve').value=VOICE.eng;$('#vc').value=VOICE.cv;$('#vn').value=VOICE.name;
}
function saveVoice(){VOICE.lang=$('#vl').value;VOICE.eng=$('#ve').value;VOICE.cv=$('#vc').value;VOICE.name=$('#vn').value;LS.set('voice2',VOICE)}

/* ====== assistant ====== */
let HELP=false, STOP=false;
function hand(){let h=$('#hand');if(!h){h=document.createElement('div');h.id='hand';h.textContent='🧤';document.body.appendChild(h)}h.hidden=false;return h}
async function moveTo(el){if(!el||STOP)return;el.scrollIntoView({block:'center',behavior:'smooth'});await sleep(350);const r=el.getBoundingClientRect(),h=hand();
  h.style.left=(r.left+r.width/2)+'px';h.style.top=(r.top+r.height/2)+'px';await sleep(750);h.classList.add('press');await sleep(180);h.classList.remove('press')}
function hStopUI(on){HELP=on;$('#bStop').hidden=!on;$('#bHelp').disabled=on;$('#bAll').disabled=on;if(!on){const h=$('#hand');if(h)h.hidden=true}}
function stopHelp(){STOP=true;stopSpeak();if(document.querySelector('#bStop'))hStopUI(false)}
async function helpEpi(){epiOpen();await sleep(300);const dom=EX.dom;
  for(const e of EPI){const r=e[3][dom],cb=$('#epi-'+e[0]+' input');if(!cb||STOP)continue;const want=r==='req';if(cb.checked!==want){await moveTo(cb.parentNode);cb.checked=want;cb.parentNode.classList.toggle('on',want)}}
  await speak('Je vérifie mes équipements : casque avec écran facial, vêtement ignifugé, gants isolants, '+(dom==='ht'?'perche détectrice, perche de manœuvre et malte C C portable.':'vérificateur d’absence de tension B T et outils isolés.'),'كنتأكد من الإيبي ي ديالي : الكاسك، الگانتو إيزولون، و '+(dom==='ht'?'لابيرش و المالت سي سي.':'في آ تي بي تي.'));
  await moveTo($('#epiOk'));epiCheck()}
async function fillDoc(a){
  const p=persons();
  if(a==='act'){const A=EX.act;$$('#fAct input[name=cons]').forEach(i=>i.checked=A.cons.includes(i.value));$$('#fAct input[name=malt]').forEach(i=>i.checked=A.malt.includes(i.value));
    $$('#fAct input[name=trav]').forEach(i=>i.checked=i.value===A.trav);const f=$('#fAct');f.ct.value=EX.team.ct[0];f.hab.value=A.hab;f.lim.value=A.lim;f.nc.checked=true;p.forEach((x,i)=>f['j'+i].value=x[0])}
  else if(a==='at'){const T=EX.at,f=$('#fAt');f.role.value=T.role;f.ct.value=EX.team.ct[0];f.hab.value=T.hab;f.dur.value=T.dur;$$('#fAt input[name=st]').forEach(i=>i.checked=T.st.includes(i.value));$$('#fAt input[name=mes]').forEach(i=>i.checked=T.mes.includes(i.value));p.forEach((x,i)=>f['j'+i].value=x[0])}
  else $$('.jr,.ar').forEach(c=>c.checked=true);
  await sleep(600);if(STOP)return;await moveTo($('#docOk'));$('#docOk').click()}
async function helpOne(){
  if(!EX||ST.cur>=EX.steps.length)return false;
  ST.helped=true;closeSheet();
  if(!ST.epi){if(!$('#modal').hidden)closeModal();await helpEpi();if(STOP)return false;await sleep(300)}
  if(!$('#modal').hidden)closeModal();
  const s=EX.steps[ST.cur],dz=darija(s);
  const sp=speak(s.t+'. '+s.w,dz.ar);
  note('info',(VOICE.lang==='dar'?'🗣 '+dz.txt+' — ':'Assistant : ')+s.t);
  if(s.d==='*'){await moveTo($('#g-'+s.a));if(STOP)return false;tryAct('*',s.a)}
  else{await moveTo($('#hs-'+s.d));if(STOP)return false;openMenu(s.d);await sleep(400);const b=$(`#sheet .abtn[data-a="${s.a}"]`);await moveTo(b);if(STOP)return false;b.click()}
  if(DOCS.includes(s.a)){await sleep(500);await fillDoc(s.a)}
  await sp;return !STOP}
async function helpStep(){if(HELP)return;STOP=false;hStopUI(true);try{await helpOne()}finally{hStopUI(false)}}
async function helpAll(){if(HELP)return;STOP=false;hStopUI(true);try{while(!STOP&&ST.cur<EX.steps.length){if(!await helpOne())break;await sleep(500)}}finally{hStopUI(false)}}

/* ====== administration ====== */
async function showAdmin(){
  show('admin');const box=$('#adm');box.innerHTML='<p class="mut">Chargement de l’historique…</p>';
  let logins=[],results=[],dbok=false;
  try{const db=await getDB();if(db){dbok=true;const rd=async c=>{const q=await Promise.race([db.collection(c).get(),sleep(10000).then(()=>null)]);return q?q.docs.map(d=>d.data()):[]};logins=await rd('logins');results=await rd('results')}}catch(e){dbok=false}
  if(!dbok){const h=LS.get('hist',[]);logins=h.filter(x=>x.type==='login');results=h.filter(x=>x.type==='result')}
  logins.sort((a,b)=>a.at<b.at?1:-1);results.sort((a,b)=>a.at<b.at?1:-1);
  const fmt=s=>{try{return new Date(s).toLocaleString('fr-FR')}catch(e){return s}};
  const per={};Object.keys(USERS).forEach(k=>per[k]={n:USERS[k][0],c:0,last:'',best:{}});
  logins.forEach(l=>{const p=per[l.login];if(p){p.c++;if(!p.last)p.last=l.at}});
  results.forEach(r=>{const p=per[r.login];if(p&&(p.best[r.exo]==null||r.score>p.best[r.exo]))p.best[r.exo]=r.score});
  box.innerHTML=`<p class="mut">${dbok?'Historique partagé (comptes Claude connectés).':'Historique local à ce navigateur uniquement (base partagée indisponible dans cette vue).'}</p>
  <h3>Stagiaires</h3><div class="tw"><table class="tb"><tr><th>Stagiaire</th><th>Connexions</th><th>Dernière</th>${EXOS.map(e=>`<th title="${esc(e.t)}">${e.id.toUpperCase()}</th>`).join('')}</tr>
  ${Object.entries(per).filter(([k])=>!USERS[k][2]).map(([k,p])=>`<tr><td>${esc(p.n)}</td><td>${p.c}</td><td>${p.last?esc(fmt(p.last)):'—'}</td>${EXOS.map(e=>`<td class="${p.best[e.id]==null?'':p.best[e.id]>=80?'ok':p.best[e.id]>=50?'mid':'ko'}">${p.best[e.id]??''}</td>`).join('')}</tr>`).join('')}</table></div>
  <h3>Historique des connexions</h3><div class="tw"><table class="tb"><tr><th>Date</th><th>Stagiaire</th><th>Appareil</th></tr>${logins.slice(0,200).map(l=>`<tr><td>${esc(fmt(l.at))}</td><td>${esc(l.name)}</td><td><small>${esc(/Mobi|Android|iPhone/.test(l.ua||'')?'Mobile':'Ordinateur')}</small></td></tr>`).join('')||'<tr><td colspan="3" class="mut">Aucune connexion enregistrée.</td></tr>'}</table></div>
  <h3>Résultats</h3><div class="tw"><table class="tb"><tr><th>Date</th><th>Stagiaire</th><th>Exercice</th><th>Score</th><th>Fautes</th><th>Durée</th><th>Aide</th></tr>${results.slice(0,300).map(r=>`<tr><td>${esc(fmt(r.at))}</td><td>${esc(r.name)}</td><td>${esc(r.exoT)}</td><td class="${r.score>=80?'ok':r.score>=50?'mid':'ko'}">${esc(r.score)}</td><td>${esc(r.faults)} (${esc(r.accidents)} acc.)</td><td>${Math.round((r.sec||0)/60)} min</td><td>${r.helped?'assistant':''}${r.cor?' corrigé':''}</td></tr>`).join('')||'<tr><td colspan="7" class="mut">Aucun résultat.</td></tr>'}</table></div>`;
}

/* ====== démarrage ====== */
window.addEventListener('DOMContentLoaded',()=>{
  let x=null;try{x=JSON.parse(localStorage.getItem('sews_user')||'null')}catch(e){}
  if(!x||!x.u){location.replace('../');return}
  USER={key:x.u,name:x.n,admin:!!x.r};logEvent('login');showHome();
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeSheet();closeModal()}});
});
