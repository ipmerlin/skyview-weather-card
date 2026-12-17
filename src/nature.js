function milkyWay(c,w,h,card){
  const {p,elev,cover}=card.model;
  const alpha=clamp((-elev-9)/8)*clamp(1-5*Math.min(p,1-p))*clamp(1-cover*2);
  if(!alpha)return;
  const stars=loadPlate(card,'cosmos');
  if(!stars.naturalWidth)return;
  c.save();c.globalAlpha=.6*alpha;c.globalCompositeOperation='screen';
  c.drawImage(stars,0,0,w,h*.68);c.restore();
}
function alpenglow(c,w,h,card){
  const {elev,cover}=card.model;
  const alpha=clamp(1-Math.abs(elev-1)/8)*(1-cover);
  if(!alpha)return;
  c.save();c.scale(w/620,h/365);c.globalAlpha=alpha*.7;
  for(const [x,y] of [[540,149],[108,182],[307,175]])flare(c,x,y,66,'#ff9870');
  c.restore();
}
function skyWeather(c,w,h,card){
  const {t,model:{cover,elev,storm,wind,az},isPreview}=card;
  c.save();c.scale(w/620,h/365);
  if(storm&&enabled(card,'stormcloud')){
    const cloud=loadPlate(card,'nimbus');
    c.save();c.globalAlpha=.35+.65*card.light.ambient;
    if(cloud.naturalWidth)c.drawImage(cloud,-65+55*Math.sin(t*.02*Math.sign(wind||1)),-30,750,260);
    c.restore();
  }
  if(storm&&enabled(card,'distant')&&!card.motion.matches&&card.cfg.animate!==false){
    const age=wrap(t-5,13);
    if(age<1.3){
      c.save();c.globalCompositeOperation='screen';c.globalAlpha=Math.sin(age/1.3*Math.PI);
      flare(c,400+100*Math.sin(Math.floor((t-5)/13)),177,104,'#e1dcffda');c.restore();
    }
  }
  if(enabled(card,'rainbow')&&(card.isPreview?card.feature==='rainbow':card.rainbow)&&elev>0&&elev<43&&cover<.65&&!storm){
    c.save();c.globalCompositeOperation='screen';
    const g=c.createRadialGradient(0,0,149,0,0,168);
    for(const [i,color] of ['#944bff00','#8152ff66','#3799fb60','#49fd9957','#fff35266','#ff8d455f','#ff433850','#ff473500'].entries())g.addColorStop(i/7,color);
    c.translate(az>180?190:430,191+elev*2);disc(c,0,0,169,g);c.restore();
  }
  if(elev< -8&&cover<.35&&enabled(card,'satellite')){
    const f=wrap(t-(isPreview?0:19),isPreview?28:eventInterval(card,'satellite'))/28;
    if(f<1){c.save();c.globalAlpha=card.light.contrast;const x=f*640-10,y=147-112*f;flare(c,x,y,3,'#c7e9ffac');disc(c,x,y,.74,'#fff');c.restore()}
  }
  if(enabled(card,'fireworks')&&(isPreview?card.feature==='fireworks':card.local.date==='01-01'&&!card.local.hour&&card.local.minute<5)
      &&!card.motion.matches&&card.cfg.animate!==false){
    c.save();c.globalCompositeOperation='lighter';
    for(let n=0;n<3;n++){
      const f=wrap(t*.28+n/3,1),x=188+n*108+35*Math.sin(Math.floor(t*.28+n/3)*8),y=108+22*Math.sin(n*4);
      const color=['#ffc976','#ff829b','#8cfce6'][n];
      if(f<.25)stroke(c,color,1,x,y+(1-f*4)*145,x,y+(1-f*4)*145+8);
      else{
        const age=(f-.25)/.75;
        c.globalAlpha=Math.sqrt(1-age);flare(c,x,y,36*(1-age),color);
        for(let i=0;i<64;i++){
          const a=i*2.4,r=(21+card.points[i][0]*46)*(1-Math.exp(-4*age));
          const u=Math.cos(a)*r,v=Math.sin(a)*r;
          stroke(c,color,1.15,x+u,y+v+35*age*age,x+.82*u,y+.82*v+24*age*age);
          disc(c,x+u,y+v+35*age*age,.83,'#fff6d8');
        }
        c.globalAlpha=1;
      }
    }
    c.restore();
  }
  c.restore();
}
// Staggered spacing and short bounding flights between bursts of wingbeats.
const titFlock=[[0,0,1],[29,14,.91],[57,-8,.85],[78,23,.95],[116,6,.83]];
function winterBirds(c,card){
  const {t,isPreview,feature}=card,period=isPreview?22:eventInterval(card,'birds');
  const age=wrap(t,period);
  if(age>21)return;
  const tit=isPreview&&['tits','crows'].includes(feature)?feature==='tits':Math.floor(t/period)%2===1;
  const img=loadPlate(card,'winterbirds'),k=img.naturalWidth/1254;
  if(!k)return;
  const frames=tit?[[4,355,298,265,151,565],[310,481,300,125,465,540],[633,468,300,218,786,545],[945,459,300,144,1096,530]]:
    [[8,2,300,309,155,225],[317,145,310,175,472,217],[635,143,300,236,785,222],[943,58,310,230,1098,215]];
  const cycle=[1,2,1,3,0,3];
  for(let i=0;i<(tit?5:3);i++){
    const beat=Math.min(4,wrap(age*(tit?3.7:1.9)+i*.31,5.25));
    const x=age*42-23-(tit?titFlock[i][0]:i*39);
    const arc=age*1.55+i*4;
    const y=tit?192+titFlock[i][1]+12*Math.sin(x*.012-1)+5*Math.sin(arc)
      :116+i*9+7*Math.sin(age*.84+i*4);
    c.save();c.translate(x,y);
    if(tit)c.rotate(.10*Math.cos(x*.012-1)+.12*Math.cos(arc));
    flightPose(c,img,k,frames,cycle,(beat%1)*cycle.length,tit?14*titFlock[i][2]:19*(1-.05*i));
    c.restore();
  }
}
function snowTracks(c,card,visit){
  const tracks=card.tracks??=[],t=card.t;
  if(visit&&card.surface.snow>.2){
    const p=wildlifePose(visit,card.surface.ice,card.isPreview),last=tracks.at(-1);
    if(!last||Math.hypot(last.x-p.x,last.y-p.y)>4*p.size){
      tracks.push({x:p.x,y:p.y,t,r:(1.1-.18*visit.id)*p.size});
    }
  }
  const life=['snowy','blizzard'].includes(card.model.kind)?12:52;
  while(tracks.length&&(tracks.length>170||t-tracks[0].t>life||t<tracks[0].t))tracks.shift();
  c.save();
  for(const {x,y,t:stamp,r} of tracks){
    c.globalAlpha=.48*card.light.ambient*clamp(1-(t-stamp)/life)*card.surface.snow;
    oval(c,x,y-1,r,r*.52,'#304158');oval(c,x+2*r,y+1,r,r*.52,'#304158');
  }
  c.restore();
}
// The last chick must clear the distant reach before a boat can return.
function swimWindow(card,t){
  const {season,model:{kind,elev,wind,unavailable}}=card;
  if(unavailable||!enabled(card,'swans')||card.feature==='boat'||
    (season!=='summer'&&season!=='spring')||elev<=0||!fairWeather(kind)||
    card.surface.ice||Math.abs(wind)>=5)return null;
  const period=card.isPreview?(card.feature==='swans'?85:210):eventInterval(card,'swans');
  const duration=card.isPreview?84:Math.min(100,period*.6);
  return {period,duration,age:wrap(t-(card.isPreview?0:21),period)};
}
function swanProgress(card){
  const trip=swimWindow(card,card.t);
  return trip&&trip.age<trip.duration?trip.age/trip.duration:null;
}
function swanPose(f,i){
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const u=clamp((f-i*.018)/.928);
  const approach=smooth(u/.36),away=smooth((u-.46)/.54);
  const size=approach*(1-away);
  return {size,x:198+145*u-9.5*i*(1-away),
    y:299+8*(1-away)+size*(7+i*1.6)+.36*size*Math.sin(u*48+i)};
}
const swanFrames=[0,1,2,3].map(i=>[i*313.5,672,310,246,i*313.5+155,902]);
function swanFamily(c,card,f){
  const img=loadPlate(card,'winterbirds'),k=img.naturalWidth/1254;
  if(!k)return;
  const sprite=card.buffers.swanSprite??=document.createElement('canvas');
  if(sprite.width!==144){sprite.width=144;sprite.height=96}
  const a=sprite.getContext('2d');
  for(let i=0;i<5;i++){
    const {size,x,y}=swanPose(f,i);
    if(size<.012)continue;
    const baby=i>0&&i<4,w=baby?7:16,h=baby?4.6:12;
    c.save();c.translate(x,y);c.scale(size,size);
    waveRing(c,0,0,w*.83,.3*card.light.ambient,.1);
    oval(c,0,.5,w*.4,1.1,'#12263973');
    // Successive neck poses followed by a forward pitch at the waterline.
    const age=wrap(card.t-7.5-i*1.72,15.7);
    const dip=baby?0:clamp(Math.min(age,4.6-age)/1.75)*clamp((size-.54)*4);
    if(dip>.65)waveRing(c,6,0,2+3*wrap(age,1),.45*(1-wrap(age,1)),.2);
    // Pose once, then reflect the visible pixels at the same waterline.
    a.setTransform(6,0,0,6,72,96);a.clearRect(-12,-16,24,16);
    const pitch=clamp((dip-.72)/.28);
    a.rotate(.52*pitch);a.translate(0,.82*pitch);
    if(baby)a.drawImage(img,i*313.5*k,965*k,310*k,220*k,-w/2,-h+.5,w,h);
    else swanPoseImage(a,card,img,k,swanFrames,[0,3,1,2],Math.min(3,dip*3/.72),w);
    c.save();c.scale(1,-.72);
    const breeze=Math.min(1,Math.abs(card.model.wind)/5);
    for(let j=0;j<(baby?5:13);j++){
      const drift=(.1+breeze*.44+j*.03)*Math.sin(j*2.3+card.t*2.7+i);
      c.globalAlpha=card.light.ambient*(.68-.2*breeze)*(1-j/17);
      c.drawImage(sprite,0,90-j*6,144,6,-12+drift,-1-j,24,1.06);
    }
    c.restore();
    c.drawImage(sprite,-12,-16,24,16);
    c.restore();
  }
}
// Timing is relative to release, so detached snow never follows the branch back.
function branchSnow(c,card){
  const {t,model:{wind,cover},light:{day,moonlight,warm}}=card;
  const age=wrap(t,6);
  if(age>=2.8)return;
  const event=Math.floor(t/6);
  const [base,y,group]=[[53,222,0],[579,219,2],[422,228,1],[27,185,0]][event%4];
  const motion=treeMotion(card);
  const x=base+(motion?treeBend(treeGroups[group],{...motion,t:t-age})(y):0);
  const sun=day*(1-.23*cover);
  const shade=mix([55,72,98],[110,134,164],moonlight);
  const color=rgb(mix(mix(shade,[227,237,245],sun),[244,201,163],warm*.35));
  const opacity=(.23+.16*moonlight+.44*sun)*clamp(card.surface.snow*1.6);
  c.save();
  for(let i=0;i<(card.cfg.eco?22:38);i++){
    const [u,v,z]=card.points[(event*41+i)%card.points.length];
    const dt=age-.32*u;
    if(dt<=0)continue;
    // Fine grains drift with the wind; heavier crumbs fall faster and closer.
    const mass=z*z,life=2.46-.98*mass-.35*v;
    if(dt>=life)continue;
    const f=dt/life;
    const drift=wind*(1.9-1.25*mass)*dt*dt/(1+dt);
    const px=x+(v-.5)*(16+18*dt)+drift+1.6*Math.sin(6*dt+i)*dt;
    const py=y+(u-.5)*5+(14+27*mass)*dt*dt/(1+.38*dt);
    const r=(.48+mass*1.1)*(1-.55*f);
    c.globalAlpha=opacity*clamp(dt*8)*clamp((1-f)*1.8);
    if(i<6){
      c.globalAlpha*=.28;
      flare(c,px,py,3+12*f,color);
    }else{
      oval(c,px,py,r,r*(.75+.32*v),color);
    }
  }
  c.restore();
}
function nature(c,w,h,card){
  const {t,season,model:{wind,elev,a,kind,period},surface:{temperature,snow,ice},feature}=card;
  const winter=season==='winter',summer=season==='summer',fair=fairWeather(kind);
  c.save();c.scale(w/620,h/365);
  if(ice<1&&card.auroraStrength&&enabled(card,'reflection')){
    c.save();clipLake(c,ice);c.globalCompositeOperation='screen';
    c.globalAlpha=card.auroraStrength*(ice?.24:.48);
    c.translate(-42+18*Math.sin(t*.18),382);c.scale(1,-1);c.drawImage(card.auroraCanvas,0,0,704,104);c.restore();
  }
  if(ice<1&&enabled(card,'rings')&&['rainy','pouring','lightning-rainy','snowy-rainy'].includes(kind)){
    c.save();clipLake(c,ice);
    for(let i=0;i<(kind==='pouring'?95:45);i++){
      const [u,v,z]=card.points[i],f=wrap(t*(1.3+z)+u*9,1);
      waveRing(c,u*620,298+v*68,(3+6*v)*Math.sqrt(f),.56*(1-f)*card.light.ambient,.13+.09*v);
    }
    c.restore();
  }
  if(card.swim!=null)swanFamily(c,card,card.swim);
  if(enabled(card,'mist')&&!ice&&(feature==='mist'||(a.humidity>=85&&['Рассвет','Утро'].includes(period)&&Math.abs(wind)<4))){
    c.save();c.globalAlpha=card.light.ambient;c.scale(1,.17);
    for(let i=0;i<13;i++)flare(c,i*58-26+32*Math.sin(t*.11+i),1740+45*Math.cos(i),120,'#ecf6ff64');
    c.restore();
  }
  if(summer&&enabled(card,'fireflies')&&elev< -3&&temperature>=14&&fair&&Math.abs(wind)<5){
    for(let i=0;i<27;i++){
      const [u,v,z]=card.points[i];
      const x=(i%2?406:6)+u*191+6*Math.cos(t+7*i),y=249+v*42+5*Math.sin(t*.83+i);
      c.globalAlpha=card.light.contrast*Math.pow(.5+.5*Math.sin(t*(1+z)+i),3);
      flare(c,x,y,5,'#daff6099');disc(c,x,y,.75,'#fffda0');
    }
    c.globalAlpha=1;
  }
  if(season==='autumn'&&enabled(card,'leaves')){
    for(let i=0;i<22;i++){
      const [u,v,z]=card.points[i],f=wrap(t*(.12+z*.13)+v,1);
      const x=(i%2?423:12)+147*u+wind*(f-.5)*12+9*Math.sin(f*13+i);
      c.save();c.translate(x,206+32*z+f*72);c.rotate(t*2+i);
      c.globalAlpha=clamp(Math.min(f,1-f)*6)*card.light.ambient;
      oval(c,0,0,1.7,.74,['#c87524','#984129','#edae3c'][i%3]);c.restore();
    }
  }
  if(winter&&snow>.3&&Math.abs(wind)>=5&&enabled(card,'branches')){
    branchSnow(c,card);
  }
  if((card.icicles||feature==='icicles')&&enabled(card,'icicles')){
    c.globalAlpha=card.light.ambient;
    for(const [i,[x,y]] of roofLights(snow).slice(12).entries()){
      stroke(c,'#cff3ffb0',.85,x,y+.5,x-.25,y+2+card.points[i][1]*5,x+.6,y+.5);
    }
  }
  c.restore();
}
