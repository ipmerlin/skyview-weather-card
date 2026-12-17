const tag = 'skyview-weather-card';
const conditions = {
  sunny:'Солнечно', 'clear-night':'Ясно', cloudy:'Пасмурно', partlycloudy:'Переменная облачность',
  fog:'Туман', hail:'Град', lightning:'Гроза', 'lightning-rainy':'Гроза с дождём',
  pouring:'Ливень', rainy:'Дождь', snowy:'Снег', 'snowy-rainy':'Мокрый снег',
  windy:'Ветрено', 'windy-variant':'Ветер и облака', exceptional:'Особые условия', blizzard:'Метель'
};
const phases = ['new_moon','waxing_crescent','first_quarter','waxing_gibbous','full_moon','waning_gibbous','last_quarter','waning_crescent'];
const names = ['Новолуние','Растущий серп','Первая четверть','Растущая Луна','Полнолуние','Убывающая Луна','Последняя четверть','Убывающий серп'];
const clamp = n => Math.min(1,Math.max(0,n));
const tau = 2*Math.PI;
const wrap = (v,m) => ((v%m)+m)%m;
const mix = (a,b,f) => a.map((v,i)=>Math.round(v+(b[i]-v)*f));
const rgb = a => 'rgb('+a.join(',')+')';
const fmt = n => Number(n).toLocaleString('ru',{maximumFractionDigits:1});
function disc(ctx,x,y,r,color) {
  ctx.fillStyle=color;
  ctx.beginPath(); ctx.arc(x,y,r,0,tau); ctx.fill();
}
// Project the terminator onto a textured lunar disc. The same finished
// canvas is used in the sky and in the phase indicator.
function lunarDisc(card,p,south){
  const image=loadPlate(card,'moon');
  if(!image.naturalWidth)return null;
  if(card.lunar?.phase===p&&card.lunar.south===south)return card.lunar.canvas;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=192;
  const c=canvas.getContext('2d');
  c.translate(96,96);
  if(south)c.rotate(Math.PI);
  c.beginPath();c.arc(0,0,96,0,tau);c.clip();
  // Crop within the limb of the embedded photograph.
  c.drawImage(image,-104,-103,212,210);
  c.fillStyle='#fffae842';c.fillRect(-96,-96,192,192);
  const sign=p<=.5?1:-1,cos=Math.cos(p*tau);
  // Fade the texture into the actual sky across the terminator. Pixel
  // coordinates are independent of the rotation applied to the photograph.
  const pixels=c.getImageData(0,0,192,192);
  const side=south?-sign:sign;
  for(let y=0;y<192;y++){
    const edge=Math.sqrt(96**2-(y-95.5)**2);
    const softness=Math.min(9,edge*(1-Math.abs(cos))*.65);
    for(let x=0;x<192;x++){
      const distance=side*(x-95.5)-edge*cos;
      const u=softness>0?clamp(.5+distance/softness):Number(p!==0);
      pixels.data[4*(y*192+x)+3]*=u*u*(3-2*u);
    }
  }
  c.putImageData(pixels,0,0);
  card.lunar={phase:p,south,canvas};
  return canvas;
}

// Periodic fractal noise lets the clouds cross the viewport without a seam.
let field;
function clouds() {
  if(field) return field;
  field=document.createElement('canvas');
  field.width=768; field.height=256;
  const ctx=field.getContext('2d'), pixels=ctx.createImageData(768,256);
  const values=new Float32Array(768*256);
  for(let size=128;size>=2;size/=2){
    const w=768/size,h=256/size;
    const grid=Float32Array.from({length:w*h},()=>Math.random()-.5);
    const at=(x,y)=>grid[(y%h)*w+x%w];
    const smooth=x=>x*x*(3-2*x);
    for(let i=0;i<values.length;i++){
      const u=i%768/size,v=Math.floor(i/768)/size;
      const x=Math.floor(u),y=Math.floor(v),a=smooth(u-x),b=smooth(v-y);
      values[i]+=Math.pow(size/128,.65)*((1-b)*((1-a)*at(x,y)+a*at(x+1,y))+b*((1-a)*at(x,y+1)+a*at(x+1,y+1)));
    }
  }
  values.forEach((v,i)=>{
    const light=225-90*v;
    // Fade the lower edge of each cloud layer into the distant valley.
    const fade=clamp((255-Math.floor(i/768))/40);
    pixels.data.set([light,light+6,light+14,255*clamp(.45+1.85*v)*fade],4*i);
  });
  ctx.putImageData(pixels,0,0);
  return field;
}
function currentSeason(hass,cfg,date){
  const state=hass.states[cfg.season_entity]?.state;
  if(Object.hasOwn(landscapes,state))return state;
  const month=Number(new Intl.DateTimeFormat('en',{month:'numeric',timeZone:hass.config.time_zone}).format(date));
  const shift=hass.config.latitude<0?2:0;
  return ['winter','spring','summer','autumn'][(Math.floor(month/3)+shift)%4];
}
function sample(hass,cfg,date) {
  const state=hass.states[cfg.entity], a=state?.attributes||{};
  const sun=hass.states[cfg.sun_entity], s=sun?.attributes||{};
  const {latitude:lat,longitude:lon}=hass.config;
  const pos=astro.getPosition(date,lat,lon), luna=astro.getMoonPosition(date,lat,lon);
  const elev=Number(s.elevation??pos.altitude*360/tau), az=Number(s.azimuth??(pos.azimuth*360/tau+180));
  const rising=s.rising??(az<180);
  const phase=phases.indexOf(hass.states[cfg.moon_entity]?.state);
  const p=phase<0?astro.getMoonIllumination(date).phase:phase/8;
  const wind=Number(a.wind_speed)||0;
  const windUnit={'km/h':1/3.6,mph:.44704,kn:.51444,'ft/s':.3048}[a.wind_speed_unit]??1;
  const speed=wind*windUnit;
  const gust=Math.max(0,Number(a.wind_gust_speed)||0)*windUnit;
  let kind=state?.state;
  if(kind==='snowy' && speed>=cfg.blizzard_speed) kind='blizzard';
  const unavailable=!kind||['unknown','unavailable'].includes(kind);
  const storm=kind?.startsWith('lightning');
  const cover=clamp((a.cloud_coverage??({sunny:0,'clear-night':0,partlycloudy:46,windy:20}[kind]??95))/100);
  return {a,kind,unavailable,storm,cover,p,gust,south:lat<0,elev,az,luna,
    phase:names[Math.round(p*8)%8],
    period:elev < -6?'Ночь':elev<6?(rising?'Рассвет':'Закат'):rising&&elev<12?'Утро':'День',
    wind:(Number(a.wind_bearing)<180?-1:1)*(a.wind_speed==null&&kind?.startsWith('windy')?7:Math.max(0,speed))};
}

class Skyview extends HTMLElement {
  static getConfigElement(){return document.createElement('skyview-weather-editor')}
  static getStubConfig(hass){
    return {entity:hass?.states?.['weather.home']?'weather.home':Object.keys(hass?.states||{}).find(k=>k.startsWith('weather.'))||'weather.home'};
  }
  setConfig(config){
    this.cfg={entity:'weather.home',sun_entity:'sun.sun',moon_entity:'sensor.moon_phase',season_entity:'sensor.season',blizzard_speed:10,...config};
    this.airTraffic=null;this.flightBanner=null;
    const showDemo=this.cfg.demo===true&&!this.isPreview;
    this.el('#demoOpen').hidden=!showDemo;
    this.el('#title').style.maxWidth=showDemo?'calc(100% - 78px)':'100%';
    if(!showDemo)this.closeDemo?.();
    this.refresh();
  }
  getCardSize(){return 5}
  getGridOptions(){return {columns:12,rows:5,min_rows:4,min_columns:6}}
  constructor(){
    super();
    const root=this.attachShadow({mode:'open'});
    root.innerHTML=`<style>
      :host{display:block;height:100%}ha-card{position:relative;display:block;overflow:hidden;height:100%;background:#10233b;container-type:inline-size}
      #weather{cursor:pointer;isolation:isolate;width:100%;height:100%;min-height:var(--preview-min,clamp(240px,59cqw,430px));position:relative;display:flex;flex-direction:column;align-items:flex-start;text-align:left;border:0;color:white;background:#12243d;padding:clamp(16px,5cqw,32px);font:500 clamp(13px,3.55cqw,19px)/1.25 system-ui;text-shadow:0 1px 5px #09193270}
      #weather:focus-visible{outline:3px solid white;outline-offset:-4px}
      #scene,.motion,#weather:before{position:absolute;inset:0;width:100%;height:100%;z-index:-2}
      #weather:before{content:'';z-index:-1;background:linear-gradient(90deg,#07172f94,transparent 70%),linear-gradient(0deg,#020f21df,transparent 29%)}
      #weather.right{align-items:flex-end;text-align:right}
      #weather.right:before{transform:scaleX(-1)}
      #weather.right+#demoOpen{left:9px;right:auto}
      #temp{font-size:clamp(49px,15cqw,106px);font-weight:350;letter-spacing:-.055em;line-height:1.04;margin:2.5cqw 0 1cqw}
      #title{font-weight:600;letter-spacing:.015em;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
      footer,span{display:flex;align-items:center;gap:6px}
      footer{margin-top:auto;padding-top:20px;gap:4cqw;width:100%;flex-wrap:wrap;font-size:clamp(12px,3cqw,17px)}
      svg{width:1.25em;height:1.25em;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}#phase{margin-left:auto}
      @container(max-width:370px){#phase b{display:none}}b{font-weight:inherit}
      ${demoCSS}${forecastCSS}${radarCSS}</style><ha-card><button type="button" id="weather"><canvas id="scene" aria-hidden="true"></canvas>
      <div id="title"></div><div id="temp"></div><div id="condition"></div>
      <footer><span><svg viewBox="0 0 24 24"><path d="M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2Z"/></svg><b id="humidity"></b></span>
      <span><svg viewBox="0 0 24 24"><path d="M3 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h10a3 3 0 1 1-3 3"/></svg><b id="speed"></b></span>
      <span id="phase"><canvas width="48" height="48" style="width:22px;height:22px"></canvas><b></b></span></footer>
    </button><button type="button" id="demoOpen" hidden aria-haspopup="dialog" aria-label="Открыть демо погоды"><span>▷ Демо</span></button><a id="flight" target="_blank" rel="noopener noreferrer" hidden><strong></strong><span></span><small></small></a></ha-card>`;
    this.el=sel=>root.querySelector(sel);
    this.el('#demoOpen').onclick=e=>{
      e.stopPropagation();
      if(this.ha&&this.cfg?.demo===true&&!this.isPreview)openDemo(this);
    };
    this.el('#weather').onclick=e=>{if(!this.isPreview&&!openAircraft(this,e))hourlyForecast(this)};
    this.pic=new Image();
    this.motion=matchMedia('(prefers-reduced-motion: reduce)');
    this.watch=new IntersectionObserver(([entry])=>{this.visible=entry.isIntersecting;this.run()});
    this.resize=new ResizeObserver(()=>this.draw());
    this.points=Array.from({length:350},()=>[Math.random(),Math.random(),Math.random()]);
    this.t=0;
  }
  connectedCallback(){
    this.watch.observe(this);this.resize.observe(this.el('button'));
    document.addEventListener('visibilitychange',this.run);
    this.motion.addEventListener('change',this.run);
    this.timer=setInterval(()=>this.refresh(),30000);
    this.radarTimer=setInterval(()=>{
      if(this.visible&&!document.hidden&&!this.closeDemo&&!this.closeForecast&&this.model&&
        (this.motion.matches||this.cfg.animate===false)&&radarMode(this)!=='decorative')this.draw();
    },2000);
    this.refresh();
  }
  disconnectedCallback(){
    this.closeForecast?.();this.closeDemo?.();this.watch.disconnect();this.resize.disconnect();clearInterval(this.timer);clearInterval(this.radarTimer);
    document.removeEventListener('visibilitychange',this.run);
    this.motion.removeEventListener('change',this.run);
    cancelAnimationFrame(this.frame);
  }
  set hass(value){
    const c=this.cfg, old=this.ha;
    this.ha=value;
    if(c&&old&&radarMode(this)!=='decorative'&&old.states[c.flight_entity||radarEntity]!==value.states[c.flight_entity||radarEntity]&&this.visible)this.draw();
    if(c&&(!old||old.config!==value.config||[c.entity,c.sun_entity,c.moon_entity,c.season_entity,...(c.home_integration===true?[c.light_entity,c.heating_entity,c.outdoor_light_entity,c.presence_entity]:[])].some(k=>old.states[k]!==value.states[k]))) this.refresh();
  }
  refresh(){
    if(!this.ha||!this.cfg)return;
    const now=new Date(), season=currentSeason(this.ha,this.cfg,now);
    this.season=season;
    this.festive=this.isPreview?season==='winter'&&this.previewHoliday:isHoliday(now,this.ha.config.time_zone);
    this.pic=loadPlate(this,season);
    const oldModel=this.model;
    this.layers=null; const m=this.model=sample(this.ha,this.cfg,now);
    this.cabin=cabinState(this);
    updateSurface(this,now.getTime());
    observeScene(this,now,oldModel);
    this.holiday=this.festive;
    this.festive=this.festive&&enabled(this,'decor');
    if(this.isPreview){
      m.luna=this.cycleMoon??{altitude:m.elev<0 ? .72 : -1,azimuth:-.5};
    }
    const a=m.unavailable?{}:m.a;
    this.el('#title').textContent=[this.cfg.name??'Дом',m.period].filter(Boolean).join('  ·  ');
    this.el('#temp').textContent=a.temperature==null?'—':fmt(a.temperature)+(a.temperature_unit==='°C'?'°':a.temperature_unit||'°');
    this.el('#condition').textContent=m.unavailable?'Нет данных · '+this.cfg.entity:conditions[m.kind]||m.kind;
    this.el('#humidity').textContent=a.humidity==null?'—':fmt(a.humidity)+'%';
    this.el('#speed').textContent=a.wind_speed==null?'—':fmt(a.wind_speed)+' '+({'km/h':'км/ч','m/s':'м/с'}[a.wind_speed_unit]??a.wind_speed_unit??'');
    this.el('#phase b').textContent=this.el('#phase').title=m.phase;
    this.el('#phase').setAttribute('aria-label',m.phase);
    this.run();
  }
  run=()=>{
    cancelAnimationFrame(this.frame);
    if(this.closeForecast||this.closeDemo||!this.isConnected||!this.visible||document.hidden||!this.model){this.lastFrame=null;return}
    this.draw();
    if(this.motion.matches||this.cfg.animate===false)return;
    let last=this.lastFrame??performance.now(),due=last;
    const tick=now=>{
      if(this.motion.matches||this.closeForecast||this.closeDemo||!this.isConnected||!this.visible||document.hidden||this.cfg.animate===false)return;
      if(now>last&&(!this.cfg.eco||now>=due-1)){
        this.t+=Math.min(.1,(now-last)/1000);
        this.lastFrame=last=now;due=Math.max(due+1000/30,now);
        this.draw();
      }
      this.frame=requestAnimationFrame(tick);
    };
    this.frame=requestAnimationFrame(tick);
  };
  backdrop(w,h,d){
    const {elev,az,luna,p,south,cover,storm}=this.model;
    const light=this.light=lighting(this.model,this.ha.config.latitude,w,h);
    const {day,warm:glow}=light;
    const source=elev>=-1?light.sun:p>0?light.moon:null;
    this.el('#weather').classList.toggle('right',!!source&&source.alt>=-1&&cover<.95&&source.x<w*.42);
    const make=(key,width=w*d,height=h*d,scale=d)=>{
      const c=this.buffers[key]??=document.createElement('canvas');
      if(c.width!==Math.floor(width)||c.height!==Math.floor(height)){
        c.width=width;c.height=height;
      }
      const ctx=c.getContext('2d');
      ctx.setTransform(1,0,0,1,0,0);
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      ctx.clearRect(0,0,c.width,c.height);ctx.scale(scale,scale);return ctx;
    };
    this.buffers??={};
    if(this.tvScale)this.buffers.sky=this.el('#scene');
    const sky=make('sky'),land=make('land');
    const shade=(night,noon,dusk)=>mix(mix(night,noon,day+.065*light.moonlight),dusk,glow);
    const gradient=sky.createLinearGradient(0,0,0,h*.66);
    gradient.addColorStop(0,rgb(mix(shade([6,14,40],[19,111,194],[60,68,124]),shade([19,31,53],[88,109,133],[81,83,103]),cover)));
    gradient.addColorStop(.63,rgb(shade([24,49,89],[137,209,249],[255,144,90])));
    gradient.addColorStop(1,rgb(shade([62,94,134],[243,250,255],[255,222,140])));
    sky.fillStyle=gradient;sky.fillRect(0,0,w,h);
    if(enabled(this,'galaxy'))milkyWay(sky,w,h,this);
    this.moonDisk=null;
    const lunar=lunarDisc(this,p,south);
    const icon=this.el('#phase canvas').getContext('2d');
    icon.clearRect(0,0,48,48);
    if(Math.min(p,1-p)<.04){
      icon.beginPath();icon.arc(24,24,20,0,tau);
      icon.strokeStyle='#c2d6ee90';icon.lineWidth=2;icon.stroke();
    }
    if(lunar)icon.drawImage(lunar,3,3,42,42);
    const body=({x,y,alt},isMoon)=>{
      if(alt< -1)return;
      const r=Math.min(w,h)*(isMoon?.061:.054);
      if(isMoon&&elev>=-1&&Math.hypot(light.sun.x-x,light.sun.y-y)<2.2*r)return;
      sky.globalAlpha*=clamp((alt+1)/2);
      const halo=sky.createRadialGradient(x,y,0,x,y,r*7);
      halo.addColorStop(0,isMoon?'#c5deff77':'#fffde5');
      halo.addColorStop(.18,isMoon?'#afccfe35':'#fff4c995');
      halo.addColorStop(1,'#ffffff00');
      const opacity=sky.globalAlpha;
      if(isMoon)sky.globalAlpha*=Math.sin(Math.PI*p)**2;
      sky.fillStyle=halo;sky.fillRect(0,0,w,h);
      sky.globalAlpha=opacity;
      if(isMoon){this.moonDisk={x,y,r};sky.drawImage(lunar,x-r,y-r,2*r,2*r)}
      else disc(sky,x,y,r,'#fffff6');
    };
    if(lunar&&p!==0&&cover<.95){
      sky.globalAlpha=1-day*.72;
      body(light.moon,true);
      sky.globalAlpha=1;
    }
    if(cover<.95) body(light.sun,false);
    if(this.cfg.show_stars!==false&&elev<0&&cover<.85) for(const [u,v,z] of this.points){
      const x=u*w,y=v*h*.64,m=this.moonDisk;
      if(m&&Math.hypot(x-m.x,y-m.y)<m.r+1)continue;
      disc(sky,x,y,z*.9,'rgba(255,255,255,'+(.85*clamp(-elev/9)*light.contrast)+')');
    }
    let fir=null;
    if(this.pic.naturalWidth){
      drawSurface(land,w,h,this);
      if(!this.gpu)powderOnIce(land,w,h,this.surface);
      fir=prepareFir(land,w,h,this);
      valleyVisibility(land,w,h,this);
      woodpile(land,w,h,this);
      snowman(land,w,h,this);
      shoreObjects(land,w,h,this);
      const power=windowPower(this);
      if(power<1)darkWindows(land,w,h,day,this.surface.ice,1-power,this.buffers);
      land.globalCompositeOperation='source-atop';
      land.fillStyle='rgba(3,17,48,'+(.72*(1-day)+.13*cover-.18*light.moonlight)+')';
      land.fillRect(0,0,w,h);
      land.fillStyle='rgba(245,121,59,'+glow*.23+')';
      land.fillRect(0,0,w,h);
      shadeTerrain(land,w,h,light);
      if(enabled(this,'peaks'))alpenglow(land,w,h,this);
      land.globalCompositeOperation='lighter';
      // Retain reflected skylight on glass, metal and fabric at small display sizes.
      land.globalAlpha=.22*light.ambient;
      shoreObjects(land,w,h,this);
      snowman(land,w,h,this,true);
      shoreLighting(land,w,h,this);
      land.globalAlpha=power*(this.cabin.light===null ? .85*(1-day):.92);
      if(land.globalAlpha>0){
        land.save();
        land.globalCompositeOperation='source-over';
        land.globalAlpha*=.92;
        land.drawImage(cabinGlass(this),1310*w/1672,655*h/941,151*w/1672,52*h/941);
        land.restore();
      }
      for(const [x,y,r] of [[1346,682,36],[1436,684,25],[1349,850,42]]){
        if(y>800&&this.surface.ice>0)continue;
        land.save();
        land.scale(w/1672,h/941);
        if(y<800){
          land.globalAlpha*=.16;
          land.translate(0,y*.28);land.scale(1,.72);
        }
        const light=land.createRadialGradient(x,y,0,x,y,r*1.6);
        light.addColorStop(0,'#ffb838');
        light.addColorStop(.5,'#ff801067');
        light.addColorStop(1,'#ff700000');
        land.fillStyle=light;
        land.fillRect(x-2*r,y-2*r,4*r,4*r);
        land.restore();
      }
    }
    const cloud=make('cloud',768,256,1);

    cloud.drawImage(clouds(),0,0);
    cloud.globalCompositeOperation='source-atop';
    cloud.fillStyle='rgba(10,25,48,'+Math.min(.9,.79*(1-day)-.14*light.moonlight+.25*cover+(storm?.24:0))+')';
    cloud.fillRect(0,0,768,256);
    this.layers={sky:sky.canvas,land:land.canvas,cloud:cloud.canvas,fir};
  }
  draw(){
    if(!this.model||!this.isConnected)return;
    const canvas=this.el('#scene'), w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    if(this.isPreview&&this.surface.snowfall>0&&this.surface.snow<1){
      const snow=clamp(.15+this.t/15*.85);
      if(snow>=1||snow-this.surface.snow>.025){
        this.surface.snow=snow;
        this.layers=null;
      }
    }
    const d=Math.min(devicePixelRatio,this.cfg.eco?1:2);
    this.swim=swanProgress(this);
    const visitors=summerVisitors(this);
    if(visitors!==this.visitors){
      this.visitors=visitors;
      this.layers=null;
    }
    // A weather snapshot can still contain the previous occupants of the lake.
    const lakeSubject=this.swim!=null?'swans':visitors==='boat'?'boat':null;
    if(this.transition?.subject&&lakeSubject&&this.transition.subject!==lakeSubject)this.transition=null;
    this.lakeSubject=lakeSubject;
    if(this.wasDriving!==driving(this)){this.wasDriving=driving(this);this.layers=null}
    if(!this.layers||canvas.width!==Math.floor(w*d)||canvas.height!==Math.floor(h*d)){
      if(canvas.width!==Math.floor(w*d)||canvas.height!==Math.floor(h*d)){canvas.width=w*d;canvas.height=h*d}
      this.backdrop(w,h,d);
    }
    const {sky,cloud,land}=this.layers;
    let c=canvas.getContext('2d');
    // Keep the landscape and sky at native UHD resolution. Only transparent
    // motion planes need clearing and repainting on every display refresh.
    const planes=this.tvScale && this.layers;
    if(planes&&!planes.air){
      const size=this.cfg.eco?1:2;
      const plane=key=>{
        const node=this.buffers[key]??=document.createElement('canvas');
        if(node.width!==w*size||node.height!==h*size){node.width=w*size;node.height=h*size}
        return node;
      };
      planes.air=plane('airPlane');planes.front=plane('frontPlane');
      const stack=[planes.air,land,planes.front];
      for(const node of stack){node.className='motion';node.setAttribute('aria-hidden','true')}
      if(canvas.nextSibling!==planes.air)canvas.after(...stack);
    }
    const clear=node=>{
      const ctx=node.getContext('2d'),scale=node.width/w;
      ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
      return ctx;
    };
    const {wind,kind:k,storm,cover,elev}=this.model,t=this.t;
    if(planes)c=clear(planes.air);
    else {c.setTransform(d,0,0,d,0,0);c.drawImage(sky,0,0,w,h)}
    updateTraffic(this);
    this.auroraStrength=0;
    sceneEffects(c,w,h,this,'sky');
    const drift=wind*1.6+Math.sign(wind||1)*1.8;
    for(let i=0;i<3&&cover>0;i++){
      const span=w*(1.6-i*.2), x=wrap(t*drift*(1+i*.36)+i*239,span);
      c.globalAlpha=clamp(cover*1.55-i*.33);
      c.drawImage(cloud,x-span,-i*h*.09,span+.5,h*.8);
      c.drawImage(cloud,x,-i*h*.09,span,h*.8);
    }
    c.globalAlpha=1;
    if(this.cfg.effects!==false&&!this.model.unavailable)skyWeather(c,w,h,this);
    if(this.cfg.show_rays!==false)sunbeams(c,w,h,this.light,cover,t,wind);
    sceneEffects(c,w,h,this,'air');
    const flash=storm&&this.cfg.show_bolt!==false?lightning(c,w,h,this):0;
    if(planes)c=clear(planes.front);
    else c.drawImage(land,0,0,w,h);
    // Winter flocks cross the valley in front of the slopes but behind nearby firs.
    if(this.season==='winter'){
      if(this.cfg.effects!==false&&!this.model.unavailable&&enabled(this,'avalanche'))avalanche(c,w,h,this);
      sceneEffects(c,w,h,this,'valley');
    }
    drawTrees(c,w,h,this);
    if(this.cfg.effects!==false){
      if(enabled(this,'trees'))vegetation(c,w,h,this);
    }
    if(this.festive)holidayTree(c,w,h,this);
    const waves=enabled(this,'waves')?ripples(c,w,h,this,land):0;
    if(waves<1)lightPath(c,w,h,this.light,this,1-waves);
    if(this.festive)treeReflection(c,w,h,this);
    shoreReflections(c,w,h,this);
    sceneEffects(c,w,h,this,'lake');
    if(this.cabin.present){c.save();c.scale(w/620,h/365);arrival(c,this);c.restore()}
    shoreDetails(c,w,h,this);
    if(this.cfg.effects!==false&&!this.model.unavailable){
      nature(c,w,h,this);
      village(c,w,h,this);
    }
    const blizzard=k==='blizzard', snow=k==='snowy'||blizzard, mixed=k==='snowy-rainy';
    const rain=['rainy','pouring','lightning-rainy'].includes(k);
    if((k==='fog'||blizzard)&&this.cfg.show_fog!==false){
      const haze=c.createLinearGradient(0,0,0,h);
      haze.addColorStop(0,'#b3c9d015');haze.addColorStop(.58,'#b4c6d9bb');haze.addColorStop(1,'#b4c6d922');
      c.globalAlpha=.12+.88*this.light.ambient;c.fillStyle=haze;c.fillRect(0,0,w,h);c.globalAlpha=1;
    }
    if(flash){
      c.fillStyle='rgba(215,228,255,'+(.34*flash)+')';c.fillRect(0,0,w,h);
    }
    const gust=1+.22*Math.sin(t*1.6);
    const air=wind*15*gust;
    const count=this.cfg.show_precipitation===false?0:blizzard||k==='pouring'?350:snow||rain||mixed||k==='hail'?132:Math.abs(wind)>5?28:0;
    c.save();c.globalAlpha=Math.min(1,this.light.ambient+.06+flash*.6);
    for(let i=0;i<count;i+=this.cfg.eco?2:1){
      const [u,v,z]=this.points[i], depth=.25+z;
      const flake=snow||(mixed&&(this.cfg.eco?i%4:i%2)===0);
      const dy=flake?52:k==='hail'?360:rain||mixed?510:5;
      const x=wrap(u*w+depth*(wind*15*t-2*wind*Math.cos(t*1.6))+(flake?10*Math.sin(t*2+i):0),w+40)-20;
      const y=wrap(v*h+t*dy*depth,h+40)-20;
      if(flake||k==='hail'){
        disc(c,x,y,depth*1.65,'rgba(245,251,255,'+(.28+z*.55)+')');
      }else{
        c.strokeStyle='rgba(234,247,255,'+((rain||mixed?.35:.14)*depth)+')';
        c.lineWidth=.85*depth;c.beginPath();c.moveTo(x,y);
        c.lineTo(x+air*depth*.037,y+dy*depth*.037);c.stroke();
      }
    }
    if(rain&&enabled(this,'glass'))glassRain(c,w,h,this,k==='pouring');
    else this.drops=null;
    c.restore();blendScene(c,w,h,this);
  }
}
if(!customElements.get(tag)){
  customElements.define(tag,Skyview);
  (window.customCards??=[]).push({type:tag,name:'Skyview Weather Card',description:'Погода, Солнце и Луна над горным озером',preview:true});
}








