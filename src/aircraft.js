// Decorative flights use active viewing time. The same schedule drives
// the upper (behind clouds) and lower (below clouds) flight paths.
function flightAt(card){
  const {kind,wind,cover}=card.model;
  if(!fairWeather(kind)||Math.abs(wind)>=11||cover>.8)return null;
  const demo=card.isPreview;
  if(demo&&!card.previewFlight)return null;
  const elapsed=card.t-(demo?0:24);
  if(elapsed<0)return null;
  const interval=card.cfg?eventInterval(card,'aircraft'):113;
  const index=Math.floor(elapsed/interval);
  const helicopter=demo?card.previewFlight==='helicopter':(index+Math.floor(card.points[3][0]*2))%2===1;
  const duration=helicopter?18:11;
  const age=elapsed%(demo?duration+3:interval);
  if(age>duration+(helicopter?0:2))return null;
  const direction=demo?(helicopter?-1:1):(card.points[(index+5)%card.points.length][0]<.5?-1:1);
  const progress=age/duration;
  const x=310+direction*(progress-.5)*760;
  const y=helicopter?142-17*Math.sin(progress*Math.PI)+2*Math.sin(age*.8):89-progress*43;
  return {x,y,direction,age,helicopter};
}

function rotor(c,x,y,r,tilt,phase,blades){
  c.save();c.translate(x,y);c.scale(1,tilt);
  disc(c,0,0,r,'#17212b1c');
  for(let i=0;i<blades;i++){
    const a=phase+tau*i/blades;
    for(let j=0;j<4;j++){
      const angle=a-j*.12;
      stroke(c,j?'#17212b26':'#17212b9c',tilt===1?.55:3.1,0,0,r*Math.cos(angle),r*Math.sin(angle));
    }
  }
  c.restore();
}

function flyBy(c,card,layer){
  const mode=radarMode(card),live=card.liveFlights||[];
  for(const flight of live){
    if((flight.helicopter||flight.alt<1500)===(layer==='air'))drawAircraft(c,card,flight);
  }
  if(mode==='live'||(mode==='mixed'&&live.length>=radarLimit(card.cfg)))return;
  const flight=flightAt(card);
  if(flight&&flight.helicopter===(layer==='air'))drawAircraft(c,card,flight);
}
function drawAircraft(c,card,flight){
  const {x,y,direction,age,helicopter}=flight;
  const image=loadPlate(card,'aircraft');
  if(!image.naturalWidth)return;
  const k=image.naturalWidth/1254,day=card.light.day;
  c.save();c.translate(x,y);c.scale(direction,1);
  c.rotate(flight.pitch??(helicopter?.025+.018*Math.sin(age*1.5):-.056));
  const scale=flight.scale??(helicopter?1+.13*Math.sin(age*.17):1);
  c.scale(scale,scale);
  if(!helicopter&&day>.35&&flight.trail!==false){
    const trail=c.createLinearGradient(-18,0,-184,0);
    trail.addColorStop(0,'#ffffffe0');trail.addColorStop(1,'#e1f3ff00');
    c.globalAlpha=day*.65;
    for(const dy of [1.5,3]){
      c.fillStyle=trail;c.beginPath();c.moveTo(-17,dy);
      c.lineTo(-184,dy-1.6);c.lineTo(-184,dy+2.3);c.closePath();c.fill();
    }
  }
  c.globalAlpha=card.light.ambient;
  c.imageSmoothingQuality='high';
  if(helicopter){
    c.drawImage(image,0,700*k,1254*k,473*k,-25,-10,50,18.86);
    rotor(c,8.3,-9.2,22,.12,age*33,3);
    rotor(c,-19.7,-.12,4.1,1,age*103,2);
  }else{
    c.drawImage(image,0,120*k,1254*k,373*k,-21,-6.25,42,12.5);
  }
  c.globalAlpha=.93-.35*day;
  const a=helicopter?-23:-17,b=helicopter?-7.5:-5;
  if(age%1.35<.16){
    flare(c,a,b,4,'#ff4534');disc(c,a,b,.85,'#ff5337');
  }
  if(day<.55){
    const nav=direction>0?'#62ffab':'#ff574a';
    flare(c,1,4,3.8,nav);disc(c,1,4,.72,nav);
    flare(c,19,0,4,'#fff2c0');disc(c,19,0,.8,'#fff6de');
  }
  c.restore();
}
