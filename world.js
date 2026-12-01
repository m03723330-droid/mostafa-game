// Shared world layout (used by the server for bots and by the browser for drawing + collisions)
function rng(seed){let s=seed;return()=>((s=(s*1664525+1013904223)%4294967296)/4294967296)}
export const SIZE=120; // city is 240 x 240
export function buildWorld(){
  const r=rng(7), boxes=[], cars=[], bags=[], plaza={x:-30,z:-30};
  // blocks of buildings on a street grid (streets stay open along x/z = multiples of 40)
  for(let gx=-2;gx<=1;gx++)for(let gz=-2;gz<=1;gz++){
    const cx=gx*40+20, cz=gz*40+20;
    if(Math.abs(cx-plaza.x)<14&&Math.abs(cz-plaza.z)<14)continue;
    const w=14+r()*8,d=14+r()*8,h=8+r()*16;
    boxes.push({x:cx,z:cz,w,d,h,type:'building',hue:r()});
  }
  boxes.push({x:plaza.x,z:plaza.z,w:16,d:16,h:12,type:'building',hue:.5});
  for(let i=0;i<18;i++){ // burnt cars
    const horiz=r()<.5, line=(Math.floor(r()*5)-2)*40, t=(r()*2-1)*100;
    cars.push({x:horiz?t:line+4,z:horiz?line+4:t,ry:r()*Math.PI,w:2,d:4.4,h:1.5});
  }
  for(let i=0;i<26;i++){ // sandbag barriers
    const horiz=r()<.5, line=(Math.floor(r()*5)-2)*40, t=(r()*2-1)*100;
    bags.push({x:horiz?t:line-3,z:horiz?line-3:t,w:horiz?5:1.4,d:horiz?1.4:5,h:1.1});
  }
  const barriers=[],crates=[],tyres=[];
  for(let i=0;i<14;i++){const horiz=r()<.5,line=(Math.floor(r()*5)-2)*40,t=(r()*2-1)*100;barriers.push({x:horiz?t:line+(r()<.5?-2.5:2.5),z:horiz?line+(r()<.5?-2.5:2.5):t,ry:horiz?0:Math.PI/2,w:horiz?3.2:.9,d:horiz?.9:3.2,h:1.6})}
  for(let i=0;i<10;i++){const horiz=r()<.5,line=(Math.floor(r()*5)-2)*40,t=(r()*2-1)*100;crates.push({x:horiz?t:line+(r()<.5?-3.5:3.5),z:horiz?line+(r()<.5?-3.5:3.5):t,ry:r()*Math.PI,w:1.1,d:1.1,h:1.1})}
  for(let i=0;i<10;i++){const c=cars[i];tyres.push({x:c.x+2,z:c.z+2.5,ry:r()*6})}
  const solid=[...boxes,...barriers,...crates,...cars.map(c=>({x:c.x,z:c.z,w:c.w,d:c.d,h:c.h})),...bags];
  return {boxes,cars,bags,plaza,solid,barriers,crates,tyres};
}
// push a circle (x,z,rad) out of every solid box
export function collide(world,p,rad=.5){
  for(const b of world.solid){
    const hx=b.w/2+rad,hz=b.d/2+rad,dx=p.x-b.x,dz=p.z-b.z;
    if(Math.abs(dx)<hx&&Math.abs(dz)<hz){
      const px=hx-Math.abs(dx),pz=hz-Math.abs(dz);
      if(px<pz)p.x+=Math.sign(dx||1)*px;else p.z+=Math.sign(dz||1)*pz;
    }
  }
  p.x=Math.max(-SIZE+2,Math.min(SIZE-2,p.x));p.z=Math.max(-SIZE+2,Math.min(SIZE-2,p.z));
}
// does a segment hit a solid box (2D test, tall boxes only)? returns true if blocked
export function blocked(world,ax,az,bx,bz,eyeH=1.5){
  for(const b of world.solid){
    if(b.h<eyeH)continue;
    let t0=0,t1=1;const dx=bx-ax,dz=bz-az;
    for(const [o,d,lo,hi] of [[ax,dx,b.x-b.w/2,b.x+b.w/2],[az,dz,b.z-b.d/2,b.z+b.d/2]]){
      if(Math.abs(d)<1e-9){if(o<lo||o>hi){t0=2;break}}
      else{let a=(lo-o)/d,c=(hi-o)/d;if(a>c)[a,c]=[c,a];t0=Math.max(t0,a);t1=Math.min(t1,c);if(t0>t1){t0=2;break}}
    }
    if(t0<=t1&&t0<=1)return true;
  }
  return false;
}
export const WEAPONS={
  pistol :{name:'مسدس',  dmg:22,rate:.35,mag:12,reload:1.2,range:60,pellets:1,spread:.01, color:0xffd27a},
  smg    :{name:'رشاش',  dmg:11,rate:.08,mag:30,reload:1.6,range:45,pellets:1,spread:.04, color:0xffc060},
  rifle  :{name:'بندقية',dmg:26,rate:.13,mag:30,reload:2.0,range:90,pellets:1,spread:.015,color:0xffe0a0},
  shotgun:{name:'شوتجن', dmg:12,rate:.9, mag:6, reload:2.4,range:25,pellets:8,spread:.09, color:0xffa040}
};
export const WLIST=['pistol','smg','rifle','shotgun'];
