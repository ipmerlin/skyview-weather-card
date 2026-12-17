// A visual estimate, not a sensor. Integrate the last observed weather for
// short gaps. Do not invent a weather history after a prolonged absence.
function surfaceAt(previous,now,winter,temperature,snowfall){
  const fresh=!previous||now<previous.time||now-previous.time>72*3600000;
  let snow=fresh?(winter?.8:0):previous.snow;
  let ice=fresh?(winter?.78:0):previous.ice;
  if(fresh&&Number.isFinite(temperature)){
    if(temperature>3){snow=0;ice=0}
    if(temperature< -2)ice=Math.max(ice,clamp(-temperature/14));
    if(snowfall&&temperature<2)snow=Math.max(snow,.1);
  }
  if(!fresh&&Number.isFinite(previous.temperature)){
    const hours=(now-previous.time)/3600000;
    const temp=previous.temperature;
    snow=clamp(snow+hours*((temp<2?previous.snowfall:0)-Math.max(0,temp)/55));
    ice=clamp(ice+hours*(Math.max(0,-temp-1)/360-Math.max(0,temp)/135));
  }
  // A winter cold snap also closes an old channel saved by earlier versions.
  if(winter&&temperature<=0&&Number.isFinite(temperature)){
    ice=Math.max(ice,clamp(.8-temperature*.04));
    snow=Math.max(snow,clamp(-temperature*.12));
  }
  return {time:now,snow,ice,temperature,snowfall};
}
function updateSurface(card,now){
  const {kind,a,unavailable}=card.model;
  const winter=card.season==='winter';
  const temp=unavailable||a.temperature==null?NaN:Number(a.temperature);
  const celsius=a.temperature_unit==='°F'?(temp-32)/1.8:temp;
  const rate=({blizzard:.35,snowy:.16,'snowy-rainy':.05})[kind]||0;
  const place=card.cfg.entity==='weather.local'&&card.tvScale?
    ':'+Math.round(card.ha.config.latitude*10)+':'+Math.round(card.ha.config.longitude*10):'';
  const key='skyview:surface:1:'+card.cfg.entity+place;
  if(card.isPreview||card.cfg.preview_effects){
    card.surfaceKey=null;
    card.surface=surfaceAt(null,now,winter,celsius,rate);
    if(card.isPreview&&rate>0){
      // Preview compresses a few hours of snowfall into seconds.
      card.surface.snow=clamp(.15+Math.min(1,card.t/15)*.85);
    }
    return;
  }
  let previous=card.surfaceKey===key?card.surface:null;
  if(!previous){
    try{
      const data=JSON.parse(localStorage.getItem(key));
      if(data&&['time','snow','ice','snowfall'].every(k=>Number.isFinite(data[k])))previous=data;
    }catch{}
  }
  card.surfaceKey=key;
  card.surface=surfaceAt(previous,now,winter,celsius,rate);
  if(!card.lastStored||now-card.lastStored>60000||previous?.temperature!==celsius||previous?.snowfall!==rate){
    try{localStorage.setItem(key,JSON.stringify(card.surface))}catch{}
    card.lastStored=now;
  }
}
function loadPlate(card,key){
  card.plates??={};
  if(!card.plates[key]){
    const image=card.plates[key]=new Image();
    image.onload=()=>{card.layers=null;card.draw()};
    image.src=detailImages[key]??landscapes[key];
  }
  return card.plates[key];
}
function drawSurface(c,w,h,card){
  const {snow,ice}=card.surface;
  const winter=card.season==='winter';
  const bare=winter?loadPlate(card,'summer'):card.pic;
  if(!winter&&!snow&&!ice){c.drawImage(bare,0,0,w,h);return}
  const frozen=winter?card.pic:loadPlate(card,'winter');
  if(!bare.naturalWidth||!frozen.naturalWidth){c.drawImage(card.pic,0,0,w,h);return}
  c.drawImage(bare,0,0,w,h);
  if(!snow&&!ice)return;
  c.save();c.scale(w/620,h/365);
  // Snow accumulates on land independently of the moving ice edge.
  c.save();c.beginPath();c.rect(0,0,620,365);lakeOutline(c);c.clip('evenodd');
  c.globalAlpha=snow;c.drawImage(frozen,0,0,620,365);c.restore();
  if(ice>0){
    c.save();c.beginPath();lakeOutline(c);c.clip();
    c.beginPath();c.rect(0,0,620,365);openChannel(c,ice);c.clip('evenodd');
    c.globalAlpha=clamp(ice*4);c.drawImage(frozen,0,0,620,365);c.restore();
  }
  c.restore();
}
function snowMatte(surface){
  return Math.max(.74*surface.snow,surface.snowfall>=.16?.82:surface.snowfall>0?.36:0);
}
function powderOnIce(c,w,h,surface){
  const opacity=snowMatte(surface);
  if(!surface.ice||!opacity)return;
  c.save();c.scale(w/620,h/365);
  c.beginPath();lakeOutline(c);c.clip();
  c.beginPath();c.rect(0,0,620,365);openChannel(c,surface.ice);c.clip('evenodd');
  const g=c.createLinearGradient(0,298,0,365);
  g.addColorStop(0,'#b4c6da');g.addColorStop(1,'#e2ecf6');
  c.globalAlpha=opacity;c.fillStyle=g;c.fillRect(0,298,620,68);c.restore();
}
function lakeOutline(c){
  c.moveTo(142,305);c.lineTo(375,300);c.lineTo(404,306);
  c.lineTo(620,311);c.lineTo(620,365);c.lineTo(248,365);
  c.lineTo(230,342);c.lineTo(184,338);c.lineTo(139,320);c.closePath();
}
function channelEdge(v,ice,side){
  const mid=307+v*145+24*Math.sin(v*8);
  const half=(1-ice)*(195+v*93+14*Math.sin(v*21+side));
  return mid+side*half;
}
function openChannel(c,ice){
  if(ice>=1)return;
  // Both banks advance towards a winding centreline, including at the far end.
  for(const side of [-1,1]){
    for(let i=0;i<=36;i++){
      const v=side===-1?i/36:1-i/36;
      c.lineTo(channelEdge(v,ice,side),298+68*v);
    }
  }
  c.closePath();
}

