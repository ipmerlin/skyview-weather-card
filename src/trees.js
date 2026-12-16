// Tree groups in landscape coordinates. Keep the bases below the moving
// sections and leave the cabin, lamps and water outside the branch masks.
const treeGroups=[
  {x:0,end:106,top:118,root:305,tip:132,flex:1,phase:0},
  {x:397,end:475,top:193,root:274,tip:206,flex:.89,phase:1.9},
  {x:536,end:620,top:170,root:269,tip:186,flex:1.03,phase:2.7},
  {x:87,end:184,top:220,root:289,tip:234,flex:.63,phase:.8}
];
function treeMotion(card){
  const {wind,gust,unavailable}=card.model;
  if(!enabled(card,'trees')||unavailable||card.motion.matches||card.cfg.animate===false)return null;
  const speed=Math.abs(wind),peak=Math.max(speed,gust||0);
  if(!peak)return null;
  return {speed,peak,dir:Math.sign(wind)||1,t:card.t};
}
// Loaded cantilever: zero displacement and slope at the ground. A travelling
// gust and the slower return of the crown are shared by neighbouring trees.
function treeBend(group,motion){
  const {speed,peak,dir,t}=motion;
  const phase=group.phase,clock=t-dir*group.x/300;
  const pulse=Math.pow(.5+.5*Math.sin(clock*1.18+.48*Math.sin(clock*1.9)),3);
  const local=speed+(peak-speed)*pulse;
  const load=clamp(local/20);
  const sway=Math.sin(t*2.15+phase+.38*Math.sin(clock*1.1))+.36*Math.sin(t*3.47+phase);
  const lean=dir*(.019*load+.136*load*load)*(.79+.41*pulse);
  const wave=(.012*Math.sqrt(load)+.021*load)*sway;
  const height=group.root-group.tip;
  return y=>{
    const f=clamp((group.root-y)/height);
    const branch=.006*Math.sqrt(load)*Math.sin(t*4.3+phase+f*10);
    return height*group.flex*f*f*(3-f)*.5*(lean+wave+branch);
  };
}
function treeLayers(land,card){
  const src=land.canvas,sx=src.width/620,sy=src.height/365;
  const layers=treeGroups.map((g,i)=>{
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
    if(i===0){
      // Off-screen branch ends follow the natural downward slope of the boughs.
      const fringe=card.buffers.fringe??=document.createElement('canvas');
      fringe.width=Math.ceil(48*sx);fringe.height=canvas.height;
      const b=fringe.getContext('2d');
      b.scale(fringe.width/48,fringe.height/h);
      b.save();b.transform(-1,.74,0,1,48,0);
      b.drawImage(canvas,0,0,canvas.width*10/w,canvas.height,0,0,19,h);
      b.restore();
      const cut=b.createLinearGradient(29,0,38,0);
      cut.addColorStop(0,'transparent');cut.addColorStop(1,'black');
      b.globalCompositeOperation='destination-in';b.fillStyle=cut;b.fillRect(0,0,48,h);
      b.globalCompositeOperation='destination-over';
      b.drawImage(canvas,0,canvas.height*65/h,canvas.width*48/w,canvas.height*(h-65)/h,0,65,48,h-65);
    }
    return canvas;
  });
  // The tall foreground pine breaks the skyline. Clear the original crown
  // so its silhouette never shows through the gaps between moving branches.
  land.save();land.setTransform(sx,0,0,sy,0,0);
  land.globalCompositeOperation='destination-out';land.globalAlpha=1;
  const fade=land.createLinearGradient(0,180,0,197);
  fade.addColorStop(0,'black');fade.addColorStop(1,'transparent');
  land.fillStyle=fade;land.fillRect(0,118,83,80);land.restore();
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
      // Extend the outermost branches past the edge of the viewport.
      if(!g.x&&Math.max(dx,next)>0){
        const edge=card.buffers.fringe;
        c.drawImage(edge,0,sy,edge.width,sh,-48,0,48,height);
      }else if(g.end===620&&Math.min(dx,next)<0){
        c.translate(width,0);c.scale(-1,1);
        c.drawImage(img,img.width*.77,sy,img.width*.23,sh,-width*.38,0,width*.38,height);
      }
      c.restore();y=end;dx=next;
    }
  }
  c.restore();
}
