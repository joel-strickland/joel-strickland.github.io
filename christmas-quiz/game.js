'use strict';
(() => {
const app=document.getElementById('app'), toastEl=document.getElementById('toast');
const params=new URLSearchParams(location.search), roomParam=(params.get('room')||'').toUpperCase();
const validRoom=s=>/^[A-Z2-9]{8}$/.test(s);
const lan=params.get('lan')==='1';
const letters=['A','B','C','D','E','F'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const get=id=>document.getElementById(id);
const showToast=msg=>{toastEl.textContent=msg;toastEl.hidden=false;clearTimeout(showToast.t);showToast.t=setTimeout(()=>toastEl.hidden=true,3600);};
const updateStatus=(msg,error=false)=>{const s=get('status');if(s){s.textContent=msg;s.classList.toggle('error',error);}else showToast(msg);};
const codes='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const random=(n=8)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>codes[x%codes.length]).join('');
const selfId=(()=>{try{let x=sessionStorage.getItem('familyPlayerId');if(!x){x=random(20);sessionStorage.setItem('familyPlayerId',x)}return x;}catch{return random(20)}})();
let mode='home',pack=null,transport=null,host=null,guest=null,solo=null,tree=null,treeReturn=null,tickTimer=null,peerLoader=null,runToken=0;

// Sound is opt-in on phones; host enables it with the Create room gesture.
// Use one unlocked media element for mobile Safari compatibility. Nothing plays in the background.
const soundToggle=get('sound-toggle'),cuePlayer=get('quiz-audio'),cueSources=window.familyQuizSounds||{};
let soundPreference=null,soundEnabled=false,soundBlocked=false,soundSequence=0;
try{const saved=sessionStorage.getItem('familyQuizSound');if(saved==='on'||saved==='off')soundPreference=saved==='on';}catch{}
const soundKeys=new Set();
function updateSoundButton(){if(!soundToggle)return;soundToggle.disabled=!Object.keys(cueSources).length;soundToggle.setAttribute('aria-pressed',String(soundEnabled&&!soundBlocked));soundToggle.textContent=soundEnabled?(soundBlocked?'Enable sound':'Sound on'):'Sound off';soundToggle.title=soundBlocked?'Tap to enable sound in your browser':'Toggle gameshow sound effects';}
function stopSound(){soundSequence++;if(cuePlayer){cuePlayer.pause();try{cuePlayer.currentTime=0;}catch{}}}
function playSound(name){
 if(!soundEnabled||soundBlocked||!cuePlayer||!cueSources[name])return;
 const seq=++soundSequence;try{cuePlayer.pause();cuePlayer.src=cueSources[name];cuePlayer.volume=.65;cuePlayer.currentTime=0;const pending=cuePlayer.play();if(pending?.catch)pending.catch(err=>{if(seq===soundSequence&&err?.name==='NotAllowedError'){soundBlocked=true;updateSoundButton();}});}catch{}
}
function cueOnce(name,key){if(!soundEnabled||soundBlocked||soundKeys.has(key))return;soundKeys.add(key);playSound(name);}
function setSound(on,preview=false){soundEnabled=!!on;soundBlocked=false;if(!soundEnabled)stopSound();updateSoundButton();if(soundEnabled&&preview)playSound('join');}
if(soundToggle)soundToggle.onclick=()=>{const on=!soundEnabled||soundBlocked;soundPreference=on;try{sessionStorage.setItem('familyQuizSound',on?'on':'off');}catch{}setSound(on,on);};
setSound(soundPreference===true,false);
function gameTickCue(left){
 if(left<1||left>5)return;
 const state=mode==='host'?host:mode==='guest'?guest?.state:mode==='solo'?solo:null;
 if(!state||!['question','finale'].includes(state.phase)||state.paused)return;
 cueOnce('tick','tick:'+mode+':'+state.index+':'+state.phase+':'+left);
}

const demo={format:'family-challenge-v2',title:'The Great Family Christmas Quiz',edition:'Demo',questions:[
{kind:'choice',round:'Discover your roots',question:'How many grandparent positions are there in a standard biological family tree?',options:['Two','Four','Six','Eight'],correct:1,explanation:'Each of two parents has two parents, making four grandparent positions.',seconds:25,clue:'Count two grandparents for each parent.'},
{kind:'tree',round:'Family connections',question:'Complete this family tree.',chain:['Grandparent','Parent','?'],options:['Cousin','Grandchild','Uncle','Great-grandparent'],correct:1,explanation:'A grandparent is two generations above their grandchild.',seconds:30},
{kind:'order',round:'Time travellers',question:'Arrange these historical milestones from earliest to latest.',items:['First powered flight','London Underground opens','Moon landing','First modern Olympics'],correctOrder:[1,3,0,2],explanation:'1863 → 1896 → 1903 → 1969.',seconds:45,multiplier:2},
{kind:'number',round:'The closest guess',question:'In which year did the first UK census take place?',min:1750,max:1900,target:1801,unit:'year',explanation:'The first official census of Great Britain was taken in 1801.',seconds:35},
{kind:'map',round:'On the map',question:'Which pin shows the capital of Scotland?',options:['Cardiff','Edinburgh','London','Manchester'],mapView:'britain',correct:1,explanation:'Edinburgh is the capital of Scotland.',seconds:30},
{kind:'story',round:'Story break',question:'What is your favourite family Christmas memory?',explanation:'Pause the game. Invite someone to share a memory, then continue when everyone is ready.'},
{kind:'choice',round:'Grand finale',question:'Which source records the people living in a household at a particular time?',options:['Census','Road map','Cookbook','Weather forecast'],correct:0,explanation:'Census returns are valuable snapshots of people and households.',seconds:30,multiplier:3}
],people:[],roots:[],sourceNote:'Generic demonstration questions. No private family data is included.'};

// Approximate town / district centres, not geocoded addresses. Offline schematic.
const places={
 'Bradford on Avon':[51.35,-2.25],'Bath':[51.38,-2.36],'Poole':[50.72,-1.98],
 'Bishop Auckland':[54.66,-1.68],'Hitchin':[51.95,-0.28],'Letchworth':[51.98,-0.23],
 'Baldock':[51.99,-0.19],'Whaddon':[52.09,0.00],'Cambridge':[52.20,0.12],
 'Stevenage':[51.90,-0.20],'London':[51.51,-0.13],'Bow':[51.53,-0.02],
 'Clerkenwell':[51.52,-0.10],'Camberwell':[51.47,-0.09],'Hoxton':[51.53,-0.08],
 'Wimbledon':[51.42,-0.21],'Chelsea':[51.49,-0.17],'Richmond':[51.46,-0.30],
 'Burwash':[50.997,0.386],'Walthamstow':[51.59,-0.02],'Manchester':[53.48,-2.24],
 'Birmingham':[52.48,-1.90],'Bristol':[51.45,-2.59],'Leeds':[53.80,-1.55],
 'Edinburgh':[55.95,-3.19],'Glasgow':[55.86,-4.25],'Cardiff':[51.48,-3.18],
 'Newcastle upon Tyne':[54.98,-1.61],'Nottingham':[52.95,-1.15],'Leicester':[52.64,-1.13],
 'Oxford':[51.75,-1.26],'Reading':[51.45,-0.97],'Southampton':[50.91,-1.40],
 'Huntingdon':[52.33,-0.18],'St Albans':[51.75,-0.34],'Luton':[51.88,-0.42],
 'Welwyn Garden City':[51.80,-0.20],'Biggleswade':[52.09,-0.26],
 'St Neots':[52.23,-0.27],'Bedford':[52.14,-0.46],'Royston':[52.05,-0.02],
 'Peterborough':[52.57,-0.24],'Milton Keynes':[52.04,-0.76]
};
const townKey=v=>Object.keys(places).find(k=>k.toLowerCase()===String(v||'').split(',')[0].trim().toLowerCase())||'';
const mapViews={britain:{label:'Britain',box:[-6.7,2.3,49.7,58.8]},england:{label:'England & Wales',box:[-6.1,2.1,49.8,55.6]},london:{label:'London detail',box:[-.38,.14,51.38,51.65]},local:{label:'Herts & Cambs detail',box:[-.69,.30,51.64,52.39]}};
// Deliberately simplified coast, projected from longitude/latitude; not a street map.
const coast=[[-5.72,50.05],[-5.05,50.15],[-4.2,50.36],[-3.5,50.22],[-3.1,50.67],[-2.5,50.58],[-1.94,50.63],[-1.25,50.78],[-.2,50.76],[.55,50.95],[1.39,51.15],[1.42,51.38],[.86,51.45],[.95,51.78],[1.74,52.48],[1.62,52.92],[.9,52.96],[.28,52.78],[.10,53.01],[.37,53.52],[-.09,53.74],[-.08,54.12],[-.62,54.49],[-1.25,54.63],[-1.43,55.02],[-1.63,55.35],[-2.08,55.8],[-2.0,56.05],[-3.28,56.0],[-2.63,56.43],[-2.85,57.0],[-1.78,57.49],[-2.8,57.7],[-4.0,57.55],[-3.0,58.59],[-4.75,58.64],[-5.6,58.11],[-5.81,57.57],[-5.56,57.0],[-5.8,56.68],[-5.46,56.04],[-5.59,55.35],[-5.05,55.32],[-4.77,55.65],[-4.82,55.02],[-4.2,54.85],[-3.32,54.94],[-3.54,54.64],[-3.11,54.1],[-2.86,53.95],[-3.10,53.56],[-3.17,53.32],[-3.88,53.30],[-4.28,53.15],[-4.72,52.81],[-4.11,52.64],[-4.2,52.17],[-4.84,52.02],[-5.22,51.87],[-5.1,51.65],[-4.24,51.62],[-3.75,51.64],[-3.12,51.52],[-2.69,51.61],[-3.04,51.23],[-3.83,51.23],[-4.36,51.20],[-4.59,50.77],[-5.72,50.05]];
function mapPoint(place,view){let t=places[place],b=mapViews[view].box;return t?[(t[1]-b[0])/(b[1]-b[0])*100,(b[3]-t[0])/(b[3]-b[2])*100]:null;}
const mapInside=p=>p&&p[0]>=3&&p[0]<=97&&p[1]>=3&&p[1]<=97;
function mapBackdrop(view){
 const b=mapViews[view].box,xy=([lon,lat])=>((lon-b[0])/(b[1]-b[0])*500).toFixed(1)+','+((b[3]-lat)/(b[3]-b[2])*440).toFixed(1);
 const local=view==='local'||view==='london';
 let lines='';for(let i=1;i<5;i++)lines+='<path d="M'+i*100+' 0V440 M0 '+i*88+'H500"/>';
 const thames=[[-.38,51.47],[-.29,51.46],[-.25,51.48],[-.20,51.47],[-.18,51.47],[-.17,51.485],[-.14,51.49],[-.13,51.50],[-.10,51.51],[-.07,51.505],[-.03,51.50],[0,51.48],[.04,51.50],[.09,51.51],[.14,51.50]];
 return '<svg class="map-ground" viewBox="0 0 500 440" preserveAspectRatio="none" aria-hidden="true">'+(local?'<rect width="500" height="440" fill="#365c49"/>':'<polygon fill="#365c49" stroke="#8ca08c" stroke-width="1.4" points="'+coast.map(xy).join(' ')+'"/>')+'<g fill="none" stroke="#d9e5d4" opacity=".14">'+lines+'</g>'+(view==='london'?'<polyline fill="none" stroke="#8ec4cb" stroke-width="5" points="'+thames.map(xy).join(' ')+'"/>':'')+'</svg>';
}
function plotMap(view,pins){return '<div class="geo-map '+(view==='london'||view==='local'?'geo-detail':'')+'" aria-label="'+esc(mapViews[view].label)+' map">'+mapBackdrop(view)+'<span class="map-north" aria-hidden="true">↑ N</span>'+pins.map(pin=>'<button type="button" class="map-pin '+(pin.cls||'')+'" style="left:'+pin.x.toFixed(2)+'%;top:'+pin.y.toFixed(2)+'%" '+pin.attrs+' '+(pin.disabled?'disabled':'')+' aria-label="'+esc(pin.label)+'" title="'+esc(pin.label)+'">'+esc(pin.mark)+'</button>').join('')+'</div><p class="map-caption">Approximate town centres · schematic map, not street locations</p>';}
function quizMapHTML(q,opt){
 const view=q.mapView||'england',pins=q.options.map((name,i)=>{const p=mapPoint(townKey(name),view);return {x:p[0],y:p[1],mark:letters[i],label:'Option '+letters[i]+': '+name,attrs:'data-answer="'+i+'" aria-pressed="'+(selectedChoice(opt)===i)+'"',disabled:!opt.click||opt.disabled||opt.revealed||isRemoved(opt,i),cls:(isRemoved(opt,i)?'eliminated ':'')+(opt.revealed&&opt.correct===i?'correct':'')+(selectedChoice(opt)===i?' selected':'')+(opt.revealed&&opt.answer===i&&opt.correct!==i?' wrong':'')}});
 return '<p class="muted small puzzle-note">'+(opt.click?'Select a pin or the matching town below, then lock it in.':'Locate the answer on the map.')+'</p>'+plotMap(view,pins)+optionsHtml(q,opt);
}

const kindName={choice:'Quickfire',tree:'Family tree puzzle',map:'Map challenge',order:'Timeline challenge',number:'Closest guess',story:'Story break',mystery:'Mystery relative',lie:'Two truths and a lie',match:'Matchmaker',arcade:'Christmas arcade'};
const isPermutation=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isInteger(x)&&x>=0&&x<n)&&new Set(v).size===n;
function validate(raw){
 if(!raw||!['family-challenge-v1','family-challenge-v2'].includes(raw.format)||!Array.isArray(raw.questions)||raw.questions.length<1||raw.questions.length>100)throw Error('Choose a valid Family Challenge JSON game pack.');
 const questions=raw.questions.map((q,i)=>{
  if(!q||!text(q.question,350))throw Error('Question '+(i+1)+' is invalid.');
  const kind=q.kind||'choice',out={kind,round:text(q.round,80)||'Family quiz',question:text(q.question,350),explanation:text(q.explanation,600),reference:text(q.reference,180),clue:text(q.clue,240),seconds:Math.min(120,Math.max(10,Number(q.seconds)||30)),multiplier:[1,2,3].includes(q.multiplier)?q.multiplier:1};
  if(kind==='choice'||kind==='tree'||kind==='map'||kind==='mystery'||kind==='lie'){
   if(!Array.isArray(q.options)||q.options.length<2||q.options.length>6||!Number.isInteger(q.correct)||q.correct<0||q.correct>=q.options.length||q.options.some(o=>!text(o,180)))throw Error('Question '+(i+1)+' has invalid choices.');
   out.options=q.options.map(o=>text(o,180));out.correct=q.correct;
   if(kind==='mystery'){if(!Array.isArray(q.clues)||q.clues.length!==3||q.clues.some(c=>!text(c,180)))throw Error('Mystery requires three clues.');out.clues=q.clues.map(c=>text(c,180));}
   if(kind==='map'){out.mapView=Object.hasOwn(mapViews,q.mapView)?q.mapView:'england';if(out.options.some(o=>!mapInside(mapPoint(townKey(o),out.mapView))))throw Error('Map question '+(i+1)+' has an unmapped town.');}
   if(kind==='tree'){if(!Array.isArray(q.chain)||q.chain.length<2||q.chain.length>6||q.chain.filter(x=>x==='?').length!==1)throw Error('Tree puzzle '+(i+1)+' needs one missing link.');out.chain=q.chain.map(x=>text(x,100));}
  }else if(kind==='match'){
   if(!Array.isArray(q.left)||!Array.isArray(q.right)||q.left.length<2||q.left.length>6||q.right.length!==q.left.length||[...q.left,...q.right].some(x=>!text(x,180))||!isPermutation(q.correctMatch,q.left.length))throw Error('Matchmaker needs equal lists and a valid pairing.');
   out.left=q.left.map(x=>text(x,180));out.right=q.right.map(x=>text(x,180));out.correctMatch=[...q.correctMatch];
  }else if(kind==='arcade'){
   if(!['snow','stack','rush'].includes(q.game))throw Error('Unknown arcade challenge.');
   out.game=q.game;out.seconds=45;out.multiplier=1;
  }else if(kind==='order'){
   if(!Array.isArray(q.items)||q.items.length<3||q.items.length>6||q.items.some(x=>!text(x,180))||!isPermutation(q.correctOrder,q.items.length))throw Error('Timeline '+(i+1)+' is invalid.');
   out.items=q.items.map(x=>text(x,180));out.correctOrder=[...q.correctOrder];
  }else if(kind==='number'){
   if(!Number.isInteger(q.target)||!Number.isInteger(q.min)||!Number.isInteger(q.max)||q.min>=q.max||q.target<q.min||q.target>q.max||q.max-q.min>100000)throw Error('Guessing question '+(i+1)+' is invalid.');
   Object.assign(out,{min:q.min,max:q.max,target:q.target,unit:text(q.unit,25)||'number'});
  }else if(kind!=='story')throw Error('Unknown question type at '+(i+1)+'.');
  return out;
 });
 if(!questions.some(q=>q.kind!=='story'))throw Error('Add at least one scored question.');
 const people=(Array.isArray(raw.people)?raw.people.slice(0,500):[]).filter(p=>p&&text(p.id,50)&&text(p.name,100)).map(p=>({id:text(p.id,50),name:text(p.name,100),parents:(Array.isArray(p.parents)?p.parents:[]).map(id=>text(id,50)).filter(Boolean).slice(0,4),year:text(p.year,30),place:text(p.place,120),occupation:text(p.occupation,150),researchNote:text(p.researchNote,150),currentPlace:townKey(p.currentPlace)}));
 const ids=new Set(people.map(p=>p.id));people.forEach(p=>p.parents=p.parents.filter(x=>ids.has(x)&&x!==p.id));
 return {format:'family-challenge-v2',title:text(raw.title,120)||demo.title,edition:text(raw.edition,80)||'Christmas',questions,people,roots:(Array.isArray(raw.roots)?raw.roots:[]).filter(x=>ids.has(x)).slice(0,100),sourceNote:text(raw.sourceNote,500),participants:(Array.isArray(raw.participants)?raw.participants:[]).map(x=>text(x,50)).filter(Boolean).slice(0,30),hostName:text(raw.hostName,50)};
}
const isQuiz=q=>q.kind!=='story'&&q.kind!=='arcade';
const totalQuestions=p=>p.questions.filter(isQuiz).length;
const arcadeNumber=(p,i)=>p.questions.slice(0,i+1).filter(q=>q.kind==='arcade').length;
const questionNumber=(p,i)=>p.questions.slice(0,i+1).filter(isQuiz).length;
const stageLabel=(p,i)=>p.questions[i]?.kind==='arcade'?'Arcade '+arcadeNumber(p,i):'Question '+questionNumber(p,i)+' / '+totalQuestions(p);

const isChoice=q=>q.kind==='choice'||q.kind==='tree'||q.kind==='map'||q.kind==='mystery'||q.kind==='lie'||!q.kind;
function questionPublic(q){
 const pub={kind:q.kind,round:q.round,question:q.question,seconds:q.seconds,multiplier:q.multiplier};
 for(const k of ['options','chain','items','min','max','unit','mapView','left','right','clues','game'])if(q[k]!==undefined)pub[k]=q[k];
 if(q.kind==='story')pub.explanation=q.explanation;
 return pub;
}
function validAnswer(q,a){if(isChoice(q))return Number.isInteger(a)&&a>=0&&a<q.options.length;if(q.kind==='order')return isPermutation(a,q.items.length);if(q.kind==='match')return isPermutation(a,q.left.length);if(q.kind==='arcade')return Number.isInteger(a)&&a>=0&&a<=9999;if(q.kind==='number')return Number.isInteger(a)&&a>=q.min&&a<=q.max;return false;}
function correctAnswer(q,a){if(isChoice(q))return a===q.correct;if(q.kind==='order')return isPermutation(a,q.items.length)&&a.every((x,i)=>x===q.correctOrder[i]);if(q.kind==='match')return isPermutation(a,q.left.length)&&a.every((x,i)=>x===q.correctMatch[i]);return false;}
function makePairs(p){const names=p.participants.filter(n=>n!==p.hostName);for(let i=names.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[names[i],names[j]]=[names[j],names[i]];}const pairs=[];for(let i=0;i<names.length;i+=2)pairs.push(names.slice(i,i+2));return pairs;}
function pairHTML(h){if(!h.pairs.length)return '';return '<div class="pairbox"><div class="pairhead"><h3>Suggested teams</h3><button class="btn quiet compact" id="shuffle">Shuffle pairs</button></div><p class="small muted">One phone per pair. Use these team numbers or invent your own names.</p><div class="pairgrid">'+h.pairs.map((names,i)=>'<div class="pair"><span class="eyebrow">Team '+(i+1)+'</span><strong>'+esc(names.join(' & '))+'</strong></div>').join('')+'</div></div>';}

const loadPack=async file=>{if(!file)throw Error('Choose a JSON game pack first.');if(file.size>2e6)throw Error('This game pack is too large.');return validate(JSON.parse(await file.text()));};
const titleBlock=(eyebrow,title,desc)=>'<span class="eyebrow">'+esc(eyebrow)+'</span><h2>'+esc(title)+'</h2><p class="copy">'+esc(desc)+'</p>';
function home(error=''){
 mode='home';stopTick();const showTrailer=!validRoom(roomParam);const hero='<div class="hero-message"><span class="ornament" aria-hidden="true">✳</span><span class="eyebrow">A Christmas gathering</span><h1>The Great Family<br><em>Christmas Quiz</em></h1><p class="copy">Rediscover our roots, uncover extraordinary stories and see who really knows the family best.</p></div>';
 const trailer='<figure class="quiz-trailer"><div class="trailer-video"><video controls playsinline preload="none" poster="trailer-poster.jpg" aria-label="Christmas quiz trailer: teams, timed questions, lifelines, arcade games and results"><source src="trailer.mp4" type="video/mp4">Your browser does not support video playback. <a href="trailer.mp4">Watch the trailer</a>.</video></div><figcaption><strong>Watch the trailer</strong><span>20 seconds</span></figcaption></figure>';
 app.innerHTML='<section class="hero'+(showTrailer?' hero-with-trailer':'')+'">'+hero+(showTrailer?trailer:'')+'</section>'+
 '<div class="layout"><section class="panel">'+titleBlock('Players','Join the game','Play individually or as a team. Scan the host’s QR code or enter the room code.')+'<form id="joinform"><div class="field"><label for="team">Your team name</label><input id="team" maxlength="30" required placeholder="e.g. The Christmas Crackers" autocomplete="nickname"></div><div class="field"><label for="room">Room code</label><input id="room" class="codeinput" maxlength="8" required placeholder="8-character code" value="'+esc(validRoom(roomParam)?roomParam:'')+'" autocomplete="off" autocapitalize="characters" spellcheck="false"></div><div class="actions"><button class="btn wide" type="submit">Join the quiz →</button></div></form><div class="status" id="status" role="status">'+esc(error)+'</div></section>'+
 '<section class="panel">'+titleBlock('Quizmaster','Host Christmas','Load your private game pack to create a room, or try the demo first.')+'<div class="field"><label for="pack">Family game pack (.json)</label><input type="file" id="pack" accept="application/json,.json"></div><div class="status" id="packstatus">Private pack stays on your device until you share it with the room.</div><div class="actions"><button class="btn wide" id="host" disabled>Create live room →</button><button class="btn secondary" id="practice" disabled>Solo practice</button><button class="btn secondary" id="explore" disabled>Explore tree &amp; map</button><button class="btn quiet" id="demo">Try demo</button></div><div class="notice">'+(lan?'Local Wi-Fi mode: the laptop and phones must be on the same network.':'Online mode uses a free WebRTC signalling service. For best results use the same Wi-Fi network; keep the laptop tab open.')+'</div></section></div>'+
 '<div class="introgrid"><div><strong>01 · Join</strong><p>One phone per team (pairs recommended).</p></div><div><strong>02 · Play</strong><p>Beat the clock, solve puzzles and discover your ancestors.</p></div><div><strong>03 · Celebrate</strong><p>Reveal the family champion.</p></div></div>';
 get('joinform').addEventListener('submit',e=>{e.preventDefault();let n=text(get('team').value,30),r=get('room').value.trim().toUpperCase();if(!n||!validRoom(r)){updateStatus('Enter a team name and an 8-character room code.',true);return}joinRoom(r,n);});
 get('pack').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{pack=await loadPack(file);get('packstatus').textContent=totalQuestions(pack)+' questions • '+pack.people.length+' family profiles · ready';get('packstatus').classList.remove('error');enablePack();}catch(err){pack=null;get('packstatus').textContent=err.message;get('packstatus').classList.add('error');enablePack();}});
 get('host').onclick=()=>pack&&openHost(pack);get('practice').onclick=()=>pack&&startSolo(pack);get('explore').onclick=()=>pack&&pack.people.length&&openTree(pack,home);get('demo').onclick=()=>{pack=validate(demo);get('packstatus').textContent='Demo loaded · 6 varied challenges';enablePack();showToast('Demo ready. Host a room or practise solo.');};
 if(pack){get('packstatus').textContent=totalQuestions(pack)+' questions • '+pack.people.length+' profiles · ready';enablePack();}
 if(validRoom(roomParam))get('team').focus({preventScroll:true});
}
function enablePack(){get('host').disabled=!pack;get('practice').disabled=!pack;get('explore').disabled=!pack?.people.length;}
function inviteURL(room){const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('room',room);if(lan)u.searchParams.set('lan','1');return u.toString();}
function copy(value){if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(value).then(()=>showToast('Invite link copied')).catch(()=>fallback());}else fallback();function fallback(){const t=document.createElement('textarea');t.value=value;document.body.appendChild(t);t.select();try{document.execCommand('copy');showToast('Invite link copied')}catch{showToast('Copy the link shown above.')}t.remove();}}
function getPeer(){if(window.Peer)return Promise.resolve(window.Peer);if(!peerLoader){peerLoader=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';s.async=true;s.onload=()=>window.Peer?resolve(window.Peer):reject(Error('Live online transport did not load.'));s.onerror=()=>reject(Error('Online connection unavailable. Use the local Wi-Fi kit instead.'));document.head.appendChild(s);setTimeout(()=>reject(Error('Online connection timed out. Try the local Wi-Fi kit.')),10000);}).catch(e=>{peerLoader=null;throw e});}return peerLoader;}
function peerId(room){return 'family-challenge-2026-'+room;}
async function peerTransport(role,room,handlers){
 const Peer=await getPeer();let peer,conn=null,closed=false;const conns=new Map();
 function wrap(c,guestSide=false){let timer=setTimeout(()=>{if(!c.open){c.close();if(guestSide)handlers.error('Could not reach the host. Check the code or use the same Wi-Fi.');}},14000);
 c.on('open',()=>{clearTimeout(timer);if(closed)return;conns.set(c.peer,c);if(guestSide)handlers.ready();});
 c.on('data',msg=>{if(!closed)handlers.message(c.peer,msg);});
 c.on('close',()=>{clearTimeout(timer);conns.delete(c.peer);if(!closed)handlers.close(c.peer);});
 c.on('error',()=>{if(!closed&&guestSide)handlers.error('Connection interrupted. Rejoin with the same team name.');});
 }
 peer=role==='host'?new Peer(peerId(room),{secure:true,debug:0}):new Peer({secure:true,debug:0});
 peer.on('open',()=>{if(closed)return;if(role==='host')handlers.ready();else{conn=peer.connect(peerId(room),{reliable:true,serialization:'json'});wrap(conn,true);}});
 if(role==='host')peer.on('connection',c=>wrap(c));
 peer.on('error',e=>{if(!closed)handlers.error(e.type==='peer-unavailable'?'Room not found. Ask the host to open their room.':'Online signalling error. Try again or use the local Wi-Fi kit.');});
 peer.on('disconnected',()=>{if(!closed&&!peer.destroyed)try{peer.reconnect()}catch{}});
 return {send(to,msg){const c=role==='host'?conns.get(to):conn;if(c?.open)c.send(msg);},close(){closed=true;try{peer.destroy()}catch{}}};
}
function lanTransport(role,room,handlers){
 let closed=false,ready=false,token=random(24),id=role==='host'?'HOST':selfId,sequence=Promise.resolve();
 const u='/__family/events?room='+encodeURIComponent(room)+'&id='+id+'&token='+token;
 const es=new EventSource(u);
 es.addEventListener('ready',()=>{if(closed)return;ready=true;handlers.ready();});
 es.addEventListener('packet',e=>{if(!closed){try{const p=JSON.parse(e.data);handlers.message(p.from,p.message)}catch{}}});
 es.addEventListener('gone',e=>{if(!closed)handlers.close(e.data);});
 es.addEventListener('unavailable',()=>{if(!closed){handlers.error('Room not found or already in use. Check the host screen.');es.close();}});
 es.onerror=()=>{if(!closed){if(ready)handlers.error('Wi-Fi connection interrupted. Reconnecting…');else handlers.error('Cannot reach the local host. Check Wi-Fi and the address.');}};
 return {send(to,message){if(closed)return;sequence=sequence.catch(()=>{}).then(()=>fetch('/__family/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,id,token,to:role==='guest'?'HOST':to,message})})).then(r=>{if(!r.ok&&!closed&&r.status!==404)handlers.error('Could not send the message. Check the connection.');}).catch(()=>{if(!closed)handlers.error('Could not send the message. Check Wi-Fi.');});},close(){closed=true;es.close();}};
}
async function connectTransport(role,room,handlers){return lan?lanTransport(role,room,handlers):peerTransport(role,room,handlers);}
function disconnect(){guest?.arcade?.stop();solo?.arcade?.stop();stopSound();soundKeys.clear();runToken++;if(transport)transport.close();transport=null;stopTick();}
function leaderboard(players){const sorted=[...players].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));return sorted.map((p,i)=>({...p,rank:i&&p.score===sorted[i-1].score?sorted.findIndex(x=>x.score===p.score)+1:i+1}));}
const pts=v=>Number(v||0).toLocaleString('en-GB');
function finaleStart(p){const scored=p.questions.map((q,i)=>({q,i})).filter(x=>x.q.kind!=='story');const last=scored[scored.length-1];if(!last)return 0;const first=scored.find(x=>x.q.round===last.q.round).i;return first===scored[0].i?last.i:first;}
function scoresHidden(h){return h.phase==='finale'||h.phase!=='finished'&&(h.scoreMode==='hidden'||h.scoreMode==='suspense'&&h.index>=finaleStart(h.pack));}
function rankMap(rows){return new Map(leaderboard(rows).map(p=>[p.id,p.rank]));}
function raceRows(h){const last=h.history[h.history.length-1],prev=last?rankMap(last.entries.map(e=>({id:e.id,name:e.name,score:e.before}))):new Map();return leaderboard([...h.players.values()]).map(p=>({name:p.name,score:p.score,rank:p.rank,gain:last?.entries.find(e=>e.id===p.id)?.earned||0,move:h.history.length>1&&prev.has(p.id)?prev.get(p.id)-p.rank:0}));}
function scoreBadge(hidden,score){return hidden?'Scores sealed':pts(score)+' pts';}
function sealedHTML(){return '<div class="sealed"><span class="sealed-icon" aria-hidden="true">✦</span><div><strong>The scores are sealed</strong><p class="small muted">Keep playing. The final standings will be revealed together.</p></div></div>';}
function liveStrip(rows){if(!rows.length)return '';return '<section class="live-strip" aria-label="Current standings"><span class="live-label"><i class="live-dot"></i> LIVE STANDINGS</span><div class="live-teams">'+rows.map(p=>'<div class="live-team"><span class="rank-dot">'+p.rank+'</span><strong>'+esc(p.name)+'</strong><span>'+pts(p.score)+'</span></div>').join('')+'</div></section>';}

function hostPlayers(){return [...host.players.values()];}
function scoreHtml(rows,title='Leaderboard',race=false){const max=Math.max(1,...rows.map(p=>p.score));return '<section class="leaderboard '+(race?'raceboard':'')+'"><h3>'+esc(title)+'</h3>'+(rows.length?rows.map((p,i)=>'<div class="leader '+(i===0?'leading':'')+'"><span class="bubble">'+(p.rank||i+1)+'</span><div class="leader-detail"><strong>'+esc(p.name)+'</strong>'+(race?'<div class="race-track"><i style="width:'+Math.max(0,Math.min(100,100*p.score/max)).toFixed(1)+'%"></i></div>':'')+'</div><div class="score-cell">'+(race&&p.move?'<span class="rank-move '+(p.move>0?'up':'down')+'" aria-label="'+(p.move>0?'Up ':'Down ')+Math.abs(p.move)+' places">'+(p.move>0?'↑':'↓')+Math.abs(p.move)+'</span>':'')+'<span class="score">'+pts(p.score)+' pts</span>'+(race&&p.gain>0?'<span class="gain">+'+pts(p.gain)+'</span>':'')+'</div></div>').join(''):'<p class="muted small">No teams yet.</p>')+'</section>';}

function rosterHtml(){const arr=hostPlayers();return arr.length?'<div class="roster">'+arr.map(p=>'<div class="player"><span class="bubble">'+esc(p.name.charAt(0).toUpperCase())+'</span><strong>'+esc(p.name)+'</strong><span class="badge"><i class="dot '+(p.online?'':'off')+'"></i>'+ (p.online?'Ready':'Offline')+'</span></div>').join('')+'</div>':'<div class="empty">Waiting for teams to join…</div>';}
async function openHost(selected){
 disconnect();mode='host';setSound(soundPreference===null||soundPreference,true);const token=runToken;host={pack:selected,room:random(),phase:'lobby',index:-1,deadline:0,players:new Map(),answers:new Map(),ready:false,shareTree:false,ended:false,paused:false,remaining:0,pairs:makePairs(selected),scoreMode:'suspense',history:[],questionTeams:new Set(),summary:null};
 renderHost();updateStatus('Creating room…');let room=host.room;
 const handlers={ready(){if(token!==runToken)return;host.ready=true;renderHost();},message(from,m){if(token===runToken)onHostMessage(from,m)},close(from){if(token!==runToken)return;for(const p of host.players.values())if(p.from===from)p.online=false;renderHost()},error(msg){if(token===runToken)updateStatus(msg,true)}};
 try{const t=await connectTransport('host',room,handlers);if(token!==runToken){t.close();return}transport=t;}catch(e){if(token===runToken)updateStatus(e.message,true);}
}
const lifelineLabels={narrow:'50/50',poll:'Room poll',clue:'Family clue'};
const lifelineKeys=Object.keys(lifelineLabels);
function availableLifelines(q,used,active,pollReady){
 return {narrow:active&&!used.includes('narrow')&&isChoice(q)&&q.options.length>=3,poll:active&&!used.includes('poll')&&isChoice(q)&&pollReady,clue:active&&!used.includes('clue')&&!!q.clue};
}
function otherVotes(h,p,q){return isChoice(q)?[...h.answers.entries()].filter(([id])=>id!==p.id).map(([,a])=>a.value):[];}
function teamLifelines(h,p,q){
 const active=!!q&&isQuiz(q)&&h.phase==='question'&&!h.paused&&!h.answers.has(p.id)&&Date.now()<h.deadline;
 return {used:p.usedLifelines||[],aid:p.aid||{},available:q?availableLifelines(q,p.usedLifelines||[],active,otherVotes(h,p,q).length>=2):{}};
}
function removeWrong(q){
 const wrong=q.options.map((_,i)=>i).filter(i=>i!==q.correct);
 // Retain the correct answer and one random distractor.
 const keep=wrong[crypto.getRandomValues(new Uint32Array(1))[0]%wrong.length];
 return wrong.filter(i=>i!==keep);
}
function spendLifeline(target,q,key,votes=[]){
 target.usedLifelines.push(key);
 if(key==='narrow')target.aid.removed=removeWrong(q);
 if(key==='poll')target.aid.poll=q.options.map((_,i)=>votes.filter(v=>v===i).length);
 if(key==='clue')target.aid.clue=q.clue;
}
function heistState(h,p,q){
 const active=!!q&&isQuiz(q)&&h.phase==='question'&&!h.paused&&h.index<finaleStart(h.pack)&&Date.now()<h.deadline&&!h.answers.has(p.id);
 return {spent:!!p.heistUsed,duel:h.duel?{attacker:h.players.get(h.duel.from)?.name,target:h.players.get(h.duel.to)?.name,from:h.duel.from===p.id,to:h.duel.to===p.id}:null,targets:active&&!p.heistUsed&&!h.duel?[...h.players.values()].filter(t=>t.id!==p.id&&t.online&&!h.answers.has(t.id)).map(t=>({id:t.id,name:t.name})):[],result:h.duelResult?(scoresHidden(h)?{text:'Heist resolved. Points are sealed.'}:h.duelResult):null};
}
function heistHTML(state,disabled){
 if(!state)return '';
 if(state.duel)return '<div class="heist-notice"><strong>🎁 Christmas Heist</strong><p>'+esc(state.duel.attacker)+' challenged '+esc(state.duel.target)+(state.duel.from?' · your challenge':state.duel.to?' · you are defending':'')+'</p></div>';
 if(state.spent)return '<p class="small muted heist-used">Heist used</p>';
 if(disabled||!state.targets.length)return '';
 return '<details class="heist-control"><summary>🎁 Christmas Heist · 1 available</summary><p class="small muted">Pick a rival before either locks. If only one wins, transfer up to 100 points. One duel per question.</p><div class="heist-row"><select id="heist-target" aria-label="Rival team">'+state.targets.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join('')+'</select><button type="button" class="btn secondary" id="heist-fire">Challenge</button></div></details>';
}
function heistSignature(state){return JSON.stringify([state?.spent,state?.duel,state?.result]);}
function refreshHeistTargets(state){const select=get('heist-target'),button=get('heist-fire');if(!select||!button)return;const old=select.value;select.innerHTML=(state?.targets||[]).map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join('');if(state?.targets.some(t=>t.id===old))select.value=old;button.disabled=!state?.targets.length;}
function duelResultHTML(result){return result?'<div class="heist-notice"><strong>🎁 Heist result</strong><p>'+esc(result.text)+'</p></div>':'';}
function arcadeBonus(rank,score){return score>0?([200,150,100,75,50][rank-1]||25):0;}
function arcadeRanks(h){const rows=[...h.answers.entries()].map(([id,a])=>({id,name:h.players.get(id)?.name||'Team',score:a.value})).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));return rows.map((x,i)=>({...x,rank:rows.findIndex(r=>r.score===x.score)+1,points:arcadeBonus(rows.findIndex(r=>r.score===x.score)+1,x.score)}));}
function hostSnapshot(p){
 const h=host,q=h.pack.questions[h.index],question=q?questionPublic(q):null,a=h.answers.get(p.id);
 const snap={type:'state',title:h.pack.title,phase:h.phase,index:h.index,number:questionNumber(h.pack,h.index),total:totalQuestions(h.pack),question,deadline:h.deadline,serverTime:Date.now(),paused:h.paused,remaining:h.remaining,teams:hostPlayers().length,answered:h.answers.size,answer:q?.kind==='arcade'&&h.phase==='question'?null:a?.value??null,arcadeScore:q?.kind==='arcade'?a?.value??null:null,scoresHidden:scoresHidden(h),score:scoresHidden(h)?null:p.score,leaderboard:scoresHidden(h)?[]:raceRows(h),room:h.room,lifelines:teamLifelines(h,p,q),heist:heistState(h,p,q),visibleClues:q?.kind==='mystery'?clueCount(q,h.paused?h.remaining/1000:Math.max(0,(h.deadline-Date.now())/1000)):null};
 if(h.phase==='reveal'&&q){snap.explanation=q.explanation;snap.reference=q.reference;if(!snap.scoresHidden)snap.earned=h.history.at(-1)?.entries.find(e=>e.id===p.id)?.earned??a?.earned??0;snap.won=a?.won??false;
  if(isChoice(q)){snap.correct=q.correct;snap.counts=q.options.map((_,i)=>[...h.answers.values()].filter(a=>a.value===i).length);}
  if(q.kind==='order')snap.correctOrder=q.correctOrder;if(q.kind==='match')snap.correctMatch=q.correctMatch;if(q.kind==='arcade')snap.arcadeRanks=arcadeRanks(h);
  if(q.kind==='number'){snap.target=q.target;snap.distance=a?Math.abs(a.value-q.target):null;snap.guesses=guessRows(q);}
 }
 if(h.phase==='finished'){snap.summary=h.summary;snap.ownIndex=leaderboard(hostPlayers()).findIndex(x=>x.id===p.id);}
 if(h.phase==='finished'&&h.shareTree&&h.pack.people.length)snap.tree={title:h.pack.title,people:h.pack.people,roots:h.pack.roots,sourceNote:h.pack.sourceNote,participants:h.pack.participants};
 return snap;
}
function broadcast(){if(!transport)return;for(const p of host.players.values())if(p.online)transport.send(p.from,hostSnapshot(p));}
function onHostMessage(from,m){
 if(!m||typeof m!=='object')return;
 if(m.type==='hello'){
  const id=text(m.id,32),name=text(m.name,30);if(!/^[A-Z2-9]{12,32}$/.test(id)||!name)return;
  let p=host.players.get(id);const newTeam=!p;if(!p){if(host.phase==='finished'||host.phase==='finale'){transport?.send(from,{type:'closed',room:host.room});return;}if(host.players.size>=30)return;p={id,name,score:0,online:true,from,usedLifelines:[],aid:{},heistUsed:false};host.players.set(id,p);}else{p.online=true;p.from=from;}
  if(host.phase==='question')host.questionTeams.add(id);if(newTeam&&host.phase==='lobby')cueOnce('join','join:'+id);broadcast();renderHost();return;
 }
 if(m.type==='heist'){
  const p=host.players.get(m.id),q=host.pack.questions[host.index];
  if(!p||p.from!==from)return;
  const state=heistState(host,p,q);
  if(m.index===host.index&&state.targets.some(t=>t.id===m.target)){p.heistUsed=true;host.duel={from:p.id,to:m.target};broadcast();renderHost();}
  else transport?.send(from,{...hostSnapshot(p),aidAck:true});
  return;
 }
 if(m.type==='arcadeScore'){
  const p=host.players.get(m.id),q=host.pack.questions[host.index];
  if(!p||p.from!==from||host.phase!=='question'||host.paused||q?.kind!=='arcade'||m.index!==host.index||Date.now()>host.deadline+300||!validAnswer(q,m.value))return;
  const old=host.answers.get(p.id);if(old&&m.value<old.value)return;
  host.answers.set(p.id,{value:m.value,earned:0,won:false,elapsed:null,speed:0});
  if(!old){broadcast();renderHost();}return;
 }
 if(m.type==='lifeline'){
  const p=host.players.get(m.id),q=host.pack.questions[host.index];
  if(!p||p.from!==from)return;
  const key=m.key,state=teamLifelines(host,p,q);
  if(q&&m.index===host.index&&lifelineKeys.includes(key)&&state.available[key]){
   spendLifeline(p,q,key,otherVotes(host,p,q));
  }
  transport?.send(from,{...hostSnapshot(p),aidAck:true});
  return;
 }
 if(m.type==='answer'&&host.phase==='question'&&!host.paused){
  const p=host.players.get(m.id),q=host.pack.questions[host.index],value=m.value??m.choice;
  if(!p||p.from!==from||q.kind==='arcade'||host.answers.has(p.id)||m.index!==host.index||!validAnswer(q,value)||p.aid?.removed?.includes(value)||Date.now()>host.deadline+300)return;
  const remaining=Math.max(0,host.deadline-Date.now());host.answers.set(p.id,{value,earned:0,won:false,elapsed:Math.max(0,Math.min(q.seconds*1000,q.seconds*1000-remaining)),speed:Math.round(50*Math.min(1,remaining/(q.seconds*1000)))});
  if(host.answers.size>=hostPlayers().filter(t=>t.online).length)cueOnce('lock','all-locked:'+host.index);broadcast();renderHost();
 }
}
function nextQuestion(){
 if(host.index+1>=host.pack.questions.length){host.phase='finale';host.deadline=Date.now()+5000;renderHost();broadcast();return;}
 host.index++;host.duel=null;host.duelResult=null;for(const p of host.players.values())p.aid={};host.answers=new Map();host.questionTeams=new Set(host.players.keys());host.paused=false;host.remaining=0;const q=host.pack.questions[host.index];host.phase=q.kind==='story'?'story':'question';host.deadline=Date.now()+q.seconds*1000;renderHost();broadcast();
}
function togglePause(){if(host.phase!=='question')return;if(host.paused){host.deadline=Date.now()+host.remaining;host.paused=false;}else{host.remaining=Math.max(0,host.deadline-Date.now());host.paused=true;}renderHost();broadcast();}
function guessRows(q){return [...host.answers.entries()].map(([id,a])=>({name:host.players.get(id)?.name||'Team',value:a.value,distance:Math.abs(a.value-q.target),won:a.won})).sort((a,b)=>a.distance-b.distance||a.name.localeCompare(b.name));}
function reveal(){
 if(host.phase!=='question')return;const q=host.pack.questions[host.index];host.phase='reveal';host.paused=false;
 const closest=q.kind==='number'?Math.min(...[...host.answers.values()].map(a=>Math.abs(a.value-q.target))):null;
 const arcade=q.kind==='arcade'?arcadeRanks(host):null;
 const entries=[];for(const id of host.questionTeams){const p=host.players.get(id);if(!p)continue;const a=host.answers.get(id),before=p.score;if(a){a.won=arcade?arcade.some(r=>r.id===p.id&&r.rank===1&&r.score>0):q.kind==='number'?Math.abs(a.value-q.target)===closest:correctAnswer(q,a.value);a.earned=arcade?(arcade.find(r=>r.id===p.id)?.points||0):a.won?(100+a.speed)*q.multiplier:0;p.score+=a.earned;}
  entries.push({id,name:p.name,before,score:p.score,earned:a?.earned||0,won:!!a?.won,answered:!!a,elapsed:a?.elapsed??null,answer:a?answerLabel(q,a.value):'',lifelines:[...(p.aid.removed?['narrow']:[]),...(p.aid.poll?['poll']:[]),...(p.aid.clue?['clue']:[])]});}
 if(host.duel&&!arcade){
  const a=entries.find(e=>e.id===host.duel.from),b=entries.find(e=>e.id===host.duel.to);
  if(a&&b&&a.won!==b.won){const winner=a.won?a:b,loser=a.won?b:a,amount=Math.min(100,loser.score);
   host.players.get(winner.id).score+=amount;host.players.get(loser.id).score-=amount;
   winner.earned+=amount;winner.score+=amount;winner.heist=amount;loser.earned-=amount;loser.score-=amount;loser.heist=-amount;
   host.duelResult={text:winner.name+' stole '+amount+' points from '+loser.name+'.',amount};
  }else host.duelResult={text:'Both teams had the same outcome. No points transferred.',amount:0};
 }
 host.history.push({number:q.kind==='arcade'?'A'+arcadeNumber(host.pack,host.index):questionNumber(host.pack,host.index),round:q.round,kind:q.kind,question:q.question,entries});cueOnce('reveal','host-reveal:'+host.index);renderHost();broadcast();
}

function progress(index,total){return '<div class="progress" aria-label="Quiz progress"><div id="pbar"></div></div>'}
function setProgress(index,total){if(get('pbar'))get('pbar').style.width=Math.max(0,Math.min(100,(index+1)/total*100))+'%';}
function isRemoved(opt,i){return !opt.revealed&&!!opt.removed?.includes(i);}
function selectedChoice(opt){return opt.revealed?opt.answer:(opt.answer??opt.draft);}
function optionsHtml(q,opt={}){
 return '<div class="options">'+q.options.map((v,i)=>{let selected=selectedChoice(opt)===i,correct=opt.revealed&&opt.correct===i,wrong=opt.revealed&&selected&&!correct,cls='option'+(opt.click?' choice':'')+(isRemoved(opt,i)?' eliminated':'')+(selected?' selected':'')+(correct?' correct':'')+(wrong?' wrong':'');let inner='<span class="letter">'+letters[i]+'</span><span>'+esc(v)+'</span>'+(opt.counts?'<span class="optioncount">'+opt.counts[i]+' vote'+(opt.counts[i]===1?'':'s')+'</span>':'');return opt.click?'<button type="button" class="'+cls+'" data-answer="'+i+'" aria-pressed="'+selected+'" '+(opt.disabled||isRemoved(opt,i)?'disabled':'')+'>'+inner+'</button>':'<div class="'+cls+'">'+inner+'</div>';}).join('')+'</div>';
}
function roundBadge(q){return '<div class="kindrow"><span class="kindtag">'+esc(kindName[q.kind]||'Quickfire')+'</span>'+(q.multiplier>1?'<span class="multiplier">×'+q.multiplier+' POINTS</span>':'')+'</div>'}
function chainHTML(q,opt){return '<div class="chain" aria-label="Family tree path">'+q.chain.map(x=>'<div class="chain-node '+(x==='?'?'missing':'')+'">'+esc(x==='?'&&opt.revealed?q.options[opt.correct]:x==='?'?'Missing ancestor':x)+'</div>').join('<span class="chain-arrow" aria-hidden="true">↓</span>')+'</div>';}
function orderHTML(q,opt={}){
 const values=opt.revealed?opt.correctOrder:(opt.answer||opt.draft||q.items.map((_,i)=>i));const locked=opt.disabled||!opt.click||opt.revealed;
 return '<p class="muted small puzzle-note">'+(opt.revealed?'Correct chronological order':opt.click?'Drag the handles or use ↑ / ↓ to arrange earliest to latest. Then lock your order.':'Arrange these events from earliest to latest.')+'</p>'+
 '<ol class="orderlist" id="orderlist">'+values.map((v,i)=>'<li class="orderitem '+(locked?'locked':'')+'" data-order-index="'+i+'"><span class="ordernum">'+(i+1)+'</span><span class="ordername">'+esc(q.items[v])+'</span>'+(!locked?'<span class="ordercontrols"><button class="movebtn" data-move="'+i+':-1" aria-label="Move '+esc(q.items[v])+' up" '+(i===0?'disabled':'')+'>↑</button><button class="movebtn" data-move="'+i+':1" aria-label="Move '+esc(q.items[v])+' down" '+(i===values.length-1?'disabled':'')+'>↓</button><span class="draghandle" data-drag="'+i+'" aria-hidden="true">⠿</span></span>':'')+'</li>').join('')+'</ol>'+
 (opt.revealed&&opt.answer?'<div class="notice">Your order: '+opt.answer.map(i=>esc(q.items[i])).join(' → ')+'</div>':'')+
 (!locked?'<button class="btn wide lockbtn" id="lockorder">Lock this order</button>':'');
}
function numberHTML(q,opt={}){
 if(opt.revealed){return '<div class="guess-result"><span class="eyebrow">Correct '+esc(q.unit)+'</span><strong>'+opt.target+'</strong>'+(opt.answer!==null&&opt.answer!==undefined?'<p>Your guess: '+opt.answer+' · off by '+Math.abs(opt.answer-opt.target)+'</p>':'')+'</div>'+(opt.guesses?.length?'<div class="guesslist">'+opt.guesses.map(g=>'<div class="leader"><span class="bubble">'+(g.won?'★':'·')+'</span><strong>'+esc(g.name)+'</strong><span>'+g.value+' · '+g.distance+' away</span></div>').join('')+'</div>':'');}
 if(!opt.click)return '<div class="guess-result"><span class="eyebrow">Enter your best guess</span><strong>'+q.min+' – '+q.max+'</strong><p>Closest guess wins. Equal distances tie; speed earns a bonus.</p></div>';
 if(opt.disabled&&opt.answer!==null&&opt.answer!==undefined)return '<div class="guess-result"><span class="eyebrow">Your locked guess</span><strong>'+opt.answer+'</strong></div>';
 return '<form id="guessform" class="guessform"><label for="guess">Enter a '+esc(q.unit)+' between '+q.min+' and '+q.max+'</label><input id="guess" type="number" inputmode="numeric" min="'+q.min+'" max="'+q.max+'" step="1" placeholder="'+esc(q.unit==='year'?'e.g. 1890':'Your guess')+'" value="'+esc(opt.draft??'')+'" required '+(opt.disabled?'disabled':'')+'><button class="btn wide" type="submit" '+(opt.disabled?'disabled':'')+'>Lock my guess</button><p class="small muted">'+(opt.solo?'In solo mode, within five wins points.':'Closest guess wins, even if nobody gets it exactly right.')+'</p></form>';
}
function choiceConfirmHTML(q,opt){
 if(!opt.click||opt.revealed||opt.answer!==null&&opt.answer!==undefined)return '';
 const selected=validAnswer(q,opt.draft)&&!isRemoved(opt,opt.draft);
 return '<div class="choice-confirm"><p id="choicehint" class="small muted" aria-live="polite">'+(selected?'Selection: '+esc(q.options[opt.draft])+' · change it or lock it in.':'Tap an answer to select it. You can change it before locking.')+'</p><button type="button" class="btn wide" id="lockchoice" '+(opt.disabled||!selected?'disabled':'')+'>Lock in answer</button></div>';
}
function lifelinesHTML(q,state,disabled,soloMode=false){
 if(!state)return '';
 const used=state.used||[],aid=state.aid||{},keys=soloMode?['narrow','clue']:lifelineKeys;
 const buttons=keys.map(key=>{
  const spent=used.includes(key),ready=!!state.available?.[key]&&!disabled;
  const detail=spent?'Used':ready?'Use once':key==='poll'&&isChoice(q)?'Needs 2 votes':key==='narrow'&&!isChoice(q)?'Choice only':key==='clue'?'Unavailable':'Not available';
  return '<button type="button" class="lifeline-btn '+(spent?'spent':'')+'" data-lifeline="'+key+'" '+(!ready?'disabled':'')+'><strong>'+esc(lifelineLabels[key])+'</strong><small>'+esc(detail)+'</small></button>';
 }).join('');
 const notes=(aid.removed?'<p class="aid-note">50/50 · Wrong choices removed. Two remain.</p>':'')+(aid.clue?'<p class="aid-note"><strong>Family clue:</strong> '+esc(aid.clue)+'</p>':'');
 const poll=aid.poll&&isChoice(q)?'<div class="aid-poll"><p><strong>Room poll</strong> · '+aid.poll.reduce((a,b)=>a+b,0)+' other teams voted</p>'+aid.poll.map((n,i)=>'<div class="poll-row"><span>'+letters[i]+'</span><div class="poll-track"><i style="width:'+Math.round(n/Math.max(1,aid.poll.reduce((a,b)=>a+b,0))*100)+'%"></i></div><strong>'+n+'</strong></div>').join('')+'<p class="small muted">Votes are guesses, not verified answers.</p></div>':'';
 return '<section class="lifelines" aria-label="Lifelines"><div class="lifeline-head"><strong>Lifelines</strong><span>'+keys.filter(k=>!used.includes(k)).length+' left for the game</span></div><div class="lifeline-grid '+(soloMode?'solo-lifelines':'')+'">'+buttons+'</div><div aria-live="polite">'+notes+poll+'</div></section>';
}
function wireLifelines(action){
 document.querySelectorAll('[data-lifeline]').forEach(b=>b.onclick=()=>{if(b.disabled)return;b.disabled=true;action(b.dataset.lifeline);});
}
function clueCount(q,remaining){return remaining>q.seconds-10?1:remaining>q.seconds-20?2:3;}
function mysteryHTML(q,opt){return '<div class="mystery-clues">'+q.clues.map((c,i)=>'<div data-mystery-clue="'+i+'" class="mystery-clue" '+(!opt.revealed&&i>=(opt.visibleClues||1)?'hidden':'')+'><span>Clue '+(i+1)+'</span><strong>'+esc(c)+'</strong></div>').join('')+'</div>';}
function matchHTML(q,opt){
 const vals=opt.revealed?opt.correctMatch:(opt.answer||opt.draft||q.left.map(()=>null));
 const active=opt.click&&!opt.disabled&&!opt.revealed;
 return (!opt.click&&!opt.revealed?'<p class="puzzle-note small muted">Possible matches: '+q.right.map(esc).join(' · ')+'</p>':'')+'<div class="match-list">'+q.left.map((name,i)=>'<label class="match-row"><strong>'+esc(name)+'</strong>'+(opt.click&&!opt.revealed?'<select data-match="'+i+'" aria-label="Match '+esc(name)+'" '+(!active?'disabled':'')+'><option value="">Choose match</option>'+q.right.map((r,j)=>'<option value="'+j+'" '+(vals[i]===j?'selected':'')+'>'+esc(r)+'</option>').join('')+'</select>':'<span>'+(opt.revealed?esc(q.right[vals[i]]):'Choose a match')+'</span>')+'</label>').join('')+'</div>'+(active?'<button class="btn wide lockbtn" id="lockmatch" '+(!validAnswer(q,vals)?'disabled':'')+'>Lock pairs</button>':'')+(opt.revealed&&Array.isArray(opt.answer)?'<p class="small muted">Your matches: '+esc(answerLabel(q,opt.answer))+'</p>':'');
}
function arcadeHTML(q,opt){
 if(opt.revealed){const ranks=opt.arcadeRanks||[];return '<div class="arcade-results">'+ranks.map(r=>'<div class="leader"><span class="bubble">'+r.rank+'</span><strong>'+esc(r.name)+'</strong><span>'+r.score+' arcade score'+(opt.sealed?' · points sealed':' · +'+r.points+' pts')+'</span></div>').join('')+'</div>';}
 return opt.click?'<div id="arcade-play"></div>':'<div class="arcade-stage"><span>🎮</span><h3>45-second arcade battle</h3><p>Everyone plays on their own phone. Top score earns up to 200 bonus points.</p></div>';
}
function puzzleHTML(q,opt={}){if(q.kind==='arcade')return arcadeHTML(q,opt);if(q.kind==='match')return matchHTML(q,opt);if(q.kind==='mystery')return mysteryHTML(q,opt)+optionsHtml(q,opt)+choiceConfirmHTML(q,opt);if(q.kind==='map')return quizMapHTML(q,opt)+choiceConfirmHTML(q,opt);if(q.kind==='order')return orderHTML(q,opt);if(q.kind==='number')return numberHTML(q,opt);return (q.kind==='tree'?chainHTML(q,opt):'')+optionsHtml(q,opt)+choiceConfirmHTML(q,opt);}
function wirePuzzle(q,opt){
 if(opt.disabled)return;
 if(q.kind==='match'){
  let draft=Array.isArray(opt.draft)?[...opt.draft]:q.left.map(()=>null);const rows=[...document.querySelectorAll('[data-match]')],lock=get('lockmatch');if(!lock)return;
  rows.forEach((el,i)=>el.onchange=()=>{const value=el.value===''?null:Number(el.value);if(value!==null){const other=draft.findIndex((v,j)=>j!==i&&v===value);if(other>=0){draft[other]=null;rows[other].value='';}}draft[i]=value;opt.setDraft([...draft]);lock.disabled=!validAnswer(q,draft);});
  lock.onclick=()=>{if(!lock.disabled&&validAnswer(q,draft))opt.submit([...draft]);};return;
 }
 if(isChoice(q)){
  const controls=[...document.querySelectorAll('[data-answer]')],lock=get('lockchoice'),hint=get('choicehint');
  if(!lock)return;
  let selected=opt.draft;
  function choose(value){
   if(lock.disabled&&controls.every(b=>b.disabled)||!validAnswer(q,value)||isRemoved(opt,value))return;
   selected=value;opt.setDraft(value);
   controls.forEach(b=>{const on=Number(b.dataset.answer)===value;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});
   lock.disabled=false;
   if(hint)hint.textContent='Selection: '+q.options[value]+' · change it or lock it in.';
  }
  controls.forEach(b=>b.onclick=()=>choose(Number(b.dataset.answer)));
  lock.onclick=()=>{if(!lock.disabled&&validAnswer(q,selected)&&!isRemoved(opt,selected))opt.submit(selected);};
  return;
 }
 if(q.kind==='number'){const form=get('guessform'),field=get('guess');if(!form||!field)return;field.oninput=()=>opt.setDraft(field.value);form.onsubmit=e=>{e.preventDefault();const v=Number(field.value);if(field.value!==''&&validAnswer(q,v))opt.submit(v);};return;}
 if(q.kind==='order'){
  const list=get('orderlist'),values=opt.draft||q.items.map((_,i)=>i);if(!list)return;
  function move(from,to){if(to<0||to>=values.length||from===to)return;const next=[...values];next.splice(to,0,next.splice(from,1)[0]);opt.setDraft(next);const tmp=document.createElement('div');tmp.innerHTML=orderHTML(q,{click:true,draft:next});list.replaceWith(tmp.querySelector('#orderlist'));wirePuzzle(q,{...opt,draft:next});}
  document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{const [i,d]=b.dataset.move.split(':').map(Number);move(i,i+d);});
  document.querySelectorAll('[data-drag]').forEach(handle=>{handle.onpointerdown=e=>{e.preventDefault();handle.setPointerCapture(e.pointerId);const from=Number(handle.dataset.drag);let to=from;const li=handle.closest('li');li.classList.add('dragging');handle.onpointermove=ev=>{const target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-order-index]');if(target){to=Number(target.dataset.orderIndex);document.querySelectorAll('.orderitem').forEach(el=>el.classList.toggle('dragtarget',Number(el.dataset.orderIndex)===to));}};handle.onpointerup=()=>{li.classList.remove('dragging');document.querySelectorAll('.dragtarget').forEach(el=>el.classList.remove('dragtarget'));handle.onpointermove=null;handle.onpointerup=null;move(from,to);};handle.onpointercancel=()=>{li.classList.remove('dragging');document.querySelectorAll('.dragtarget').forEach(el=>el.classList.remove('dragtarget'));handle.onpointermove=null;handle.onpointerup=null;};};});
  if(get('lockorder'))get('lockorder').onclick=()=>opt.submit([...values]); 
 }
}
function storyHTML(q,hostSide){return '<section class="panel storypanel"><span class="ornament">✳</span><span class="eyebrow">A moment for family stories · no points</span><h2>'+esc(q.question)+'</h2><p class="copy">'+esc(q.explanation)+'</p><p class="notice">'+(hostSide?'Take your time. Click continue whenever the conversation naturally finishes.':'The quizmaster will continue when everyone is ready. Enjoy the story!')+'</p>'+(hostSide?'<div class="actions"><button class="btn" id="storynext">Continue the game →</button></div>':'')+'</section>';}


function answerLabel(q,value){if(isChoice(q))return q.options[value]||'';if(q.kind==='order')return value.map(i=>q.items[i]).join(' → ');if(q.kind==='match')return value.map((j,i)=>q.left[i]+' = '+q.right[j]).join('; ');return String(value);}
const hitRate=(won,played)=>played?Math.round(won/played*100):0;
const secs=ms=>ms===null||ms===undefined?'—':(ms/1000).toFixed(1)+'s';
function summaryFor(h){
 const history=h.history,rounds=[...new Set(history.map(q=>q.round))],ids=[...h.players.keys()];
 const teams=leaderboard([...h.players.values()]).map(p=>{const items=history.map(q=>({q,e:q.entries.find(e=>e.id===p.id)})).filter(x=>x.e),quizItems=items.filter(x=>x.q.kind!=='arcade'),wins=quizItems.filter(x=>x.e.won),answered=quizItems.filter(x=>x.e.answered),best=wins.length?Math.min(...wins.map(x=>x.e.elapsed)):null;
  return {id:p.id,name:p.name,rank:p.rank,score:p.score,played:quizItems.length,won:wins.length,wrong:answered.length-wins.length,missed:quizItems.length-answered.length,accuracy:hitRate(wins.length,quizItems.length),arcadePoints:items.filter(x=>x.q.kind==='arcade').reduce((n,x)=>n+x.e.earned,0),heistNet:items.reduce((n,x)=>n+(x.e.heist||0),0),fastest:best,lifelines:(p.usedLifelines||[]).length,rounds:rounds.map(r=>items.filter(x=>x.q.round===r).reduce((n,x)=>n+x.e.earned,0)),treeWins:wins.filter(x=>x.q.kind==='tree').length,mapWins:wins.filter(x=>x.q.kind==='map').length,series:[0,...history.reduce((arr,q)=>{arr.push((arr[arr.length-1]||0)+(q.entries.find(e=>e.id===p.id)?.earned||0));return arr;},[])]};});
 const questions=history.map(q=>({number:q.number,round:q.round,kind:q.kind,question:q.question,played:q.entries.length,won:q.entries.filter(e=>e.won).length,answered:q.entries.filter(e=>e.answered).length})),hardest=questions.filter(q=>q.played&&q.kind!=='arcade').sort((a,b)=>a.won/a.played-b.won/b.played||a.number-b.number)[0]||null;
 const half=Math.floor(history.length/2),mid=rankMap(teams.map(t=>({id:t.id,name:t.name,score:t.series[half]||0})));
 const awards=[];
 function winsAward(label,key,unit){const max=Math.max(0,...teams.map(t=>t[key]));if(max>0)awards.push({label,names:teams.filter(t=>t[key]===max).map(t=>t.name),detail:max+' '+unit});}
 const bestTime=Math.min(...teams.filter(t=>t.fastest!==null).map(t=>t.fastest));if(Number.isFinite(bestTime))awards.push({label:'Fastest fingers',names:teams.filter(t=>t.fastest===bestTime).map(t=>t.name),detail:secs(bestTime)+' winning response'});
 winsAward('Family historian','treeWins','tree puzzle wins');winsAward('Geography champion','mapWins','map wins');
 const bestRise=Math.max(0,...teams.map(t=>mid.get(t.id)-t.rank));if(bestRise>0)awards.push({label:'Comeback team',names:teams.filter(t=>mid.get(t.id)-t.rank===bestRise).map(t=>t.name),detail:'Up '+bestRise+' place'+(bestRise===1?'':'s')+' since halfway'});
 const roundWinners=rounds.map((name,i)=>{const score=Math.max(0,...teams.map(t=>t.rounds[i]));return {name,score,names:score?teams.filter(t=>t.rounds[i]===score).map(t=>t.name):[]};});
 return {teams:teams.map(({id,...t})=>t),rounds,roundWinners,questions,hardest,awards,total:history.length};
}
function completeFinale(){if(host.phase!=='finale')return;host.phase='finished';host.ended=true;host.summary=summaryFor(host);renderHost();cueOnce('winner','host-winner');broadcast();}
function countdownHTML(hostSide){return '<section class="panel finale-countdown"><span class="ornament">✳</span><span class="eyebrow">Christmas grand finale</span><h1>Who knows the family best?</h1><p class="copy center">The final scores are in. Get ready for the big reveal.</p><div class="countdown-orb" id="timer" aria-label="Countdown">5</div>'+(hostSide?'<button class="btn secondary" id="skipfinal">Reveal now</button>':'<p class="muted small">The quizmaster will reveal the scores.</p>')+'</section>';}
const raceColors=['#f5d384','#9ee3aa','#95c6ff','#eab0f5','#ffaca1','#6de1cf','#f8a965','#c5b7ff'];
function raceChart(summary){
 const teams=summary.teams.slice(0,8),n=Math.max(1,summary.total),max=Math.max(100,Math.ceil(Math.max(0,...teams.map(t=>t.score))/100)*100),W=600,H=260,x=i=>48+i/n*530,y=v=>214-v/max*180;
 let grid='';for(let i=0;i<=4;i++){const v=max*i/4,yy=y(v);grid+='<path d="M48 '+yy+'H578" stroke="#5d7766" stroke-dasharray="3 4"/><text x="41" y="'+(yy+4)+'" text-anchor="end">'+pts(Math.round(v))+'</text>';}
 grid+='<text x="48" y="242">Start</text><text x="'+x(n/2)+'" y="242" text-anchor="middle">Halfway</text><text x="578" y="242" text-anchor="end">Finish</text>';
 return '<div class="chart-shell"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Cumulative points across all scored questions">'+grid+teams.map((t,i)=>'<polyline fill="none" stroke="'+raceColors[i]+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="'+t.series.map((v,j)=>x(j).toFixed(1)+','+y(v).toFixed(1)).join(' ')+'"/>').join('')+'</svg><div class="chart-legend">'+teams.map((t,i)=>'<span><i style="background:'+raceColors[i]+'"></i>'+esc(t.name)+'</span>').join('')+'</div>'+ (summary.teams.length>8?'<p class="small muted">Top eight teams shown; all teams are listed below.</p>':'')+'</div>';
}
function resultsHTML(summary,ownIndex=null){
 if(!summary)return '';
 const winners=summary.teams.filter(t=>t.rank===1),team=ownIndex!==null?summary.teams[ownIndex]:null;
 const hits=summary.teams.reduce((n,t)=>n+t.won,0),played=summary.teams.reduce((n,t)=>n+t.played,0),answered=summary.teams.reduce((n,t)=>n+t.won+t.wrong,0),hard=summary.hardest;
 const cards=(summary.awards||[]).map(a=>'<article class="award"><span class="eyebrow">'+esc(a.label)+'</span><strong>'+esc(a.names.join(' & '))+'</strong><p class="muted small">'+esc(a.detail)+'</p></article>').join('');
 const podium=summary.teams.filter(t=>t.rank<=3).map(t=>'<div class="podium-place rank-'+t.rank+'"><span class="podium-rank">'+(t.rank===1?'🏆':t.rank===2?'2nd':'3rd')+'</span><strong>'+esc(t.name)+'</strong><span>'+pts(t.score)+' pts</span></div>').join('');
 return '<section class="panel final victory"><div class="victory-stars" aria-hidden="true">✧ · ✦ · ✧</div><span class="eyebrow">Christmas champions</span><h1>'+(winners.length>1?'Joint champions!':'The results are in!')+'</h1><p class="winner">'+esc(winners.map(t=>t.name).join(' & ')||'Well played!')+(winners.length?' · '+pts(winners[0].score)+' pts':'')+'</p>'+ (team?'<p class="copy center">Your team: '+team.rank+(team.rank===1?'st':team.rank===2?'nd':team.rank===3?'rd':'th')+' · '+pts(team.score)+' points · '+team.accuracy+'% win rate</p>':'')+'<div class="podium">'+podium+'</div>'+scoreHtml(summary.teams,'Final standings',true)+'</section>'+
 '<section class="stats-section"><div class="gamehead"><div><span class="eyebrow">Game in numbers</span><h2>What a contest</h2></div><span class="badge">'+summary.total+' challenges</span></div><div class="stats-grid"><div class="stat"><strong>'+answered+' / '+played+'</strong><span>Answers submitted</span></div><div class="stat"><strong>'+hitRate(hits,played)+'%</strong><span>Team win rate</span></div><div class="stat"><strong>'+pts(summary.teams.reduce((n,t)=>n+t.score,0))+'</strong><span>Total points</span></div></div></section>'+
 (cards?'<section class="stats-section"><h2>Special awards</h2><div class="awards-grid">'+cards+'</div></section>':'')+
 (hard?'<section class="panel hard-question"><span class="eyebrow">Hardest challenge · Q'+hard.number+'</span><h3>'+esc(hard.question)+'</h3><p>'+hard.won+' of '+hard.played+' teams won this challenge.</p></section>':'')+
 '<section class="panel stats-section"><h2>Race to victory</h2><p class="copy small">How scores evolved after each challenge.</p>'+raceChart(summary)+'</section>'+
 '<section class="panel stats-section"><h2>Team breakdown</h2><p class="copy small">Quiz wins include correct answers and closest guesses. Arcade bonus and heist net are listed separately; win rate uses quiz questions only.</p><div class="stats-scroll"><table class="stats-table"><thead><tr><th>Team</th><th>Won</th><th>Wrong</th><th>Missed</th><th>Win rate</th><th>Fastest win</th><th>Points</th><th>Lifelines</th><th>Arcade pts</th><th>Heist net</th></tr></thead><tbody>'+summary.teams.map(t=>'<tr><th scope="row">'+esc(t.name)+'</th><td>'+t.won+'</td><td>'+t.wrong+'</td><td>'+t.missed+'</td><td>'+t.accuracy+'%</td><td>'+secs(t.fastest)+'</td><td>'+pts(t.score)+'</td><td>'+(t.lifelines??0)+'</td><td>'+pts(t.arcadePoints||0)+'</td><td>'+pts(t.heistNet||0)+'</td></tr>').join('')+'</tbody></table></div></section>'+
 '<section class="panel stats-section"><h2>Round by round</h2><p class="copy small">Points include speed bonuses and round multipliers.</p><div class="stats-scroll"><table class="stats-table"><thead><tr><th>Team</th>'+summary.rounds.map(r=>'<th>'+esc(r)+'</th>').join('')+'<th>Total</th></tr></thead><tbody>'+summary.teams.map(t=>'<tr><th scope="row">'+esc(t.name)+'</th>'+t.rounds.map((v,i)=>'<td '+(v&&v===summary.roundWinners[i].score?'class="round-best"':'')+'>'+pts(v)+'</td>').join('')+'<td>'+pts(t.score)+'</td></tr>').join('')+'</tbody></table></div><div class="round-winners">'+summary.roundWinners.map(r=>'<div><strong>'+esc(r.name)+'</strong><span>'+esc(r.names.join(' & ')||'No winning team')+' · '+pts(r.score)+' pts</span></div>').join('')+'</div></section>'+
 '<section class="panel stats-section"><h2>Question-by-question results</h2><div class="question-tally">'+summary.questions.map(q=>'<details><summary><span>'+(q.kind==='arcade'?'Arcade '+String(q.number).slice(1):'Q'+q.number)+' · '+esc(q.question)+'</span><strong>'+q.won+'/'+q.played+'</strong></summary><p class="small muted">'+esc(q.round)+' · '+q.answered+' answered · '+(q.played-q.answered)+' missed</p><div class="race-track"><i style="width:'+hitRate(q.won,q.played)+'%"></i></div></details>').join('')+'</div></section>';
}

function renderHost(){
 if(mode!=='host')return;stopTick();const h=host;
 if(h.phase==='lobby'){
  const invite=inviteURL(h.room);app.innerHTML='<div class="gamehead"><div><span class="eyebrow">Host lobby</span><h2>'+esc(h.pack.title)+'</h2></div><span class="badge"><i class="dot '+(h.ready?'':'off')+'"></i>'+(h.ready?'Room open':'Connecting')+'</span></div><div class="lobby"><section class="panel center"><span class="eyebrow">Scan to join</span><div class="qrbox"><canvas id="qr" aria-label="QR code for this live game"></canvas></div><div class="roomcode">'+h.room+'</div><div class="linkline" id="invite">'+esc(invite)+'</div><div class="actions"><button id="copy" class="btn secondary">Copy link</button><button id="print" class="btn quiet">Print QR</button></div><div class="status" id="status" role="status">'+(h.ready?'Ready for players':'Waiting for connection…')+'</div></section>'+
  '<section class="panel host-roster"><span class="eyebrow">The guest list</span><h2>'+hostPlayers().length+' team'+(hostPlayers().length===1?'':'s')+' joined</h2><p class="copy small">One phone per team. Keep this tab open.</p>'+rosterHtml()+pairHTML(h)+'<div class="pillrow"><span class="badge">'+totalQuestions(h.pack)+' questions</span><span class="badge">'+h.pack.questions.filter(q=>q.kind==='arcade').length+' arcade games</span><span class="badge">'+new Set(h.pack.questions.filter(isQuiz).map(q=>q.round)).size+' quiz rounds</span></div><label class="score-setting" for="score-mode">Score visibility<select id="score-mode"><option value="suspense" '+(h.scoreMode==='suspense'?'selected':'')+'>Live race, hidden final round (recommended)</option><option value="live" '+(h.scoreMode==='live'?'selected':'')+'>Always visible</option><option value="hidden" '+(h.scoreMode==='hidden'?'selected':'')+'>Reveal scores only at the end</option></select></label><div class="actions"><button class="btn wide" id="start" '+(!h.ready||!hostPlayers().some(p=>p.online)?'disabled':'')+'>Start Christmas quiz →</button><button class="btn quiet" id="cancel">Close room</button><button class="btn secondary" id="lobbymap">Family map</button></div><p class="notice">The host controls the pace. Correct answers score 100 points plus up to 50 for speed, multiplied in bonus rounds. Each team has three one-use lifelines: 50/50, Room poll and Family clue. Only available lifelines can be spent; timers keep running. Arcade bonuses are capped at 200 points. Each team may challenge one rival for up to 100 points before the final round.</p></section></div>';
  try{window.renderFamilyQR(get('qr'),invite)}catch{get('qr').replaceWith(document.createTextNode('Use the displayed room code.'))}get('copy').onclick=()=>copy(invite);get('print').onclick=()=>print();get('start').onclick=nextQuestion;get('score-mode').onchange=e=>{h.scoreMode=e.target.value;};if(get('shuffle'))get('shuffle').onclick=()=>{h.pairs=makePairs(h.pack);renderHost()};get('lobbymap').style.display=h.pack.people.length?'':'none';get('lobbymap').onclick=()=>openTree(h.pack,()=>{mode='host';renderHost()},'map');get('cancel').onclick=()=>{if(confirm('Close this room?')){disconnect();host=null;home()}};return;
 }
 if(h.phase==='finale'){app.innerHTML=countdownHTML(true);get('skipfinal').onclick=completeFinale;tick(h.deadline,completeFinale);return;}
 if(h.phase==='finished'){
  app.innerHTML=resultsHTML(h.summary)+'<section class="panel final stats-section"><div class="actions"><button class="btn" id="save">Save results CSV</button><button class="btn secondary" id="savequestions">Save question-by-question CSV</button>'+(h.pack.people.length?'<button class="btn secondary" id="treehost">Explore tree &amp; map on this device</button><button class="btn secondary" id="sharetree" '+(h.shareTree?'disabled':'')+'>'+(h.shareTree?'Tree shared with room':'Share curated tree with teams')+'</button>':'')+'<button class="btn quiet" id="newgame">Close room</button></div><p class="notice">Teams can keep the results open. Sharing the tree sends curated private profiles and recorded towns to phones already in this room.</p></section>';
  get('save').onclick=()=>downloadResults(h.summary);get('savequestions').onclick=()=>downloadHistory(h.history);get('newgame').onclick=()=>{if(confirm('Close this room?')){disconnect();home()}};if(get('treehost'))get('treehost').onclick=()=>openTree(h.pack,()=>{mode='host';renderHost()});if(get('sharetree'))get('sharetree').onclick=()=>{if(confirm('Share the curated family tree and any towns you’ve entered with everyone in this room?')){h.shareTree=true;broadcast();renderHost()}};return;
 }
 const q=h.pack.questions[h.index],revealed=h.phase==='reveal';
 if(h.phase==='story'){app.innerHTML='<div class="game"><div class="gamehead"><strong>'+esc(q.round)+'</strong><span>Story break · '+questionNumber(h.pack,h.index)+' / '+totalQuestions(h.pack)+' completed</span></div>'+storyHTML(q,true)+'</div>';get('storynext').onclick=nextQuestion;return;}
 const number=questionNumber(h.pack,h.index),total=totalQuestions(h.pack),counts=revealed&&isChoice(q)?q.options.map((_,i)=>[...h.answers.values()].filter(a=>a.value===i).length):null;
 const opts={revealed,correct:q.correct,correctOrder:q.correctOrder,correctMatch:q.correctMatch,visibleClues:q.kind==='mystery'?clueCount(q,h.paused?h.remaining/1000:Math.max(0,(h.deadline-Date.now())/1000)):null,arcadeRanks:revealed&&q.kind==='arcade'?arcadeRanks(h):null,sealed:scoresHidden(h),target:q.target,guesses:revealed&&q.kind==='number'?guessRows(q):null,counts};
 app.innerHTML='<div class="game"><div class="gamehead"><strong>'+esc(q.round)+'</strong><span>'+stageLabel(h.pack,h.index)+'</span><span class="badge">'+h.answers.size+' / '+hostPlayers().filter(p=>p.online).length+(q.kind==='arcade'?' playing':' answered')+'</span></div>'+progress(q.kind==='arcade'?number:number-1,total)+(!revealed?(scoresHidden(h)?sealedHTML():liveStrip(raceRows(h))):'')+'<section class="panel qpanel"><div class="questiontop">'+roundBadge(q)+'<span id="timer" class="timer"></span></div><h2>'+esc(q.question)+'</h2>'+(!revealed&&h.duel?heistHTML(heistState(h,{id:'host',heistUsed:true},q),true):'')+puzzleHTML(q,opts)+(revealed?duelResultHTML(h.duelResult?(scoresHidden(h)?{text:'Heist resolved. Points are sealed.'}:h.duelResult):null):'')+(revealed?'<div class="revealbox"><strong>Family discovery</strong><p>'+esc(q.explanation)+'</p><p class="tiny muted">'+esc(q.reference)+'</p></div>'+(scoresHidden(h)?sealedHTML():scoreHtml(raceRows(h),'Live leaderboard',true)):'<p class="copy small">'+(h.paused?'Timer paused. Resume when the room is ready.':'Answers lock when the timer expires. Reveal whenever everyone is ready.')+'</p>')+'<div id="status" class="status"></div><div class="actions"><button class="btn" id="advance">'+(revealed?(h.index+1===h.pack.questions.length?'Start the grand finale':'Next question →'):(q.kind==='arcade'?'End arcade round':'Reveal answer'))+'</button>'+(!revealed?'<button class="btn secondary" id="pause">'+(h.paused?'Resume timer':'Pause timer')+'</button>':'')+'<button class="btn quiet" id="end">Close room</button></div></section></div>';
 setProgress(q.kind==='arcade'?number:number-1,total);get('advance').onclick=revealed?nextQuestion:reveal;if(get('pause'))get('pause').onclick=togglePause;get('end').onclick=()=>{if(confirm('Close the current game?')){disconnect();home()}};if(revealed)get('timer').textContent='Complete';else if(h.paused)get('timer').textContent='Paused · '+Math.ceil(h.remaining/1000)+'s';else tick(h.deadline,()=>reveal());
}

function csvCell(v){let str=String(v??'');if(/^[=+@-]/.test(str))str="'"+str;return '"'+str.replace(/"/g,'""')+'"';}
function saveCsv(filename,rows){const csv='\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function downloadResults(s){saveCsv('christmas-quiz-results.csv',[['Rank','Team','Points','Won','Wrong','Missed','Win rate (%)','Fastest win (seconds)',...s.rounds,'Lifelines used','Arcade points','Heist net'],...s.teams.map(t=>[t.rank,t.name,t.score,t.won,t.wrong,t.missed,t.accuracy,t.fastest===null?'':(t.fastest/1000).toFixed(3),...t.rounds,t.lifelines??0,t.arcadePoints??0,t.heistNet??0])]);}
function downloadHistory(history){saveCsv('christmas-quiz-question-results.csv',[['Question','Round','Challenge','Type','Team','Answer','Result','Response seconds','Points earned','Running score','Lifelines used','Heist net'],...history.flatMap(q=>q.entries.map(e=>[q.number,q.round,q.question,q.kind,e.name,e.answer,e.answered?(q.kind==='arcade'?'Played':e.won?'Won':'Wrong'):'Missed',e.elapsed===null?'':(e.elapsed/1000).toFixed(3),e.earned,e.score,(e.lifelines||[]).map(k=>lifelineLabels[k]).join('; '),e.heist||0]))]);}
async function joinRoom(room,name){
 disconnect();mode='guest';setSound(soundPreference===true,soundPreference===true);const token=runToken;guest={room,name,state:null,connected:false,submitted:null,draft:null,offset:0,sharedTree:null,arcade:null};renderGuest('Connecting to host…');
 let handlers={ready(){if(token!==runToken)return;guest.connected=true;transport?.send(null,{type:'hello',id:selfId,name});setTimeout(()=>{if(token===runToken&&!guest.state)transport?.send(null,{type:'hello',id:selfId,name});},300);},message(from,m){if(token!==runToken||m?.room!==room)return;if(m.type==='closed'){guest.connected=false;renderGuest('This game has already ended.');return;}if(m.type!=='state')return;const previous=guest.state,wasConnected=guest.connected;guest.connected=true;guest.offset=Date.now()-m.serverTime;if(previous?.index!==m.index){guest.arcade?.stop();guest.arcade=null;guest.submitted=null;guest.draft=null;}if(m.phase!=='question')guest.arcade?.stop();guest.state=m;if(m.lifelines?.aid?.removed?.includes(guest.draft))guest.draft=null;if(m.phase==='reveal'&&(previous?.phase!=='reveal'||previous?.index!==m.index))cueOnce(m.won?'reveal':'miss','guest-reveal:'+m.index);if(m.phase==='finished'&&previous?.phase!=='finished')cueOnce('winner','guest-winner');if(m.answer!==null)guest.submitted=m.answer;if(m.tree)guest.sharedTree=m.tree;const unchanged=wasConnected&&previous&&previous.index===m.index&&previous.phase==='question'&&m.phase==='question'&&previous.paused===m.paused&&JSON.stringify(previous.answer)===JSON.stringify(m.answer)&&JSON.stringify(previous.lifelines)===JSON.stringify(m.lifelines)&&heistSignature(previous.heist)===heistSignature(m.heist)&&!m.aidAck;if(!unchanged)renderGuest();else refreshHeistTargets(m.heist);},close(){if(token!==runToken)return;guest.connected=false;renderGuest('Host connection closed. Rejoin with the same team name to recover your score if the room is still open.');},error(msg){if(token!==runToken)return;guest.connected=false;renderGuest(msg);}};
 try{const t=await connectTransport('guest',room,handlers);if(token!==runToken){t.close();return}transport=t;}catch(e){if(token===runToken)renderGuest(e.message);}
}
function renderGuest(message=''){
 if(mode!=='guest')return;stopTick();const g=guest,s=g.state;
 if(!s||s.phase==='lobby'){app.innerHTML='<section class="panel wait"><span class="ornament">✳</span><span class="eyebrow">Room '+esc(g.room)+'</span><h2>'+esc(g.name)+'</h2><p class="copy">'+(s?'You are in! Wait for the quizmaster to start.':'Looking for the quizmaster…')+'</p><div class="status '+(message?'error':'')+'" id="status">'+esc(message||(s?'Connected · '+s.teams+' teams joined':'Connecting…'))+'</div><div class="actions"><button class="btn secondary" id="rejoin">Reconnect</button><button class="btn quiet" id="leave">Leave</button></div></section>';get('rejoin').onclick=()=>joinRoom(g.room,g.name);get('leave').onclick=()=>{disconnect();home()};return;}
 if(s.phase==='finale'){app.innerHTML=countdownHTML(false);tick(s.deadline+g.offset,()=>{if(get('timer'))get('timer').textContent='✦';});return;}
 if(s.phase==='finished'){app.innerHTML='<div class="guest-result-heading"><h2>Well played!</h2></div>'+resultsHTML(s.summary,s.ownIndex)+'<section class="panel final stats-section"><div class="actions">'+(g.sharedTree?'<button class="btn" id="viewtree">Explore the family tree &amp; map</button>':'')+'<button class="btn quiet" id="leave">Return home</button></div><p class="copy small center">Ask the host to share the family tree if you want to explore the discoveries.</p></section>';get('leave').onclick=()=>{disconnect();home()};if(get('viewtree'))get('viewtree').onclick=()=>openTree(g.sharedTree,()=>{mode='guest';renderGuest()});return;}
 const q=s.question;if(s.phase==='story'){app.innerHTML='<div class="game"><div class="gamehead"><strong>'+esc(q.round)+'</strong><span class="badge">'+scoreBadge(s.scoresHidden,s.score)+'</span></div>'+storyHTML(q,false)+(message?'<div class="notice">'+esc(message)+' <button class="btn secondary" id="rejoin">Reconnect</button></div>':'')+'</div>';if(get('rejoin'))get('rejoin').onclick=()=>joinRoom(g.room,g.name);return;}
 const revealed=s.phase==='reveal',answer=s.answer??g.submitted,disabled=answer!==null||!g.connected||s.paused||Date.now()>=s.deadline+g.offset,number=s.number??s.index+1;
 const opts={click:!revealed,disabled,answer,draft:g.draft,revealed,correct:s.correct,correctOrder:s.correctOrder,correctMatch:s.correctMatch,arcadeRanks:s.arcadeRanks,sealed:s.scoresHidden,visibleClues:q.kind==='mystery'?clueCount(q,s.paused?s.remaining/1000:Math.max(0,(s.deadline+g.offset-Date.now())/1000)):null,target:s.target,guesses:s.guesses,counts:revealed?s.counts:null,removed:s.lifelines?.aid?.removed};
 const outcome=q.kind==='arcade'?'Arcade complete'+(s.scoresHidden?' · points sealed':' · +'+(s.earned||0)+' points'):s.won?((q.kind==='number'?'Closest guess!':'Correct!')+(s.scoresHidden?' · points sealed':' +'+s.earned+' points')):'The correct answer';
 app.innerHTML='<div class="game"><div class="gamehead"><strong>'+esc(q.round)+'</strong><span>'+(q.kind==='arcade'?'Arcade bonus · '+number+' / '+s.total+' quiz questions done':'Question '+number+' / '+s.total)+'</span><span class="badge">'+scoreBadge(s.scoresHidden,s.score)+'</span></div>'+progress(number-1,s.total)+'<section class="panel qpanel"><div class="questiontop">'+roundBadge(q)+'<span id="timer" class="timer"></span></div><h2>'+esc(q.question)+'</h2>'+(!revealed&&q.kind!=='arcade'?lifelinesHTML(q,s.lifelines,disabled)+heistHTML(s.heist,disabled):'')+puzzleHTML(q,opts)+(revealed?duelResultHTML(s.heist?.result):'')+(revealed?'<div class="revealbox"><strong>'+esc(outcome)+'</strong><p>'+esc(s.explanation)+'</p><p class="tiny muted">'+esc(s.reference)+'</p></div>'+(s.scoresHidden?sealedHTML():scoreHtml(s.leaderboard,'Live leaderboard',true)):'<p class="status" id="answerstatus">'+(answer!==null?'Answer locked. Wait for the reveal.':s.paused?'The quizmaster paused the timer.':disabled?'Time is up. Waiting for the host.':(isChoice(q)?'Lock your selection before time runs out.':'Solve the challenge before time runs out.'))+'</p>')+'<div class="status '+(message?'error':'')+'" id="status">'+esc(message)+'</div>'+(message?'<div class="actions"><button class="btn secondary" id="rejoin">Reconnect</button></div>':'')+'</section></div>';
 setProgress(q.kind==='arcade'?number:number-1,s.total);if(get('heist-fire'))get('heist-fire').onclick=()=>{const target=get('heist-target').value;if(target&&g.connected&&g.submitted===null){get('heist-fire').disabled=true;transport?.send(null,{type:'heist',id:selfId,index:s.index,target});}};
 if(q.kind==='arcade'&&!revealed){if(get('rejoin'))get('rejoin').onclick=()=>joinRoom(g.room,g.name);if(!g.arcade)g.arcade=window.familyArcade.create(q.game,s.index+17,value=>{if(g.connected&&g.state?.phase==='question'&&!g.state.paused&&Date.now()<g.state.deadline+g.offset)transport?.send(null,{type:'arcadeScore',id:selfId,index:s.index,value:Math.max(value,g.state.arcadeScore??0)});});g.arcade.mount(get('arcade-play'),!!s.paused||!g.connected);if(s.paused)get('timer').textContent='Paused';else tick(s.deadline+g.offset,()=>{g.arcade?.stop();if(get('answerstatus'))get('answerstatus').textContent='Arcade complete. Waiting for results.';});return;}
 if(get('rejoin'))get('rejoin').onclick=()=>joinRoom(g.room,g.name);
 if(revealed)get('timer').textContent='Complete';else if(s.paused)get('timer').textContent='Paused · '+Math.ceil(s.remaining/1000)+'s';else{
  wireLifelines(key=>{if(g.connected&&g.submitted===null&&!s.paused&&Date.now()<s.deadline+g.offset)transport?.send(null,{type:'lifeline',id:selfId,index:s.index,key});});
  wirePuzzle(q,{...opts,setDraft:v=>g.draft=v,submit:v=>{if(g.submitted!==null||!g.connected||g.state.paused||Date.now()>=s.deadline+g.offset||!validAnswer(q,v))return;g.submitted=v;cueOnce('lock','guest-locked:'+s.index);transport?.send(null,{type:'answer',id:selfId,index:s.index,value:v});renderGuest();}});
  tick(s.deadline+g.offset,()=>{document.querySelectorAll('[data-answer],[data-move],#lockchoice,#lockorder,#lockmatch,[data-match],#heist-fire,#heist-target,#guessform input,#guessform button,[data-lifeline]').forEach(b=>b.disabled=true);document.querySelectorAll('[data-drag]').forEach(b=>b.onpointerdown=null);if(get('answerstatus'))get('answerstatus').textContent=g.submitted!==null?'Answer locked. Wait for the reveal.':(isChoice(q)&&validAnswer(q,g.draft)?'Time is up. Your selection was not locked.':'Time is up. Waiting for the host.');if(get('choicehint'))get('choicehint').textContent='Time is up.';});
 }
}
function stopTick(){clearInterval(tickTimer);tickTimer=null;}
function tick(deadline,done){stopTick();const update=()=>{const left=Math.max(0,Math.ceil((deadline-Date.now())/1000)),el=get('timer');if(el){el.textContent=left+'s';el.classList.toggle('low',left<=5)}gameTickCue(left);const q=mode==='host'?host?.pack.questions[host.index]:mode==='guest'?guest?.state?.question:solo?.pack.questions[solo.index];if(q?.kind==='mystery')document.querySelectorAll('[data-mystery-clue]').forEach(el=>el.hidden=Number(el.dataset.mysteryClue)>=clueCount(q,left));if(left<=0){stopTick();done();}};tickTimer=setInterval(update,150);update();}
function startSolo(p){disconnect();mode='solo';setSound(soundPreference===true,soundPreference===true);solo={pack:p,index:-1,score:0,answer:null,draft:null,phase:'question',deadline:0,usedLifelines:[],aid:{}};soloNext();}
function soloNext(){const s=solo;s.arcade?.stop();s.arcade=null;s.index++;if(s.index>=s.pack.questions.length){s.phase='finished';s.index--;cueOnce('winner','solo-winner');renderSolo();return;}const q=s.pack.questions[s.index];s.phase=q.kind==='story'?'story':'question';s.answer=null;s.draft=null;s.aid={};s.deadline=Date.now()+q.seconds*1000;renderSolo();}
function soloReveal(value){if(solo.phase!=='question')return;if(Date.now()>=solo.deadline)value=null;const q=solo.pack.questions[solo.index];solo.answer=value;const won=value!==null&&(q.kind==='number'?Math.abs(value-q.target)<=5:correctAnswer(q,value));solo.earned=won?(100+Math.round(50*Math.min(1,Math.max(0,(solo.deadline-Date.now())/(q.seconds*1000)))))*q.multiplier:0;solo.score+=solo.earned;cueOnce(won?'reveal':'miss','solo-reveal:'+solo.index);solo.phase='reveal';renderSolo();}
function renderSolo(){if(mode!=='solo')return;stopTick();const s=solo,q=s.pack.questions[s.index],number=questionNumber(s.pack,s.index),total=totalQuestions(s.pack);
 if(s.phase==='finished'){app.innerHTML='<section class="panel final"><span class="bigstar">✳</span><span class="eyebrow">Solo challenge complete</span><h1>Well played!</h1><p class="winner">'+s.score+' points</p><p class="copy center">You completed '+total+' questions.</p><div class="actions"><button id="again" class="btn">Play again</button>'+(s.pack.people.length?'<button id="exploresolo" class="btn secondary">Explore tree</button>':'')+'<button id="leave" class="btn quiet">Home</button></div></section>';get('again').onclick=()=>startSolo(s.pack);get('leave').onclick=()=>home();if(get('exploresolo'))get('exploresolo').onclick=()=>openTree(s.pack,()=>{mode='solo';renderSolo()});return;}
 if(s.phase==='story'){app.innerHTML='<div class="game">'+storyHTML(q,true)+'</div>';get('storynext').onclick=soloNext;return;}
 const revealed=s.phase==='reveal',opts={click:!revealed,answer:s.answer,draft:s.draft,revealed,correct:q.correct,correctOrder:q.correctOrder,correctMatch:q.correctMatch,arcadeRanks:s.arcadeRanks,visibleClues:q.kind==='mystery'?clueCount(q,Math.max(0,(s.deadline-Date.now())/1000)):null,target:q.target,solo:true,removed:s.aid.removed};
 app.innerHTML='<div class="game"><div class="gamehead"><strong>'+esc(q.round)+'</strong><span>'+stageLabel(s.pack,s.index)+'</span><span class="badge">'+s.score+' pts</span></div>'+progress(number-1,total)+'<section class="panel qpanel"><div class="questiontop">'+roundBadge(q)+'<span id="timer" class="timer"></span></div><h2>'+esc(q.question)+'</h2>'+(!revealed&&q.kind!=='arcade'?lifelinesHTML(q,{used:s.usedLifelines,aid:s.aid,available:availableLifelines(q,s.usedLifelines,Date.now()<s.deadline,false)},false,true):'')+puzzleHTML(q,opts)+(revealed?'<div class="revealbox"><strong>'+(q.kind==='arcade'?'Arcade complete · +'+s.earned+' points':s.earned?'Correct! +'+s.earned+' points':'The correct answer')+'</strong><p>'+esc(q.explanation)+'</p><p class="tiny muted">'+esc(q.reference)+'</p></div><div class="actions"><button class="btn" id="next">Next →</button></div>':'')+'<div class="actions"><button id="leave" class="btn quiet">Home</button></div></section></div>';setProgress(number-1,total);get('leave').onclick=()=>{if(confirm('Leave this solo game?')){s.arcade?.stop();home()}};if(q.kind==='arcade'&&!revealed){if(!s.arcade)s.arcade=window.familyArcade.create(q.game,s.index+17,()=>{});s.arcade.mount(get('arcade-play'));tick(s.deadline,()=>{const raw=s.arcade.score();s.arcade.stop();s.earned=Math.min(200,raw);s.score+=s.earned;s.arcadeRanks=[{name:'You',score:raw,rank:1,points:s.earned}];s.phase='reveal';renderSolo();});return;}if(revealed){get('timer').textContent='Complete';get('next').onclick=soloNext;}else{wireLifelines(key=>{if(!availableLifelines(q,s.usedLifelines,s.phase==='question'&&Date.now()<s.deadline,false)[key])return;spendLifeline(s,q,key);if(s.aid.removed?.includes(s.draft))s.draft=null;renderSolo();});wirePuzzle(q,{...opts,setDraft:v=>s.draft=v,submit:soloReveal});tick(s.deadline,()=>soloReveal(null));}
}

function openTree(p,back,initial='tree'){stopTick();const editable=mode!=='guest';mode='tree';tree={view:initial,geoMode:'historic',geoView:'england',geoSelection:null,editable,data:p,map:new Map(p.people.map(x=>[x.id,x])),root:p.roots?.[0]||p.people[0]?.id,selected:p.roots?.[0]||p.people[0]?.id};treeReturn=back;if(initial==='map')renderFamilyMap();else renderTree();}
function ancestorHTML(id,depth=0,seen=new Set()){const p=tree.map.get(id);if(!p||seen.has(id)||depth>10)return '';const next=new Set([...seen,id]);let parent=p.parents.filter(x=>tree.map.has(x));return '<li class="ancestor"><button class="tree-node '+(tree.selected===id?'selected':'')+'" data-person="'+esc(id)+'"><strong>'+esc(p.name)+'</strong><small>'+esc([p.year,p.place].filter(Boolean).join(' · '))+'</small></button>'+(parent.length?'<details '+(depth<1?'open':'')+'><summary>Explore '+parent.length+' parent'+(parent.length===1?'':'s')+'</summary><ul class="ancestor-branch">'+parent.map(x=>ancestorHTML(x,depth+1,next)).join('')+'</ul></details>':'')+'</li>';}
function profileHTML(){const p=tree.map.get(tree.selected);if(!p)return '<p class="muted">Select a person.</p>';const children=tree.data.people.filter(x=>x.parents.includes(p.id));return '<span class="eyebrow">Family profile</span><h2>'+esc(p.name)+'</h2><dl>'+(p.year?'<dt>Birth year</dt><dd>'+esc(p.year)+'</dd>':'')+(p.place?'<dt>Birthplace</dt><dd>'+esc(p.place)+'</dd>':'')+(p.currentPlace?'<dt>Town today</dt><dd>'+esc(p.currentPlace)+'</dd>':'')+(p.occupation?'<dt>Recorded occupation</dt><dd>'+esc(p.occupation)+'</dd>':'')+'<dt>Parents</dt><dd>'+(p.parents.length?p.parents.map(x=>'<button class="btn secondary" data-profile="'+esc(x)+'">'+esc(tree.map.get(x)?.name||'Unknown')+'</button>').join(''):'Not shown in this curated tree')+'</dd><dt>Children shown</dt><dd>'+(children.length?children.map(x=>'<button class="btn secondary" data-profile="'+esc(x.id)+'">'+esc(x.name)+'</button>').join(''):'None shown')+'</dd></dl>'+(p.researchNote?'<p class="notice">'+esc(p.researchNote)+'</p>':'')+'<button class="btn" id="newroot">Explore from this person</button>';}
function renderTree(){tree.view='tree';app.innerHTML='<div class="gamehead"><div><span class="eyebrow">Family archive</span><h2>Explore the family tree</h2></div><button class="btn quiet" id="backtree">← Back</button></div><p class="copy small">Choose a family member, then expand their ancestors. Select any person to see what is recorded.</p><div class="tabs archive-nav"><button class="btn" id="archive-tree">Family tree</button><button class="btn secondary" id="archive-map">Family map</button></div><div class="tabs" id="treeTabs">'+(tree.data.roots||[]).map(x=>'<button class="btn '+(tree.root===x?'':'secondary')+'" data-root="'+esc(x)+'">'+esc(tree.map.get(x)?.name||'Family member')+'</button>').join('')+'</div><div class="tree"><section class="panel"><div class="field"><label for="searchtree">Find anyone in this curated tree</label><input id="searchtree" placeholder="Search by name"></div><div id="searchresults"></div><ul class="tree-root" id="rootbranch">'+ancestorHTML(tree.root)+'</ul></section><aside class="panel profile" id="profile">'+profileHTML()+'</aside></div><p class="notice">'+esc(tree.data.sourceNote||'Private curated family tree.')+'</p>';
 get('backtree').onclick=()=>treeReturn();get('archive-map').onclick=()=>renderFamilyMap();document.querySelectorAll('[data-root]').forEach(b=>b.onclick=()=>{tree.root=tree.selected=b.dataset.root;renderTree()});get('rootbranch').onclick=e=>{const b=e.target.closest('[data-person]');if(b)selectProfile(b.dataset.person)};get('profile').onclick=e=>{const b=e.target.closest('[data-profile]');if(b)selectProfile(b.dataset.profile);if(e.target.id==='newroot'){tree.root=tree.selected;renderTree()}};get('searchtree').oninput=e=>{const v=e.target.value.trim().toLowerCase();get('searchresults').innerHTML=v?'<div class="roster">'+tree.data.people.filter(p=>p.name.toLowerCase().includes(v)).slice(0,20).map(p=>'<button class="tree-node" data-found="'+esc(p.id)+'">'+esc(p.name)+'</button>').join('')+'</div>':''};get('searchresults').onclick=e=>{const b=e.target.closest('[data-found]');if(b){tree.root=tree.selected=b.dataset.found;renderTree()}};}

function mapEntries(){
 const current=tree.geoMode==='today';
 return tree.data.people.filter(p=>current?tree.data.participants?.includes(p.name)||p.currentPlace:p.place).map(p=>({person:p,place:townKey(current?p.currentPlace:p.place)}));
}
function visibleGroups(entries,view){
 const points=entries.filter(e=>e.place).map(e=>({e,p:mapPoint(e.place,view)})).filter(x=>mapInside(x.p)),groups=[];
 for(const {e,p} of points){let g=groups.find(g=>Math.hypot(g.x-p[0],g.y-p[1])<12);if(!g){g={x:p[0],y:p[1],entries:[]};groups.push(g);}g.entries.push(e);}
 return groups;
}
function renderFamilyMap(){
 tree.view='map';const current=tree.geoMode==='today',entries=mapEntries(),groups=visibleGroups(entries,tree.geoView),count=entries.filter(e=>e.place).length;
 const pins=groups.map((g,i)=>({x:g.x,y:g.y,mark:g.entries.length,label:g.entries.map(e=>e.person.name+' · '+e.place).join('; '),attrs:'data-mapgroup="'+i+'"',cls:tree.geoSelection===i?'selected':''}));
 const selected=groups[tree.geoSelection];
 const info=selected?'<h3>'+esc([...new Set(selected.entries.map(e=>e.place))].join(' · '))+'</h3>'+selected.entries.map(e=>'<button class="tree-node" data-map-person="'+esc(e.person.id)+'"><strong>'+esc(e.person.name)+'</strong><small>'+esc([!current?e.person.year:'',e.place].filter(Boolean).join(' · '))+'</small></button>').join(''):'<p class="muted small">Tap a pin to see the family members linked to that area.</p>';
 const people=tree.data.people.filter(p=>tree.data.participants?.includes(p.name)||p.currentPlace);
 app.innerHTML='<div class="gamehead"><div><span class="eyebrow">Family archive</span><h2>Our family on the map</h2></div><button class="btn quiet" id="backmap">← Back</button></div><div class="tabs archive-nav"><button class="btn secondary" id="maptree">Family tree</button><button class="btn">Family map</button></div><div class="tabs"><button class="btn '+(!current?'':'secondary')+'" data-geomode="historic">Ancestral birthplaces</button><button class="btn '+(current?'':'secondary')+'" data-geomode="today">Family today</button></div><p class="copy small">'+(current?'Only towns explicitly entered here are shown. No GPS or exact addresses.':'Explore recorded birthplaces from the curated family tree. A pin can contain several relatives or nearby towns.')+'</p><div class="geo-layout"><section class="panel geo-panel"><div class="geo-head"><strong>'+count+' mapped '+(current?'guests':'family members')+'</strong><span class="muted small">'+groups.length+' pins in view</span></div><div class="tabs map-views">'+Object.entries(mapViews).map(([k,v])=>'<button class="btn compact '+(tree.geoView===k?'':'secondary')+'" data-geoview="'+k+'">'+esc(v.label)+'</button>').join('')+'</div>'+(groups.length?'': '<p class="notice">No recorded places in this view yet. Choose a wider view or add a town.</p>')+plotMap(tree.geoView,pins)+'</section><aside class="panel geo-side"><div class="map-info" id="map-info">'+info+'</div><h3>Places in view</h3><div class="map-list">'+groups.map((g,i)=>'<button class="map-listitem '+(tree.geoSelection===i?'selected':'')+'" data-mapgroup="'+i+'"><span class="map-list-count">'+g.entries.length+'</span><span>'+esc([...new Set(g.entries.map(e=>e.place))].join(' · '))+'</span></button>').join('')+'</div></aside></div>'+
 (current&&tree.editable&&people.length?'<section class="panel today-edit"><h3>Add verified towns for Christmas guests</h3><p class="copy small">Ask each guest which town they are happy to show. Leave unknown towns blank. Changes stay in this loaded pack. Save a private copy to use next time. Towns are only sent to teams if you share the tree.</p><div class="town-grid">'+people.map(p=>'<label class="town-field"><span>'+esc(p.name)+'</span><select data-town-person="'+esc(p.id)+'"><option value="">Not recorded</option>'+Object.keys(places).sort().map(n=>'<option'+(p.currentPlace===n?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>').join('')+'</div><div class="actions"><button class="btn secondary" id="save-towns">Save private pack with towns</button></div></section>':'')+
 (current&&count===0&&!tree.editable?'<p class="notice">No present-day towns have been shared.</p>':'')+
 '<p class="notice">'+esc(tree.data.sourceNote||'Private curated family tree.')+'</p>';
 get('backmap').onclick=()=>treeReturn();get('maptree').onclick=()=>renderTree();
 document.querySelectorAll('[data-geomode]').forEach(b=>b.onclick=()=>{tree.geoMode=b.dataset.geomode;tree.geoSelection=null;renderFamilyMap()});
 document.querySelectorAll('[data-geoview]').forEach(b=>b.onclick=()=>{tree.geoView=b.dataset.geoview;tree.geoSelection=null;renderFamilyMap()});
 document.querySelectorAll('[data-mapgroup]').forEach(b=>b.onclick=()=>{const idx=Number(b.dataset.mapgroup);tree.geoSelection=idx;renderFamilyMap();if(b.classList.contains('map-pin')&&innerWidth<700)get('map-info').scrollIntoView({block:'nearest',behavior:'smooth'});});
 document.querySelectorAll('[data-map-person]').forEach(b=>b.onclick=()=>{tree.root=tree.selected=b.dataset.mapPerson;renderTree()});
 if(get('save-towns'))get('save-towns').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(tree.data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='family-game-pack-with-towns.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 document.querySelectorAll('[data-town-person]').forEach(el=>el.onchange=()=>{let person=tree.map.get(el.dataset.townPerson);person.currentPlace=townKey(el.value);tree.geoSelection=null;renderFamilyMap()});
}

function selectProfile(id){if(!tree.map.has(id))return;tree.selected=id;get('profile').innerHTML=profileHTML();document.querySelectorAll('[data-person]').forEach(b=>b.classList.toggle('selected',b.dataset.person===id));}
home();
})();
