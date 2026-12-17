// Recover hour angle from horizontal coordinates. Fit rise and set to the
// panorama edges while keeping high summer arcs above low winter arcs.
function projectBody(az,alt,lat,w,h){
  const rad=tau/360,A=az*rad,H=alt*rad,L=lat*rad;
  const east=Math.cos(H)*Math.sin(A),north=Math.cos(H)*Math.cos(A);
  const dec=Math.asin(Math.max(-1,Math.min(1,Math.sin(H)*Math.sin(L)+north*Math.cos(L))));
  const angle=Math.atan2(-east,Math.sin(H)*Math.cos(L)-north*Math.sin(L));
  const half=Math.acos(Math.max(-1,Math.min(1,-Math.tan(L)*Math.tan(dec))));
  const u=clamp(.5+.5*angle/Math.max(.15,half));
  const arc=Math.sin(Math.PI*u);
  return {x:w*(.065+.87*u),y:h*(.417-.155*arc-.153*Math.sin(Math.max(0,H))),alt};
}
function lighting(model,lat,w,h){
  const {az,elev,luna,p,cover}=model;
  const sun=projectBody(az,elev,lat,w,h);
  const moon=projectBody(luna.azimuth*360/tau+180,luna.altitude*360/tau,lat,w,h);
  const above=clamp(Math.sin(elev*tau/360));
  const day=.48*clamp((elev+10)/14)+.52*Math.sqrt(above);
  const warm=Math.exp(-((elev-1)**2)/125)*(1-.83*cover);
  const direct=clamp((elev+1)/6)*(1-cover**1.65);
  const moonlight=clamp(moon.alt/9)*clamp(-elev/7)*(1-cover)*Math.sin(Math.PI*p)**2;
  // Reflected light follows the visible lunar disc, altitude and cloud attenuation.
  const ambient=clamp(.15+.34*moonlight+.93*day-.085*cover);
  const contrast=(1-.63*moonlight)*(1-cover*.8);
  return {sun,moon,day,warm,direct,moonlight,ambient,contrast};
}
function shadeTerrain(c,w,h,light){
  const {sun,moon,moonlight,direct,warm}=light;
  const strength=direct+.36*moonlight;
  if(strength<.005)return;
  const source=direct>0?sun:moon;
  const side=source.x/w, low=1-clamp(source.alt/65);
  c.save();
  c.scale(w/620,h/365);
  // Opposite faces of the valley receive different amounts of direct light.
  const wash=c.createLinearGradient(0,0,620,0);
  wash.addColorStop(0,'rgba(9,24,53,'+(.35*(1-side))+')');
  wash.addColorStop(1,'rgba(9,24,53,'+(.35*side)+')');
  c.globalAlpha=strength;c.fillStyle=wash;c.fillRect(0,0,620,300);
  const lit=c.createRadialGradient(side*620,source.y/h*365,1,side*620,source.y/h*365,335);
  lit.addColorStop(0,direct?rgb(mix([255,248,206],[255,153,67],warm)):'#b4e1ff');
  lit.addColorStop(1,'#ffd58200');
  c.globalAlpha=strength*(.22+.42*low);c.fillStyle=lit;c.fillRect(0,0,620,365);
  // Contact shadows start at the foot of the cabin and the shoreline trees.
  c.globalAlpha=strength*(.22+.13*low);
  for(const [x,y,height,width] of [[40,287,100,21],[114,294,64,13],[430,283,74,13],[470,278,69,11],[519,273,37,42],[582,287,82,17],[612,290,80,18]]){
    const dx=(x/620-side)*height*(.45+low*1.35);
    const dy=Math.min(298-y,height*(.075+.16*low));
    const shade=c.createLinearGradient(x,y,x+dx,y+dy);
    shade.addColorStop(0,'#000f29');shade.addColorStop(.76,'#061935aa');shade.addColorStop(1,'#0c1d3800');
    c.fillStyle=shade;c.beginPath();c.moveTo(x-width,y);
    c.lineTo(x+width,y);c.lineTo(x+dx+width*.38,y+dy);
    c.lineTo(x+dx-width*.38,y+dy);c.closePath();c.fill();
  }
  c.restore();
}
function sunbeams(c,w,h,light,cover,t,wind){
  const {sun,direct,warm}=light;
  const haze=direct*clamp(cover*4)*clamp((.9-cover)*4);
  if(haze<.01)return;
  c.save();c.translate(sun.x,sun.y);
  c.globalCompositeOperation='screen';
  const radius=h*.83;
  const g=c.createRadialGradient(0,0,0,0,0,radius);
  g.addColorStop(0,warm>.45?'#ffcd79':'#fff6dc');g.addColorStop(.92,'#ffecbe00');
  c.fillStyle=g;
  for(let i=0;i<36;i++){
    const a=1.57+(sun.x/w-.5)*1.5+Math.sin(31*i)*.93+.06*Math.sin(t*.14+i);
    const spread=.01+.08*(.5+.5*Math.sin(i*17));
    c.globalAlpha=haze*(.032+.046*Math.cos(t*(.14+.015*wind)+i*11)**2);
    c.beginPath();c.moveTo(0,0);c.arc(0,0,radius,a-spread,a+spread);c.fill();
  }
  c.restore();
}
function waterSpark(card,color){
  const cache=card.buffers.sparks??=new Map();
  if(cache.has(color))return cache.get(color);
  if(cache.size>7)cache.clear();
  const tile=document.createElement('canvas');tile.width=64;tile.height=20;
  const a=tile.getContext('2d');a.scale(3.2,1);
  const g=a.createRadialGradient(10,10,0,10,10,10);
  g.addColorStop(0,color);g.addColorStop(.22,color);g.addColorStop(1,'transparent');
  a.fillStyle=g;a.fillRect(0,0,20,20);
  cache.set(color,tile);return tile;
}
function lightPath(c,w,h,light,card,opacity){
  const {direct,moonlight,sun,moon,warm}=light;
  const solar=direct>.48*moonlight;
  const strength=opacity*(solar?direct:.48*moonlight);
  if(strength<.01||card.surface.ice>=1)return;
  const x=(solar?sun:moon).x/w*620;
  c.save();c.scale(w/620,h/365);
  clipLake(c,card.surface.ice);c.globalCompositeOperation='screen';
  const color=solar?rgb(mix([255,246,211],[255,166,71],warm)):'#b4ddff';
  const breeze=clamp(Math.abs(card.model.wind)/12);
  const t=card.t*breeze*1.9,spark=waterSpark(card,color);
  c.globalAlpha=.19*strength;
  c.drawImage(spark,x-38-50*breeze,265,76+100*breeze,153);
  for(let i=0;i<185;i++){
    const [u,v,z]=card.points[i],wave=Math.sin(i+t*(1+z*2));
    const spread=(9+v*29)*(1+1.6*breeze),off=2*u-1;
    const px=x+off*Math.abs(off)*spread+(1+6*breeze)*wave;
    const py=300+v*66+(.15+1.4*breeze)*wave;
    const width=(2+z*10)*(.5+v);
    c.globalAlpha=strength*(1-off*off)*(.1+.86*(.5+.5*Math.cos(t*2+i*19))**2);
    c.drawImage(spark,px-width*.5,py,width,.85+v*1.8);
  }
  c.restore();
}

