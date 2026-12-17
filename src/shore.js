const lampPositions=[461,571];
function hasCamp(card){
  return card.season==='summer'&&enabled(card,'camp');
}
// One destination for the same pair in both the cached shore and animated lake.
function summerVisitors(card){
  if(card.model.unavailable||card.season!=='summer')return null;
  const {kind,wind,elev}=card.model;
  const fair=fairWeather(kind);
  if(card.swim==null&&enabled(card,'boat')&&fair&&elev>0&&Math.abs(wind)<7&&!card.surface.ice)return 'boat';
  return (fair||kind==='fog')&&Math.abs(wind)<10?'camp':null;
}

// Composite into the cached landscape before applying the valley's light and shadows.
// Source rectangles refer to the original 1254px atlas, destinations to the 620x365 scene.
function shoreObjects(c,w,h,card){
  const atlas=loadPlate(card,'shore');
  if(!atlas.naturalWidth)return;
  const k=atlas.naturalWidth/1254;
  const photo=(sx,sy,sw,sh,x,y,width,height)=>
    c.drawImage(atlas,sx*k,sy*k,sw*k,sh*k,x,y,width,height);
  c.save();c.scale(w/620,h/365);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  for(const x of lampPositions){
    oval(c,x,282,4.2,1.1,'#0b111c73');
    photo(18,16,257,1238,x-5.3,255,10.6,28);
  }
  if(card.cabin.present&&!driving(card)){
    oval(c,545,286,21,2.4,'#080e1785');
    photo(280,36,948,389,524,270,42,17.4);
  }
  if(hasCamp(card)){
    oval(c,134,296,14,1.2,'#0b101978');
    photo(278,431,893,379,118,283.5,31,13.4);
    if(summerVisitors(card)==='camp')photo(278,811,952,433,149,287,22,10);
  }
  c.restore();
}

// Fascia corners on the bare and snow-covered plates, in landscape coordinates.
// Follow the same blend as drawSurface, including thaws in winter.
function roofLights(snow){
  const corners=[[478,259,478.5,261.3],[495.6,242.9,495.1,244.8],
    [514.6,256.3,514.6,259.2],[559.8,258,559.8,260.6]]
    .map(([x,y,u,v])=>[x+(u-x)*snow,y+(v-y)*snow]);
  const bulbs=[corners[0]];
  for(let j=0;j<3;j++){
    const [x,y]=corners[j],[u,v]=corners[j+1];
    const count=j===2?11:6;
    for(let i=1;i<=count;i++)bulbs.push([x+(u-x)*i/count,y+(v-y)*i/count]);
  }
  return bulbs;
}

function shoreDetails(c,w,h,card){
  const {cabin,festive,season,t,light:{day}}=card;
  if(!card.plates?.shore?.naturalWidth)return;
  const camp=hasCamp(card);
  c.save();c.scale(w/620,h/365);c.lineCap='round';c.lineJoin='round';
  if(festive){
    if(card.roofSnow!==card.surface.snow){
      card.roofSnow=card.surface.snow;
      card.bulbs=roofLights(card.roofSnow);
    }
    for(const [n,[a,b]] of card.bulbs.entries()){
      const color=['#ffba43','#ff5353','#70eece','#fff4ba','#73bfff'][n%5];
      c.globalAlpha=.62+.26*Math.sin(t*2+n*.8)-.25*day;
      flare(c,a,b,4.6,color);c.globalAlpha=.96;
      disc(c,a,b,1.05,color);disc(c,a,b,.46,'#fffada');
    }
  }
  c.globalAlpha=1;
  if(cabin.outdoor)for(const x of lampPositions){
    c.save();c.globalCompositeOperation='lighter';
    flare(c,x,259,15-day*9,'#ffb03b8a');
    flare(c,x,259,4,'#ffa623a0');
    oval(c,x,259,1.05,1.18,'#ffe6b4');
    c.translate(x,282);c.scale(1,.32);
    flare(c,0,0,17,'#ffba526e');c.restore();
  }
  if(camp){
    c.globalCompositeOperation='lighter';
    c.globalAlpha=.66*(1-day);
    flare(c,135,291,8,'#ff9039');
    if(summerVisitors(card)==='camp')campfire(c,card,day,t);
  }
  c.restore();
}

function campfire(c,card,day,t){
  const wind=card.model.wind;
  const pulse=.82+.1*Math.sin(13*t)+.08*Math.sin(21*t);
  c.globalAlpha=pulse*(1-.5*day);
  flare(c,159.5,294,10,'#ff7825bd');
  flare(c,159.5,294,3.8,'#ff680a');
  for(let i=0;i<5;i++){
    const f=(t*1.6+i*.39)%1;
    c.globalAlpha=(1-f)*.94;
    const x=159.5+Math.sin(i*12+t*4)*(.55+f)+wind*f*.52;
    flare(c,x,294-4*f,1.45-f,'#ff9b27');
    disc(c,x,294-9*f,.32,'#ffcd56');
    c.globalAlpha=(1-day)*.46*pulse;
    const u=159.5+Math.sin(i*16+t*3)*1.7,y=305+i*1.2;
    c.save();clipLake(c,card.surface.ice);
    c.drawImage(waterSpark(card,'#ffab49'),u-i*.6,y+5,2+i,1.3);
    c.restore();
  }
}
