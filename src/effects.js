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
  for(const comet of [true,false]){
    const key=comet?'comet':'meteor';
    if(card.cfg&&!enabled(card,key))continue;
    const period=preview?(comet?15:4):card.cfg?eventInterval(card,key):(comet?163:27);
    const age=t-(comet?(preview?0:15):(preview?1:4));
    const f=wrap(age,period)/(comet?(preview?14.5:24):.95);
    if(age<0||f>1)continue;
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
      c.restore();continue;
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
}
// Register each exposure at the breast so the torso stays steady through the stroke.
// [crop x, y, width, height, breast x, y] in the original 1254 px sheet.
const gooseFrames=[
  [34,8,583,439,352,367],[644,101,601,344,970,367],
  [4,580,640,185,350,687],[651,595,597,261,965,687],
  [89,917,507,337,333,1009],[709,923,509,311,951,1014]
];
const flightCycle=[2,3,4,5,3,2,1,0,1];
const flock=[
  // distance behind the leader, height offset, apparent size, beats/s, phase
  [0,0,1,2.38,0],[32,-14,.86,2.56,.61],[40,16,.96,2.44,.27],
  [67,-27,.74,2.68,.74],[82,32,.89,2.51,.45]
];
function birds(c,t,preview,card){
  if(card.season==='winter')return winterBirds(c,card);
  const age=wrap(t,preview?14:eventInterval(card,'birds'));
  if(age>13)return;
  const atlas=loadPlate(card,'birds');
  if(!atlas.naturalWidth)return;
  const k=atlas.naturalWidth/1254;
  const drift=Math.min(8,Math.max(-8,card.model.wind))*.55;
  const lead=age*(63+drift)-24;
  for(const [lag,offset,size,rate,phase] of flock){
    const x=lead-lag+3*Math.sin(age*.85+phase*6);
    if(x< -18||x>638)continue;
    // End each series of four beats on the extended-wing pose to glide.
    const beat=wrap((age+phase)*rate,5.7);
    const frame=beat<4?flightCycle[Math.floor((beat%1)*flightCycle.length)]:2;
    const [sx,sy,sw,sh,bx,by]=gooseFrames[frame];
    const y=108-.048*x+offset+6*Math.sin(x*.012)+2*Math.sin(age*1.7+phase*6)
      +(beat<4?.55*Math.sin(tau*beat):0);
    const scale=size*(.038+.004*Math.sin(x*.006));
    c.save();c.translate(x,y);
    c.rotate(.055+.07*Math.cos(x*.012)+.03*Math.sin(age+phase*6));
    c.globalAlpha=.54+.44*size;
    c.drawImage(atlas,sx*k,sy*k,sw*k,sh*k,(sx-bx)*scale,(sy-by)*scale,sw*scale,sh*scale);
    c.restore();
  }
}
// Shared shoreline mask for reflections, ripples and whitecaps.
function clipLake(c,ice){
  // Inside the rocks, including the low outcrop in the left foreground.
  c.beginPath();c.moveTo(149,312);
  for(const [x,y] of [[180,306],[278,302],[371,302],[383,305],[409,308],[620,311],
    [620,366],[251,366],[251,341],[231,334],[211,331],[200,330],[187,333],[177,326],[146,319]])c.lineTo(x,y);
  c.closePath();c.clip();
  if(ice>0){c.beginPath();openChannel(c,ice);c.clip()}
}
function ripples(c,w,h,card,land){
  const {wind,unavailable,elev}=card.model;
  if(unavailable||!wind||card.surface.ice>=1||card.cfg.effects===false)return;
  const speed=Math.min(22,Math.abs(wind)),power=1-Math.exp(-speed/5);
  const time=card.t*(.72+speed*.23),dir=Math.sign(wind);
  c.save();c.scale(w/620,h/365);clipLake(c,card.surface.ice);
  // Sample the cached lake in thin strips. Near ripples displace the reflected
  // cabin and mountains more than distant ones at the waterline.
  c.globalAlpha=.88*power;
  const step=365/Math.min(land.height,300);
  for(let y=301;y<365;y+=step){
    const depth=(y-300)/65;
    const phase=y*(3.25-.0036*y);
    const offset=Math.sin(phase+time*2.2)+.55*Math.cos(y*.68-time*1.6)+.28*Math.sin(y*2.8+time);
    const dx=dir*offset*(.45+depth*4.4)*power;
    const dy=(.25+depth*1.6)*Math.sin(phase*.84+time*2)*power;
    c.drawImage(land,0,(y+dy)*land.height/365,land.width,step*land.height/365,
      dx,y,620,step+.35);
  }
  const fleck=waterSpark(card,'#d0edff');
  for(let i=0;i<35+power*100;i++){
    const [u,v,z]=card.points[i],depth=.25+v;
    const phase=i*21+time*(1.15+1.7*z);
    const x=wrap(620*u+dir*time*depth*(4+z*5),620);
    const y=303+v*62+Math.sin(phase)*power*depth;
    const length=(2+z*9)*depth*(.8+power*.6);
    c.globalAlpha=card.light.ambient*power*(.23+.22*Math.sin(phase));
    c.drawImage(fleck,x-length,y,length*2,1.8*depth);
  }
  c.restore();
}
function water(c,t,wind,card){
  const {points,light:{ambient}}=card;
  const strength=clamp((Math.abs(wind)-3)/8);
  if(!strength)return;
  const foam=waterSpark(card,'#d7efff'),shadow=waterSpark(card,'#0d2135');
  c.save();
  clipLake(c,false);
  for(let i=0;i<40+strength*108;i++){
    const [u,v,z]=points[i],depth=.35+v;
    const phase=t*(1.3+2*z)+i;
    const x=wrap(620*u+t*wind*depth*2,620),y=305+57*v+Math.sin(phase)*strength*depth;
    const length=(5+15*z)*depth,crest=(.45+strength*1.6)*depth;
    c.globalAlpha=ambient*strength*(.31+.3*Math.sin(phase));
    c.drawImage(shadow,x-length,y,2*length,crest*2.7);
    c.drawImage(foam,x-length*.7,y-crest,length*1.3,crest*1.6);
  }
  c.restore();
}
function splash(c,t,preview,summer,card){
  const period=preview?7:eventInterval(card,'fish'),age=wrap(t-2,period);
  if(age>2.3)return;
  const start=t-age;
  let x=310+Math.sin(Math.floor((t-2)/period)*17)*46;
  if(summer){
    // Keep the entire jump and its rings clear of the moving hull.
    const path=[0,.6,1.2,1.8,2.3].map(dt=>boatPose(start+dt,preview));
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
function boatPose(t,preview){
  const a=tau*(preview?(t-9)/24:t/72);
  const s=Math.sin(a),z=Math.cos(a),depth=(1+z)/2;
  const scale=.21+.94*depth;
  const radius=34+42*depth;
  const dx=radius*z-21*s*s-5*s,dy=-60*s;
  const length=Math.hypot(dx,dy);
  return {x:306+10*depth+radius*s,y:301+17*depth,scale,
    forward:dx/length,toward:dy/length};
}
function rowboat(c,t,preview,atlas,aspect){
  if(!atlas.naturalWidth)return;
  const {x,y,scale,forward,toward}=boatPose(t,preview);
  c.save();clipLake(c,false);
  for(const side of [-1,1]){
    c.beginPath();
    for(let i=0;i<=12;i++){
      const b=boatPose(t-(preview?1:3)*(.5+i*.08),preview);
      const spread=side*b.scale*(3+i*1.1);
      c.lineTo(b.x-b.toward*spread,b.y+b.forward*spread*.22);
    }
    c.lineWidth=.8*scale;c.strokeStyle='#d9f4ff85';c.stroke();
  }
  c.restore();
  c.save();c.translate(x,y+scale*.42*Math.sin(t*2));c.scale(scale,scale);
  // Select photographed headings by the tangent of the course. Keep the
  // broadside, three-quarter and end views anchored to one waterline.
  const angle=Math.atan2(Math.abs(toward),Math.abs(forward));
  const views=toward>0?[[48,0,1164,353],[15,378,573,404],[72,801,474,437]]:
    [[48,0,1164,353],[648,395,592,377],[698,801,478,430]];
  const height=16.2+3.4*toward*toward;
  const phase=t*2.45,k=atlas.naturalWidth/1254;
  const direction=forward<0?-1:1;
  const oar=side=>{
    const sweep=13*Math.sin(phase);
    const blade=(-4+sweep)*forward-side*19*toward;
    const y=.6+2.6*Math.cos(phase)+2.4*side*forward+.18*sweep*toward;
    const grip=-3.6*forward-side*1.1*toward;
    stroke(c,'#573620',1.25,grip,-7.7,blade,y);
    stroke(c,'#c89b63',.55,grip,-8,blade,y-.35);
    stroke(c,'#90603c',2.2,blade,y,blade+4*(Math.sin(phase)*forward-side*toward),y+1);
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
function chimney(c,t,wind,ambient){
  c.save();
  for(let i=0;i<19;i++){
    const u=wrap(t*.22+i/19,1);
    const x=515+wind*4*u**1.4+u*5*Math.sin(t*.8-u*5);
    const y=228-33*u;
    c.globalAlpha=.24*ambient*(1-u);
    flare(c,x,y,2+11*u,ambient<.5?'#bbcde3':'#f6fbff');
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
      c.save();c.scale(w/620,h/365);chimney(c,card.t,wind,card.light.ambient);c.restore();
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
    if(card.moonDisk){
      const {x,y,r}=card.moonDisk;
      c.beginPath();c.rect(0,0,620,365);
      c.ellipse(x*620/w,y*365/h,r*620/w,r*365/h,0,0,tau);
      c.clip('evenodd');
    }
    starlight(c,t,card.points,preview,card);
  }
  if(layer==='air'&&elev>0&&fair&&Math.abs(wind)<11&&!card.previewFlight&&enabled(card,'birds'))birds(c,t,preview,card);
  if(layer==='lake'){
    const visit=winter&&enabled(card,'wildlife')?wildlifeVisit(card):null;
    if(winter&&enabled(card,'tracks')&&enabled(card,'wildlife'))snowTracks(c,card,visit);
    if(visit)winterWildlife(c,card,visit);
    if(enabled(card,'smoke')&&(card.cabin.heating??(winter&&!card.model.storm)))chimney(c,t,wind,card.light.ambient);
    if(enabled(card,'waves')&&!winter&&!card.surface.ice)water(c,t,wind,card);
    if(calm&&elev>0){
      c.globalAlpha=card.light.ambient;
      if(winter&&card.surface.ice>.73&&!visit&&enabled(card,'skaters'))skaters(c,t,loadPlate(card,'skate'));
      else if(!winter&&!card.surface.ice){
        const boating=summerVisitors(card)==='boat';
        if(boating)rowboat(c,t,preview,loadPlate(card,'boat'),620*h/(365*w));
        if(enabled(card,'fish'))splash(c,t,preview,boating,card);
      }
    }
  }
  c.restore();
}


