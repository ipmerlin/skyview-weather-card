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
  return {sun,moon,day,warm,direct,moonlight};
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
function lightPath(c,w,h,light,card){
  const {direct,moonlight,sun,moon,warm}=light;
  const strength=direct+.94*moonlight;
  if(strength<.01)return;
  const ice=card.season==='winter',x=(direct?sun:moon).x/w*620;
  c.save();c.scale(w/620,h/365);
  c.beginPath();
  if(ice){
    c.moveTo(292,305);c.lineTo(367,300);c.lineTo(390,310);
    c.lineTo(620,327);c.lineTo(620,365);c.lineTo(370,365);c.lineTo(396,334);
    c.lineTo(335,319);c.lineTo(250,311);
  }else{
    c.moveTo(134,305);c.lineTo(378,299);c.lineTo(412,306);
    c.lineTo(620,310);c.lineTo(620,365);c.lineTo(252,365);c.lineTo(152,323);
  }
  c.closePath();c.clip();c.globalCompositeOperation='screen';
  const color=direct?rgb(mix([255,244,198],[255,153,53],warm)):'#b4ddff';
  const pool=c.createRadialGradient(x,310,0,x,310,78);
  pool.addColorStop(0,color);pool.addColorStop(1,'#00000000');
  c.globalAlpha=.35*strength;c.fillStyle=pool;c.fillRect(0,297,620,70);
  const t=card.t*(1+Math.min(12,Math.abs(card.model.wind))*.12);
  for(let i=0;i<106;i++){
    const [u,v,z]=card.points[i],wave=Math.sin(i+t*(1+z*2));
    const px=x+(u-.5)*(28+v*80)+5*wave,py=300+v*66+.8*wave;
    c.globalAlpha=strength*(1-Math.abs(2*u-1))*(.48+.43*Math.cos(t*2+i));
    stroke(c,color,.6+v,px-2-z*8,py,px+2+z*8,py);
  }
  c.restore();
}
