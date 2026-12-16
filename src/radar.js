// FR24 "Current in area" fixes use degrees, feet and knots. Keep all
// positions in kilometres east/north of HA until projecting the scene.
const radarEntity='sensor.flightradar24_current_in_area';
const radarCSS=`
#flight{position:absolute;z-index:2;right:3%;bottom:20%;width:min(50%,245px);box-sizing:border-box;padding:8px 10px;border:1px solid #ffffff36;border-radius:12px;background:#071e36d9;color:#fff;text-decoration:none;font:500 clamp(10px,2.4cqw,14px)/1.4 system-ui;box-shadow:0 3px 15px #09152835}
#weather.right~#flight{left:3%;right:auto}
#flight>*{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#flight small{color:#c3e9ff;font-size:.94em}
#flight:hover,#flight:focus-visible{background:#12375a;outline:1px solid #b1dbff}
`;
function radarMode(card){
  return !card.isPreview&&['live','mixed'].includes(card.cfg.flight_mode)?card.cfg.flight_mode:'decorative';
}
function radarNumber(value){
  return value==null||String(value).trim()===''?NaN:Number(value);
}
function radarLimit(cfg){
  return Math.max(1,Math.min(10,Math.floor(+cfg.flight_limit||3)));
}
function radarURL(f){
  const code=String(f.callsign||f.flight_number||'').trim().replace(/\s/g,'');
  const id=String(f.id||'');
  if(/^[a-z0-9_-]{1,16}$/i.test(code))return 'https://www.flightradar24.com/'+code+(/^[a-f0-9]{5,16}$/i.test(id)?'/'+id:'');
  return /^[a-f0-9]{5,16}$/i.test(id)?'https://www.flightradar24.com/'+id:null;
}
function radarPosition(f,now){
  const dt=Math.max(0,Math.min(50,(now-f.stamp)/1000));
  const residual=1-clamp((now-f.received)/4500);
  return [f.e+f.ve*dt+f.de*residual**2,f.n+f.vn*dt+f.dn*residual**2];
}
function readRadar(card,now){
  const {ha,cfg}=card;
  const sensor=ha.states[cfg.flight_entity||radarEntity];
  const fixes=sensor?.attributes?.flights;
  const lat=radarNumber(ha.config.latitude),lon=radarNumber(ha.config.longitude);
  const old=card.airTraffic||new Map(),next=new Map();
  card.airTraffic=next;card.lastRadar=sensor;
  if(!Array.isArray(fixes)||['unavailable','unknown'].includes(sensor.state)||!Number.isFinite(lat+lon))return;
  const stamp=Date.parse(sensor.last_updated||sensor.last_changed);
  if(!Number.isFinite(stamp)||now-stamp>90000||stamp-now>60000)return;
  for(const f of fixes){
    if(!f||Number(f.on_ground)===1||f.on_ground==='true')continue;
    const id=f.id||f.callsign||f.aircraft_registration||f.flight_number;
    const [a,b,h,s,course]=[f.latitude,f.longitude,f.altitude,f.ground_speed,f.heading].map(radarNumber);
    if(!id||!Number.isFinite(a+b+h+s+course)||Math.abs(a)>90||Math.abs(b)>180||h<=0||s<0||course<0||course>360)continue;
    const rad=tau/360,speed=s*1.852;
    const item={id,f,stamp,received:now,speed,alt:h*.3048,
      e:(wrap(b-lon+180,360)-180)*111.195*Math.cos(lat*rad),n:(a-lat)*111.195,
      ve:Math.sin(course*rad)*speed/3600,vn:Math.cos(course*rad)*speed/3600,de:0,dn:0,
      helicopter:/helicopter|вертол|rotorcraft/i.test(f.aircraft_category+' '+f.aircraft_model)||
        /^(R22|R44|R66|EC[0-9]{2}|H1[0-9]{2}|MI8|MI17|MI26|B06|B407|AS50|S76|A139)$/i.test(f.aircraft_code)};
    const last=old.get(id);
    if(last&&now-last.stamp<90000){
      const [x,y]=radarPosition(last,now),[u,v]=radarPosition(item,now);
      if(Math.hypot(x-u,y-v)<4){item.de=x-u;item.dn=y-v}
    }
    next.set(id,item);
  }
}
function projectTraffic(card,now){
  const {cfg}=card;
  const radius=Math.min(200,Math.max(1,+cfg.flight_radius||15));
  const angle=(Number.isFinite(radarNumber(cfg.view_azimuth))?+cfg.view_azimuth:90)*tau/360;
  const cos=Math.cos(angle),sin=Math.sin(angle),list=[];
  for(const item of card.airTraffic.values()){
    if(now-item.stamp>90000)continue;
    const [e,n]=radarPosition(item,now),distance=Math.hypot(e,n);
    const depth=e*sin+n*cos,side=e*cos-n*sin;
    if(distance>radius||(cfg.flight_front_only===true&&depth<0))continue;
    const dx=item.ve*cos-item.vn*sin,dy=item.ve*sin+item.vn*cos;
    const height=Math.max(.02,(item.alt-(+card.ha.config.elevation||0))/1000);
    const slant=Math.hypot(distance,height);
    const scale=Math.min(1.18,Math.max(.32,1.35/(1+slant*.084)));
    const direction=dx<0?-1:1;
    const pitch=Math.max(-.32,Math.min(.32,Math.atan2(dy*42,Math.abs(dx)*290)));
    const bearing=wrap(Math.round(Math.atan2(e,n)*8/tau),8);
    const compass=['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'][bearing];
    list.push({...item,distance,depth,scale,direction,pitch,compass,
      x:310+290*side/radius,y:127+42*depth/radius-86*height/slant,
      age:card.t,trail:item.alt>=8000&&item.speed>500&&card.model.cover<.75});
  }
  return list.sort((a,b)=>a.distance-b.distance).slice(0,radarLimit(cfg));
}
function updateTraffic(card){
  const link=card.el('#flight'),mode=radarMode(card),now=Date.now();
  card.liveFlights=[];
  if(mode!=='decorative'&&enabled(card,'aircraft')&&!card.model.unavailable){
    const sensor=card.ha.states[card.cfg.flight_entity||radarEntity];
    if(!card.airTraffic||card.lastRadar!==sensor)readRadar(card,now);
    card.liveFlights=projectTraffic(card,now);
  }
  const flights=card.liveFlights;
  if(!flights.length||card.cfg.flight_info===false){link.hidden=true;card.flightBanner=null;return}
  const keys=flights.map(v=>v.id).sort().join('|');
  if(card.flightBanner!==keys){card.flightBanner=keys;card.bannerSince=now;card.bannerSecond=null}
  const age=(now-card.bannerSince)/1000;
  if(age>=8*flights.length&&card.shadowRoot.activeElement!==link){link.hidden=true;return}
  if(card.bannerSecond===Math.floor(age)||card.shadowRoot.activeElement===link)return;
  card.bannerSecond=Math.floor(age);
  const v=flights[Math.min(flights.length-1,Math.floor(age/8))],f=v.f;
  const from=f.airport_origin_city||f.airport_origin_code_iata;
  const to=f.airport_destination_city||f.airport_destination_code_iata;
  const url=radarURL(f);
  link.hidden=false;
  if(url)link.href=url;else link.removeAttribute('href');
  link.children[0].textContent=[f.flight_number||f.callsign||f.aircraft_registration,f.aircraft_model||f.aircraft_code||(v.helicopter?'Вертолёт':'Самолёт')].filter(Boolean).join(' · ');
  link.children[1].textContent=from||to?(from||'…')+' → '+(to||'…'):'';
  link.children[2].textContent=Math.round(v.alt)+' м · '+Math.round(v.speed)+' км/ч · '+fmt(v.distance)+' км '+v.compass;
  link.title=[...link.children].map(e=>e.textContent).join(' · ');
}
function openAircraft(card,event){
  if(!card.liveFlights?.length||event.detail===0)return false;
  const r=card.el('#scene').getBoundingClientRect();
  const hit=card.liveFlights.find(v=>Math.hypot(event.clientX-r.left-r.width*v.x/620,event.clientY-r.top-r.height*v.y/365)<20);
  const url=hit&&radarURL(hit.f);
  if(!url)return false;
  window.open(url,'_blank','noopener,noreferrer');return true;
}
