import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import {buildWorld,collide,WEAPONS,WLIST,SIZE} from './world.js';
const $=id=>document.getElementById(id);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
const touch=matchMedia('(pointer:coarse)').matches;
// ---------- scene ----------
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();
const sky=new THREE.Color(0xd2763a);scene.background=sky;scene.fog=new THREE.Fog(0xb5653a,40,190);
const cam=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.1,400);
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()});
scene.add(new THREE.HemisphereLight(0xffd8b0,0x6a5444,2.4));
const sun=new THREE.DirectionalLight(0xffa860,2.4);sun.position.set(-80,40,-60);scene.add(sun);
const M=(c,r=.9)=>new THREE.MeshStandardMaterial({color:c,roughness:r,flatShading:true});
const world=buildWorld();const solidMeshes=[];
function box(w,h,d,mat,x,y,z,parent=scene,solid=false){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);if(solid)solidMeshes.push(m);return m}
// ground + streets
box(SIZE*2+40,1,SIZE*2+40,M(0x7a6652),0,-.5,0);
for(let i=-2;i<=2;i++){box(SIZE*2,.05,8,M(0x2c2a2a),0,.03,i*40);box(8,.05,SIZE*2,M(0x2c2a2a),i*40,.03,0)}
// buildings (windows as dark boxes, rubble chunks)
for(const b of world.boxes){
  if(b.type==='building'){
    const col=new THREE.Color().setHSL(.07+b.hue*.05,.25,.45+b.hue*.12);
    box(b.w,b.h,b.d,M(col),b.x,b.h/2,b.z,scene,true);
    const wm=M(0x15110e),n=Math.floor(b.h/4);
    for(let f=0;f<n;f++)for(let k=-1;k<=1;k++){
      box(2,1.6,.2,wm,b.x+k*b.w/3.2,3+f*4,b.z+b.d/2+.05);box(2,1.6,.2,wm,b.x+k*b.w/3.2,3+f*4,b.z-b.d/2-.05);
    }
    box(b.w*.4,2.5,b.d*.4,M(0x3a332d),b.x+b.w/2+1.5,1.2,b.z+b.d/2+1.5,scene,false); // rubble
  }else{ // mosque: body + dome + minaret
    box(b.w,b.h,b.d,M(0xd9c7a0),b.x,b.h/2,b.z,scene,true);
    const dome=new THREE.Mesh(new THREE.SphereGeometry(5.5,16,12,0,Math.PI*2,0,Math.PI/2),M(0x6d9a8a));dome.position.set(b.x,b.h,b.z);scene.add(dome);
    box(2.4,24,2.4,M(0xd9c7a0),b.x+b.w/2+2,12,b.z+b.d/2+2,scene,true);
    const tip=new THREE.Mesh(new THREE.ConeGeometry(1.6,4,8),M(0x6d9a8a));tip.position.set(b.x+b.w/2+2,26,b.z+b.d/2+2);scene.add(tip);
  }
}
for(const c of world.cars){const g=new THREE.Group();g.position.set(c.x,0,c.z);g.rotation.y=c.ry;
  box(2,.9,4.4,M(0x2a2523),0,.7,0,g);box(1.8,.7,2.2,M(0x1b1817),0,1.4,-.2,g);scene.add(g);
  // the collision box is axis aligned: approximate using bigger footprint
  c.w=c.d=3.4;}
world.solid.forEach(s=>{if(s.w===2&&s.d===4.4){s.w=s.d=3.4}});
for(const b of world.bags){box(b.w,b.h,b.d,M(0x8a7a55),b.x,b.h/2,b.z,scene,true)}
// debris fires (just glowing bits)
const fireMat=new THREE.MeshBasicMaterial({color:0xff6a1a});
const fires=[];for(let i=0;i<10;i++){const c=world.cars[i];const f=new THREE.Mesh(new THREE.ConeGeometry(.5,1.4,5),fireMat);f.position.set(c.x,2.2,c.z);scene.add(f);fires.push(f)}
// ---------- characters ----------
function makeChar(name,hero,color){
  const g=new THREE.Group(),skin=M(0xc89a76),uni=M(color),dark=M(0x2a2e22);
  const legs=[box(.28,.8,.3,dark,-.17,.4,0,g),box(.28,.8,.3,dark,.17,.4,0,g)];
  const torso=box(.7,.75,.38,uni,0,1.2,0,g);
  box(.78,.3,.42,M(0x3b3f30),0,.95,0,g);
  box(.22,.65,.25,uni,-.48,1.2,0,g);const arm=box(.22,.6,.25,uni,.48,1.2,.05,g);arm.rotation.x=-1.2;arm.position.set(.48,1.25,.25);
  const head=box(.34,.38,.34,skin,0,1.78,0,g);
  box(.38,.14,.38,hero?M(0x151210):M(0x3b3f30),0,1.97,0,g);
  if(hero){const gl=M(0x111111);box(.12,.08,.04,gl,-.09,1.8,.18,g);box(.12,.08,.04,gl,.09,1.8,.18,g);box(.36,.05,.05,gl,0,1.8,.17,g); box(.3,.12,.06,M(0x1b1512),0,1.64,.15,g)}
  const gun=box(.1,.14,.7,M(0x181818),.48,1.2,.55,g);
  const hit=new THREE.Mesh(new THREE.BoxGeometry(.9,2,.9),new THREE.MeshBasicMaterial({visible:false}));hit.position.y=1;g.add(hit);
  const cv=document.createElement('canvas');cv.width=256;cv.height=64;const cx=cv.getContext('2d');
  cx.font='bold 34px system-ui';cx.textAlign='center';cx.fillStyle='#000a';cx.fillRect(0,8,256,48);cx.fillStyle=hero?'#ffcf5a':'#fff';cx.fillText(name,128,46);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthTest:false}));sp.scale.set(2,.5,1);sp.position.y=2.5;sp.renderOrder=9;g.add(sp);
  g.userData={legs,hit,gun,torso};scene.add(g);return g;
}
// ---------- state ----------
const me={x:0,y:0,z:0,vy:0,yaw:0,pitch:.15,hp:100,wi:0,ammo:{},cd:0,reload:0,crouch:false,dead:false,id:null};
WLIST.forEach(w=>me.ammo[w]=WEAPONS[w].mag);
const others=new Map();let ws=null,myName='Mostafa',connected=false,score={};
const keys={},joy={x:0,y:0},look={dx:0,dy:0};let firing=false,wantJump=false,pad=null;
const hitMeshes=()=>[...others.values()].filter(o=>!o.dead).map(o=>o.g.userData.hit);
// ---------- effects ----------
const fx=[];
function spark(pos,col=0xffd27a,n=6,sp=4,life=.35){
  for(let i=0;i<n;i++){const m=new THREE.Mesh(new THREE.BoxGeometry(.07,.07,.07),new THREE.MeshBasicMaterial({color:col}));
    m.position.copy(pos);scene.add(m);fx.push({m,v:new THREE.Vector3((Math.random()-.5)*sp,Math.random()*sp,(Math.random()-.5)*sp),t:life,g:1})}
}
function tracer(a,b,col){
  const geo=new THREE.BufferGeometry().setFromPoints([a,b]);
  const l=new THREE.Line(geo,new THREE.LineBasicMaterial({color:col,transparent:true,opacity:.9}));scene.add(l);fx.push({m:l,t:.07,line:true});
}
function muzzle(pos,col){const l=new THREE.PointLight(col,4,12);l.position.copy(pos);scene.add(l);fx.push({m:l,t:.05,light:true});spark(pos,0xfff1b0,3,2,.08)}
function blood(pos){spark(pos,0xaa0d0d,10,3.5,.5)}
function updFx(dt){
  for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t-=dt;
    if(f.v){f.v.y-=9*dt;f.m.position.addScaledVector(f.v,dt)}
    if(f.t<=0){scene.remove(f.m);f.m.geometry?.dispose?.();fx.splice(i,1)}}
}
let sfx=null;
function snd(type){
  try{sfx=sfx||new (window.AudioContext||window.webkitAudioContext)();const t=sfx.currentTime,o=sfx.createBufferSource(),len=type==='rel'?.08:.18;
    const b=sfx.createBuffer(1,sfx.sampleRate*len,sfx.sampleRate),d=b.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,type==='rel'?4:3);
    o.buffer=b;const g=sfx.createGain();g.gain.value=type==='rel'?.15:.35;const f=sfx.createBiquadFilter();f.type='lowpass';f.frequency.value=type==='rel'?3000:1400;
    o.connect(f);f.connect(g);g.connect(sfx.destination);o.start(t)}catch{}
}
// ---------- network ----------
function connect(room){
  const proto=location.protocol==='https:'?'wss':'ws';
  ws=new WebSocket(`${proto}://${location.host}`);
  ws.onopen=()=>{connected=true;ws.send(JSON.stringify({t:'join',room,name:myName,hero:myName.toLowerCase()==='mostafa'}))};
  ws.onclose=()=>{connected=false;feed('انقطع الاتصال، حدّث الصفحة')};
  ws.onmessage=e=>{const d=JSON.parse(e.data);
    if(d.t==='welcome'){me.id=d.id;me.x=d.x;me.z=d.z;feed('دخلت الغرفة '+d.room)}
    else if(d.t==='full'){feed('الغرفة ممتلئة')}
    else if(d.t==='snap'){
      const seen=new Set();
      for(const p of d.p){
        if(p.id===me.id){me.hp=p.h;me.dead=!!p.d;score[p.id]={n:p.n,s:p.s};continue}
        seen.add(p.id);score[p.id]={n:p.n,s:p.s};
        let o=others.get(p.id);
        if(!o){o={g:makeChar(p.n,p.n.toLowerCase()==='mostafa',p.b?0x6a3a2a:0x6b7a4a),tx:p.x,tz:p.z,ty:p.y,tr:p.r};o.g.position.set(p.x,p.y,p.z);others.set(p.id,o)}
        Object.assign(o,{tx:p.x,ty:p.y,tz:p.z,tr:p.r,dead:!!p.d,crouch:!!p.c,bot:!!p.b});
      }
      for(const [id,o] of others)if(!seen.has(id)){scene.remove(o.g);others.delete(id);delete score[id]}
    }
    else if(d.t==='shot'){
      const a=new THREE.Vector3(d.fx,d.fy,d.fz),b=new THREE.Vector3(d.tx,d.ty,d.tz);
      tracer(a,b,WEAPONS[d.w]?.color||0xffd27a);muzzle(a,0xffb060);
      if(a.distanceTo(cam.position)<60)snd('shot');
    }
    else if(d.t==='hit'){
      if(d.id===me.id){me.hp=d.hp;$('flash').style.opacity=1;setTimeout(()=>$('flash').style.opacity=0,200);navigator.vibrate?.(60)}
      else{const o=others.get(d.id);if(o)blood(o.g.position.clone().setY(1.4))}
    }
    else if(d.t==='dead'){feed(`${d.byName} ✖ ${d.name}`)}
    else if(d.t==='respawn'&&d.id===me.id){me.x=d.x;me.z=d.z;me.hp=100;me.dead=false;WLIST.forEach(w=>me.ammo[w]=WEAPONS[w].mag)}
    else if(d.t==='join')feed(d.name+' دخل');
    else if(d.t==='leave')feed(d.name+' خرج');
  };
}
function feed(t){const f=$('feed'),e=document.createElement('div');e.textContent=t;f.appendChild(e);setTimeout(()=>e.remove(),5000);while(f.children.length>5)f.firstChild.remove()}
// ---------- input ----------
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyR')reload();if(e.code==='Space')wantJump=true;if(e.code==='KeyC'||e.code==='ControlLeft')me.crouch=!me.crouch;
  const n=+e.key;if(n>=1&&n<=4)switchW(n-1)});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('mousemove',e=>{if(document.pointerLockElement){look.dx+=e.movementX;look.dy+=e.movementY}});
addEventListener('mousedown',e=>{if(!playing)return;if(!document.pointerLockElement&&!touch)renderer.domElement.requestPointerLock?.();if(e.button===0)firing=true});
addEventListener('mouseup',e=>{if(e.button===0)firing=false});
addEventListener('wheel',e=>{if(playing)switchW((me.wi+(e.deltaY>0?1:3))%4)});
// touch: joystick + look
let joyId=null,lookId=null,lx=0,ly=0;
const joyEl=$('joy'),knob=$('knob');
addEventListener('touchstart',e=>{for(const t of e.changedTouches){
  if(!playing||t.target.closest?.('.tb'))continue;
  if(t.clientX<innerWidth*.4&&joyId===null){joyId=t.identifier;const r=joyEl.getBoundingClientRect();joy.cx=r.left+65;joy.cy=r.top+65}
  else if(lookId===null){lookId=t.identifier;lx=t.clientX;ly=t.clientY}}},{passive:false});
addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches){
  if(t.identifier===joyId){let dx=t.clientX-joy.cx,dy=t.clientY-joy.cy;const m=Math.hypot(dx,dy),k=Math.min(m,50)/(m||1);dx*=k;dy*=k;joy.x=dx/50;joy.y=dy/50;knob.style.left=40+dx+'px';knob.style.top=40+dy+'px'}
  else if(t.identifier===lookId){look.dx+=(t.clientX-lx)*1.4;look.dy+=(t.clientY-ly)*1.4;lx=t.clientX;ly=t.clientY}}},{passive:false});
const tend=e=>{for(const t of e.changedTouches){if(t.identifier===joyId){joyId=null;joy.x=joy.y=0;knob.style.left=knob.style.top='40px'}if(t.identifier===lookId)lookId=null}};
addEventListener('touchend',tend);addEventListener('touchcancel',tend);
const hold=(id,on,off)=>{const el=$(id);el.addEventListener('touchstart',e=>{e.preventDefault();on()},{passive:false});el.addEventListener('touchend',e=>{e.preventDefault();off&&off()});el.addEventListener('mousedown',on);el.addEventListener('mouseup',()=>off&&off())};
hold('bFire',()=>firing=true,()=>firing=false);hold('bRel',reload);hold('bCrouch',()=>me.crouch=!me.crouch);hold('bJump',()=>wantJump=true);hold('bWpn',()=>switchW((me.wi+1)%4));
function switchW(i){if(i===me.wi)return;me.wi=i;me.reload=0;updAmmo()}
function reload(){const w=WEAPONS[WLIST[me.wi]];if(me.reload>0||me.ammo[WLIST[me.wi]]===w.mag)return;me.reload=w.reload;snd('rel')}
function updAmmo(){const w=WEAPONS[WLIST[me.wi]];$('ammo').textContent=`${w.name}  ${me.ammo[WLIST[me.wi]]} / ${w.mag}`+(me.reload>0?' ...':'')}
function readPad(dt){
  const gp=[...(navigator.getGamepads?.()||[])].find(g=>g&&g.connected);if(!gp)return;
  const dz=v=>Math.abs(v)<.15?0:v;
  if(dz(gp.axes[0])||dz(gp.axes[1])){joy.x=dz(gp.axes[0]);joy.y=dz(gp.axes[1])}else if(joyId===null&&!touch){joy.x=joy.y=0}
  look.dx+=dz(gp.axes[2]||0)*600*dt;look.dy+=dz(gp.axes[3]||0)*400*dt;
  const b=i=>gp.buttons[i]&&gp.buttons[i].pressed;
  firing=firing||b(7)||b(6)&&false;if(!b(7)&&pad&&pad.f)firing=false;
  if(b(0)&&!(pad&&pad.a))wantJump=true;if(b(2)&&!(pad&&pad.x))reload();if(b(1)&&!(pad&&pad.b))me.crouch=!me.crouch;if(b(5)&&!(pad&&pad.rb))switchW((me.wi+1)%4);if(b(4)&&!(pad&&pad.lb))switchW((me.wi+3)%4);
  pad={f:b(7),a:b(0),x:b(2),b:b(1),rb:b(5),lb:b(4)};
}
// ---------- player + shooting ----------
const ray=new THREE.Raycaster();
function shoot(){
  const id=WLIST[me.wi],w=WEAPONS[id];if(me.reload>0||me.cd>0||me.dead)return;
  if(me.ammo[id]<=0){reload();return}
  me.ammo[id]--;me.cd=w.rate;updAmmo();snd('shot');
  const from=new THREE.Vector3(me.x-Math.sin(me.yaw)*.6,(me.crouch?1:1.5)-.1+me.y,me.z-Math.cos(me.yaw)*.6);
  let hitId=null,head=false,sent=false;
  for(let p=0;p<w.pellets;p++){
    const dir=new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion);
    dir.x+=(Math.random()-.5)*w.spread*2;dir.y+=(Math.random()-.5)*w.spread*2;dir.z+=(Math.random()-.5)*w.spread*2;dir.normalize();
    ray.set(cam.position,dir);ray.far=w.range;
    const hp=ray.intersectObjects(hitMeshes(),false)[0],wh=ray.intersectObjects(solidMeshes,false)[0];
    let end=cam.position.clone().addScaledVector(dir,w.range);
    if(wh&&(!hp||wh.distance<hp.distance)){end=wh.point;spark(wh.point,0xcdb89a,6,3,.4);}
    else if(hp){end=hp.point;const o=[...others.entries()].find(([k,v])=>v.g.userData.hit===hp.object);if(o){hitId=o[0];head=hp.point.y>1.65;blood(hp.point)}}
    tracer(from,end,w.color);
    if(!sent&&connected){ws.send(JSON.stringify({t:'shoot',fx:from.x,fy:from.y,fz:from.z,tx:end.x,ty:end.y,tz:end.z,hit:hitId,head}));sent=true}
    else if(hitId&&connected&&p>0)ws.send(JSON.stringify({t:'shoot',fx:from.x,fy:from.y,fz:from.z,tx:end.x,ty:end.y,tz:end.z,hit:hitId,head}));
    hitId=null;
  }
  muzzle(from,0xffb060);
  me.pitch-=.012*(w.dmg>20?2:1);
  if(me.ammo[id]===0)reload();
}
let t0=performance.now(),netT=0,playing=false;
function frame(now){
  requestAnimationFrame(frame);const dt=Math.min(.05,(now-t0)/1000);t0=now;
  if(playing){
    readPad(dt);
    me.yaw-=look.dx*.0045;me.pitch=Math.max(-.5,Math.min(.9,me.pitch+look.dy*.0035));look.dx=look.dy=0;
    let mx=(keys.KeyD?1:0)-(keys.KeyA?1:0)+joy.x,mz=(keys.KeyS?1:0)-(keys.KeyW?1:0)+joy.y;
    const m=Math.hypot(mx,mz);if(m>1){mx/=m;mz/=m}
    if(!me.dead){
      const sp=(me.crouch?2.6:(keys.ShiftLeft?8:6))*dt,s=Math.sin(me.yaw),c=Math.cos(me.yaw);
      me.x+=(mx*c+mz*s)*sp;me.z+=(-mx*s+mz*c)*sp;
      if(wantJump&&me.y<=0){me.vy=6.5}
      wantJump=false;me.vy-=18*dt;me.y=Math.max(0,me.y+me.vy*dt);if(me.y===0)me.vy=0;
      collide(world,me,.5);
      me.cd-=dt;if(me.reload>0){me.reload-=dt;if(me.reload<=0){me.ammo[WLIST[me.wi]]=WEAPONS[WLIST[me.wi]].mag;me.reload=0}updAmmo()}
      if(firing)shoot();
    }
    // camera: behind-right of the hero
    const eye=(me.crouch?1:1.55)+me.y,d=4.2*(1-me.pitch*.2),s=Math.sin(me.yaw),c=Math.cos(me.yaw);
    for(let k=1;k>=.15;k-=.1){const dd=d*k;cam.position.set(me.x+s*dd+c*.9*k,eye+.4+me.pitch*dd*.5,me.z+c*dd-s*.9*k);
      if(!world.solid.some(b=>b.h>cam.position.y&&Math.abs(cam.position.x-b.x)<b.w/2+.4&&Math.abs(cam.position.z-b.z)<b.d/2+.4))break}
    cam.rotation.order='YXZ';cam.rotation.y=me.yaw;cam.rotation.x=-me.pitch*.5;
    // my own model
    if(!mine){mine=makeChar(myName,true,0x6b7a4a);mine.userData.hit.visible=false}
    mine.visible=!me.dead;mine.position.set(me.x,me.y,me.z);mine.rotation.y=me.yaw+Math.PI;mine.scale.y=me.crouch?.7:1;
    const moving=Math.hypot(mx,mz)>.1;animLegs(mine,moving,now);
    for(const o of others.values()){
      const g=o.g;g.position.x+=(o.tx-g.position.x)*Math.min(1,dt*12);g.position.z+=(o.tz-g.position.z)*Math.min(1,dt*12);g.position.y+=(o.ty-g.position.y)*Math.min(1,dt*12);
      let dr=o.tr-g.rotation.y;dr=Math.atan2(Math.sin(dr),Math.cos(dr));g.rotation.y+=dr*Math.min(1,dt*10);
      g.visible=!o.dead;g.scale.y=o.crouch?.7:1;animLegs(g,Math.hypot(o.tx-g.position.x,o.tz-g.position.z)>.05,now);
    }
    $('hpf').style.width=Math.max(0,me.hp)+'%';$('dead').style.display=me.dead?'flex':'none';
    netT+=dt;if(netT>.05&&connected&&ws.readyState===1){netT=0;ws.send(JSON.stringify({t:'st',x:me.x,y:me.y,z:me.z,ry:me.yaw+Math.PI,c:me.crouch?1:0,w:WLIST[me.wi]}))}
    $('score').innerHTML=Object.values(score).sort((a,b)=>b.s-a.s).map(p=>`${p.n}: ${p.s}`).join('<br>');
  }
  fires.forEach((f,i)=>{f.scale.y=1+Math.sin(now/120+i)*.3;f.rotation.y+=dt*2});
  updFx(dt);renderer.render(scene,cam);
}
let mine=null;
function animLegs(g,mv,now){const l=g.userData.legs;const a=mv?Math.sin(now/110)*.7:0;l[0].rotation.x=a;l[1].rotation.x=-a}
// ---------- menu ----------
fetch('cover.jpg',{method:'HEAD'}).then(r=>{if(r.ok)$('menu').classList.add('cover')}).catch(()=>{});
$('name').value=localStorage.getItem('mname')||'Mostafa';$('room').value=localStorage.getItem('mroom')||'MOSTAFA';
$('play').onclick=()=>{
  myName=($('name').value||'Player').trim().slice(0,14);const room=($('room').value||'MOSTAFA').trim();
  localStorage.setItem('mname',myName);localStorage.setItem('mroom',room);
  $('menu').style.display='none';$('hud').style.display='block';playing=true;
  if(touch){['joy','bFire','bRel','bCrouch','bJump','bWpn'].forEach(i=>$(i).style.display=i==='joy'?'block':'flex');document.documentElement.requestFullscreen?.().catch(()=>{});screen.orientation?.lock?.('landscape').catch(()=>{})}
  else renderer.domElement.requestPointerLock?.();
  sfx=sfx||new (window.AudioContext||window.webkitAudioContext)();sfx.resume?.();
  updAmmo();connect(room);
};
requestAnimationFrame(frame);
