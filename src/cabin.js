// Home Assistant loads this editor on demand. Preserve any extra YAML options.
class SkyviewEditor extends HTMLElement {
  constructor(){
    super();
    this.form=document.createElement('ha-form');
    this.form.computeLabel=field=>field.label;
    this.form.addEventListener('value-changed',event=>{
      event.stopPropagation();
      const config={...this.config,...event.detail.value};
      for(const field of this.form.schema){
        if(!Object.hasOwn(event.detail.value,field.name))delete config[field.name];
      }
      this.setConfig(config);
      this.dispatchEvent(new CustomEvent('config-changed',{detail:{config},bubbles:true,composed:true}));
    });
  }
  connectedCallback(){this.replaceChildren(this.form)}
  set hass(hass){this.form.hass=hass}
  setConfig(config){
    this.config=config;
    const entity=(name,label,domain)=>({name,label,selector:{entity:{domain}}});
    const toggle=(name,label)=>({name,label,selector:{boolean:{}}});
    this.form.schema=[
      {...entity('entity','Погода','weather'),required:true},
      {name:'name',label:'Название',selector:{text:{}}},
      entity('sun_entity','Солнце','sun'),
      entity('moon_entity','Фаза Луны','sensor'),
      entity('season_entity','Время года','sensor'),
      toggle('home_integration','Связать домик с умным домом'),
      ...(config.home_integration===true?[
        entity('light_entity','Свет в окнах',['light','switch','input_boolean','binary_sensor']),
        entity('outdoor_light_entity','Уличное освещение · фонари',['light','switch','input_boolean','binary_sensor']),
        entity('presence_entity','Присутствие на даче · автомобиль',['person','device_tracker','zone','group','binary_sensor','input_boolean']),
        entity('heating_entity','Отопление · дым из трубы',['climate','switch','input_boolean','binary_sensor'])
      ]:[]),
      {name:'flight_mode',label:'Пролёты',selector:{select:{mode:'dropdown',options:[
        {value:'decorative',label:'Декоративные'},{value:'live',label:'Только Flightradar24'},
        {value:'mixed',label:'Смешанные'}]}}},
      ...(['mixed','live'].includes(config.flight_mode)?[
        entity('flight_entity','Flightradar24 · Рейсы в зоне','sensor'),
        {name:'view_azimuth',label:'Вид из окна · 0° С, 90° В, 180° Ю, 270° З',selector:{number:{min:0,max:359,step:1,mode:'box'}}},
        {name:'flight_radius',label:'Радиус, км',selector:{number:{min:1,max:200,step:1,mode:'box'}}},
        {name:'flight_limit',label:'Максимум воздушных судов',selector:{number:{min:1,max:10,step:1,mode:'box'}}},
        toggle('flight_front_only','Только со стороны окна'),
        toggle('flight_info','Показывать данные рейса')
      ]:[]),
      toggle('animate','Анимация'),toggle('effects','Дополнительные эффекты'),
      toggle('hourly','Почасовой прогноз по нажатию'),
      toggle('smooth_weather','Плавная смена погоды'),toggle('eco','Экономия ресурсов'),
      {name:'birthday',label:'День рождения · ММ-ДД',selector:{text:{}}},
      toggle('demo','Показывать кнопку «Демо»'),
      toggle('detail_settings','Настроить эффекты по отдельности'),
      ...(config.detail_settings?Object.entries(options).map(([key,label])=>toggle('show_'+key,label)):[]),
      toggle('timing_settings','Настроить интервалы событий'),
      ...(config.timing_settings?Object.keys(intervals).map(key=>({name:key+'_interval',label:options[key]+' · интервал, с',
        selector:{number:{min:key==='aurora'?45:key==='swans'?40:30,max:3600,step:1,mode:'box'}}})):[])
    ];
    this.form.data={flight_mode:'decorative',flight_entity:radarEntity,view_azimuth:90,flight_radius:15,flight_limit:3,flight_info:true,flight_front_only:false,
      hourly:true,smooth_weather:true,eco:false,
      ...(config.detail_settings?Object.fromEntries(Object.keys(options).map(k=>['show_'+k,true])):{}),
      ...(config.timing_settings?Object.fromEntries(Object.entries(intervals).map(([k,v])=>[k+'_interval',v])):{}),
      animate:true,effects:true,home_integration:false,demo:false,...config};
  }
}
function cabinState(card){
  const cfg=card.cfg;
  const enabled=cfg.home_integration===true&&!card.isPreview;
  const read=id=>{
    if(!enabled||!id)return null;
    const item=card.ha.states[id];
    if(!item||['unknown','unavailable'].includes(item.state))return null;
    if(id.startsWith('zone.'))return /^\d+$/.test(item.state)?Number(item.state)>0:null;
    if(item.state==='home'||item.state==='not_home')return item.state==='home';
    if(id.startsWith('climate.')){
      if(item.state==='off')return false;
      const action=item.attributes?.hvac_action;
      return action&&action!=='unavailable'&&action!=='unknown'?action==='heating':null;
    }
    return item.state==='on'?true:item.state==='off'?false:null;
  };
  const visit=card.isPreview&&card.previewVisit;
  return {light:visit?true:read(cfg.light_entity),heating:read(cfg.heating_entity),
    outdoor:visit?true:read(cfg.outdoor_light_entity),present:visit?true:read(cfg.presence_entity)};
}
function windowPower(card){
  if(card.cabin.light!==null)return card.cabin.light?1:0;
  return clamp((6-card.model.elev)/4);
}
function darkWindows(c,w,h,day,ice,amount,buffers){
  // Cool the amber highlights in the cached landscape, retaining the actual
  // muntins, glass detail and slight seasonal shifts in the window outlines.
  const offset=c.canvas.cropTop||0,sx=c.canvas.width/1672,sy=(c.canvas.height+offset)/941;
  const left=Math.floor(1310*sx),top=Math.floor(655*sy);
  const patch=c.getImageData(left,top-offset,Math.ceil(151*sx),Math.ceil(52*sy));
  const pixels=patch.data;
  for(let j=0;j<patch.height;j++)for(let i=0;i<patch.width;i++){
    const x=(left+i+.5)/sx,y=(top+j+.5)/sy;
    const edge=x<1390?Math.min(x-1310,1383-x,y-655,707-y):Math.min(x-1409,1461-x,y-661,705-y);
    if(edge<=0)continue;
    const n=(j*patch.width+i)*4,r=pixels[n],g=pixels[n+1],b=pixels[n+2];
    const weight=amount*clamp(edge/9)*clamp((r-b-18)/56);
    const lum=(r*.32+g*.58+b*.1)*(.35+.16*day);
    pixels[n]+=weight*(lum*.73-r);
    pixels[n+1]+=weight*(lum*.96-g);
    pixels[n+2]+=weight*(lum*1.17-b);
  }
  c.putImageData(patch,left,top-offset);
  if(ice>=1)return;
  c.save();c.scale(w/1672,h/941);
  // Suppress the amber reflection baked into the original water texture.
  c.scale(1672/620,941/365);clipLake(c,ice);c.scale(620/1672,365/941);
  // Neutralize only amber pixels so the daytime lake retains its texture.
  const wx=Math.floor(1278*sx),wy=Math.floor(792*sy)-offset;
  const water=c.getImageData(wx,wy,Math.ceil(224*sx),c.canvas.height-wy);
  const a=water.data;
  for(let i=0;i<a.length;i+=4){
    const warm=amount*clamp((a[i]-a[i+2]-18)/56);
    if(!warm)continue;
    const value=a[i]*.32+a[i+1]*.58+a[i+2]*.1;
    a[i]+=warm*(value*.73-a[i]);
    a[i+1]+=warm*(value*.96-a[i+1]);
    a[i+2]+=warm*(value*1.17-a[i+2]);
  }
  const tile=buffers.windowWater??=document.createElement('canvas');
  if(tile.width!==water.width||tile.height!==water.height){tile.width=water.width;tile.height=water.height}
  tile.getContext('2d').putImageData(water,0,0);
  c.setTransform(1,0,0,1,0,0);
  c.drawImage(tile,wx,wy);
  c.restore();
}
if(!customElements.get('skyview-weather-editor'))customElements.define('skyview-weather-editor',SkyviewEditor);


// Recover the lit glass from the same seasonal blend as the cabin, before night shading.
function cabinGlass(card){
  const tile=card.buffers.glass??=document.createElement('canvas');
  const key=[card.season,card.surface.snow,card.pic.naturalWidth,
    card.plates?.summer?.naturalWidth,card.plates?.winter?.naturalWidth].join('/');
  if(tile.glassKey===key)return tile;
  tile.width=302;tile.height=104;
  const c=tile.getContext('2d',{willReadFrequently:true});
  c.setTransform(2,0,0,2,-2620,-1310);
  drawSurface(c,1672,941,card);
  const patch=c.getImageData(0,0,tile.width,tile.height),p=patch.data;
  for(let n=0;n<p.length;n+=4){
    const x=1310+(n/4%tile.width+.5)/2,y=655+(Math.floor(n/4/tile.width)+.5)/2;
    const front=x<1390;
    const edge=front?Math.min(x-1315,1374-x,y-660,706-y):Math.min(x-1416,1456-x,y-665,704-y);
    const r=p[n],g=p[n+1],b=p[n+2];
    // Keep dark timber and cold highlights out of the emissive layer.
    p[n+3]*=clamp(edge/6)*clamp((r-82)/118)*clamp((g-40)/85)*clamp((r-b)/50);
    p[n+1]=g*(front?1.06:.98);
    p[n+2]=b*.8+g*(front?.32:.24);
  }
  c.putImageData(patch,0,0);
  tile.glassKey=key;
  return tile;
}
