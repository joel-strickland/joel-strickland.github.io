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
const demo={format:'family-challenge-v2',title:'The Great Family Christmas Quiz',edition:'Demo',questions:[
{kind:'choice',round:'Discover your roots',question:'How many grandparent positions are there in a standard biological family tree?',options:['Two','Four','Six','Eight'],correct:1,explanation:'Each of two parents has two parents, making four grandparent positions.',seconds:25},
{kind:'tree',round:'Family connections',question:'Complete this family tree.',chain:['Grandparent','Parent','?'],options:['Cousin','Grandchild','Uncle','Great-grandparent'],correct:1,explanation:'A grandparent is two generations above their grandchild.',seconds:30},
{kind:'order',round:'Time travellers',question:'Arrange these historical milestones from earliest to latest.',items:['First powered flight','London Underground opens','Moon landing','First modern Olympics'],correctOrder:[1,3,0,2],explanation:'1863 → 1896 → 1903 → 1969.',seconds:45,multiplier:2},
{kind:'number',round:'The closest guess',question:'In which year did the first UK census take place?',min:1750,max:1900,target:1801,unit:'year',explanation:'The first official census of Great Britain was taken in 1801.',seconds:35},
{kind:'story',round:'Story break',question:'What is your favourite family Christmas memory?',explanation:'Pause the game. Invite someone to share a memory, then continue when everyone is ready.'},
{kind:'choice',round:'Grand finale',question:'Which source records the people living in a household at a particular time?',options:['Census','Road map','Cookbook','Weather forecast'],correct:0,explanation:'Census returns are valuable snapshots of people and households.',seconds:30,multiplier:3}
],people:[],roots:[],sourceNote:'Generic demonstration questions. No private family data is included.'};
const kindName={choice:'Quickfire',tree:'Family tree puzzle',order:'Timeline challenge',number:'Closest guess',story:'Story break'};
const isPermutation=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isInteger(x)&&x>=0&&x<n)&&new Set(v).size===n;
function validate(raw){
 if(!raw||!['family-challenge-v1','family-challenge-v2'].includes(raw.format)||!Array.isArray(raw.questions)||raw.questions.length<1||raw.questions.length>100)throw Error('Choose a valid Family Challenge JSON game pack.');
 const questions=raw.questions.map((q,i)=>{
  if(!q||!text(q.question,350))throw Error('Question '+(i+1)+' is invalid.');
  const kind=q.kind||'choice',out={kind,round:text(q.round,80)||'Family quiz',question:text(q.question,350),explanation:text(q.explanation,600),reference:text(q.reference,180),seconds:Math.min(120,Math.max(10,Number(q.seconds)||30)),multiplier:[1,2,3].includes(q.multiplier)?q.multiplier:1};
  if(kind==='choice'||kind==='tree'){
   if(!Array.isArray(q.options)||q.options.length<2||q.options.length>6||!Number.isInteger(q.correct)||q.correct<0||q.correct>=q.options.length||q.options.some(o=>!text(o,180)))throw Error('Question '+(i+1)+' has invalid choices.');
   out.options=q.options.map(o=>text(o,180));out.correct=q.correct;
   if(kind==='tree'){if(!Array.isArray(q.chain)||q.chain.length<2||q.chain.length>6||q.chain.filter(x=>x==='?').length!==1)throw Error('Tree puzzle '+(i+1)+' needs one missing link.');out.chain=q.chain.map(x=>text(x,100));}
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
 const people=(Array.isArray(raw.people)?raw.people.slice(0,500):[]).filter(p=>p&&text(p.id,50)&&text(p.name,100)).map(p=>({id:text(p.id,50),name:text(p.name,100),parents:(Array.isArray(p.parents)?p.parents:[]).map(id=>text(id,50)).filter(Boolean).slice(0,4),year:text(p.year,30),place:text(p.place,120),occupation:text(p.occupation,150),researchNote:text(p.researchNote,150)}));
 const ids=new Set(people.map(p=>p.id));people.forEach(p=>p.parents=p.parents.filter(x=>ids.has(x)&&x!==p.id));
 return {format:'family-challenge-v2',title:text(raw.title,120)||demo.title,edition:text(raw.edition,80)||'Christmas',questions,people,roots:(Array.isArray(raw.roots)?raw.roots:[]).filter(x=>ids.has(x)).slice(0,100),sourceNote:text(raw.sourceNote,500),participants:(Array.isArray(raw.participants)?raw.participants:[]).map(x=>text(x,50)).filter(Boolean).slice(0,30),hostName:text(raw.hostName,50)};
}
const totalQuestions=p=>p.questions.filter(q=>q.kind!=='story').length;
const questionNumber=(p,i)=>p.questions.slice(0,i+1).filter(q=>q.kind!=='story').length;
const isChoice=q=>q.kind==='choice'||q.kind==='tree'||!q.kind;
function questionPublic(q){
 const pub={kind:q.kind,round:q.round,question:q.question,seconds:q.seconds,multiplier:q.multiplier};
 for(const k of ['options','chain','items','min','max','unit'])if(q[k]!==undefined)pub[k]=q[k];
 if(q.kind==='story')pub.explanation=q.explanation;
 return pub;
}
function validAnswer(q,a){if(isChoice(q))return Number.isInteger(a)&&a>=0&&a<q.options.length;if(q.kind==='order')return isPermutation(a,q.items.length);if(q.kind==='number')return Number.isInteger(a)&&a>=q.min&&a<=q.max;return false;}
function correctAnswer(q,a){if(isChoice(q))return a===q.correct;if(q.kind==='order')return isPermutation(a,q.items.length)&&a.every((x,i)=>x===q.correctOrder[i]);return false;}
function makePairs(p){const names=p.participants.filter(n=>n!==p.hostName);for(let i=names.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[names[i],names[j]]=[names[j],names[i]];}const pairs=[];for(let i=0;i<names.length;i+=2)pairs.push(names.slice(i,i+2));return pairs;}
function pairHTML(h){if(!h.pairs.length)return '';return '<div class="pairbox"><div class="pairhead"><h3>Suggested teams</h3><button class="btn quiet compact" id="shuffle">Shuffle pairs</button></div><p class="small muted">One phone per pair. Use these team numbers or invent your own names.</p><div class="pairgrid">'+h.pairs.map((names,i)=>'<div class="pair"><span class="eyebrow">Team '+(i+1)+'</span><strong>'+esc(names.join(' & '))+'</strong></div>').join('')+'</div></div>';}

const loadPack=async file=>{if(!file)throw Error('Choose a JSON game pack first.');if(file.size>2e6)throw Error('This game pack is too large.');return validate(JSON.parse(await file.text()));};
const titleBlock=(eyebrow,title,desc)=>'<span class="eyebrow">'+esc(eyebrow)+'</span><h2>'+esc(title)+'</h2><p class="copy">'+esc(desc)+'</p>';
function home(error=''){
 mode='home';stopTick();app.innerHTML='<section class="hero"><span class="ornament" aria-hidden="true">✳</span><span class="eyebrow">A Christmas gathering</span><h1>The Great Family<br><em>Christmas Quiz</em></h1><p class="copy">Rediscover our roots, uncover extraordinary stories and see who really knows the family best.</p></section>'+
 '<div class="layout"><section class="panel">'+titleBlock('Players','Join the game','Play individually or as a team. Scan the host’s QR code or enter the room code.')+'<form id="joinform"><div class="field"><label for="team">Your team name</label><input id="team" maxlength="30" required placeholder="e.g. The Christmas Crackers" autocomplete="nickname"></div><div class="field"><label for="room">Room code</label><input id="room" class="codeinput" maxlength="8" required placeholder="8-character code" value="'+esc(validRoom(roomParam)?roomParam:'')+'" autocomplete="off" autocapitalize="characters" spellcheck="false"></div><div class="actions"><button class="btn wide" type="submit">Join the quiz →</button></div></form><div class="status" id="status" role="status">'+esc(error)+'</div></section>'+
 '<section class="panel">'+titleBlock('Quizmaster','Host Christmas','Load your private game pack to create a room, or try the demo first.')+'<div class="field"><label for="pack">Family game pack (.json)</label><input type="file" id="pack" accept="application/json,.json"></div><div class="status" id="packstatus">Private pack stays on your device until you share it with the room.</div><div class="actions"><button class="btn wide" id="host" disabled>Create live room →</button><button class="btn secondary" id="practice" disabled>Solo practice</button><button class="btn secondary" id="explore" disabled>Explore tree</button><button class="btn quiet" id="demo">Try demo</button></div><div class="notice">'+(lan?'Local Wi-Fi mode: the laptop and phones must be on the same network.':'Online mode uses a free WebRTC signalling service. For best results use the same Wi-Fi network; keep the laptop tab open.')+'</div></section></div>'+
 '<div class="introgrid"><div><strong>01 · Join</strong><p>One phone per team (pairs recommended).</p></div><div><strong>02 · Play</strong><p>Beat the clock, solve puzzles and discover your ancestors.</p></div><div><strong>03 · Celebrate</strong><p>Reveal the family champion.</p></div></div>';
 get('joinform').addEventListener('submit',e=>{e.preventDefault();let n=text(get('team').value,30),r=get('room').value.trim().toUpperCase();if(!n||!validRoom(r)){updateStatus('Enter a team name and an 8-character room code.',true);return}joinRoom(r,n);});
 get('pack').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{pack=await loadPack(file);get('packstatus').textContent=totalQuestions(pack)+' questions • '+pack.people.length+' family profiles · ready';get('packstatus').classList.remove('error');enablePack();}catch(err){pack=null;get('packstatus').textContent=err.message;get('packstatus').classList.add('error');enablePack();}});
 get('host').onclick=()=>pack&&openHost(pack);get('practice').onclick=()=>pack&&startSolo(pack);get('explore').onclick=()=>pack&&pack.people.length&&openTree(pack,home);get('demo').onclick=()=>{pack=validate(demo);get('packstatus').textContent='Demo loaded · 5 varied challenges';enablePack();showToast('Demo ready. Host a room or practise solo.');};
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
function disconnect(){runToken++;if(transport)transport.close();transport=null;stopTick();}
function leaderboard(players){return [...players].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));}
function hostPlayers(){return [...host.players.values()];}
function scoreHtml(rows,title='Leaderboard'){return '<section class="leaderboard"><h3>'+esc(title)+'</h3>'+(rows.length?rows.map((p,i)=>'<div class="leader"><span class="bubble">'+(i+1)+'</span><strong>'+esc(p.name)+'</strong><span class="score">'+Number(p.score).toLocaleString('en-GB')+' pts</span></div>').join(''):'<p class="muted small">No teams yet.</p>')+'</section>';}
function rosterHtml(){const arr=hostPlayers();return arr.length?'<div class="roster">'+arr.map(p=>'<div class="player"><span class="bubble">'+esc(p.name.charAt(0).toUpperCase())+'</span><strong>'+esc(p.name)+'</strong><span class="badge"><i class="dot '+(p.online?'':'off')+'"></i>'+ (p.online?'Ready':'Offline')+'</span></div>').join('')+'</div>':'<div class="empty">Waiting for teams to join…</div>';}
async function openHost(selected){
 disconnect();mode='host';const token=runToken;host={pack:selected,room:random(),phase:'lobby',index:-1,deadline:0,players:new Map(),answers:new Map(),ready:false,shareTree:false,ended:false,paused:false,remaining:0,pairs:makePairs(selected)};
 renderHost();updateStatus('Creating room…');let room=host.room;
 const handlers={ready(){if(token!==runToken)return;host.ready=true;renderHost();},message(from,m){if(token===runToken)onHostMessage(from,m)},close(from){if(token!==runToken)return;for(const p of host.players.values())if(p.from===from)p.online=false;renderHost()},error(msg){if(token===runToken)updateStatus(msg,true)}};
 try{const t=await connectTransport('host',room,handlers);if(token!==runToken){t.close();return}transport=t;}catch(e){if(token===runToken)updateStatus(e.message,true);}
}
function hostSnapshot(p){
 const h=host,q=h.pack.questions[h.index],question=q?questionPublic(q):null,a=h.answers.get(p.id);
 const snap={type:'state',title:h.pack.title,phase:h.phase,index:h.index,number:questionNumber(h.pack,h.index),total:totalQuestions(h.pack),question,deadline:h.deadline,serverTime:Date.now(),paused:h.paused,remaining:h.remaining,teams:hostPlayers().length,answered:h.answers.size,answer:a?.value??null,score:p.score,leaderboard:leaderboard(hostPlayers()).map(x=>({name:x.name,score:x.score})),room:h.room};
 if(h.phase==='reveal'&&q){snap.explanation=q.explanation;snap.reference=q.reference;snap.earned=a?.earned??0;snap.won=a?.won??false;
  if(isChoice(q)){snap.correct=q.correct;snap.counts=q.options.map((_,i)=>[...h.answers.values()].filter(a=>a.value===i).length);}
  if(q.kind==='order')snap.correctOrder=q.correctOrder;
  if(q.kind==='number'){snap.target=q.target;snap.distance=a?Math.abs(a.value-q.target):null;snap.guesses=guessRows(q);}
 }
 if(h.phase==='finished'&&h.shareTree&&h.pack.people.length)snap.tree={title:h.pack.title,people:h.pack.people,roots:h.pack.roots,sourceNote:h.pack.sourceNote};
 return snap;
}
function broadcast(){if(!transport)return;for(const p of host.players.values())if(p.online)transport.send(p.from,hostSnapshot(p));}
function onHostMessage(from,m){
 if(!m||typeof m!=='object')return;
 if(m.type==='hello'){
  const id=text(m.id,32),name=text(m.name,30);if(!/^[A-Z2-9]{12,32}$/.test(id)||!name)return;
  let p=host.players.get(id);if(!p){if(host.players.size>=30)return;p={id,name,score:0,online:true,from};host.players.set(id,p);}else{p.online=true;p.from=from;}
  broadcast();renderHost();return;
 }
 if(m.type==='answer'&&host.phase==='question'&&!host.paused){
  const p=host.players.get(m.id),q=host.pack.questions[host.index],value=m.value??m.choice;
  if(!p||p.from!==from||host.answers.has(p.id)||m.index!==host.index||!validAnswer(q,value)||Date.now()>host.deadline+300)return;
  const remaining=Math.max(0,host.deadline-Date.now());host.answers.set(p.id,{value,earned:0,won:false,speed:Math.round(50*Math.min(1,remaining/(q.seconds*1000)))});
  broadcast();renderHost();
 }
}
function nextQuestion(){
 if(host.index+1>=host.pack.questions.length){host.phase='finished';host.ended=true;renderHost();broadcast();return;}
 host.index++;host.answers=new Map();host.paused=false;host.remaining=0;const q=host.pack.questions[host.index];host.phase=q.kind==='story'?'story':'question';host.deadline=Date.now()+q.seconds*1000;renderHost();broadcast();
}
function togglePause(){if(host.phase!=='question')return;if(host.paused){host.deadline=Date.now()+host.remaining;host.paused=false;}else{host.remaining=Math.max(0,host.deadline-Date.now());host.paused=true;}renderHost();broadcast();}
function guessRows(q){return [...host.answers.entries()].map(([id,a])=>({name:host.players.get(id)?.name||'Team',value:a.value,distance:Math.abs(a.value-q.target),won:a.won})).sort((a,b)=>a.distance-b.distance||a.name.localeCompare(b.name));}
function reveal(){
 if(host.phase!=='question')return;const q=host.pack.questions[host.index];host.phase='reveal';host.paused=false;
 const closest=q.kind==='number'?Math.min(...[...host.answers.values()].map(a=>Math.abs(a.value-q.target))):null;
 for(const [id,a] of host.answers){const p=host.players.get(id);a.won=q.kind==='number'?Math.abs(a.value-q.target)===closest:correctAnswer(q,a.value);a.earned=a.won?(100+a.speed)*q.multiplier:0;if(p)p.score+=a.earned;}renderHost();broadcast();
}

function progress(index,total){return '<div class="progress" aria-label="Quiz progress"><div id="pbar"></div></div>'}
function setProgress(index,total){if(get('pbar'))get('pbar').style.width=Math.max(0,Math.min(100,(index+1)/total*100))+'%';}
function optionsHtml(q,opt={}){
 return '<div class="options">'+q.options.map((v,i)=>{let selected=opt.answer===i,correct=opt.revealed&&opt.correct===i,wrong=opt.revealed&&selected&&!correct,cls='option'+(opt.click?' choice':'')+(selected?' selected':'')+(correct?' correct':'')+(wrong?' wrong':'');let inner='<span class="letter">'+letters[i]+'</span><span>'+esc(v)+'</span>'+(opt.counts?'<span class="optioncount">'+opt.counts[i]+' vote'+(opt.counts[i]===1?'':'s')+'</span>':'');return opt.click?'<button type="button" class="'+cls+'" data-answer="'+i+'" '+(opt.disabled?'disabled':'')+'>'+inner+'</button>':'<div class="'+cls+'">'+inner+'</div>';}).join('')+'</div>';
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
function puzzleHTML(q,opt={}){if(q.kind==='order')return orderHTML(q,opt);if(q.kind==='number')return numberHTML(q,opt);return (q.kind==='tree'?chainHTML(q,opt):'')+optionsHtml(q,opt);}
function wirePuzzle(q,opt){
 if(opt.disabled)return;
 if(isChoice(q)){document.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>opt.submit(Number(b.dataset.answer)));return;}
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

function renderHost(){
 if(mode!=='host')return;stopTick();const h=host;
 if(h.phase==='lobby'){
  const invite=inviteURL(h.room);app.innerHTML='<div class="gamehead"><div><span class="eyebrow">Host lobby</span><h2>'+esc(h.pack.title)+'</h2></div><span class="badge"><i class="dot '+(h.ready?'':'off')+'"></i>'+(h.ready?'Room open':'Connecting')+'</span></div><div class="lobby"><section class="panel center"><span class="eyebrow">Scan to join</span><div class="qrbox"><canvas id="qr" aria-label="QR code for this live game"></canvas></div><div class="roomcode">'+h.room+'</div><div class="linkline" id="invite">'+esc(invite)+'</div><div class="actions"><button id="copy" class="btn secondary">Copy link</button><button id="print" class="btn quiet">Print QR</button></div><div class="status" id="status" role="status">'+(h.ready?'Ready for players':'Waiting for connection…')+'</div></section>'+
  '<section class="panel host-roster"><span class="eyebrow">The guest list</span><h2>'+hostPlayers().length+' team'+(hostPlayers().length===1?'':'s')+' joined</h2><p class="copy small">One phone per team. Keep this tab open.</p>'+rosterHtml()+pairHTML(h)+'<div class="pillrow"><span class="badge">'+totalQuestions(h.pack)+' questions</span><span class="badge">'+new Set(h.pack.questions.map(q=>q.round)).size+' rounds</span></div><div class="actions"><button class="btn wide" id="start" '+(!h.ready||!hostPlayers().some(p=>p.online)?'disabled':'')+'>Start Christmas quiz →</button><button class="btn quiet" id="cancel">Close room</button></div><p class="notice">The host controls the pace. Correct answers score 100 points plus up to 50 for speed, multiplied in bonus rounds. Closest guesses and timelines have their own controls.</p></section></div>';
  try{window.renderFamilyQR(get('qr'),invite)}catch{get('qr').replaceWith(document.createTextNode('Use the displayed room code.'))}get('copy').onclick=()=>copy(invite);get('print').onclick=()=>print();get('start').onclick=nextQuestion;if(get('shuffle'))get('shuffle').onclick=()=>{h.pairs=makePairs(h.pack);renderHost()};get('cancel').onclick=()=>{if(confirm('Close this room?')){disconnect();host=null;home()}};return;
 }
 if(h.phase==='finished'){
  const rows=leaderboard(hostPlayers());app.innerHTML='<section class="panel final"><span class="bigstar">✳</span><span class="eyebrow">Christmas champions</span><h1>The results are in!</h1><p class="winner">'+esc(rows[0]?.name||'Well played!')+(rows[0]?' · '+rows[0].score+' pts':'')+'</p>'+scoreHtml(rows)+'<div class="actions"><button class="btn" id="save">Save results</button>'+(h.pack.people.length?'<button class="btn secondary" id="treehost">Explore tree on this device</button><button class="btn secondary" id="sharetree" '+(h.shareTree?'disabled':'')+'>'+(h.shareTree?'Tree shared with room':'Share curated tree with teams')+'</button>':'')+'<button class="btn quiet" id="newgame">Close room</button></div><p class="notice">Teams can keep the results open. Sharing the tree sends the curated private profiles to phones already in this room.</p></section>';
  get('save').onclick=()=>downloadResults(rows);get('newgame').onclick=()=>{if(confirm('Close this room?')){disconnect();home()}};if(get('treehost'))get('treehost').onclick=()=>openTree(h.pack,()=>{mode='host';renderHost()});if(get('sharetree'))get('sharetree').onclick=()=>{if(confirm('Share the curated family tree with everyone in this room?')){h.shareTree=true;broadcast();renderHost()}};return;
 }
 const q=h.pack.questions[h.index],revealed=h.phase==='reveal';
 if(h.phase==='story'){app.innerHTML='<div class="game"><div class="gamehead"><strong>'+esc(q.round)+'</strong><span>Story break · '+questionNumber(h.pack,h.index)+' / '+totalQuestions(h.pack)+' completed</span></div>'+storyHTML(q,true)+'</div>';get('storynext').onclick=nextQuestion;return;}
 const number=questionNumber(h.pack,h.index),total=totalQuestions(h.pack),counts=revealed&&isChoice(q)?q.options.map((_,i)=>[...h.answers.values()].filter(a=>a.value===i).length):null;
 const opts={revealed,correct:q.correct,correctOrder:q.correctOrder,target:q.target,guesses:revealed&&q.kind==='number'?guessRows(q):null,counts};
 app.innerHTML='<div class="game"><div class="gamehead"><strong>'+esc(q.round)+'</strong><span>Question '+number+' / '+total+'</span><span class="badge">'+h.answers.size+' / '+hostPlayers().filter(p=>p.online).length+' answered</span></div>'+progress(number-1,total)+'<section class="panel qpanel"><div class="questiontop">'+roundBadge(q)+'<span id="timer" class="timer"></span></div><h2>'+esc(q.question)+'</h2>'+puzzleHTML(q,opts)+(revealed?'<div class="revealbox"><strong>Family discovery</strong><p>'+esc(q.explanation)+'</p><p class="tiny muted">'+esc(q.reference)+'</p></div>'+scoreHtml(leaderboard(hostPlayers())):'<p class="copy small">'+(h.paused?'Timer paused. Resume when the room is ready.':'Answers lock when the timer expires. Reveal whenever everyone is ready.')+'</p>')+'<div id="status" class="status"></div><div class="actions"><button class="btn" id="advance">'+(revealed?(h.index+1===h.pack.questions.length?'Show final leaderboard':'Next question →'):'Reveal answer')+'</button>'+(!revealed?'<button class="btn secondary" id="pause">'+(h.paused?'Resume timer':'Pause timer')+'</button>':'')+'<button class="btn quiet" id="end">Close room</button></div></section></div>';
 setProgress(number-1,total);get('advance').onclick=revealed?nextQuestion:reveal;if(get('pause'))get('pause').onclick=togglePause;get('end').onclick=()=>{if(confirm('Close the current game?')){disconnect();home()}};if(revealed)get('timer').textContent='Complete';else if(h.paused)get('timer').textContent='Paused · '+Math.ceil(h.remaining/1000)+'s';else tick(h.deadline,()=>reveal());
}

function downloadResults(rows){const csv='Rank,Team,Points\n'+rows.map((p,i)=>[i+1,'"'+String(p.name).replace(/"/g,'""')+'"',p.score].join(',')).join('\n');const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='christmas-quiz-results.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
async function joinRoom(room,name){
 disconnect();mode='guest';const token=runToken;guest={room,name,state:null,connected:false,submitted:null,draft:null,offset:0,sharedTree:null};renderGuest('Connecting to host…');
 let handlers={ready(){if(token!==runToken)return;guest.connected=true;transport?.send(null,{type:'hello',id:selfId,name});setTimeout(()=>{if(token===runToken&&!guest.state)transport?.send(null,{type:'hello',id:selfId,name});},300);},message(from,m){if(token!==runToken||m?.type!=='state'||m.room!==room)return;const previous=guest.state,wasConnected=guest.connected;guest.connected=true;guest.offset=Date.now()-m.serverTime;if(previous?.index!==m.index){guest.submitted=null;guest.draft=null;}guest.state=m;if(m.answer!==null)guest.submitted=m.answer;if(m.tree)guest.sharedTree=m.tree;const unchanged=wasConnected&&previous&&previous.index===m.index&&previous.phase==='question'&&m.phase==='question'&&previous.paused===m.paused&&JSON.stringify(previous.answer)===JSON.stringify(m.answer);if(!unchanged)renderGuest();},close(){if(token!==runToken)return;guest.connected=false;renderGuest('Host connection closed. Rejoin with the same team name to recover your score if the room is still open.');},error(msg){if(token!==runToken)return;guest.connected=false;renderGuest(msg);}};
 try{const t=await connectTransport('guest',room,handlers);if(token!==runToken){t.close();return}transport=t;}catch(e){if(token===runToken)renderGuest(e.message);}
}
function renderGuest(message=''){
 if(mode!=='guest')return;stopTick();const g=guest,s=g.state;
 if(!s||s.phase==='lobby'){app.innerHTML='<section class="panel wait"><span class="ornament">✳</span><span class="eyebrow">Room '+esc(g.room)+'</span><h2>'+esc(g.name)+'</h2><p class="copy">'+(s?'You are in! Wait for the quizmaster to start.':'Looking for the quizmaster…')+'</p><div class="status '+(message?'error':'')+'" id="status">'+esc(message||(s?'Connected · '+s.teams+' teams joined':'Connecting…'))+'</div><div class="actions"><button class="btn secondary" id="rejoin">Reconnect</button><button class="btn quiet" id="leave">Leave</button></div></section>';get('rejoin').onclick=()=>joinRoom(g.room,g.name);get('leave').onclick=()=>{disconnect();home()};return;}
 if(s.phase==='finished'){app.innerHTML='<section class="panel final"><span class="bigstar">✳</span><span class="eyebrow">Christmas champions</span><h1>Well played!</h1><p class="winner">'+esc(g.name)+' · '+s.score+' pts</p>'+scoreHtml(s.leaderboard)+'<div class="actions">'+(g.sharedTree?'<button class="btn" id="viewtree">Explore the family tree</button>':'')+'<button class="btn quiet" id="leave">Return home</button></div><p class="copy small center">Ask the host to share the family tree if you want to explore the discoveries.</p></section>';get('leave').onclick=()=>{disconnect();home()};if(get('viewtree'))get('viewtree').onclick=()=>openTree(g.sharedTree,()=>{mode='guest';renderGuest()});return;}
 const q=s.question;if(s.phase==='story'){app.innerHTML='<div class="game"><div class="gamehead"><strong>'+esc(q.round)+'</strong><span class="badge">'+s.score+' pts</span></div>'+storyHTML(q,false)+(message?'<div class="notice">'+esc(message)+' <button class="btn secondary" id="rejoin">Reconnect</button></div>':'')+'</div>';if(get('rejoin'))get('rejoin').onclick=()=>joinRoom(g.room,g.name);return;}
 const revealed=s.phase==='reveal',answer=s.answer??g.submitted,disabled=answer!==null||!g.connected||s.paused||Date.now()>s.deadline+g.offset,number=s.number??s.index+1;
 const opts={click:!revealed,disabled,answer,draft:g.draft,revealed,correct:s.correct,correctOrder:s.correctOrder,target:s.target,guesses:s.guesses,counts:revealed?s.counts:null};
 const outcome=s.earned>0?((q.kind==='number'?'Closest guess!':'Correct!')+' +'+s.earned+' points'):'The correct answer';
 app.innerHTML='<div class="game"><div class="gamehead"><strong>'+esc(q.round)+'</strong><span>Question '+number+' / '+s.total+'</span><span class="badge">'+s.score+' pts</span></div>'+progress(number-1,s.total)+'<section class="panel qpanel"><div class="questiontop">'+roundBadge(q)+'<span id="timer" class="timer"></span></div><h2>'+esc(q.question)+'</h2>'+puzzleHTML(q,opts)+(revealed?'<div class="revealbox"><strong>'+esc(outcome)+'</strong><p>'+esc(s.explanation)+'</p><p class="tiny muted">'+esc(s.reference)+'</p></div>'+scoreHtml(s.leaderboard):'<p class="status" id="answerstatus">'+(answer!==null?'Answer locked. Wait for the reveal.':s.paused?'The quizmaster paused the timer.':disabled?'Time is up. Waiting for the host.':'Solve the challenge before time runs out.')+'</p>')+'<div class="status '+(message?'error':'')+'" id="status">'+esc(message)+'</div>'+(message?'<div class="actions"><button class="btn secondary" id="rejoin">Reconnect</button></div>':'')+'</section></div>';
 setProgress(number-1,s.total);if(get('rejoin'))get('rejoin').onclick=()=>joinRoom(g.room,g.name);
 if(revealed)get('timer').textContent='Complete';else if(s.paused)get('timer').textContent='Paused · '+Math.ceil(s.remaining/1000)+'s';else{
  wirePuzzle(q,{...opts,setDraft:v=>g.draft=v,submit:v=>{if(g.submitted!==null||!g.connected||g.state.paused||Date.now()>s.deadline+g.offset||!validAnswer(q,v))return;g.submitted=v;transport?.send(null,{type:'answer',id:selfId,index:s.index,value:v});renderGuest();}});
  tick(s.deadline+g.offset,()=>{document.querySelectorAll('[data-answer],[data-move],#lockorder,#guessform input,#guessform button').forEach(b=>b.disabled=true);document.querySelectorAll('[data-drag]').forEach(b=>b.onpointerdown=null);if(get('answerstatus'))get('answerstatus').textContent='Time is up. Waiting for the host.';});
 }
}
function stopTick(){clearInterval(tickTimer);tickTimer=null;}
function tick(deadline,done){stopTick();const update=()=>{const left=Math.max(0,Math.ceil((deadline-Date.now())/1000)),el=get('timer');if(el){el.textContent=left+'s';el.classList.toggle('low',left<=5)}if(left<=0){stopTick();done();}};tickTimer=setInterval(update,150);update();}
function startSolo(p){disconnect();mode='solo';solo={pack:p,index:-1,score:0,answer:null,draft:null,phase:'question',deadline:0};soloNext();}
function soloNext(){const s=solo;s.index++;if(s.index>=s.pack.questions.length){s.phase='finished';s.index--;renderSolo();return;}const q=s.pack.questions[s.index];s.phase=q.kind==='story'?'story':'question';s.answer=null;s.draft=null;s.deadline=Date.now()+q.seconds*1000;renderSolo();}
function soloReveal(value){if(solo.phase!=='question')return;const q=solo.pack.questions[solo.index];solo.answer=value;const won=value!==null&&(q.kind==='number'?Math.abs(value-q.target)<=5:correctAnswer(q,value));solo.earned=won?(100+Math.round(50*Math.min(1,Math.max(0,(solo.deadline-Date.now())/(q.seconds*1000)))))*q.multiplier:0;solo.score+=solo.earned;solo.phase='reveal';renderSolo();}
function renderSolo(){if(mode!=='solo')return;stopTick();const s=solo,q=s.pack.questions[s.index],number=questionNumber(s.pack,s.index),total=totalQuestions(s.pack);
 if(s.phase==='finished'){app.innerHTML='<section class="panel final"><span class="bigstar">✳</span><span class="eyebrow">Solo challenge complete</span><h1>Well played!</h1><p class="winner">'+s.score+' points</p><p class="copy center">You completed '+total+' questions.</p><div class="actions"><button id="again" class="btn">Play again</button>'+(s.pack.people.length?'<button id="exploresolo" class="btn secondary">Explore tree</button>':'')+'<button id="leave" class="btn quiet">Home</button></div></section>';get('again').onclick=()=>startSolo(s.pack);get('leave').onclick=()=>home();if(get('exploresolo'))get('exploresolo').onclick=()=>openTree(s.pack,()=>{mode='solo';renderSolo()});return;}
 if(s.phase==='story'){app.innerHTML='<div class="game">'+storyHTML(q,true)+'</div>';get('storynext').onclick=soloNext;return;}
 const revealed=s.phase==='reveal',opts={click:!revealed,answer:s.answer,draft:s.draft,revealed,correct:q.correct,correctOrder:q.correctOrder,target:q.target,solo:true};
 app.innerHTML='<div class="game"><div class="gamehead"><strong>'+esc(q.round)+'</strong><span>Question '+number+' / '+total+'</span><span class="badge">'+s.score+' pts</span></div>'+progress(number-1,total)+'<section class="panel qpanel"><div class="questiontop">'+roundBadge(q)+'<span id="timer" class="timer"></span></div><h2>'+esc(q.question)+'</h2>'+puzzleHTML(q,opts)+(revealed?'<div class="revealbox"><strong>'+(s.earned?'Correct! +'+s.earned+' points':'The correct answer')+'</strong><p>'+esc(q.explanation)+'</p><p class="tiny muted">'+esc(q.reference)+'</p></div><div class="actions"><button class="btn" id="next">Next →</button></div>':'')+'<div class="actions"><button id="leave" class="btn quiet">Home</button></div></section></div>';setProgress(number-1,total);get('leave').onclick=()=>{if(confirm('Leave this solo game?'))home()};if(revealed){get('timer').textContent='Complete';get('next').onclick=soloNext;}else{wirePuzzle(q,{...opts,setDraft:v=>s.draft=v,submit:soloReveal});tick(s.deadline,()=>soloReveal(null));}
}

function openTree(p,back){stopTick();mode='tree';tree={data:p,map:new Map(p.people.map(x=>[x.id,x])),root:p.roots?.[0]||p.people[0]?.id,selected:p.roots?.[0]||p.people[0]?.id};treeReturn=back;renderTree();}
function ancestorHTML(id,depth=0,seen=new Set()){const p=tree.map.get(id);if(!p||seen.has(id)||depth>10)return '';const next=new Set([...seen,id]);let parent=p.parents.filter(x=>tree.map.has(x));return '<li class="ancestor"><button class="tree-node '+(tree.selected===id?'selected':'')+'" data-person="'+esc(id)+'"><strong>'+esc(p.name)+'</strong><small>'+esc([p.year,p.place].filter(Boolean).join(' · '))+'</small></button>'+(parent.length?'<details '+(depth<1?'open':'')+'><summary>Explore '+parent.length+' parent'+(parent.length===1?'':'s')+'</summary><ul class="ancestor-branch">'+parent.map(x=>ancestorHTML(x,depth+1,next)).join('')+'</ul></details>':'')+'</li>';}
function profileHTML(){const p=tree.map.get(tree.selected);if(!p)return '<p class="muted">Select a person.</p>';const children=tree.data.people.filter(x=>x.parents.includes(p.id));return '<span class="eyebrow">Family profile</span><h2>'+esc(p.name)+'</h2><dl>'+(p.year?'<dt>Birth year</dt><dd>'+esc(p.year)+'</dd>':'')+(p.place?'<dt>Birthplace</dt><dd>'+esc(p.place)+'</dd>':'')+(p.occupation?'<dt>Recorded occupation</dt><dd>'+esc(p.occupation)+'</dd>':'')+'<dt>Parents</dt><dd>'+(p.parents.length?p.parents.map(x=>'<button class="btn secondary" data-profile="'+esc(x)+'">'+esc(tree.map.get(x)?.name||'Unknown')+'</button>').join(''):'Not shown in this curated tree')+'</dd><dt>Children shown</dt><dd>'+(children.length?children.map(x=>'<button class="btn secondary" data-profile="'+esc(x.id)+'">'+esc(x.name)+'</button>').join(''):'None shown')+'</dd></dl>'+(p.researchNote?'<p class="notice">'+esc(p.researchNote)+'</p>':'')+'<button class="btn" id="newroot">Explore from this person</button>';}
function renderTree(){app.innerHTML='<div class="gamehead"><div><span class="eyebrow">Family archive</span><h2>Explore the family tree</h2></div><button class="btn quiet" id="backtree">← Back</button></div><p class="copy small">Choose a family member, then expand their ancestors. Select any person to see what is recorded.</p><div class="tabs" id="treeTabs">'+(tree.data.roots||[]).map(x=>'<button class="btn '+(tree.root===x?'':'secondary')+'" data-root="'+esc(x)+'">'+esc(tree.map.get(x)?.name||'Family member')+'</button>').join('')+'</div><div class="tree"><section class="panel"><div class="field"><label for="searchtree">Find anyone in this curated tree</label><input id="searchtree" placeholder="Search by name"></div><div id="searchresults"></div><ul class="tree-root" id="rootbranch">'+ancestorHTML(tree.root)+'</ul></section><aside class="panel profile" id="profile">'+profileHTML()+'</aside></div><p class="notice">'+esc(tree.data.sourceNote||'Private curated family tree.')+'</p>';
 get('backtree').onclick=()=>treeReturn();document.querySelectorAll('[data-root]').forEach(b=>b.onclick=()=>{tree.root=tree.selected=b.dataset.root;renderTree()});get('rootbranch').onclick=e=>{const b=e.target.closest('[data-person]');if(b)selectProfile(b.dataset.person)};get('profile').onclick=e=>{const b=e.target.closest('[data-profile]');if(b)selectProfile(b.dataset.profile);if(e.target.id==='newroot'){tree.root=tree.selected;renderTree()}};get('searchtree').oninput=e=>{const v=e.target.value.trim().toLowerCase();get('searchresults').innerHTML=v?'<div class="roster">'+tree.data.people.filter(p=>p.name.toLowerCase().includes(v)).slice(0,20).map(p=>'<button class="tree-node" data-found="'+esc(p.id)+'">'+esc(p.name)+'</button>').join('')+'</div>':''};get('searchresults').onclick=e=>{const b=e.target.closest('[data-found]');if(b){tree.root=tree.selected=b.dataset.found;renderTree()}};}
function selectProfile(id){if(!tree.map.has(id))return;tree.selected=id;get('profile').innerHTML=profileHTML();document.querySelectorAll('[data-person]').forEach(b=>b.classList.toggle('selected',b.dataset.person===id));}
home();
})();
