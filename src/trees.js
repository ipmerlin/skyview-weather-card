// Tree groups in landscape coordinates. Keep the bases below the moving
// sections and leave the cabin, lamps and water outside the branch masks.
const treeGroups=[
  {x:0,end:106,top:118,root:318,tip:132,flex:1,phase:0},
  {x:397,end:475,top:193,root:274,tip:206,flex:.89,phase:1.9},
  {x:536,end:620,top:170,root:269,tip:186,flex:1.03,phase:2.7},
  {x:87,end:184,top:220,root:289,tip:234,flex:.63,phase:.8}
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
  card.firReady=!!img.naturalWidth;
  if(!card.firReady)return;
  const src=land.canvas,sx=src.width/620,sy=src.height/365;
  land.save();land.scale(w/620,h/365);
  const patch=card.buffers.slope??=document.createElement('canvas');
  patch.width=Math.ceil(94*sx);patch.height=Math.ceil(184*sy);
  const b=patch.getContext('2d');
  b.scale(patch.width/94,patch.height/184);
  b.save();b.translate(94,0);b.scale(-1,1);
  b.drawImage(src,99*sx,150*sy,92*sx,139*sy,0,0,94,171);
  b.restore();
  // Blend both the treeline and the ground into the original plate.
  b.globalCompositeOperation='destination-in';
  const base=b.createLinearGradient(0,132,0,171);
  base.addColorStop(0,'black');base.addColorStop(1,'transparent');
  b.fillStyle=base;b.fillRect(0,0,94,184);
  const edge=b.createLinearGradient(68,0,94,0);
  edge.addColorStop(0,'black');edge.addColorStop(1,'transparent');
  b.fillStyle=edge;b.fillRect(0,0,94,184);
  land.clearRect(0,110,68,138);
  land.drawImage(patch,0,150,94,184);
  const g=treeGroups[0],canvas=card.buffers.pine0??=document.createElement('canvas');
  canvas.width=Math.ceil(g.end*sx);canvas.height=Math.ceil((g.root-g.top)*sy);
  const a=canvas.getContext('2d');
  a.scale(canvas.width/g.end,canvas.height/(g.root-g.top));
  const size=img.naturalWidth;
  a.drawImage(img,0,0,size/2,size,0,9,100,191);
  const snow=card.surface.snow;
  if(snow>0){
    a.globalAlpha=snow;
    a.drawImage(img,size/2,0,size/2,size,5,9,100,191);
  }
  a.globalCompositeOperation='destination-in';
  a.globalAlpha=1;
  const roots=a.createLinearGradient(0,188,0,200);
  roots.addColorStop(0,'black');roots.addColorStop(1,'transparent');
  a.fillStyle=roots;a.fillRect(0,0,106,200);
  if(treeMotion(card)){
    a.globalCompositeOperation='source-atop';
    a.globalAlpha=1-card.light.ambient;
    a.fillStyle='#061631';a.fillRect(0,0,106,210);
    a.globalAlpha=card.light.warm*.22;a.fillStyle='#ed894a';a.fillRect(0,0,106,210);
  }else land.drawImage(canvas,0,g.top,g.end,g.root-g.top);
  land.restore();
}
function treeLayers(land,card){
  const src=land.canvas,sx=src.width/620,sy=src.height/365;
  const layers=treeGroups.map((g,i)=>{
    if(i===0&&card.firReady)return card.buffers.pine0;
    const {x,end,top,root}=g,w=end-x,h=root-top;
    const canvas=card.buffers['pine'+i]??=document.createElement('canvas');
    canvas.width=Math.ceil(w*sx);canvas.height=Math.ceil(h*sy);
    const a=canvas.getContext('2d');
    a.scale(canvas.width/w,canvas.height/h);
    a.drawImage(src,x*sx,top*sy,w*sx,h*sy,0,0,w,h);
    // Feather the foliage into the stationary mountains at its edges.
    a.globalCompositeOperation='destination-in';
    const edge=a.createLinearGradient(0,0,w,0);
    if(x>0){edge.addColorStop(0,'transparent');edge.addColorStop(.21,'black')}
    if(end<620){edge.addColorStop(.79,'black');edge.addColorStop(1,'transparent')}
    a.fillStyle=edge;a.fillRect(0,0,w,h);
    const upper=a.createLinearGradient(0,0,0,g.tip-top-1);
    upper.addColorStop(0,'transparent');upper.addColorStop(1,'black');
    a.fillStyle=upper;a.fillRect(0,0,w,h);
    if(i===2){
      // The roof projects into the lower left corner of this stand.
      a.globalCompositeOperation='destination-out';
      a.beginPath();a.moveTo(0,61);a.lineTo(27,74);a.lineTo(35,h);a.lineTo(0,h);a.fillStyle='black';a.fill();
    }
    return canvas;
  });
  return layers;
}
function drawTrees(c,w,h,card){
  const motion=treeMotion(card),layers=card.layers.trees;
  card.firBend=null;
  if(!motion||!layers)return;
  c.save();c.scale(w/620,h/365);
  for(const [i,g] of treeGroups.entries()){
    const bend=treeBend(g,motion),img=layers[i],width=g.end-g.x;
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
      if(g.end===620&&Math.min(dx,next)<0){
        c.translate(width,0);c.scale(-1,1);
        c.drawImage(img,img.width*.77,sy,img.width*.23,sh,-width*.38,0,width*.38,height);
      }
      c.restore();y=end;dx=next;
    }
  }
  c.restore();
}
