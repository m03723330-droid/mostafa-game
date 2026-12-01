import {buildWorld,collide,blocked,WEAPONS} from './world.js';
const world=buildWorld();
let nid=1;const MAXP=8;let R=null,loopTimer=null;
function room(code){
  if(R)return R;
  R={code,players:new Map(),mode:'coop'};for(let i=0;i<3;i++)addBot(R,i);return R;
}
function spawn(){const p={x:(Math.random()*2-1)*90,z:(Math.floor(Math.random()*5)-2)*40};collide(world,p,2);return p}
function addBot(r,i){
  const id='b'+(nid++),p=spawn();
  r.players.set(id,{id,name:'بوت '+(i+1),bot:true,x:p.x,y:0,z:p.z,ry:0,hp:100,wpn:'smg',cd:0,dead:0,crouch:0,score:0});
}
function send(ws,o){if(ws.readyState===1)ws.send(JSON.stringify(o))}
function bcast(r,o,except){const s=JSON.stringify(o);for(const p of r.players.values())if(p.ws&&p.ws!==except&&p.ws.readyState===1)p.ws.send(s)}
function damage(r,target,attacker,dmg){
  if(target.dead)return;
  target.hp-=dmg;
  bcast(r,{t:'hit',id:target.id,hp:target.hp,by:attacker.id});
  if(target.hp<=0){
    target.dead=3;attacker.score=(attacker.score||0)+1;
    bcast(r,{t:'dead',id:target.id,by:attacker.id,byName:attacker.name,name:target.name,score:attacker.score});
  }
}

export function serverAttach(ws){
  let me=null,r=null;
  const onmsg=m=>{
    let d;try{d=JSON.parse(m)}catch{return}
    if(d.t==='join'){
      const code=String(d.room||'MOSTAFA').toUpperCase().slice(0,12);
      r=room(code);
      const humans=[...r.players.values()].filter(p=>!p.bot).length;
      if(humans>=MAXP){send(ws,{t:'full'});return ws.close()}
      const id='p'+(nid++),sp=spawn();
      me={id,ws,name:String(d.name||'لاعب').slice(0,14),x:sp.x,y:0,z:sp.z,ry:0,hp:100,wpn:'pistol',dead:0,crouch:0,score:0,hero:!!d.hero};
      r.players.set(id,me);
      send(ws,{t:'welcome',id,room:code,x:me.x,z:me.z});
      bcast(r,{t:'join',name:me.name},ws);
    }else if(!me)return;
    else if(d.t==='st'&&!me.dead){me.x=+d.x;me.y=+d.y;me.z=+d.z;me.ry=+d.ry;me.crouch=d.c?1:0;me.wpn=WEAPONS[d.w]?d.w:'pistol'}
    else if(d.t==='shoot'&&!me.dead){
      bcast(r,{t:'shot',id:me.id,w:me.wpn,fx:d.fx,fy:d.fy,fz:d.fz,tx:d.tx,ty:d.ty,tz:d.tz},ws);
      if(d.hit&&r.players.has(d.hit)){
        const t=r.players.get(d.hit),w=WEAPONS[me.wpn];
        if(t!==me&&Math.hypot(t.x-me.x,t.z-me.z)<=w.range+5)damage(r,t,me,w.dmg*(d.head?1.5:1));
      }
    }
  };
  const onclose=()=>{if(!r||!me)return;r.players.delete(me.id);bcast(r,{t:'leave',id:me.id,name:me.name})};
  return {onmsg,onclose};
}
export function startLoop(){
// game loop 20 Hz: bots, respawn, snapshots
loopTimer=setInterval(()=>{
  const dt=.05;
  for(const r of [R]){if(!r)continue;
    const list=[...r.players.values()],humans=list.filter(p=>!p.bot&&!p.dead);
    for(const p of list){
      if(p.dead>0){p.dead-=dt;if(p.dead<=0){p.dead=0;p.hp=100;const s=spawn();p.x=s.x;p.z=s.z;bcast(r,{t:'respawn',id:p.id,x:p.x,z:p.z,hp:100})}continue}
      if(!p.bot)continue;
      let best=null,bd=1e9;
      for(const h of humans){const d=Math.hypot(h.x-p.x,h.z-p.z);if(d<bd){bd=d;best=h}}
      if(!best||bd>70){p.ry+=(Math.random()-.5)*.3;p.x+=Math.sin(p.ry)*1.2*dt;p.z+=Math.cos(p.ry)*1.2*dt;collide(world,p,.6);continue}
      p.ry=Math.atan2(best.x-p.x,best.z-p.z);
      if(bd>14){p.x+=Math.sin(p.ry)*3.2*dt;p.z+=Math.cos(p.ry)*3.2*dt;collide(world,p,.6)}
      p.cd-=dt;
      if(p.cd<=0&&bd<40&&!blocked(world,p.x,p.z,best.x,best.z)){
        p.cd=.45+Math.random()*.4;
        bcast(r,{t:'shot',id:p.id,w:'smg',fx:p.x,fy:1.4,fz:p.z,tx:best.x,ty:1.2,tz:best.z});
        if(Math.random()<Math.max(.12,.45-bd/120))damage(r,best,p,7);
      }
    }
    const snap=list.map(p=>({id:p.id,n:p.name,x:+p.x.toFixed(2),y:+(p.y||0).toFixed(2),z:+p.z.toFixed(2),r:+p.ry.toFixed(2),h:p.hp,w:p.wpn,c:p.crouch,d:p.dead>0?1:0,b:p.bot?1:0,s:p.score||0}));
    bcast(r,{t:'snap',p:snap});
  }
},50);
}

// ---- transport: PeerJS (WebRTC) ----
function loadPeer(){return new Promise((res,rej)=>{if(window.Peer)return res();const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
// returns a WebSocket-like object: {send,onopen,onmessage,onclose,readyState}
export function openNet(room,status){
  const ws={readyState:0,onopen:null,onmessage:null,onclose:null,send(m){}};
  const pid='mostafa-shooter-'+room.toLowerCase();
  loadPeer().then(()=>{
    const peer=new Peer(pid);
    peer.on('open',()=>{ // we are the host
      status('أنت صاحب الغرفة (الهوست) - ابعت الكود لصحابك');
      const sub={readyState:1,send(m){ws.onmessage&&ws.onmessage({data:m})},close(){}};
      const h=serverAttach(sub);
      ws.send=m=>h.onmsg(m);ws.readyState=1;startLoop();
      peer.on('connection',c=>{
        const cw={readyState:1,send(m){if(c.open)c.send(m)},close(){c.close()}};
        const hh=serverAttach(cw);
        c.on('data',d=>hh.onmsg(d));c.on('close',()=>hh.onclose());c.on('error',()=>hh.onclose());
      });
      ws.onopen&&ws.onopen();
    });
    peer.on('error',e=>{
      if(e.type==='unavailable-id'){ // room exists: join as client
        const cp=new Peer();
        cp.on('open',()=>{
          const c=cp.connect(pid,{reliable:true});
          const to=setTimeout(()=>status('تعذر الاتصال بالهوست'),12000);
          c.on('open',()=>{clearTimeout(to);ws.send=m=>c.open&&c.send(m);ws.readyState=1;status('اتصلت بالغرفة');ws.onopen&&ws.onopen()});
          c.on('data',d=>ws.onmessage&&ws.onmessage({data:d}));
          c.on('close',()=>{ws.readyState=3;ws.onclose&&ws.onclose()});
          c.on('error',()=>{ws.readyState=3;ws.onclose&&ws.onclose()});
        });
        cp.on('error',()=>{ws.readyState=3;ws.onclose&&ws.onclose()});
      }else{status('مشكلة اتصال: '+e.type);ws.readyState=3;ws.onclose&&ws.onclose()}
    });
  }).catch(()=>{status('تعذر تحميل خدمة الاتصال');ws.onclose&&ws.onclose()});
  return ws;
}
