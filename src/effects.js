// Coordinates follow the shoreline of the four 620 × 365 landscape plates.
function stroke(c,color,width,...xy){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
  c.stroke();
}
function oval(c,x,y,rx,ry,color,outline=false){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);
  if(outline){c.strokeStyle=color;c.lineWidth=.85;c.stroke()}
  else {c.fillStyle=color;c.fill()}
}
function flare(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'#93cbff00');
  disc(c,x,y,r,g);
}
// Screen textures have black backgrounds. On a transparent TV plane convert
// intensity to coverage once so the static sky remains visible underneath.
function skyTexture(card,img,key){
  if(!card.tvScale)return img;
  if(card.buffers[key])return card.buffers[key];
  const canvas=document.createElement('canvas');
  canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
  const c=canvas.getContext('2d');
  c.drawImage(img,0,0);
  const pixels=c.getImageData(0,0,canvas.width,canvas.height),p=pixels.data;
  for(let i=0;i<p.length;i+=4){
    const value=Math.max(p[i],p[i+1],p[i+2]);
    p[i+3]*=value/255;
    if(value)for(let j=i;j<i+3;j++)p[j]*=255/value;
  }
  c.putImageData(pixels,0,0);
  return card.buffers[key]=canvas;
}
function starlight(c,t,points,preview,card){
  for(let i=0;i<32&&card.cfg?.show_stars!==false;i++){
    const [u,v,z]=points[i],x=u*620,y=v*170;
    const pulse=.5+.5*Math.sin(t*(1+z*2)+i*31);
    c.globalAlpha=(.25+.7*pulse)*(card.light?.contrast??1);
    flare(c,x,y,3+4*z,'#b3dcff77');
    disc(c,x,y,.6+.65*z,i%4?'#ebf6ff':'#ffe6c8');
    if(z>.75&&pulse>.7){
      stroke(c,'#d7eaffaa',.6,x-3,y,x+3,y);
      stroke(c,'#d7eaffaa',.6,x,y-4,x,y+4);
    }
  }
}
function skyTrail(c,t,points,preview,card,comet){
  const key=comet?'comet':'meteor';
  if(card.cfg&&!enabled(card,key))return;
  const period=preview?(comet?15:4):card.cfg?eventInterval(card,key):(comet?163:27);
  const age=t-(comet?(preview?0:15):(preview?1:4));
  const f=wrap(age,period)/(comet?(preview?14.5:24):.95);
  if(age<0||f>1)return;
  const seed=points[Math.floor(age/period)%points.length][0];
  c.save();
  // Let the entire 190 px comet texture clear both edges at full brightness.
  c.globalAlpha=(card.light?.contrast??1)*(comet?1:clamp(Math.min(f,1-f)*4));
  c.translate(comet?668-852*f:350+230*seed-190*f,comet?23+123*f:4+28*seed+123*f);
  c.rotate(comet?-.143:-.57);
  if(comet){
    const texture=loadPlate(card,'comet');
    if(texture.naturalWidth){
      c.globalCompositeOperation='screen';
      c.drawImage(skyTexture(card,texture,'cometCutout'),-34,-48.5,190,95);
      disc(c,0,0,.9,'#eeffff');
    }
    c.restore();return;
  }
  const len=75;
  const tail=c.createLinearGradient(0,0,len,0);
  tail.addColorStop(0,'#fffcf3');tail.addColorStop(.24,'#addefba0');tail.addColorStop(1,'#91cfff00');
  c.fillStyle=tail;c.beginPath();c.moveTo(0,0);
  c.quadraticCurveTo(len*.38,-2,len,-1);
  c.lineTo(len,1);c.closePath();c.fill();
  stroke(c,tail,1,0,0,len,0);
  flare(c,0,0,7,'#cef4ffcb');
  disc(c,0,0,1.45,'white');c.restore();
}
// Register each exposure at the breast so the torso stays steady through the stroke.
// [crop x, y, width, height, breast x, y] in the original 1254 px sheet.
const gooseFrames=[
  [34,8,583,439,352,367],[644,101,601,344,970,367],
  [4,580,640,185,350,687],[651,595,597,261,965,687],
  [89,917,507,337,333,1009],[709,923,509,311,951,1014]
];
// Start and end each stroke at the glide pose.
const flightCycle=[2,3,4,5,4,3,2,1,0,1];
const flock=[
  [0,0,1,1.55,0],[32,-14,.86,1.77,.61],[40,16,.96,1.63,.27],
  [67,-27,.74,1.81,.74],[82,32,.89,1.68,.45]
];
// Two wing silhouettes cannot be cross-faded without a translucent second
// pair. Sample one exposure, keeping the breast at the continuous flight origin.
function flightPose(c,img,k,frames,cycle,pos,width){
  const [sx,sy,sw,sh,bx,by]=frames[cycle[Math.round(pos)%cycle.length]];
  const scale=width/sw;
  c.drawImage(img,sx*k,sy*k,sw*k,sh*k,(sx-bx)*scale,(sy-by)*scale,width,sh*scale);
}
// Swimming swans still interpolate their neck positions while dipping.
function swanPoseImage(c,card,img,k,frames,cycle,pos,width){
  const n=Math.floor(pos),f=pos-n,blend=f*f*(3-2*f);
  const buffer=card.buffers.birdPose??=document.createElement('canvas');
  if(buffer.width!==128){buffer.width=128;buffer.height=192}
  const a=buffer.getContext('2d');
  a.clearRect(0,0,128,192);
  a.globalCompositeOperation='lighter';
  for(let i=0;i<2;i++){
    const weight=i?blend:1-blend;
    if(!weight)continue;
    const [sx,sy,sw,sh,bx,by]=frames[cycle[(n+i)%cycle.length]];
    const s=96/sw;
    a.globalAlpha=weight;
    a.drawImage(img,sx*k,sy*k,sw*k,sh*k,64+(sx-bx)*s,96+(sy-by)*s,96,sh*s);
  }
  const scale=width/96;
  c.drawImage(buffer,-64*scale,-96*scale,128*scale,192*scale);
}
function birds(c,t,preview,card){
  if(card.season==='winter')return winterBirds(c,card);
  const age=wrap(t,preview?21:eventInterval(card,'birds'));
  if(age>20)return;
  const atlas=loadPlate(card,'birds');
  if(!atlas.naturalWidth)return;
  const k=atlas.naturalWidth/1254;
  const drift=Math.min(8,Math.max(-8,card.model.wind))*.42;
  const lead=age*(42+drift)-24;
  for(const [lag,offset,size,rate,phase] of flock){
    const x=lead-lag+3*Math.sin(age*.65+phase*6);
    if(x< -18||x>638)continue;
    const beat=Math.min(4,wrap((age+phase)*rate,6));
    const y=108-.048*x+offset+6*Math.sin(x*.012)+2*Math.sin(age*1.1+phase*6)
      +.22*(1-Math.cos(tau*beat));
    c.save();c.translate(x,y);
    c.rotate(.055+.07*Math.cos(x*.012)+.03*Math.sin(age+phase*6));
    flightPose(c,atlas,k,gooseFrames,flightCycle,(beat%1)*flightCycle.length,size*(22+2*Math.sin(x*.006)));
    c.restore();
  }
}
// Shared shoreline mask for reflections, ripples and whitecaps.
function clipLake(c,ice){
  // Inside the rocks, including the low outcrop in the left foreground.
  c.beginPath();c.moveTo(149,312);
  for(const [x,y] of [[180,306],[278,302],[371,302],[383,305],[409,308],[620,311],
    [620,366],[174,366],[186,352],[198,356],[233,353],[251,346],[251,341],[231,334],[211,331],[200,330],[187,333],[177,326],[146,319]])c.lineTo(x,y);
  c.closePath();c.clip();
  if(ice>0){c.beginPath();openChannel(c,ice);c.clip()}
}
// A periodic patch of short, directional waves. Interference breaks up
// long crests. Build it once and sample at several scales and velocities.
let waveTile;
function waveSpectrum(){
  if(waveTile)return waveTile;
  const tile=waveTile=new Float32Array(256*256);
  for(let n=0;n<28;n++){
    const kx=1+(n*n*17+3*n)%11,ky=(n%4?-1:1)*(8+(n*13+n*n*5)%21);
    const step=tau*kx/256,phase=n*n*2.39;
    const row=new Float32Array(256);
    for(let i=0;i<256;i++)row[i]=Math.sin(i*step+phase)*.24;
    // Shift one period in texture space by the wave's vertical phase.
    const cos=new Float32Array(256);
    for(let i=0;i<256;i++)cos[i]=Math.cos(i*step+phase)*.24;
    for(let j=0;j<256;j++){
      const a=Math.cos(j*tau*ky/256),b=Math.sin(j*tau*ky/256);
      for(let i=0;i<256;i++)tile[j*256+i]+=a*row[i]+b*cos[i];
    }
  }
  return tile;
}
function waveAt(tile,x,y){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const left=i&255,right=(i+1)&255,top=(j&255)<<8,bottom=((j+1)&255)<<8;
  return (tile[top+left]*(1-u)+tile[top+right]*u)*(1-v)
    +(tile[bottom+left]*(1-u)+tile[bottom+right]*u)*v;
}
// Read only the lake, once per landscape change. Use its alpha as a
// shoreline mask so displaced reflections cannot sample the rocks or ice.
function lakeBuffer(card,land,width){
  const height=Math.round(width*65/480);
  const canvas=card.buffers.water??=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.save();ctx.scale(width/480,height/65);ctx.translate(-140,-300);
  clipLake(ctx,card.surface.ice);
  const offset=land.cropTop||0,top=365*offset/(land.height+offset);
  ctx.drawImage(land,0,top,620,365-top);ctx.restore();
  const base=ctx.getImageData(0,0,width,height).data;
  // Soften the transition to sheltered water close to the shore. Only
  // fade inside the mask, never extend the water onto land.
  const frame=ctx.createImageData(width,height),edge=new Uint8Array(width*height);
  const reach=Math.ceil(width/50);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const p=j*width+i;
    if(!base[4*p+3])continue;
    let d=1;
    while(d<reach&&i>=d&&j>=Math.ceil(d/2)&&base[4*(p-d)+3]&&
      (i+d>=width||base[4*(p+d)+3])&&base[4*(p-Math.ceil(d/2)*width)+3])d++;
    edge[p]=base[4*p+3]*d/reach;
  }
  return {canvas,ctx,base,frame,width,height,edge};
}
// Fine wind ripples need much more vertical detail than the displacement
// grid. Project the wave spectrum into a small seamless strip just once.
// Two moving samples break up the ridges without a full-resolution readback.
function rippleStrip(card){
  if(card.buffers.ridges)return card.buffers.ridges;
  const strip=card.buffers.ridges=document.createElement('canvas');
  const width=strip.width=512,height=strip.height=144;
  const ctx=strip.getContext('2d'),image=ctx.createImageData(width,height);
  const tile=waveSpectrum(),data=image.data;
  for(let j=0;j<height;j++){
    const depth=j/height,y=380*Math.log(.5+depth);
    for(let i=0;i<width;i++){
      const bend=waveAt(tile,i*.5,y*.16);
      const slope=waveAt(tile,i,y+1.55*bend)+.41*waveAt(tile,i*2,y*1.44+19);
      const p=4*(j*width+i),lit=slope>0;
      data[p]=lit?168:5;data[p+1]=lit?206:19;data[p+2]=lit?230:34;
      data[p+3]=Math.min(1,depth*13)*(lit?48:72)*Math.max(0,Math.abs(slope)-.38)**2;
    }
  }
  ctx.putImageData(image,0,0);
  return strip;
}
function fineRipples(c,card,water){
  const strip=rippleStrip(card),power=water.power;
  const travel=card.waveTravel+(card.t-water.time)*water.velocity;
  for(let i=0;i<2;i++){
    const span=(i?186:240)*(1+.29*power);
    const shift=wrap(travel*(i?.46:.81),span);
    const lift=(i?1.4:2.1)*Math.sin(card.t*(i?.74:.53));
    c.globalAlpha=card.light.ambient*Math.sqrt(power)*(i?.51:.76);
    for(let x=140+shift-span;x<620;x+=span){
      c.drawImage(strip,x,297+lift,span+.15,71);
    }
  }
}
function ripples(c,w,h,card,land){
  const {wind,gust,unavailable}=card.model;
  if(unavailable||(!wind&&!gust)||card.surface.ice>=1||!card.pic.naturalWidth)return 0;
  const width=card.waveWidth??(card.cfg.eco?416:Math.min(896,Math.max(384,Math.round(c.getTransform().a*w*480/620))));
  if(card.layers.water?.width!==width)card.layers.water=lakeBuffer(card,land,width);
  const water=card.layers.water;
  // Reuse only the lake texture between simulation steps. The camera, birds
  // and foreground still advance at the display cadence.
  if(!card.waveHz||water.next==null||card.t>=water.next-.001||card.t<water.time||
     water.wind!==wind||water.gust!==gust){
    water.opacity=updateWaves(card,water,w);
    water.time=card.t;water.wind=wind;water.gust=gust;
    if(card.waveHz)water.next=card.t+1/card.waveHz;
  }
  c.save();c.scale(w/620,h/365);clipLake(c,card.surface.ice);
  // Keep the original high-frequency shoreline and cabin reflections visible.
  c.globalAlpha=.32+.24*water.power;
  c.drawImage(water.canvas,140,300,480,65);
  fineRipples(c,card,water);
  c.restore();
  return water.opacity*.74;
}
function updateWaves(card,water,w){
  const {wind,gust}=card.model;
  const {width,ctx,base,frame,height,edge}=water;
  const tile=waveSpectrum(),out=frame.data,t=card.t;
  const speed=Math.min(24,Math.abs(wind)),dir=Math.sign(wind)||1;
  const pulse=(.5+.5*Math.sin(t*1.18+.48*Math.sin(t*1.9)))**3;
  const local=speed+Math.max(0,Math.min(24,gust||0)-speed)*pulse;
  const power=1-Math.exp(-local/6),breaking=clamp((local-8)/10);
  // Integrate travel so weather updates do not jump to a different phase.
  const dt=Math.max(0,Math.min(.15,t-(card.waveTime??t)));
  card.waveTime=t;
  water.power=power;
  water.velocity=dir*(3+1.6*speed);
  const travel=card.waveTravel=(card.waveTravel??0)+dt*water.velocity;
  const {ambient,direct,moonlight,sun,moon,warm}=card.light;
  const solar=direct>.48*moonlight,shine=solar?direct:.48*moonlight;
  const center=(solar?sun:moon).x/w*620-140;
  const red=solar?255:154,green=solar?246-73*warm:203,blue=solar?208-129*warm:255;
  const dx=480/width;
  const opacity=Math.min(1,power*2.7);
  for(let j=0;j<height;j++){
    const depth=j/height,scale=.35+.95*depth;
    const y=70*Math.log(scale),strength=power*(.35+.65*depth);
    const spread=(9+32*depth)*(1+power);
    const weight=.52+.48*power;
    for(let i=0;i<width;i++){
      const p=4*(j*width+i);
      if(!base[p+3])continue;
      const x=i*dx;
      const bend=waveAt(tile,x*.21-travel*.28,y*.81+t*.7);
      const swell=waveAt(tile,x*.82-travel,y*2.3+t*2+bend*1.7);
      const chop=waveAt(tile,x*1.83-travel*1.46,3.98*y-t*3.1+37+swell*1.65);
      const fine=waveAt(tile,x*3.9-travel*2.15,7.3*y+t*4.3+2*chop);
      const slope=(swell*weight+.63*chop+.33*fine);
      // Interpolate between texels so subpixel motion is continuous even
      // along narrow reflections such as the cabin windows.
      const sx=i+(swell-chop)*strength*3/dx,sy=j+slope*strength*1.65/dx;
      const ix=Math.floor(sx),iy=Math.floor(sy),u=sx-ix,v=sy-iy;
      let q=(iy*width+ix)*4,r=q+4*width;
      if(ix<0||ix>=width-1||iy<0||iy>=height-1||
        Math.min(base[q+3],base[q+7],base[r+3],base[r+7])<252){
        q=r=p;
      }
      const face=1+strength*.19*slope;
      const crest=Math.max(0,slope-1.52);
      const foam=ambient*breaking*Math.min(125,crest*crest*82);
      const sky=ambient*strength*Math.max(0,slope)*22+foam;
      const off=(x-center)/spread;
      const highlight=shine*Math.max(0,1-off*off)*Math.min(.94,.057+Math.max(0,slope-.56-off*off)**3*.29);
      const a=(1-u)*(1-v)*face,b=u*(1-v)*face,f=(1-u)*v*face,g=u*v*face;
      const next=q===p&&r===p?0:4;
      out[p]=base[q]*a+base[q+next]*b+base[r]*f+base[r+next]*g+sky*.77+highlight*red;
      out[p+1]=base[q+1]*a+base[q+next+1]*b+base[r+1]*f+base[r+next+1]*g+sky*.9+highlight*green;
      out[p+2]=base[q+2]*a+base[q+next+2]*b+base[r+2]*f+base[r+next+2]*g+sky+highlight*blue;
      out[p+3]=edge[j*width+i]*opacity;
    }
  }
  ctx.putImageData(frame,0,0);
  return opacity;
}
function splash(c,t,preview,summer,card){
  const period=preview?7:eventInterval(card,'fish'),age=wrap(t-2,period);
  if(age>2.3)return;
  const start=t-age;
  let x=310+Math.sin(Math.floor((t-2)/period)*17)*46;
  if(summer){
    // Keep the entire jump and its rings clear of the moving hull.
    const path=[0,.6,1.2,1.8,2.3].map(dt=>boatPose(start+dt,preview,card));
    if(path.some(b=>Math.abs(b.x-x-14)<42+29*b.scale))x=path[2].x<314?392:196;
  }
  const img=loadPlate(card,'trout');
  if(!img.naturalWidth)return;
  if(age<.64){
    const u=age/.64,k=img.naturalWidth/480;
    c.save();c.beginPath();c.rect(0,0,620,315.5);c.clip();
    c.translate(x+28*u,320-80*u*(1-u));c.rotate(Math.atan2(160*u-80,28));
    c.globalAlpha=card.light.ambient;
    const pose=Math.sin(u*tau*1.6);
    // Keep the eye on the trajectory while the tail flexes.
    const [sx,sy,sw,sh,dy]=pose>.48?[48,0,383,135,-2.6]:
      pose<-.48?[25,220,418,100,-3]:[30,119,410,98,-2.3];
    c.translate(-9,dy);c.scale(17/sw,17/sw);
    // Separate the raised dorsal fin and the curved tail in adjacent poses.
    c.beginPath();c.moveTo(0,pose>.48?0:20);c.lineTo(112,pose>.48?0:20);
    c.lineTo(130,0);c.lineTo(sw,0);c.lineTo(sw,pose>.48?111:sh);
    c.lineTo(112,pose>.48?111:sh);c.lineTo(75,sh);c.lineTo(0,sh);c.clip();
    c.drawImage(img,sx*k,sy*k,sw*k,sh*k,0,0,sw,sh);
    c.restore();
  }
  for(const offset of [.04,.59]){
    const a=age-offset;if(a<0||a>1.7)continue;
    const cx=x+(offset>.1?26:2),light=card.light.ambient;
    c.save();clipLake(c,0);
    for(let i=0;i<3;i++){
      const f=(a-i*.135)/1.4;
      if(f>0&&f<1)waveRing(c,cx,315,1+24*Math.sqrt(f),light*(1-f)**2/(1+i*.5),.18);
    }
    c.restore();
    if(a<.58){
      c.save();c.globalAlpha=light*.8*(1-a/.58);
      for(let j=0;j<20;j++){
        const [u,v,z]=card.points[j],y=104*a*a-(19+39*v)*a;
        if(y<0)disc(c,cx+(u-.5)*53*a,315+y,.23+.48*z,'#c7e4f2');
      }
      c.restore();
    }
  }
}
function waveRing(c,x,y,r,alpha,aspect){
  // The sky-facing slope catches light, the opposite slope reflects deep water.
  c.save();c.globalAlpha*=alpha;
  for(let i=0;i<2;i++){
    c.beginPath();c.ellipse(x,y+i*.51,r,r*aspect,0,0,tau);
    c.lineWidth=i?.48:.75;c.strokeStyle=i?'#bbdef1':'#082038';c.stroke();
  }
  c.beginPath();c.ellipse(x,y,r,r*aspect,0,.24,1.26);c.strokeStyle='#fff9de';c.stroke();
  c.restore();
}
// A closed course narrows towards the valley. The tangent sets the heading
// in the water plane, before vertical foreshortening.
function boatPose(t,preview,card){
  // Separate scenes share the same distant turn. Short gaps between
  // swims only allow a distant excursion, never a sped-up crossing.
  const trip=card&&swimWindow(card,t);
  let period=preview?120:210,elapsed=preview?t-9:t,reach=1;
  if(trip){
    const gap=trip.period-trip.duration;
    const laps=Math.max(1,Math.round(gap/period));
    period=gap/laps;
    elapsed=trip.age-trip.duration-period/2;
    reach=Math.min(1,period/(preview?120:180));
  }
  const phase=tau*elapsed/period;
  const a=phase+.035*Math.sin(2*phase);
  const s=Math.sin(a),z=Math.cos(a),depth=(1+z)/2;
  const edge=trip?clamp(Math.min(trip.period-trip.age,trip.age-trip.duration)/5):1;
  const scale=(.21+.94*depth)*reach*edge*edge*(3-2*edge);
  const radius=(34+42*depth)*reach;
  const dx=radius*z-reach*(21*s*s+5*s),dy=-60*s*reach;
  const length=Math.hypot(dx,dy);
  return {x:306+10*depth*reach+radius*s,y:301+17*depth*reach,scale,
    forward:dx/length,toward:dy/length};
}
const strokeTime=3.6;
function bladeTip(b,side,phase){
  const swing=-Math.sin(phase),sweep=13*swing;
  return [(-4+sweep)*b.forward-side*19*b.toward,
    .6+2.6*Math.cos(phase)+2.4*side*b.forward+.18*sweep*b.toward,
    4*(swing*b.forward-side*b.toward)];
}
function boatWater(c,t,preview,card,boat){
  c.save();clipLake(c,0);
  // Follow the stern through the turn. Project the opening wake across
  // the hull's heading, compressing its depth in the camera plane.
  const trail=[];
  for(let i=0;i<=12;i++){
    const u=i/12,b=i?boatPose(t-u*9,preview,card):boat;
    if(b.scale<.02)break;
    trail.push(b);
  }
  for(const side of [-1,1]){
    for(let ridge=0;ridge<2;ridge++){
      c.save();c.globalAlpha*=(ridge?.45:.85)*Math.min(1,boat.scale*1.6);
      c.beginPath();
      for(let i=0;i<trail.length;i++){
        const b=trail[i],u=i/12;
        const beam=side*(5+14*u+ridge*3+.6*Math.sin(12*u-t*2));
        const aft=23+ridge*4+u*7;
        const x=b.x-(aft*b.forward+beam*b.toward)*b.scale;
        const y=b.y+1+b.scale*(beam*b.forward*.28-aft*b.toward*.24);
        if(!i)c.moveTo(x,y);else c.lineTo(x,y);
      }
      const last=trail.at(-1);
      const gradient=c.createLinearGradient(boat.x-22*boat.forward*boat.scale,boat.y-5*boat.toward*boat.scale,
        last.x-30*last.forward*last.scale,last.y-7*last.toward*last.scale);
      gradient.addColorStop(0,'#e1f6ff');gradient.addColorStop(.52,'#bddcecbb');gradient.addColorStop(1,'#a1cbdf00');
      c.lineWidth=1.05*boat.scale;c.strokeStyle=gradient;c.stroke();
      c.translate(0,.68*boat.scale);c.strokeStyle='#071e3855';c.stroke();c.restore();
    }
  }
  // Sample the blade at entry and exit, leaving rings at the actual contact
  // point while the boat moves on. Droplets follow short ballistic arcs.
  for(const offset of [-.64,.64]){
    const age=wrap(t-offset,strokeTime),b=boatPose(t-age,preview,card);
    if(b.scale<.02)continue;
    for(const side of [-1,1]){
      const [x,y,tip]=bladeTip(b,side,offset*tau/strokeTime);
      c.save();c.translate(b.x,b.y);c.scale(b.scale,b.scale);
      c.translate(x+tip,y+1+.23*Math.sin((t-age)*1.65));
      waveRing(c,0,0,1.3+6*Math.sqrt(age),.86*(1-age/strokeTime)**2,.18);
      if(age<.6){
        for(let i=0;i<8;i++){
          const f=age/(.29+.04*i);
          if(f>=1)continue;
          const dx=Math.cos(i*2.4)*5-2*b.forward-side*b.toward;
          const dy=(2+i%4)*4*f*(1-f);
          disc(c,dx*f,-dy+.45*Math.sin(i),.45+.19*(i%3),'rgba(222,246,255,'+(.87*(1-f))+')');
        }
      }
      c.restore();
    }
  }
  c.restore();
}
function rowboat(c,t,preview,atlas,aspect,card){
  if(!atlas.naturalWidth)return;
  const {x,y,scale,forward,toward}=boatPose(t,preview,card);
  if(scale<.003)return;
  if(card&&scale>.02)boatWater(c,t,preview,card,{x,y,scale,forward,toward});
  c.save();c.translate(x,y+scale*.23*Math.sin(t*1.65));c.scale(scale,scale);
  // Select photographed headings by the tangent of the course. Keep the
  // broadside, three-quarter and end views anchored to one waterline.
  const angle=Math.atan2(Math.abs(toward),Math.abs(forward));
  const views=toward>0?[[48,0,1164,353],[15,378,573,404],[72,801,474,437]]:
    [[48,0,1164,353],[648,395,592,377],[698,801,478,430]];
  const height=16.2+3.4*toward*toward;
  const phase=t*tau/strokeTime,k=atlas.naturalWidth/1254;
  const direction=forward<0?-1:1;
  const oar=side=>{
    const [blade,y,tip]=bladeTip({forward,toward},side,phase);
    const grip=-3.6*forward-side*1.1*toward;
    stroke(c,'#573620',1.25,grip,-7.7,blade,y);
    stroke(c,'#c89b63',.55,grip,-8,blade,y-.35);
    stroke(c,'#90603c',2.2,blade,y,blade+tip,y+1);
  };
  for(const reflected of [true,false]){
    c.save();
    if(reflected){c.scale(1,-.56);c.globalAlpha*=.29}
    oar(-direction);
    const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
    const turn=smooth((angle-.32)/.22),bow=smooth((angle-1.04)/.27);
    for(const [view,weight] of [1-turn,turn-bow,bow].entries()){
      if(!weight)continue;
      c.save();c.globalAlpha*=weight;
      c.scale(view===2?1:direction,1);
      const [sx,sy,sw,sh]=views[view];
      const width=height*sw/sh*aspect;
      c.drawImage(atlas,sx*k,sy*k,sw*k,sh*k,-width/2,-height,width,height);
      c.restore();
    }
    oar(direction);
    c.restore();
  }
  c.restore();
}

// Each stride frame is registered to the supporting blade, not the
// bounding box: the free skate can extend backwards without a jump.
const skateFrames=[
  [[26,6,444,424,330],[561,6,271,429,681],[1024,0,155,434,1074],[1314,4,417,424,1584]],
  [[22,446,429,435,307],[556,445,257,437,677],[1028,437,153,444,1080],[1326,445,387,436,1589]]
];
function skaters(c,t,atlas){
  if(!atlas.naturalWidth)return;
  const k=atlas.naturalWidth/1774;
  for(let i=0;i<2;i++){
    const a=t*.44+i*.72,depth=Math.cos(a);
    const x=207+53*Math.sin(a),y=315+6*depth;
    const phase=wrap(t*(i ? .69 : .73)+i*.38,1);
    const step=[0,0,1,2,2,1,3,3,1,2,2,1][Math.floor(phase*12)];
    const [sx,sy,sw,sh,blade]=skateFrames[i][Math.abs(depth)<.17?2:step];
    const size=(i?19:20.5)*(1+.14*depth)/435;
    c.save();c.translate(x,y);c.scale(depth>0?1:-1,1);
    oval(c,-3,0,9,1.1,'#233c564f');
    c.scale(size,size);
    c.drawImage(atlas,sx*k,sy*k,sw*k,sh*k,sx-blade,-sh,sw,sh);
    c.restore();
  }
}
function chimneyActive(card){
  // surface.temperature is already in Celsius, including Fahrenheit sources.
  if(card.cabin.heating!=null)return card.cabin.heating;
  const temp=card.surface.temperature;
  return ['winter','spring','autumn'].includes(card.season)&&Number.isFinite(temp)&&temp<=10;
}
// Keep the column anchored to the flue and move the density along it.
function chimney(c,t,wind,ambient,snow){
  c.save();
  const drift=29*Math.tanh(wind/10),color=ambient<.5?'#bbcde3':'#f6fbff';
  // A soft shaded edge separates the lit plume from snowy slopes.
  // Fade the added contrast out at dusk or when the slope is bare.
  // Preserve a faint blue-grey plume even on a moonless, overcast night.
  const exposure=ambient+.24*clamp(1-ambient/.48);
  const contrast=clamp(snow*1.5)*clamp((ambient-.42)/.43);
  for(let i=0;i<36;i++){
    const u=i/35,phase=.56*t-6*u;
    // Keep the first few pixels at the flue steady even in gusts.
    const free=clamp((u-.12)/.45);
    const x=515+drift*u*u+free*u*(2.1*Math.sin(phase)+.8*Math.sin(phase*1.6));
    const radius=(1.65+8*u**1.25)*(1+.18*contrast);
    const density=exposure*(1-u)**(1.35-.26*contrast)*(.92+.08*free*Math.cos(phase*2));
    const y=228-33*u;
    if(contrast>0){
      c.globalAlpha=.105*contrast*density;
      flare(c,x+radius*.59,y,radius*1.24,'#303e51');
    }
    c.globalAlpha=(.175+.185*contrast)*density;
    flare(c,x,y,radius,color);
  }
  c.restore();
}
function fairWeather(kind){
  return ['clear-night','sunny','partlycloudy','cloudy','windy','windy-variant'].includes(kind);
}
function sceneEffects(c,w,h,card,layer){
  const {kind,elev,wind,cover,unavailable}=card.model;
  if(unavailable||card.cfg.effects===false){
    if(layer==='lake'&&card.cfg.show_smoke!==false&&card.cabin.heating===true){
      c.save();c.scale(w/620,h/365);chimney(c,card.t,wind,card.light.ambient,card.surface.snow);c.restore();
    }
    return;
  }
  const winter=card.season==='winter';
  const fair=fairWeather(kind);
  const calm=fair&&Math.abs(wind)<7;
  const t=card.t,preview=card.cfg.preview_effects===true;
  c.save();c.scale(w/620,h/365);c.lineCap='round';c.lineJoin='round';
  if((layer==='sky'||layer==='air')&&enabled(card,'aircraft'))flyBy(c,card,layer);
  if(layer==='sky'&&elev< -6&&cover<.45&&fair){
    if(winter&&enabled(card,'aurora'))aurora(c,card);
    c.save();
    if(card.moonDisk){
      const {x,y,r}=card.moonDisk;
      c.beginPath();c.rect(0,0,620,365);
      c.ellipse(x*620/w,y*365/h,r*620/w,r*365/h,0,0,tau);
      c.clip('evenodd');
    }
    starlight(c,t,card.points,preview,card);
    skyTrail(c,t,card.points,preview,card,false);
    c.restore();
    // Keep the entire comet, including its faint tail, in front of the lunar disc.
    skyTrail(c,t,card.points,preview,card,true);
  }
  if(layer===(winter?'valley':'air')&&elev>0&&fair&&Math.abs(wind)<11&&!card.previewFlight&&enabled(card,'birds'))birds(c,t,preview,card);
  if(layer==='lake'){
    const visit=winter&&enabled(card,'wildlife')?wildlifeVisit(card):null;
    if(winter&&enabled(card,'tracks')&&enabled(card,'wildlife'))snowTracks(c,card,visit);
    if(visit)winterWildlife(c,card,visit);
    if(enabled(card,'smoke')&&chimneyActive(card))chimney(c,t,wind,card.light.ambient,card.surface.snow);
    if(calm&&elev>0){
      c.globalAlpha=card.light.ambient;
      if(winter&&card.surface.ice>.73&&!visit&&enabled(card,'skaters'))skaters(c,t,loadPlate(card,'skate'));
      else if(!winter&&!card.surface.ice){
        const boating=summerVisitors(card)==='boat';
        if(boating)rowboat(c,t,preview,loadPlate(card,'boat'),620*h/(365*w),card);
        if(card.swim==null&&enabled(card,'fish'))splash(c,t,preview,boating,card);
      }
    }
  }
  c.restore();
}


