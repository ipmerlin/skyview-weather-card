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
function starlight(c,t,points,preview){
  for(let i=0;i<32;i++){
    const [u,v,z]=points[i],x=u*620,y=v*170;
    const pulse=.5+.5*Math.sin(t*(1+z*2)+i*31);
    c.globalAlpha=.25+.7*pulse;
    flare(c,x,y,3+4*z,'#b3dcff77');
    disc(c,x,y,.6+.65*z,i%4?'#ebf6ff':'#ffe6c8');
    if(z>.75&&pulse>.7){
      stroke(c,'#d7eaffaa',.6,x-3,y,x+3,y);
      stroke(c,'#d7eaffaa',.6,x,y-4,x,y+4);
    }
  }
  for(const comet of [true,false]){
    const period=comet?(preview?15:163):(preview?4:27);
    const age=t-(comet?(preview?0:15):(preview?1:4));
    const f=wrap(age,period)/(comet?13:.95);
    if(age<0||f>1)continue;
    const seed=points[Math.floor(age/period)%points.length][0];
    c.save();
    c.globalAlpha=clamp(Math.min(f,1-f)*(comet?7:4));
    c.translate(comet?620-445*f:350+230*seed-190*f,comet?28+86*f:4+28*seed+123*f);
    c.rotate(comet?-.19:-.57);
    const len=comet?125:75;
    const tail=c.createLinearGradient(0,0,len,0);
    tail.addColorStop(0,'#fffcf3');tail.addColorStop(.24,'#addefba0');tail.addColorStop(1,'#91cfff00');
    c.fillStyle=tail;c.beginPath();c.moveTo(0,0);
    c.quadraticCurveTo(len*.38,-2,len,comet?-20:-1);
    c.lineTo(len,comet?9:1);c.closePath();c.fill();
    stroke(c,tail,comet?1.5:1,0,0,len,0);
    flare(c,0,0,comet?16:7,'#cef4ffcb');
    disc(c,0,0,comet?2.3:1.45,'white');c.restore();
  }
}
function birds(c,t,preview){
  const age=wrap(t,preview?14:47);
  if(age>13)return;
  for(let i=0;i<5;i++){
    const x=age*66-28-i*31,y=96-age*3+Math.sin(age*.85+i)*7+(i%2?1:-1)*i*7;
    const beat=Math.sin(t*10+i*2.7)*clamp(2+3*Math.sin(t*1.6+i*.3));
    c.save();c.translate(x,y);c.scale(1-i*.075,1-i*.075);
    c.fillStyle='#192737';
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1);
      c.beginPath();c.moveTo(0,1.3);c.quadraticCurveTo(4,-3-beat*3,11,beat*-6);
      c.quadraticCurveTo(5,-6-beat*3,0,-1);c.fill();c.restore();
    }
    oval(c,0,0,2.4,1.15,'#142234');c.restore();
  }
}
// Shared shoreline mask for reflections, ripples and whitecaps.
function clipLake(c,ice){
  c.beginPath();
  if(ice){
    c.moveTo(279,311);c.lineTo(315,305);c.lineTo(382,303);
    c.bezierCurveTo(340,316,492,312,579,328);
    c.bezierCurveTo(535,343,601,354,620,365);
    c.lineTo(373,365);c.bezierCurveTo(320,352,433,341,385,328);
    c.quadraticCurveTo(346,319,279,311);
  }else{
    c.moveTo(142,305);c.lineTo(375,300);c.lineTo(404,306);
    c.lineTo(620,311);c.lineTo(620,365);c.lineTo(248,365);
    c.lineTo(230,342);c.lineTo(184,338);c.lineTo(139,320);
  }
  c.closePath();c.clip();
}
function ripples(c,w,h,card,land){
  const {wind,unavailable,elev}=card.model;
  if(unavailable||!wind||card.cfg.effects===false)return;
  const speed=Math.min(22,Math.abs(wind)),power=1-Math.exp(-speed/5);
  const time=card.t*(.72+speed*.23),dir=Math.sign(wind);
  c.save();c.scale(w/620,h/365);clipLake(c,card.season==='winter');
  // Sample the cached lake in thin strips. Near ripples displace the reflected
  // cabin and mountains more than distant ones at the waterline.
  c.globalAlpha=.88*power;
  const step=365/Math.min(land.height,548);
  for(let y=301;y<365;y+=step){
    const depth=(y-300)/65;
    const phase=y*(3.25-.0036*y);
    const offset=Math.sin(phase+time*2.2)+.55*Math.cos(y*.68-time*1.6)+.28*Math.sin(y*2.8+time);
    const dx=dir*offset*(.45+depth*4.4)*power;
    const dy=(.25+depth*1.6)*Math.sin(phase*.84+time*2)*power;
    c.drawImage(land,0,(y+dy)*land.height/365,land.width,step*land.height/365,
      dx,y,620,step+.35);
  }
  for(let i=0;i<60+power*220;i++){
    const [u,v,z]=card.points[i],depth=.25+v;
    const phase=i*21+time*(1.15+1.7*z);
    const x=wrap(620*u+dir*time*depth*(4+z*5),620);
    const y=303+v*62+Math.sin(phase)*power*depth;
    const length=(2+z*9)*depth*(.8+power*.6);
    c.globalAlpha=(elev<0?.29:.56)*power*(.52+.48*Math.sin(phase));
    stroke(c,'#021d32',.65+power*.6,x-length,y+1,x+length,y+1);
    stroke(c,'#d0edff',.5+power*.6,x-length,y,x+length,y);
  }
  c.restore();
}
function water(c,t,wind,points,night){
  const strength=clamp((Math.abs(wind)-3)/8);
  if(!strength)return;
  c.save();
  clipLake(c,false);
  for(let i=0;i<40+strength*108;i++){
    const [u,v,z]=points[i],depth=.35+v;
    const phase=t*(1.3+2*z)+i;
    const x=wrap(620*u+t*wind*depth*2,620),y=305+57*v+Math.sin(phase)*strength*depth;
    const length=(8+23*z)*depth,crest=(.35+strength*1.35)*depth;
    c.globalAlpha=(night?.32:.8)*strength*.7*(.55+.45*Math.sin(phase));
    c.beginPath();c.moveTo(x-length,y+1);
    c.quadraticCurveTo(x,y-crest*2,x+length,y);
    c.strokeStyle='#132e47';c.lineWidth=crest+1;c.stroke();
    c.translate(0,-1);c.strokeStyle='#e2f5ff';c.lineWidth=crest*.82;c.stroke();c.translate(0,1);
  }
  c.restore();
}
function splash(c,t,preview,summer){
  const period=preview?7:39,age=wrap(t-2,period);
  if(age>2.3)return;
  const start=t-age;
  let x=310+Math.sin(Math.floor((t-2)/period)*17)*46;
  if(summer){
    // Keep the entire jump and its rings clear of the moving hull.
    const path=[0,.6,1.2,1.8,2.3].map(dt=>boatPose(start+dt,preview));
    if(path.some(b=>Math.abs(b.x-x-14)<42+29*b.scale))x=path[2].x<314?392:196;
  }
  if(age<.64){
    const u=age/.64;
    c.save();c.translate(x+28*u,315-68*u*(1-u));c.rotate(Math.atan2(136*u-68,28));
    oval(c,0,0,6,2.2,'#203c44');
    stroke(c,'#b9d1c5',1,-3,1,4,1);
    stroke(c,'#264859',1.8,-9,-2,-6,0,-9,2);c.restore();
  }
  for(const offset of [0,.64]){
    const a=age-offset;if(a<0||a>1.6)continue;
    c.save();c.translate(x+(offset?28:0),315);
    c.globalAlpha=.9*(1-a/1.6);
    oval(c,0,0,2+19*a,1+3*a,'#d6f4ff',true);
    if(a<.61)for(let j=-5;j<=5;j++){
      const y=95*a*a-(38+18*Math.cos(j*7))*a;
      if(y<0)disc(c,j*5*a,y,.95,'#effcff');
    }
    c.restore();
  }
}
function person(c,x,y,coat,tilt,arms){
  c.save();c.translate(x,y);c.rotate(tilt);
  stroke(c,coat,5.7,0,0,0,-7);
  disc(c,0,-11,2.8,'#d69c71');oval(c,-.5,-12.5,3.3,2,'#172431');
  stroke(c,'#13233380',1.8,-1,0,-1,-7);
  stroke(c,coat,2.1,0,-6,arms*.5,-3,arms,-4);
  disc(c,arms,-4,1,'#26262c');c.restore();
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
function rowboat(c,t,preview){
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
  const strokePhase=t*2.45;
  const width=Math.hypot(forward,.34*toward);
  const bow=forward*2;
  for(const reflected of [true,false]){
    c.save();
    if(reflected){c.scale(1,-.58);c.globalAlpha*=.33}
    oval(c,0,-6,25*width,1.4+3*Math.abs(toward),'#512d1d');
    const passenger=()=>person(c,10*forward,-6+2*toward,'#efaa36',.08*forward,4*forward);
    const rower=()=>person(c,-8*forward,-6-2*toward,'#b34228',.36*Math.sin(strokePhase)*forward,-5*forward);
    if(toward>0){rower();passenger()}else{passenger();rower()}
    c.save();c.scale(width,1);
    c.fillStyle='#381c16';c.beginPath();c.moveTo(-26,-7+bow/2);c.lineTo(-18,0);
    c.lineTo(18,0);c.lineTo(26,-7-bow/2);c.quadraticCurveTo(0,-3,-26,-7+bow/2);c.fill();
    stroke(c,'#e1ac6c',1.4,-26,-7+bow/2,0,-5,26,-7-bow/2);
    c.restore();
    for(const side of [-1,1]){
      const reach=-8+15*Math.sin(strokePhase);
      const blade=reach*forward-19*side*toward;
      const height=1+3*Math.cos(strokePhase)+2.5*side*forward+.18*reach*toward;
      stroke(c,'#41271e',1.25,(-13+3*Math.sin(strokePhase))*forward,-10,blade,height);
      stroke(c,'#af7647',2.4,blade,height,blade+4*(Math.sin(strokePhase)*forward-side*toward),height+2);
    }
    c.restore();
  }
  c.restore();
}
function skaters(c,t){
  for(let i=0;i<2;i++){
    const a=t*.44+i*.72,x=207+53*Math.sin(a),y=315+6*Math.cos(a);
    const step=Math.sin(t*4.8+i*2);
    c.save();c.translate(x,y);c.scale(Math.cos(a)>0?1:-1,1);
    oval(c,-4,0,11,1.6,'#233c564f');
    for(const d of [-1,1]){
      const foot=-2+5*step*d,lift=Math.max(0,-step*d)*3;
      stroke(c,'#152339',2.5,0,-11,2+foot*.42,-6,foot,-1-lift);
      stroke(c,'#111a24',1.6,foot-1,-lift,foot+3,-lift);
      stroke(c,'#dcebf7',.65,foot-2,1-lift,foot+4,1-lift);
    }
    stroke(c,'#25314c',2,-1,-16,-7,-13+step);
    person(c,0,-11,i?'#ffad29':'#c92e39',.22+.12*step,6+step*2);
    c.restore();
  }
}
function chimney(c,t,wind,night){
  c.save();
  for(let i=0;i<19;i++){
    const u=wrap(t*.22+i/19,1);
    const x=515+wind*4*u**1.4+u*5*Math.sin(t*.8-u*5);
    const y=228-33*u;
    c.globalAlpha=(night?.14:.24)*(1-u);
    flare(c,x,y,2+11*u,night?'#bbcde3':'#f6fbff');
  }
  c.restore();
}
function sceneEffects(c,w,h,card,layer){
  const {kind,elev,wind,cover,unavailable}=card.model;
  if(unavailable||card.cfg.effects===false)return;
  const summer=card.season==='summer',winter=card.season==='winter';
  const fair=['clear-night','sunny','partlycloudy','cloudy','windy','windy-variant'].includes(kind);
  const calm=fair&&Math.abs(wind)<7;
  const t=card.t,preview=card.cfg.preview_effects===true;
  c.save();c.scale(w/620,h/365);c.lineCap='round';c.lineJoin='round';
  if(layer==='sky'&&elev< -6&&cover<.45&&fair){
    if(card.moonDisk){
      const {x,y,r}=card.moonDisk;
      c.beginPath();c.rect(0,0,620,365);
      c.ellipse(x*620/w,y*365/h,r*620/w,r*365/h,0,0,tau);
      c.clip('evenodd');
    }
    starlight(c,t,card.points,preview);
  }
  if(layer==='air'&&elev>0&&fair&&Math.abs(wind)<11)birds(c,t,preview);
  if(layer==='lake'){
    if(winter&&!card.model.storm)chimney(c,t,wind,elev<0);
    if(!winter)water(c,t,wind,card.points,elev<0);
    if(calm&&elev>0){
      if(winter)skaters(c,t);
      else {
        if(summer)rowboat(c,t,preview);
        splash(c,t,preview,summer);
      }
    }
  }
  c.restore();
}
