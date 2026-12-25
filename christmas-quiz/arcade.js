/* Original festive mini-games. No external assets or music. */
(function(root){
'use strict';
const W=320,H=300,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const info={
 snow:{name:"Santa's Last Stand",instruction:'Tap falling snowballs before they reach the sleigh. Gold presents are worth extra points.'},
 stack:{name:'Present Panic',instruction:'Tap DROP when the moving present lines up with the tower. Precise stacks score more.'},
 rush:{name:'Reindeer Rush',instruction:'Tap a lane or use the arrows to move. Collect carrots, dodge icy patches.'}
};
function model(kind,seed=1){
 if(!info[kind])throw Error('Unknown arcade game');
 let rng=(Number(seed)||1)>>>0,elapsed=0,score=0,objects=[],spawn=.5,lastDrop=-1,lanes=1,stack=[{x:112,w:96}],swing=112,streak=0;
 const random=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296;};
 function add(n){score=clamp(score+n,0,9999)}
 function step(dt){
  dt=clamp(dt,0,.1);elapsed+=dt;
  if(kind==='stack'){swing=110+94*Math.sin(elapsed*3.2);return;}
  spawn-=dt;
  if(spawn<=0){spawn+=kind==='snow'?.48:.66;objects.push(kind==='snow'?{x:20+random()*280,y:-16,gift:random()<.18}:{lane:Math.floor(random()*3),y:-18,carrot:random()<.68});}
  for(const o of objects){o.y+=dt*(kind==='snow'?85+elapsed*.7:118+elapsed*.65);
   if(kind==='rush'&&!o.hit&&o.y>=H-61){o.hit=true;if(o.lane===lanes){if(o.carrot){streak++;add(10+Math.min(streak,5)*2);}else{streak=0;}}}}
  objects=objects.filter(o=>o.y<H+20);
 }
 function action(x,y){
  if(kind==='snow'){let found=-1,best=36;for(let i=0;i<objects.length;i++){const o=objects[i],d=Math.hypot(x-o.x,y-o.y);if(d<best){found=i;best=d;}}if(found>=0){const o=objects.splice(found,1)[0];add(o.gift?25:10);}}
  if(kind==='stack'&&elapsed-lastDrop>=.34){lastDrop=elapsed;const top=stack.at(-1),overlap=Math.max(0,Math.min(top.x+top.w,swing+96)-Math.max(top.x,swing));if(overlap<18){stack=[{x:112,w:96}];streak=0;return;}const left=Math.max(top.x,swing);stack.push({x:left,w:overlap});if(stack.length>9)stack=stack.slice(-9);streak++;add(Math.round(10+20*overlap/96));if(overlap<35){stack=[{x:112,w:96}];streak=0;}}
  if(kind==='rush')lanes=clamp(Math.floor(x/(W/3)),0,2);
 }
 const move=dir=>{if(kind==='rush')lanes=clamp(lanes+dir,0,2);else if(kind==='stack')action(0,0);};
 function view(){return {kind,elapsed,score,objects:objects.map(o=>({...o})),lanes,stack:stack.map(o=>({...o})),swing,streak};}
 return {step,action,move,view};
}
function draw(ctx,m){
 const {kind,objects,stack,swing,lanes,streak}=m;
 ctx.fillStyle='#102a24';ctx.fillRect(0,0,W,H);
 ctx.fillStyle='#e5f4db';for(let i=0;i<32;i++){const x=(i*83+13)%W,y=(i*47+19)%H;ctx.fillRect(x,y,i%3===0?2:1,2);}
 function gift(x,y,w,h,col='#bf4d48'){ctx.fillStyle=col;ctx.fillRect(x,y,w,h);ctx.fillStyle='#f7d27b';ctx.fillRect(x+w/2-3,y,6,h);ctx.fillRect(x,y+h/2-2,w,4);}
 if(kind==='snow'){
  ctx.fillStyle='#dcebd8';ctx.fillRect(0,H-22,W,22);ctx.fillStyle='#b64a45';ctx.fillRect(110,H-46,100,21);ctx.fillStyle='#e7c06d';ctx.fillRect(102,H-25,114,4);ctx.fillStyle='#c97842';ctx.fillRect(140,H-62,23,15);ctx.fillStyle='#f4dfc6';ctx.fillRect(148,H-75,13,13);ctx.fillStyle='#b64a45';ctx.fillRect(145,H-80,20,5);
  for(const o of objects){if(o.gift)gift(o.x-11,o.y-11,22,22,'#37854d');else{ctx.fillStyle='#b9e1ef';ctx.beginPath();ctx.arc(o.x,o.y,13,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.fillRect(o.x-5,o.y-5,5,5);}}
 }else if(kind==='stack'){
  const palette=['#b84e48','#5d9c67','#547da5','#b58146'];stack.forEach((o,i)=>gift(o.x,H-28-i*22,o.w,21,palette[i%4]));
  ctx.strokeStyle='#f9d47b';ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(swing+48,36);ctx.lineTo(swing+48,H-30-stack.length*22+12);ctx.stroke();ctx.setLineDash([]);gift(swing,15,96,23,'#b84e48');
  ctx.fillStyle='#f5d384';ctx.font='bold 12px monospace';ctx.fillText('TOWER '+stack.length,10,14);
 }else{
  ctx.fillStyle='#284c3e';ctx.fillRect(0,0,W,H);for(let i=1;i<3;i++){ctx.fillStyle='#adc8b1';ctx.fillRect(i*W/3-1,0,2,H);}
  const cx=i=>(i+.5)*W/3;
  for(const o of objects){if(o.hit)continue;let x=cx(o.lane);if(o.carrot){ctx.fillStyle='#f69a49';ctx.beginPath();ctx.moveTo(x-9,o.y-8);ctx.lineTo(x+9,o.y-8);ctx.lineTo(x,o.y+15);ctx.closePath();ctx.fill();ctx.fillStyle='#a2df89';ctx.fillRect(x-3,o.y-14,6,7);}else{ctx.fillStyle='#9ee0e8';ctx.fillRect(x-24,o.y-7,48,14);ctx.fillStyle='#e8f8fb';ctx.fillRect(x-15,o.y-3,18,3);}}
  const x=cx(lanes),y=H-55;ctx.fillStyle='#b9875c';ctx.fillRect(x-17,y-12,34,28);ctx.fillRect(x-10,y-29,20,20);ctx.fillStyle='#e9cfaa';ctx.fillRect(x-8,y-23,16,8);ctx.fillStyle='#af4c45';ctx.fillRect(x-4,y-18,8,5);ctx.fillStyle='#7b583c';for(const d of [-1,1]){ctx.fillRect(x+d*10-2,y-42,4,15);ctx.fillRect(x+d*15-3,y-41,8,3);}ctx.fillStyle='#f5d384';ctx.font='bold 12px monospace';ctx.fillText('STREAK '+streak,10,16);
 }
}
function create(kind,seed,onScore){
 const m=model(kind,seed);let canvas=null,raf=0,last=0,paused=true,scoreEl=null,lastSent=-1,active=false;
 function send(force=false){const score=m.view().score;if(force||score!==lastSent){lastSent=score;onScore?.(score);}}
 function frame(t){if(!active)return;if(!paused){if(last)m.step(Math.min(.1,(t-last)/1000));last=t;draw(canvas.getContext('2d'),m.view());if(scoreEl)scoreEl.textContent=String(m.view().score);send();}else last=0;raf=requestAnimationFrame(frame);}
 function mount(container,pause=false){
  stop();if(!container)return;container.innerHTML='<div class="arcade-score">Arcade score <strong id="arcade-local-score">0</strong></div><canvas width="320" height="300" class="arcade-canvas" aria-label="'+info[kind].name+' play area" tabindex="0"></canvas><p class="small muted">'+info[kind].instruction+'</p>'+(kind==='stack'?'<button class="btn wide" data-arcade-action="drop">DROP PRESENT</button>':kind==='rush'?'<div class="arcade-controls"><button class="btn secondary" data-arcade-action="left">← LEFT</button><button class="btn secondary" data-arcade-action="right">RIGHT →</button></div>':'');
  canvas=container.querySelector('canvas');scoreEl=container.querySelector('#arcade-local-score');scoreEl.textContent=String(m.view().score);
  const onInput=(x,y)=>{if(paused)return;m.action(x,y);draw(canvas.getContext('2d'),m.view());send();};
  canvas.addEventListener('pointerdown',e=>{e.preventDefault();const r=canvas.getBoundingClientRect();onInput((e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height);});
  canvas.addEventListener('keydown',e=>{if(paused)return;if(kind==='rush'&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();m.move(e.key==='ArrowLeft'?-1:1);}if(kind==='stack'&&(e.key===' '||e.key==='Enter')){e.preventDefault();m.move(0);send();}});
  container.querySelectorAll('[data-arcade-action]').forEach(el=>{el.disabled=pause;el.onclick=()=>{if(!paused){m.move(el.dataset.arcadeAction==='left'?-1:el.dataset.arcadeAction==='right'?1:0);send();}};});
  paused=pause;last=0;active=true;draw(canvas.getContext('2d'),m.view());if(!paused)send(true);raf=requestAnimationFrame(frame);
 }
 function stop(){active=false;paused=true;if(raf)cancelAnimationFrame(raf);raf=0;last=0;}
 return {mount,stop,score:()=>m.view().score};
}
const api={info,model,create};root.familyArcade=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
