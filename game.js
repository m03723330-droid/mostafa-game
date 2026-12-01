import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import PROPS from './props.js';
const DES=localStorage.getItem('mtheme')==='desert';let FIRST=localStorage.getItem('mview')==='first';

import {openNet} from './net.js';
import {buildWorld,collide,WEAPONS,WLIST,SIZE} from './world.js';
const $=id=>document.getElementById(id);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
const touch=matchMedia('(pointer:coarse)').matches;
// ---------- scene ----------
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=DES?1.0:.85;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const QUAL=localStorage.getItem('mq')||(matchMedia('(pointer:coarse)').matches?'low':'high');
const scene=new THREE.Scene();
scene.background=new THREE.Color(DES?0x8ec5ee:0xe8a070);scene.fog=new THREE.Fog(DES?0xd8dcc8:0xc9b09a,DES?120:90,DES?380:320);
const cam=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.1,400);
scene.add(cam);
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()});
scene.add(new THREE.HemisphereLight(0xcfe0ff,0x8a6a50,.7));
const sun=new THREE.DirectionalLight(DES?0xfff0d8:0xffb070,DES?3.2:3.4);const SOFF=DES?new THREE.Vector3(-35,75,-30):new THREE.Vector3(-60,45,-40);sun.position.copy(SOFF);sun.castShadow=true;
sun.shadow.mapSize.set(QUAL==='high'?2048:1024,QUAL==='high'?2048:1024);const sc=sun.shadow.camera;sc.left=-50;sc.right=50;sc.top=50;sc.bottom=-50;sc.near=1;sc.far=200;sun.shadow.bias=-.0005;sun.shadow.normalBias=.05;
scene.add(sun);scene.add(sun.target);
new HDRLoader().load('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/'+(DES?'kloofendal_48d_partly_cloudy_puresky':'industrial_sunset_02')+'_1k.hdr',t=>{t.mapping=THREE.EquirectangularReflectionMapping;scene.background=t;scene.environment=t;scene.environmentIntensity=.8;scene.fog.color.set(DES?0xd8dcc8:0xc9b09a)});
const TL=new THREE.TextureLoader();
function tex(url,srgb,rep=1){const t=TL.load(url);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=4;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t}
const PH='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/';
const concrete=new THREE.MeshStandardMaterial({map:tex(PH+'concrete_wall_008/concrete_wall_008_diff_1k.jpg',true),normalMap:tex(PH+'concrete_wall_008/concrete_wall_008_nor_gl_1k.jpg',false),roughness:.95,color:0xe6d8c8});
const sand=new THREE.MeshStandardMaterial({map:tex(PH+'sand_01/sand_01_diff_1k.jpg',true,1),normalMap:tex(PH+'sand_01/sand_01_nor_gl_1k.jpg',false),roughness:1,color:0xf0e0c0});
const asphalt0=new THREE.MeshStandardMaterial({map:tex(PH+'aerial_asphalt_01/aerial_asphalt_01_diff_1k.jpg',true,1),normalMap:tex(PH+'aerial_asphalt_01/aerial_asphalt_01_nor_gl_1k.jpg',false),roughness:.9});
const gravel0=new THREE.MeshStandardMaterial({map:tex(PH+'sandy_gravel/sandy_gravel_diff_1k.jpg',true,1),normalMap:tex(PH+'sandy_gravel/sandy_gravel_nor_gl_1k.jpg',false),roughness:1});
function uvScale(geo,w,h,d,tile=5){const uv=geo.attributes.uv,dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let f=0;f<6;f++)for(let i=0;i<4;i++){const k=f*4+i;uv.setXY(k,uv.getX(k)*dims[f][0]/tile,uv.getY(k)*dims[f][1]/tile)}uv.needsUpdate=true}
const asphalt=DES?gravel0.clone():asphalt0;if(DES)asphalt.color.set(0xd8c8a8);const gravel=DES?sand:gravel0;
const gl=new GLTFLoader();
function loadProp(name,cb){const p=PROPS[name],base=p.gltf.slice(0,p.gltf.lastIndexOf('/')+1);const m=new THREE.LoadingManager();
  m.setURLModifier(u=>{const rel=u.startsWith(base)?u.slice(base.length):u;return p.map[rel]||u});
  new GLTFLoader(m).load(p.gltf,g=>{g.scene.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true}});cb(g.scene)},undefined,e=>console.warn('prop fail',name))}
const M=(c,r=.9)=>new THREE.MeshStandardMaterial({color:c,roughness:r,flatShading:true});
const world=buildWorld();const solidMeshes=[];
function box(w,h,d,mat,x,y,z,parent=scene,solid=false,tiled=false){const geo=new THREE.BoxGeometry(w,h,d);if(tiled)uvScale(geo,w,h,d);const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);if(solid)solidMeshes.push(m);return m}
// ground + streets
box(SIZE*2+40,1,SIZE*2+40,gravel,0,-.5,0,scene,false,true);
for(let i=-2;i<=2;i++){box(SIZE*2,.06,10,asphalt,0,.03,i*40,scene,false,true);box(10,.06,SIZE*2,asphalt,i*40,.03,0,scene,false,true)}
// buildings (windows as dark boxes, rubble chunks)
for(const b of world.boxes){
  if(b.type==='building'){
    const col=DES?new THREE.Color().setHSL(.09+b.hue*.02,.42,.72+b.hue*.08):new THREE.Color().setHSL(.08+b.hue*.05,.35,.6+b.hue*.12);
    {const mm=concrete.clone();mm.color=col.clone().multiplyScalar(1.3);box(b.w,b.h,b.d,mm,b.x,b.h/2,b.z,scene,true,true)}
    const wm=M(0x2a3340),n=Math.floor(b.h/4);
    for(let f=0;f<n;f++)for(let k=-1;k<=1;k++){
      box(1.3,1.4,.2,wm,b.x+k*b.w/3.2,3+f*4,b.z+b.d/2+.05);box(1.3,1.4,.2,wm,b.x+k*b.w/3.2,3+f*4,b.z-b.d/2-.05);box(.2,1.4,1.3,wm,b.x+b.w/2+.05,3+f*4,b.z+k*b.d/3.2);box(.2,1.4,1.3,wm,b.x-b.w/2-.05,3+f*4,b.z+k*b.d/3.2);
    }
    if(!DES)box(b.w*.4,2.5,b.d*.4,M(0x3a332d),b.x+b.w/2+1.5,1.2,b.z+b.d/2+1.5,scene,false); // rubble
    if(DES)box(b.w+.6,.5,b.d+.6,M(0xc9a876),b.x,b.h+.25,b.z,scene,false);
  }
}
for(const c of world.cars){const g=new THREE.Group();g.position.set(c.x,0,c.z);g.rotation.y=c.ry;
  box(2,.9,4.4,M(0x2a2523),0,.7,0,g);box(1.8,.7,2.2,M(0x1b1817),0,1.4,-.2,g);scene.add(g);
  // the collision box is axis aligned: approximate using bigger footprint
  c.w=c.d=3.4;}
world.solid.forEach(s=>{if(s.w===2&&s.d===4.4){s.w=s.d=3.4}});
for(const b of world.bags){box(b.w,b.h,b.d,M(0x8a7a55),b.x,b.h/2,b.z,scene,true)}
// realistic props streamed from Poly Haven (CC0)
loadProp('concrete_road_barrier',o=>{o.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(o),sz=bb.getSize(new THREE.Vector3());const k=3.2/Math.max(sz.x,sz.z);
  for(const b of world.barriers){const c=o.clone(true);c.scale.setScalar(k);c.position.set(b.x,0,b.z);c.rotation.y=b.ry;scene.add(c)}});
loadProp('wooden_military_crate',o=>{const bb=new THREE.Box3().setFromObject(o),sz=bb.getSize(new THREE.Vector3());const k=1.1/Math.max(sz.x,sz.z);
  for(const b of world.crates){const c=o.clone(true);c.scale.setScalar(k);c.position.set(b.x,0,b.z);c.rotation.y=b.ry;scene.add(c)}});
loadProp('old_tyre',o=>{const bb=new THREE.Box3().setFromObject(o),sz=bb.getSize(new THREE.Vector3());const k=.9/Math.max(sz.x,sz.z);
  for(const b of world.tyres){const c=o.clone(true);c.scale.setScalar(k);c.position.set(b.x,0,b.z);c.rotation.y=b.ry;scene.add(c)}});
// ---- desert decor: palms + water tower ----
if(DES){
  const trunkM=M(0x8a6a44,.9),frondM=new THREE.MeshStandardMaterial({color:0x4f8a3a,roughness:.8,side:THREE.DoubleSide});
  const tg=new THREE.CylinderGeometry(.22,.38,7,7),fg=new THREE.ConeGeometry(.7,4.2,4);fg.rotateX(Math.PI/2);fg.translate(0,0,2.1);
  const inside=(x,z)=>world.boxes.some(b=>Math.abs(x-b.x)<b.w/2+1.5&&Math.abs(z-b.z)<b.d/2+1.5);
  let seed=11;const rn=()=>((seed=(seed*1664525+1013904223)%4294967296)/4294967296);
  for(let i=-2;i<=2;i++)for(let t=-110;t<=110;t+=19){for(const [x,z] of [[t+rn()*6,i*40+(rn()<.5?-7.5:7.5)],[i*40+(rn()<.5?-7.5:7.5),t+rn()*6]]){
    if(rn()<.45||inside(x,z))continue;
    const p=new THREE.Group();p.position.set(x,0,z);const tr=new THREE.Mesh(tg,trunkM);tr.position.y=3.5;tr.castShadow=true;p.add(tr);
    for(let k=0;k<6;k++){const f=new THREE.Mesh(fg,frondM);f.position.y=7;f.rotation.y=k*Math.PI/3;f.rotation.x=.45;f.castShadow=true;const h=new THREE.Group();h.rotation.y=k*Math.PI/3;f.rotation.y=0;h.add(f);h.position.y=7;f.position.y=0;f.rotation.x=.5;p.add(h)}
    p.rotation.y=rn()*6;p.scale.setScalar(.8+rn()*.5);scene.add(p)}}
  // water tower on the roof of the central building
  const tb=world.boxes.find(b=>b.x===-30&&b.z===-30);if(tb){const y0=tb.h,mt=M(0x9a948a,.7);
    for(const [dx,dz] of [[-3,-3],[3,-3],[-3,3],[3,3]]){const l=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,14,6),mt);l.position.set(tb.x+dx,y0+7,tb.z+dz);l.castShadow=true;scene.add(l)}
    for(const yy of [4,9]){box(7,.25,.25,mt,tb.x,y0+yy,tb.z-3,scene);box(7,.25,.25,mt,tb.x,y0+yy,tb.z+3,scene);box(.25,.25,7,mt,tb.x-3,y0+yy,tb.z,scene);box(.25,.25,7,mt,tb.x+3,y0+yy,tb.z,scene)}
    const tk=new THREE.Mesh(new THREE.CylinderGeometry(4.2,4.2,5.5,18),M(0xd9b78a,.6));tk.position.set(tb.x,y0+16.7,tb.z);tk.castShadow=true;scene.add(tk);
    const rf=new THREE.Mesh(new THREE.ConeGeometry(4.6,2.2,18),M(0x8c5a3a,.7));rf.position.set(tb.x,y0+20.6,tb.z);rf.castShadow=true;scene.add(rf)}
}
// ---- first-person gun (view model) ----
const vm=new THREE.Group();cam.add(vm);vm.visible=false;let vmWpn='',kick=0;
function buildVM(id){vm.clear();const g=new THREE.Group();
  const gray=new THREE.MeshStandardMaterial({color:0x4a4f58,roughness:.45,metalness:.5}),blue=new THREE.MeshStandardMaterial({color:0x2c5fb8,roughness:.5,metalness:.3}),red=new THREE.MeshStandardMaterial({color:0xb84a3a,roughness:.6}),skin=new THREE.MeshStandardMaterial({color:0xb98560,roughness:.7});
  const L={pistol:.34,smg:.55,rifle:.8,shotgun:.75}[id]||.6;
  const add=(w,h,d,x,y,z,m)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);g.add(q);return q};
  add(.09,.11,L,0,0,-L/2,gray);add(.07,.07,L*.45,0,.01,-L-L*.2,gray);add(.095,.03,L*.5,0,.07,-L*.4,blue);
  add(.07,.18,.1,0,-.13,-.1,red);add(.08,.1,.22,0,-.04,.08,blue);
  if(id==='rifle'){add(.06,.09,.22,0,.12,-.4,gray);add(.05,.05,.04,0,.13,-.5,blue)}
  if(id==='smg'||id==='rifle')add(.06,.2,.08,0,-.16,-L*.5,gray);
  add(.1,.1,.1,.02,-.12,-.18,skin);add(.1,.1,.1,.0,-.07,-L*.6,skin);
  g.scale.setScalar(.55);g.rotation.y=.06;g.position.set(.2,-.2,-.45);vm.add(g);vmWpn=id}
// debris fires (just glowing bits)
const fireMat=new THREE.MeshBasicMaterial({color:0xff6a1a});
const fires=[];for(let i=0;i<10;i++){const c=world.cars[i];if(i<4&&!DES){const pl=new THREE.PointLight(0xff7a30,40,18);pl.position.set(c.x,2.5,c.z);scene.add(pl)}const f=new THREE.Mesh(new THREE.ConeGeometry(.5,1.4,5),fireMat);f.position.set(c.x,2.2,c.z);scene.add(f);fires.push(f)}
// ---------- characters ----------
import {clone as skClone} from 'three/addons/utils/SkeletonUtils.js';
let SOLDIER=null;const mixers=[],allChars=new Set();
function upgrade(g){const u=g.userData;if(u.up)return;u.up=1;u.B.visible=false;u.gun.visible=false;
  const m=skClone(SOLDIER.scene);m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false;o.material=o.material.clone();if(u.hero)o.material.color.multiplyScalar(1)}});
  const k=1;g.add(m);
  const mx=new THREE.AnimationMixer(m);const act={};for(const c of SOLDIER.animations)act[c.name]=mx.clipAction(c);
  u.mixer=mx;u.act=act;u.cur=null;mixers.push(mx);u.play=n=>{if(u.cur===n||!act[n])return;const nx=act[n];nx.reset().fadeIn(.2).play();if(u.cur)act[u.cur].fadeOut(.2);u.cur=n};u.play('Idle');
  // rifle in right hand
  let hand=null,head=null;m.traverse(o=>{if(o.name==='mixamorigRightHand')hand=o;if(o.name==='mixamorigHead')head=o});
  g.updateMatrixWorld(true);const sc=o=>1/o.getWorldScale(new THREE.Vector3()).x;
  if(hand){const r=new THREE.Group();const dk=M(0x161616);const p=(w,h,d,x,y,z)=>{const q=box(w,h,d,dk,x,y,z,r);q.castShadow=true};p(.05,.08,.7,0,0,.2);p(.04,.12,.06,0,-.08,.05);p(.03,.03,.3,0,.03,.6);hand.add(r);r.scale.setScalar(sc(hand));r.rotation.set(0,Math.PI/2,0);r.position.set(0,0,0)}
  if(head&&u.hero){const gm=new THREE.MeshStandardMaterial({color:0x222222,roughness:.3,metalness:.6}),bl=M(0x14110f);const h=new THREE.Group();head.add(h);h.scale.setScalar(sc(head));
    for(const x of[-.04,.04]){const r=new THREE.Mesh(new THREE.TorusGeometry(.03,.004,6,14),gm);r.position.set(x,.1,.095);h.add(r)}
    box(.08,.015,.015,bl,0,.06,.1,h);box(.04,.025,.015,bl,0,.025,.095,h);}
  }

function makeChar(name,hero,color){
  const g=new THREE.Group(),B=new THREE.Group();g.add(B);const skin=M(hero?0xb98560:0xc89a76,.7),uni=M(color,.8),dark=M(0x2b2f25),vest=M(0x3a3d2e,.6),black=M(0x14110f);
  const legs=[box(.3,.85,.32,dark,-.17,.43,0,B),box(.3,.85,.32,dark,.17,.43,0,B)];
  box(.32,.18,.4,black,-.17,.09,.04,B);box(.32,.18,.4,black,.17,.09,.04,B); // boots
  const torso=box(.72,.7,.4,uni,0,1.2,0,B);
  box(.78,.55,.46,vest,0,1.25,0,B);                     // tactical vest
  for(let i=-1;i<=1;i++)box(.18,.2,.1,M(0x55583f),i*.22,1.15,.26,B); // pouches
  box(.8,.12,.44,black,0,.88,0,B);                       // belt
  box(.22,.62,.26,uni,-.5,1.22,0,B);
  const arm=box(.22,.6,.26,uni,.48,1.25,.25,B);arm.rotation.x=-1.3;
  box(.2,.2,.2,skin,.48,1.2,.55,B);box(.2,.2,.2,skin,-.5,.88,0,B); // hands
  box(.22,.1,.22,skin,0,1.62,0,B);                      // neck
  const head=box(.36,.42,.36,skin,0,1.85,0,B);
  box(.4,.16,.4,black,0,2.08,0,B);                       // short curly hair top
  box(.42,.12,.1,black,0,2.0,-.15,B);box(.1,.2,.38,black,-.2,1.98,0,B);box(.1,.2,.38,black,.2,1.98,0,B);
  box(.06,.06,.04,M(0x1a1a1a),-.09,1.88,.19,B);box(.06,.06,.04,M(0x1a1a1a),.09,1.88,.19,B); // eyes
  if(hero){
    const gl=new THREE.MeshStandardMaterial({color:0x222222,roughness:.3,metalness:.6});
    for(const x of[-.09,.09]){const r=new THREE.Mesh(new THREE.TorusGeometry(.07,.012,6,14),gl);r.position.set(x,1.88,.195);B.add(r)}
    box(.04,.012,.01,gl,0,1.9,.2,B);                     // glasses bridge
    box(.2,.05,.04,black,0,1.74,.19,B);                  // mustache
    box(.12,.07,.04,black,0,1.66,.19,B);                 // goatee
  }
  const gun=box(.09,.14,.75,M(0x161616),.48,1.3,.6,g);
  const hit=new THREE.Mesh(new THREE.BoxGeometry(.9,2.1,.9),new THREE.MeshBasicMaterial({visible:false}));hit.position.y=1.05;g.add(hit);
  const cv=document.createElement('canvas');cv.width=256;cv.height=64;const cx=cv.getContext('2d');
  cx.font='bold 34px system-ui';cx.textAlign='center';cx.fillStyle='#000a';cx.fillRect(0,8,256,48);cx.fillStyle=hero?'#ffcf5a':'#fff';cx.fillText(name,128,46);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthTest:false}));sp.scale.set(2,.5,1);sp.position.y=2.6;sp.renderOrder=9;g.add(sp);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true});g.userData={legs,hit,gun,torso,B,hero};scene.add(g);if(SOLDIER)upgrade(g);return g;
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
  ws=openNet(room,feed);
  ws.onopen=()=>{connected=true;ws.send(JSON.stringify({t:'join',room,name:myName,hero:myName.toLowerCase()==='mostafa'}))};
  ws.onclose=()=>{connected=false;feed('انقطع الاتصال، حدّث الصفحة')};
  ws.onmessage=e=>{const d=JSON.parse(e.data);
    if(d.t==='welcome'){me.id=d.id;me.x=d.x;me.z=d.z;me.yaw=me.x>0?Math.PI/2:-Math.PI/2;me.pitch=.12;feed('دخلت الغرفة '+d.room)}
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
    else if(d.t==='respawn'&&d.id===me.id){me.x=d.x;me.z=d.z;me.yaw=me.x>0?Math.PI/2:-Math.PI/2;me.hp=100;me.dead=false;WLIST.forEach(w=>me.ammo[w]=WEAPONS[w].mag)}
    else if(d.t==='join')feed(d.name+' دخل');
    else if(d.t==='leave')feed(d.name+' خرج');
  };
}
function feed(t){const f=$('feed'),e=document.createElement('div');e.textContent=t;f.appendChild(e);setTimeout(()=>e.remove(),5000);while(f.children.length>5)f.firstChild.remove()}
// ---------- input ----------
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyR')reload();if(e.code==='Space')wantJump=true;if(e.code==='KeyC'||e.code==='ControlLeft')me.crouch=!me.crouch;
  const n=+e.key;if(n>=1&&n<=4)switchW(n-1)});
addEventListener('keydown',e=>{if(e.code==='KeyV'){FIRST=!FIRST;localStorage.setItem('mview',FIRST?'first':'third');if($('view'))$('view').value=FIRST?'first':'third'}});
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
  me.ammo[id]--;kick=1;me.cd=w.rate;updAmmo();snd('shot');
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
    if(FIRST&&!me.dead){cam.position.set(me.x,eye+.05,me.z);cam.rotation.order='YXZ';cam.rotation.y=me.yaw;cam.rotation.x=-me.pitch}else
    for(let k=1;k>=.15;k-=.1){const dd=d*k;cam.position.set(me.x+s*dd+c*.9*k,eye+.4+me.pitch*dd*.5,me.z+c*dd-s*.9*k);
      if(!world.solid.some(b=>b.h>cam.position.y&&Math.abs(cam.position.x-b.x)<b.w/2+.4&&Math.abs(cam.position.z-b.z)<b.d/2+.4))break}
    if(!(FIRST&&!me.dead)){cam.rotation.order='YXZ';cam.rotation.y=me.yaw;cam.rotation.x=-me.pitch*.5}
    vm.visible=FIRST&&!me.dead;if(vm.visible){const id=WLIST[me.wi];if(id!==vmWpn)buildVM(id);kick*=.82;const sw=Math.hypot(mx,mz)>.1?Math.sin(now/130)*.01:0;vm.position.set(sw,-sw*.8,kick*.07);vm.rotation.x=kick*.08}
    // my own model
    if(!mine){mine=makeChar(myName,true,0x6b7a4a);mine.userData.hit.visible=false}
    mine.visible=!me.dead&&!FIRST;mine.position.set(me.x,me.y,me.z);mine.rotation.y=me.yaw+Math.PI;mine.scale.y=me.crouch?.7:1;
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
  fires.forEach((f,i)=>{if(DES)f.visible=false;f.scale.y=1+Math.sin(now/120+i)*.3;f.rotation.y+=dt*2});
  sun.target.position.set(me.x,0,me.z);sun.position.set(me.x+SOFF.x,SOFF.y,me.z+SOFF.z);
  for(const m of mixers)m.update(dt);updFx(dt);if(composer)composer.render();else renderer.render(scene,cam);
}
let mine=null,composer=null;
if(QUAL==='high'&&!DES){composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,cam));composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),DES?.08:.22,.4,DES?2.5:1.05));composer.addPass(new OutputPass());addEventListener('resize',()=>composer.setSize(innerWidth,innerHeight))}
function animLegs(g,mv,now){const l=g.userData.legs;if(g.userData.mixer){g.userData.play(mv?'Run':'Idle');return}const a=mv?Math.sin(now/110)*.7:0;l[0].rotation.x=a;l[1].rotation.x=-a}
// ---------- menu ----------
import('./assets.js').then(a=>{$('menu').style.backgroundImage='linear-gradient(#0008,#000c),url(data:image/jpeg;base64,'+a.default['cover.jpg']+')';$('menu').style.backgroundSize='cover'}).catch(()=>{});
if($('theme')){$('theme').value=DES?'desert':'city';$('theme').onchange=()=>{localStorage.setItem('mtheme',$('theme').value);location.reload()};$('view').value=FIRST?'first':'third';$('view').onchange=()=>{FIRST=$('view').value==='first';localStorage.setItem('mview',$('view').value)}}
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

new GLTFLoader().load('https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Soldier.glb',s=>{SOLDIER=s;if(mine)upgrade(mine);for(const o of others.values())upgrade(o.g)},undefined,e=>console.warn('soldier fail'));
