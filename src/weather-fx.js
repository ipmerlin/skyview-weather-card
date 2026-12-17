function glassRain(c,w,h,card,heavy){
  const t=card.t,dt=Math.min(.12,Math.max(0,t-(card.lastRain??t)));
  card.lastRain=t;
  const count=heavy?68:36;
  if(!card.drops||card.drops.length!==count){
    card.drops=card.points.slice(0,count).map(([x,y,z])=>({x:x*620,y:y*365,r:.75+z*2.7,age:0}));
  }
  c.save();c.scale(w/620,h/365);
  for(const [i,d] of card.drops.entries()){
    d.age+=dt;
    d.r+=dt*(heavy?.52:.29);
    const fall=Math.min(118,Math.max(0,d.r-2.8)**2*13);
    d.y+=dt*fall;d.x+=dt*fall*.045*Math.sin(i+d.y*.12);
    if(d.y>375||d.r>8){
      d.x=Math.random()*620;d.y=Math.random()*100;d.r=.55;d.age=0;
    }
    for(let j=0;j<i;j++){
      const other=card.drops[j];
      if((d.x-other.x)**2+(d.y-other.y)**2<(d.r+other.r)**2){
        d.r=Math.hypot(d.r,other.r);other.y=-12;other.x=Math.random()*620;other.r=.65;
      }
    }
    const {x,y,r}=d;
    if(fall>2)stroke(c,'#d7efff38',r*.68,x,y-r,x-1,y-r-Math.min(38,fall*.26));
    const g=c.createLinearGradient(x,y-r,x,y+r);
    g.addColorStop(0,'#061b35a6');g.addColorStop(.48,'#40638219');g.addColorStop(1,'#e1f6ffa6');
    oval(c,x,y,r,r*(1+fall*.003),g);
    disc(c,x-r*.28,y-r*.46,r*.23,'#ffffffca');
  }
  c.restore();
}
function lightning(c,w,h,card){
  const t=card.t,age=t%11-6;
  if(age<0||age>.62||card.motion.matches||card.cfg.animate===false)return 0;
  const seed=Math.floor(t/11)%200;
  const x=w*(.42+.38*card.points[seed][0]),y=h*.07;
  const energy=Math.min(1,age*18)*Math.exp(-age*5);
  c.save();c.globalAlpha=energy;
  flare(c,x,y,w*.55,'#c7cfff');
  c.shadowBlur=10;c.shadowColor='#b3cbff';
  let px=x,py=y;
  for(let i=1;i<=27;i++){
    const [a,b,z]=card.points[seed+i];
    const nx=px+(a-.56)*w*.049,ny=py+h*(.013+.011*b);
    stroke(c,'#f8faff',1.8-i*.035,px,py,nx,ny);
    if(i%4===0){
      let bx=px,by=py;
      for(let j=0;j<7;j++){
        const ex=bx+(z>.5?1:-1)*card.points[seed+i+j][0]*w*.027;
        const ey=by+card.points[seed+i+j][1]*h*.04;
        stroke(c,'#dce8ffbf',.85-j*.09,bx,by,ex,ey);bx=ex;by=ey;
      }
    }
    px=nx;py=ny;
  }
  c.restore();return energy;
}
// Grasses along the near bank.
function vegetation(c,w,h,card){
  const {wind}=card.model,t=card.t;
  const bend=clamp(Math.abs(wind)/14)*Math.sign(wind);
  const day=card.light.ambient,snow=card.surface.snow;
  const tint={summer:[52,81,48],autumn:[177,81,21],spring:[99,142,58],winter:[44,69,67]}[card.season];
  c.save();c.scale(w/620,h/365);c.lineCap='round';
  for(let i=0;i<38;i++){
    const [u,v,z]=card.points[i],x=u*127,y=329+u*30+v*7;
    const length=6+z*18,b=length*bend*(.65+.32*Math.sin(3*t+u*5));
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x,y-length*.6,x+b+v*9-4,y-length);
    c.lineWidth=1;c.strokeStyle=rgb(mix([10,24,39],mix(tint,[198,214,228],snow),day));c.stroke();
  }
  c.restore();
}

function isHoliday(date,timeZone){
  const parts=new Intl.DateTimeFormat('en',{timeZone,month:'numeric',day:'numeric'}).formatToParts(date);
  const number=type=>Number(parts.find(p=>p.type===type).value);
  return (number('month')===12&&number('day')>=15)||(number('month')===1&&number('day')<=14);
}
// A small shared optical atlas keeps gradients out of the animation loop.
// One row for the bulb and socket, another for coloured light scatter.
let holidayAtlas;
function glassAtlas(){
  if(holidayAtlas)return holidayAtlas;
  const canvas=document.createElement('canvas');
  canvas.width=480;canvas.height=384;
  const g=canvas.getContext('2d');
  const tones=['#ffaf39','#ff3728','#53edb2','#ffeaaa','#54baff'];
  for(const [i,tint] of tones.entries()){
    g.save();g.translate(48+96*i,48);
    const socket=g.createLinearGradient(-14,0,14,0);
    socket.addColorStop(0,'#080d10');socket.addColorStop(.36,'#627064');socket.addColorStop(1,'#101615');
    g.fillStyle=socket;g.fillRect(-12,-44,24,24);
    const glass=g.createRadialGradient(-4,-2,2,0,5,28);
    glass.addColorStop(0,'#fffef2');glass.addColorStop(.24,'#fff4d8');
    glass.addColorStop(.54,tint);glass.addColorStop(.85,tint+'be');glass.addColorStop(1,'#73453685');
    oval(g,0,3,18,26,glass);
    oval(g,-9,-6,2.7,7,'#ffffffc0');
    g.translate(0,96);
    const scatter=g.createRadialGradient(0,0,0,0,0,47);
    for(const [d,alpha] of [[0,'ff'],[.11,'ec'],[.22,'9a'],[.46,'3b'],[.78,'0b'],[1,'00']])
      scatter.addColorStop(d,tint+alpha);
    disc(g,0,0,47,scatter);
    g.restore();
  }
  glassBall(g,0,[235,24,30]);
  glassBall(g,96,[248,157,33]);
  // Tint only the ornament row. Keep the bulbs, sockets and star unchanged.
  g.save();g.globalCompositeOperation='source-atop';g.fillStyle='rgba(6,10,19,.17)';
  g.fillRect(0,192,192,96);g.restore();
  foldedStar(g);
  return holidayAtlas=canvas;
}
// Reflect the sky, distant ridge, needles and nearby lights in a lacquered
// sphere. Bake once at 96 px so the tree can move without per-frame shading.
function glassBall(g,left,tint){
  const tile=g.createImageData(96,96),data=tile.data;
  for(let j=0;j<96;j++)for(let i=0;i<96;i++){
    const x=(i-47.5)/36,y=(j-47.5)/36,r=x*x+y*y;
    if(r>1)continue;
    const z=Math.sqrt(1-r),u=2*x*z,v=2*y*z;
    const ridge=-.28+.09*Math.sin(6*u)+.04*Math.sin(19*u);
    const sky=clamp((ridge-v)*2.8+.5);
    const snow=clamp((v-.18-.08*Math.cos(8*u))*1.65);
    const edge=(1-z)**3;
    const light=clamp(.65*z-.52*x-.55*y);
    const glint=Math.exp(-((u+.58)**2+(v+.65)**2)*50)*(z>.6?1:0);
    const lamp=Math.exp(-((u-.83)**2+(v-.15)**2)*140)*(z>.6?1:0);
    const shade=.26+.56*light+.18*sky+.29*snow+.21*edge;
    const k=4*(96*j+i);
    for(let n=0;n<3;n++)data[k+n]=tint[n]*shade+
      (40+n*12)*sky+snow*14+edge*80+glint*345+lamp*(270-n*86);
    data[k+3]=255;
  }
  g.putImageData(tile,left,192);
  g.save();g.translate(left+48,240);
  const brass=g.createLinearGradient(-8,0,8,0);
  ['#53310e','#e7aa41','#fff6c1','#82521e','#c89534'].forEach((v,i)=>brass.addColorStop(i/4,v));
  g.fillStyle=brass;g.fillRect(-8,-43,16,9);
  g.lineWidth=2;g.strokeStyle=brass;g.beginPath();g.arc(0,-43,3.8,0,tau);g.stroke();
  g.restore();
}
// The central ridge of each point divides two differently lit brass facets.
function foldedStar(g){
  g.save();g.translate(288,288);
  const vertex=i=>{
    const a=tau*i/10-Math.PI/2,r=i%2?34:88;
    return [r*Math.cos(a),r*Math.sin(a)];
  };
  const faces=['#a3540c','#ffeeb1','#ab5308','#ffce57','#a8530b',
    '#ffdc7f','#762f05','#ffe785','#d37513','#fff1a3'];
  g.fillStyle='#956121';g.fillRect(-4,22,8,66);
  for(let i=0;i<10;i++){
    const p=vertex(i),q=vertex(i+1),tip=i%2?q:p;
    const metal=g.createLinearGradient(0,0,...tip);
    metal.addColorStop(0,'#fff6bb');metal.addColorStop(.29,faces[i]);
    metal.addColorStop(.73,i%2?'#e79220':'#793605');metal.addColorStop(1,'#ffec92');
    g.beginPath();g.moveTo(0,0);g.lineTo(...p);g.lineTo(...q);g.closePath();
    g.fillStyle=metal;g.fill();
    g.strokeStyle=i%2?'#fff5b4':'#dc932f';g.lineWidth=1.6;g.stroke();
  }
  g.restore();
}
// Three staggered circuits. Smooth fades with a short hold at each end.
// Tree, roof and all their reflections share six alternating circuits.
const circuitTimes=new Float64Array(6).fill(NaN),circuitLevels=new Float64Array(6);
function garlandLevel(t,group){
  if(t==null)return 1;
  const circuit=group*2;
  if(circuitTimes[circuit]===t)return circuitLevels[circuit];
  const phase=tau*(t/4.8+group/3);
  const u=clamp(.5+.65*Math.cos(phase));
  circuitTimes[circuit]=t;
  return circuitLevels[circuit]=u*u*(3-2*u);
}
function fairyBulb(c,x,y,index,day,pulse,size){
  const atlas=glassAtlas(),sx=index*96;
  const glass=.09+.14*day;
  c.globalAlpha=glass+(.98-glass)*pulse;
  c.drawImage(atlas,sx,0,96,96,x-1.6*size,y-1.6*size,3.2*size,3.2*size);
  c.globalCompositeOperation='screen';
  c.globalAlpha=pulse*(.98-.65*day);
  c.drawImage(atlas,sx,96,96,96,x-5*size,y-5*size,10*size,10*size);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
}
// Soft spill on the snow, then broken specular highlights on open water.
function treeReflection(c,w,h,card){
  const dark=(1-card.light.day)**2;
  if(dark<.01)return;
  const {snow,ice}=card.surface;
  const t=card.cfg.animate===false||card.motion.matches?null:card.t;
  const atlas=glassAtlas(),wind=clamp(Math.abs(card.model.wind)/12);
  c.save();c.scale(w/620,h/365);c.globalCompositeOperation='screen';
  if(snow>0){
    // Bottom row of the garland. Overlap adjacent colours so no single
    // circuit flashes the entire bank or the snowman's shadow.
    for(let i=0;i<11;i++){
      const x=432+(i-5)*3.64;
      c.globalAlpha=dark*snow*(.034+.093*garlandLevel(t,(i+8)%3));
      c.drawImage(atlas,96*((i+8)%5),96,96,96,x-23,264+Math.sin(i),46,25);
    }
    lampPool(c,432,281,28,8,dark*snow*.09);
  }
  if(ice<1){
    clipLake(c,ice);
    const clock=(t??0)*(.38+wind*1.65);
    for(let i=0;i<56;i++){
      const [u,v,z]=card.points[90+i],j=i%11;
      const wave=Math.sin(clock*(1+z)+i*2.39);
      const x=432+(j-5)*3.6+(u-.5)*(3+wind*14)+wave*(.6+wind*2);
      const y=309+v*54+wave*(.18+.45*wind);
      const span=(6+8*z)*(1+.85*wind);
      c.globalAlpha=dark*(1-v)**.8*(.06+.34*garlandLevel(t,(j+8)%3))*(.77+.23*wave);
      c.drawImage(atlas,96*((j+8)%5),96,96,96,x-span*.5,y-1.6,span,3.2+z*2);
    }
  }
  c.restore();
}
function holidayTree(c,w,h,card){
  const {day}=card.light;
  const t=card.cfg.animate===false||card.motion.matches?null:card.t;
  c.save();
  c.scale(w/620,h/365);
  c.translate(432,207);
  const shift=y=>card.firBend?.(207+y)??0;
  for(let row=0;row<5;row++){
    const half=5+row*3.3,y=10+row*11.5,n=3+row*2;
    const curve=u=>y+3.4*(1-u*u)+u*(row%2?2:-2);
    c.beginPath();
    for(let i=0;i<=16;i++){
      const u=i/8-1;c.lineTo(half*u+shift(curve(u)),curve(u));
    }
    c.lineWidth=.37;c.strokeStyle='#17231eca';c.stroke();
    for(let j=0;j<n;j++){
      const u=2*j/(n-1)-1,v=curve(u),x=half*u+shift(v);
      const pulse=garlandLevel(t,(j+2*row)%3);
      fairyBulb(c,x,v+.82,(row*2+j)%5,day,pulse,1.04);
    }
    for(const side of [-1,1]){
      const u=side*(.57+.10*Math.sin(row*3+side)),yBall=curve(u)+4.8;
      const x=half*u+shift(yBall),size=4.75+.42*Math.cos(row*2+side);
      stroke(c,'#a8854f',.21,x,curve(u),x,yBall-size*.4);
      c.globalAlpha=.78+.22*day;
      c.drawImage(glassAtlas(),(side===1)===(row%2===0)?0:96,192,96,96,x-size/2,yBall-size/2,size,size);
      c.globalAlpha=1;
    }
  }
  c.translate(shift(0),1.2);
  c.globalAlpha=.48-.39*day;
  flare(c,0,-1,12,'#ffc056');
  c.globalAlpha=1;
  c.drawImage(glassAtlas(),192,192,192,192,-7,-8,14,14);
  c.globalCompositeOperation='screen';
  c.globalAlpha=.79-.62*day;
  flare(c,0,-1,4.6,'#ffe398');
  c.restore();
}
