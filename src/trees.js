// Tree groups in landscape coordinates. Keep the bases below the moving
// sections and leave the cabin, lamps and water outside the branch masks.
const treeGroups=[
  {x:0,end:106,top:118,root:318,tip:132,flex:1,phase:0},
  {x:405,end:457,top:203,root:274,tip:206,flex:.89,phase:1.9},
  {x:557,end:612,top:182,root:269,tip:186,flex:1.03,phase:2.7},
  {x:103,end:135,top:231,root:289,tip:234,flex:.63,phase:.8}
];
function treeMotion(card){
  const {wind,gust,unavailable}=card.model;
  if(!enabled(card,'trees')||unavailable||card.motion.matches||card.cfg.animate===false)return null;
  const speed=Math.abs(wind),peak=Math.max(speed,gust||0);
  const dir=Math.sign(wind)||1,t=card.t;
  // Ease real sensor changes, including reversals. Demo sliders and a
  // restored timeline should immediately show the selected wind.
  const history=card.treeWind??=[];
  const last=history.at(-1);
  const changed=!last||last.speed!==speed||last.peak!==peak||last.dir!==dir;
  if(last?.t>t||(card.isPreview&&changed))history.length=0;
  if(!history.length||changed){
    history.push({speed,peak,dir,t});
  }
  // Keep the response window plus the lifetime of detached branch snow.
  while(history.length>16||history.length>1&&history[1].t<t-8)history.shift();
  if(!peak&&(history.length===1||t-history.at(-1).t>5))return null;
  return {speed,peak,dir,t,snow:card.surface.snow,history};
}
// Interpolate irregular wind samples with zero velocity at the knots.
function windSample(i){
  const x=Math.sin(127.1*i+39.7)*43758.5453;
  return x-Math.floor(x);
}
function windNoise(t){
  const n=Math.floor(t),u=t-n;
  const a=windSample(n);
  return a+(windSample(n+1)-a)*u*u*(3-2*u);
}
// The wind acts on the crown. A damped spring filters the changing load.
// Sample its impulse response over the recent past instead of integrating
// per frame: the same time gives the same bend at any refresh rate.
function treeBend(group,motion){
  const {t,snow=0,history}=motion;
  const height=group.root-group.tip,phase=group.phase;
  const omega=(height>100?3.5:4.7)/(1+.22*snow);
  const damping=.64+.09*snow,decay=omega*damping;
  const freq=omega*Math.sqrt(1-damping*damping);
  const load=(wind,time)=>{
    if(!wind.peak)return 0;
    const clock=time-wind.dir*group.x/300;
    const gust=windNoise(clock*.38);
    const speed=wind.speed*(.89+.19*gust)+(wind.peak-wind.speed)*gust**3;
    const pressure=speed*speed;
    return wind.dir*.184*pressure/(410+pressure);
  };
  let force=0,total=0;
  for(let i=0;i<32;i++){
    const lag=(i+.5)/8,time=t-lag;
    const weight=Math.exp(-decay*lag)*Math.sin(freq*lag);
    let wind=motion,previous;
    if(history){
      let index=history.length-1;
      while(index>0&&time<history[index].t)index--;
      wind=history[index];previous=history[index-1];
    }
    let pressure=load(wind,time);
    if(previous&&time-wind.t<.8){
      const u=(time-wind.t)/.8,prior=load(previous,time);
      pressure=prior+(pressure-prior)*u*u*(3-2*u);
    }
    force+=weight*pressure;total+=weight;
  }
  const lean=force/total;
  const crown=windNoise(t*1.12+phase)*.006*Math.tanh(lean/.0012)/(1+snow);
  return y=>{
    const f=clamp((group.root-y)/height);
    // Stiff lower trunk, progressively more flexible leader and twigs.
    return height*group.flex*f*f*f*(lean+crown*f*f);
  };
}
// Replace the cropped pine with a separate cutout. Fill the narrow gap
// behind its moving branches from the adjacent unoccupied mountain slope.
function prepareFir(land,w,h,card){
  const img=loadPlate(card,'fir');
  if(!img.naturalWidth)return null;
  const src=land.canvas,offset=src.cropTop||0,sx=src.width/620,sy=(src.height+offset)/365;
  land.save();land.scale(w/620,h/365);
  const patch=card.buffers.slope??=document.createElement('canvas');
  // The original crown extends to x=97 and its trunk reaches the shrubs.
  // Read only clean terrain. The skyline meets the original at x=106.
  patch.width=Math.ceil(106*sx);patch.height=Math.ceil(201*sy);
  const b=patch.getContext('2d');
  b.scale(patch.width/106,patch.height/201);b.translate(0,-125);
  b.save();b.translate(106,0);b.transform(-1,-.28,0,1,0,0);
  b.drawImage(src,106*sx,125*sy-offset,106*sx,155*sy,0,125,106,155);
  b.restore();
  // Blend into an upright stand of trees below the ridge. Do not shear
  // trunks or expose any part of the old tree when the crown bends.
  b.globalCompositeOperation='destination-in';
  const ridge=b.createLinearGradient(0,218,0,244);
  ridge.addColorStop(0,'black');ridge.addColorStop(1,'transparent');
  b.fillStyle=ridge;b.fillRect(0,125,106,201);
  b.globalCompositeOperation='destination-over';
  b.save();b.beginPath();b.rect(0,218,106,108);b.clip();
  b.translate(106,0);b.scale(-1,1);
  b.drawImage(src,106*sx,225*sy-offset,106*sx,64*sy,0,218,106,108);
  b.restore();
  b.globalCompositeOperation='destination-in';
  const base=b.createLinearGradient(0,303,5,320);
  base.addColorStop(0,'black');base.addColorStop(1,'transparent');
  b.fillStyle=base;b.fillRect(0,125,106,201);
  // Taper around the near bank, retaining the original rocks and shrubs.
  b.globalCompositeOperation='destination-out';
  const edge=b.createLinearGradient(85,218,106,218);
  edge.addColorStop(0,'transparent');edge.addColorStop(1,'black');
  b.fillStyle=edge;b.fillRect(0,207,106,119);
  // Continue the shrubs across the short exposed stump at the left edge.
  b.globalCompositeOperation='destination-over';
  b.save();b.translate(25,0);b.scale(-1,1);
  b.drawImage(src,25*sx,290*sy-offset,25*sx,36*sy,0,290,25,36);
  b.restore();
  b.globalCompositeOperation='destination-in';
  const foot=b.createLinearGradient(0,316,0,326);
  foot.addColorStop(0,'black');foot.addColorStop(1,'transparent');
  b.fillStyle=foot;b.fillRect(0,125,106,201);
  land.clearRect(0,110,106,95);
  land.drawImage(patch,0,125,106,201);
  const g=treeGroups[0],canvas=card.buffers.pine0??=document.createElement('canvas');
  canvas.width=Math.ceil(g.end*sx);canvas.height=Math.ceil((g.root-g.top)*sy);
  const a=canvas.getContext('2d');
  a.scale(canvas.width/g.end,canvas.height/(g.root-g.top));
  const size=img.naturalWidth;
  // Register the trunks at x=55 and cross-fade premultiplied colours.
  const snow=card.surface.snow;
  a.globalAlpha=1-snow;
  a.drawImage(img,0,0,size/2,size,0,9,100,191);
  if(snow>0){
    a.globalAlpha=snow;
    a.globalCompositeOperation='lighter';
    a.drawImage(img,size/2,0,size/2,size,9,9,100,191);
  }
  a.globalCompositeOperation='destination-in';
  a.globalAlpha=1;
  const roots=a.createLinearGradient(0,188,0,200);
  roots.addColorStop(0,'black');roots.addColorStop(1,'transparent');
  a.fillStyle=roots;a.fillRect(0,0,106,200);
  // Only the transparent fir texture can enter the wind animation.
  // The slope patch above stays on the static landscape, even in a gale.
  a.globalCompositeOperation='source-atop';
  a.globalAlpha=1-card.light.ambient;
  a.fillStyle='#061631';a.fillRect(0,0,106,210);
  a.globalAlpha=card.light.warm*.22;a.fillStyle='#ed894a';a.fillRect(0,0,106,210);
  land.restore();
  return canvas;
}
function drawTrees(c,w,h,card){
  const img=card.layers.fir,motion=treeMotion(card);
  card.firBend=null;
  if(!img)return;
  c.save();c.scale(w/620,h/365);
  for(const [i,g] of treeGroups.entries()){
    const width=g.end-g.x;
    c.globalAlpha=i===0?1:.86;
    if(!motion){
      c.drawImage(img,g.x,g.top,width,g.root-g.top);
      continue;
    }
    const bend=treeBend(g,motion);
    if(i===1)card.firBend=bend;
    const count=card.cfg.eco?8:16;
    // Join the trunk segments at their ends. Snap the joints to physical
    // pixel rows to prevent fine seams on low-density displays.
    const density=c.getTransform().d;
    let y=Math.round(g.top*density)/density,dx=bend(y);
    for(let n=1;n<=count;n++){
      const end=Math.round((g.top+(g.root-g.top)*n/count)*density)/density;
      const next=bend(end),height=end-y;
      if(height<=0)continue;
      c.save();c.translate(g.x+dx,y);
      c.transform(1,0,(next-dx)/height,1,0,0);
      const sy=(y-g.top)*img.height/(g.root-g.top),sh=height*img.height/(g.root-g.top);
      c.drawImage(img,0,sy,img.width,sh,0,0,width,height);
      c.restore();y=end;dx=next;
    }
  }
  c.restore();
}
