// The preview is a separate, local Skyview instance with synthetic states.
const sceneList=[
  ['Звёзды и комета','summer','night','clear',4.9,5],
  ['Лодка и всплеск рыбы','summer','day','clear',8.55,3,2,null,null,'boat'],
  ['Коньки и дым из трубы','winter','day','clear',5,1],
  ['Стая птиц','spring','morning','clear',5,2],
  ['Волны на озере','autumn','day','windy',2,3],
  ['Гроза над озером','summer','night','lightning-rainy',5,4],
  ['Метель','winter','day','blizzard',1,5],
  ['Снег в сумерках','winter','sunset','snowy',1,6],
  ['Ливень','autumn','day','pouring',1,7],
  ['Туманный рассвет','spring','dawn','fog',2,0],
  ['Град','spring','day','hail',1,2],
  ['Закат в горах','autumn','sunset','partlycloudy',4,4],
  ['Полнолуние','winter','night','clear',1,4],
  ['Мокрый снег','winter','morning','snowy-rainy',1,3],
  ['Дождь','spring','day','rainy',1,7],
  ['Пасмурный день','winter','day','cloudy',2,0],
  ['Ветер и облака','autumn','morning','windy-variant',2,1],
  ['Дальняя гроза','summer','sunset','lightning',5,6],
  ['Новый год','winter','night','snowy',13,4],
  ['Туристы на берегу','summer','day','partlycloudy',4,3,7],
  ['Ночь у костра','summer','night','clear',4,4],
  ['Приезд на дачу','autumn','sunset','clear',2,2],
  ['Медведь у озера','winter','day','clear',4,2,2,0],
  ['Волк на берегу','winter','morning','partlycloudy',4,3,2,1],
  ['Лиса на снегу','winter','day','clear',4,2,2,2],
  ['Заяц-беляк','winter','day','cloudy',4,1,2,3],
  ['Лиса у полыньи','winter','day','clear',5,2,2,2,-2],
  ['Северное сияние','winter','night','clear',5,1],
  ['Лавина в горах','winter','day','clear',2.8,2],
  ['Пролёт самолёта','summer','day','clear',5,2],
  ['Вертолёт над долиной','autumn','morning','clear',8,3],
  ['Серые вороны','winter','day','clear',5,1,2,null,null,'crows'],
  ['Большие синицы','winter','morning','clear',5,1,2,null,null,'tits'],
  ['Лебеди с птенцами','spring','day','clear',29,2,2,null,null,'swans'],
  ['Светлячки','summer','night','clear',4,3,1,null,null,'fireflies'],
  ['Дымка над водой','summer','dawn','clear',2,3,1,null,null,'mist'],
  ['Радуга после дождя','spring','morning','partlycloudy',2,3,2,null,null,'rainbow'],
  ['Листопад','autumn','day','clear',3,2,5],
  ['Снег с ветвей','winter','day','cloudy',1,3,8],
  ['Сосульки','winter','morning','clear',1,2,1,null,null,'icicles'],
  ['За дровами','winter','day','clear',3,2,2,null,null,'walker'],
  ['Собака во дворе','spring','day','clear',2,2,2,null,null,'dog'],
  ['Мангал','summer','day','clear',3,2,2,null,null,'grill'],
  ['Млечный Путь и спутник','summer','night','clear',14,0],
  ['День рождения','spring','day','clear',4,2,2,null,null,'balloons'],
  ['Морозный приезд','winter','sunset','clear',1,3,2,null,null,'arrival'],
  ['Новогодний салют','winter','night','clear',1.45,0,2,null,null,'fireworks']
];
const seasonLabels={winter:'Зима',spring:'Весна',summer:'Лето',autumn:'Осень'};
const times={dawn:['Рассвет',2,86],morning:['Утро',10,112],day:['День',52,166],sunset:['Закат',2,258],night:['Ночь',-25,315]};
const demoCSS=`
#demoOpen{position:absolute;right:9px;top:7px;z-index:1;padding:0 10px;display:flex;align-items:center;gap:6px;min-height:42px;border:0;border-radius:22px;background:transparent;color:#fff;cursor:pointer;font:600 13px system-ui}
#demoOpen span{background:#071c36a8;padding:6px 11px;border-radius:18px;border:1px solid #ffffff47}
#demoOpen:hover span{background:#081c36}
#demoOpen[hidden]{display:none}
#demoOpen:focus-visible,dialog :focus-visible{outline:2px solid #89dbff;outline-offset:1px}
dialog{color-scheme:dark;box-sizing:border-box;width:min(560px,96vw);max-width:96vw;max-height:94vh;max-height:94dvh;border:1px solid #ffffff26;border-radius:22px;background:#102035;color:#f5f9ff;padding:0;box-shadow:0 22px 90px #03091399;font:500 14px/1.3 system-ui;overscroll-behavior:contain}
dialog::backdrop{background:#020a17ab;backdrop-filter:blur(5px)}
dialog header,dialog .row{display:flex;align-items:center;justify-content:space-between;gap:8px}
dialog header{padding:6px 12px 6px 17px}
dialog strong{font-size:16px}
dialog button,dialog select{cursor:pointer;min-width:0;min-height:42px;box-sizing:border-box;border-radius:12px;border:1px solid #ffffff20;background:#1d344e;color:inherit;font:inherit;padding:0 9px}
dialog button:hover{background:#2c4968}
dialog button:disabled{opacity:.55}
dialog .icon{width:42px;flex-shrink:0;font:24px/1 system-ui}
dialog #close{border:none;background:transparent}
dialog #preview{display:block;height:auto;pointer-events:none}
dialog .controls{display:grid;gap:12px;padding:14px}
dialog .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
dialog label{font-size:12px;color:#b6c8dd;min-width:0}
dialog select{display:block;width:100%;margin-top:4px;color:#fff;font-size:14px;text-overflow:ellipsis}
dialog #preset{flex:1;margin:0;font-weight:600}
dialog #back{background:#a6e2ff;color:#092341;font-weight:650;flex:1}
dialog #auto[aria-pressed=true]{background:#325775}
dialog #cycle{font-size:13px;border-color:#76d3ff70;color:#bcecff}
dialog #timeline:not([hidden]){display:flex;align-items:center;gap:8px}
dialog #timeline:not([hidden])+.row{display:none}
dialog #seek{flex:1;min-width:0;accent-color:#9ae1ff}
dialog #clock{font-variant-numeric:tabular-nums}
dialog #play{min-width:44px}
dialog #breeze{flex:1;min-width:0;accent-color:#9ae1ff;margin:0 10px;height:26px}
dialog #windValue{min-width:68px;text-align:right;font-variant-numeric:tabular-nums}
@media(max-height:620px){dialog #preview skyview-weather-card{--preview-min:200px}}
@media(max-width:390px){dialog .controls{padding:8px;gap:6px}dialog .pair{gap:6px}dialog header{padding:2px 10px 2px 15px}dialog select{margin-top:2px}dialog select,dialog button{font-size:13px;padding:0 5px}dialog .row{gap:5px}}
`;
function openDemo(host,fullscreen=false){
  if(host.el('dialog'))return;
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-label','Демонстрация погоды');
  dialog.innerHTML=`<header><strong>Демо погоды</strong><button id="cycle" aria-pressed="false">Сутки за 60 с</button><button id="close" class="icon" aria-label="Закрыть">×</button></header>
    <div id="preview" inert></div>
    <div class="controls">
      <div id="timeline" hidden>
        <button id="play" aria-label="Пауза">Ⅱ</button>
        <input id="seek" type="range" min="0" max="1440" step="1" value="0" aria-label="Солнечное время">
        <output id="clock" for="seek">00:00</output>
      </div>
      <div class="row"><button id="prev" class="icon" aria-label="Предыдущая сцена">‹</button>
        <select id="preset" aria-label="Готовая сцена"></select>
        <button id="next" class="icon" aria-label="Следующая сцена">›</button></div>
      <div class="pair">
        <label>Сезон<select id="seasonChoice"></select></label>
        <label>Время суток<select id="timeChoice"></select></label>
        <label>Погода<select id="weatherChoice"></select></label>
        <label>Фаза Луны<select id="moonChoice"></select></label>
      </div>
      <label class="row">Ветер<input id="breeze" type="range" min="0" max="22" step="0.5" value="2">
        <output id="windValue" for="breeze"></output></label>
      <div class="row"><button id="auto" aria-pressed="false">▶ Автопоказ</button>
        <button id="back">К погоде HA</button></div>
    </div>`;
  const el=id=>dialog.querySelector('#'+id);
  const preset=el('preset'),season=el('seasonChoice'),time=el('timeChoice'),weather=el('weatherChoice'),phase=el('moonChoice');
  sceneList.forEach(([label],i)=>preset.add(new Option(label,i)));
  const manual=new Option('Своя сцена','manual');manual.disabled=true;preset.add(manual);
  for(const [key,label] of Object.entries(seasonLabels))season.add(new Option(label,key));
  for(const [key,[label]] of Object.entries(times))time.add(new Option(label,key));
  weather.add(new Option('Ясно','clear'));
  for(const [key,label] of Object.entries(conditions)){
    if(!['sunny','clear-night','exceptional'].includes(key))weather.add(new Option(label,key));
  }
  names.forEach((name,i)=>phase.add(new Option(name,i)));
  const preview=fullscreen?host:document.createElement(tag);
  preview.isPreview=true;
  if(!fullscreen){
  preview.el('#weather').tabIndex=-1;
  preview.setConfig({entity:'weather.preview',name:'Демо',preview_effects:true});
  el('preview').append(preview);
  }else el('back').textContent='На весь экран';
  let index=0,interval,manualWind;
  function show(start,position){
    const [,elevation,azimuth]=position??times[time.value],night=elevation<0;
    let state=weather.value==='clear'?(night?'clear-night':'sunny'):weather.value;
    const wind_speed=manualWind??({windy:13,'windy-variant':10,blizzard:17,pouring:8,'lightning-rainy':9,fog:.5})[state]??2;
    el('breeze').value=String(wind_speed);
    el('windValue').textContent=wind_speed?fmt(wind_speed)+' м/с':'Штиль';
    const cloud_coverage=({sunny:0,'clear-night':0,windy:14,partlycloudy:38,'windy-variant':67,fog:75})[state]??98;
    if(wind_speed<7&&state==='windy')state=night?'clear-night':'sunny';
    if(wind_speed<7&&state==='windy-variant')state='partlycloudy';
    if(wind_speed<10&&state==='blizzard')state='snowy';
    const cooling=position?3+3*Math.cos((minutes-180)*tau/1440):(night?6:0);
    const temperature=({snowy:-5,blizzard:-13,'snowy-rainy':1,hail:6})[state]??
      ({spring:14,summer:25,autumn:10,winter:preview.winterTemp??-6}[season.value]-cooling);
    if(start!=null)preview.t=start;
    if(fullscreen){
      preview.cfg.entity='weather.preview';
      preview.cfg.name='Демо';
    }
    preview.hass={config:host.ha.config,states:{
      'weather.preview':{state,attributes:{temperature,temperature_unit:'°C',humidity:Math.round(52+cloud_coverage*.42),wind_speed,wind_speed_unit:'m/s',cloud_coverage}},
      'sun.sun':{attributes:{elevation,azimuth,rising:position?minutes<720:azimuth<180}},
      'sensor.season':{state:season.value},
      'sensor.moon_phase':{state:phases[Number(phase.value)]}
    }};
  }
  function choose(i){
    endCycle();
    index=wrap(i,sceneList.length);preset.value=String(index);
    preview.feature=sceneList[index][9];
    preview.tracks=[];
    preview.previewVisit=preview.feature==='arrival'||sceneList[index][0]==='Приезд на дачу';
    preview.previewFlight=({'Пролёт самолёта':'jet','Вертолёт над долиной':'helicopter'})[sceneList[index][0]];
    preview.showAurora=sceneList[index][0]==='Северное сияние';
    preview.showAvalanche=sceneList[index][0]==='Лавина в горах';
    if(fullscreen)dialog.classList.toggle('left',preview.showAvalanche);
    preview.previewHoliday=preview.feature==='fireworks'||sceneList[index][0]==='Новый год';
    const [,s,t,k,start,p,wind,animal]=sceneList[index];
    preview.previewAnimal=animal;
    preview.winterTemp=sceneList[index][8];
    manualWind=wind;
    season.value=s;time.value=t;weather.value=k;phase.value=String(p);
    show(start);
  }
  function autoplay(on){
    clearInterval(interval);interval=null;
    if(on)interval=setInterval(()=>{if(!document.hidden)choose(index+1)},8000);
    el('auto').textContent=on?'Ⅱ Пауза':'▶ Автопоказ';
    el('auto').setAttribute('aria-pressed',String(on));
  }
  let minutes=0,playing=false,cycleFrame,previous,lastUpdate;
  const active=()=>!el('timeline').hidden;
  function paintTime(){
    const total=Math.floor(minutes);
    const label=[Math.floor(total/60),total%60].map(n=>String(n).padStart(2,'0')).join(':');
    el('clock').textContent=label;el('seek').value=String(total);
    el('seek').setAttribute('aria-valuetext',label);
    const {latitude:lat,longitude:lon}=host.ha.config;
    // Local solar time on a representative day of the selected season.
    const month=({winter:0,spring:3,summer:6,autumn:9}[season.value]+(lat<0?6:0))%12;
    const date=new Date(Date.UTC(new Date().getUTCFullYear(),month,15,12)-lon*240000);
    const noon=astro.getTimes(date,lat,lon).solarNoon.getTime();
    const sun=astro.getPosition(new Date(noon+(minutes-720)*60000),lat,lon);
    const elevation=sun.altitude*360/tau;
    const lag=Number(phase.value)/8;
    const angle=(minutes/1440-.5-lag)*tau;
    const tilt=lat*tau/360;
    // Approximate lunar declination from the solar declination and demo phase.
    const decl=Math.asin(Math.sin(sun.altitude)*Math.sin(tilt)-Math.cos(sun.altitude)*Math.cos(tilt)*Math.cos(sun.azimuth))*Math.cos(lag*tau);
    preview.cycleMoon={
      altitude:Math.asin(Math.sin(tilt)*Math.sin(decl)+Math.cos(tilt)*Math.cos(decl)*Math.cos(angle)),
      azimuth:Math.atan2(Math.sin(angle),Math.sin(tilt)*Math.cos(angle)-Math.cos(tilt)*Math.tan(decl))
    };
    time.value=elevation< -6?'night':elevation<6?(minutes<720?'dawn':'sunset'):minutes<720&&elevation<12?'morning':'day';
    show(null,[null,elevation,sun.azimuth*360/tau+180]);
  }
  function tick(now){
    if(!playing)return;
    if(previous!=null)minutes=Math.min(1440,minutes+(now-previous)*1440/60000);
    previous=now;
    if(now-lastUpdate>=80||minutes===1440){paintTime();lastUpdate=now}
    if(minutes>=1440)setPlaying(false);
    else cycleFrame=requestAnimationFrame(tick);
  }
  function setPlaying(on){
    cancelAnimationFrame(cycleFrame);playing=on;
    el('play').textContent=on?'Ⅱ':'▶';
    el('play').setAttribute('aria-label',on?'Пауза':'Продолжить');
    previous=null;lastUpdate=0;
    if(on){
      if(minutes>=1440)minutes=0;
      cycleFrame=requestAnimationFrame(tick);
    }
  }
  function resetFeature(){
    if(fullscreen)dialog.classList.remove('left');
    preview.feature=null;preview.previewFlight=null;preview.previewVisit=false;
    preview.showAurora=false;preview.showAvalanche=false;preview.previewHoliday=false;
    preview.previewAnimal=null;preview.tracks=[];preview.winterTemp=undefined;
  }
  function endCycle(){
    setPlaying(false);preview.cycleMoon=null;time.disabled=false;
    el('timeline').hidden=true;el('cycle').textContent='Сутки за 60 с';
    el('cycle').setAttribute('aria-pressed','false');
  }
  el('cycle').onclick=()=>{
    if(active()){endCycle();show(4);return}
    resetFeature();autoplay(false);preset.value='manual';minutes=0;time.disabled=true;
    el('timeline').hidden=false;el('cycle').textContent='К сценам';
    el('cycle').setAttribute('aria-pressed','true');
    paintTime();setPlaying(true);
  };
  el('play').onclick=()=>setPlaying(!playing);
  el('seek').oninput=()=>{setPlaying(false);minutes=Number(el('seek').value);paintTime()};
  const visibility=()=>{previous=null};
  document.addEventListener('visibilitychange',visibility);
  el('auto').onclick=()=>{if(active())choose(index);autoplay(!interval)};
  el('prev').onclick=()=>{autoplay(false);choose(index-1)};
  el('next').onclick=()=>{autoplay(false);choose(index+1)};
  preset.onchange=()=>{autoplay(false);choose(Number(preset.value))};
  el('breeze').oninput=()=>{
    autoplay(false);preset.value='manual';
    manualWind=Number(el('breeze').value);
    if(active())paintTime();else show(null);
  };
  for(const control of [season,time,weather,phase])control.onchange=()=>{
    if(control===weather)manualWind=undefined;
    resetFeature();
    autoplay(false);preset.value='manual';
    if(active()){paintTime();return}
    show(weather.value.startsWith('lightning')?5:time.value==='night'?4.9:8.55);
  };
  function close(){
    document.removeEventListener('visibilitychange',visibility);endCycle();
    autoplay(false);
    if(dialog.open)dialog.close();
    dialog.remove();host.closeDemo=null;host.run();
  }
  if(fullscreen){
    host.disposeControls=close;
    dialog.oncancel=e=>{e.preventDefault();dialog.close()};
    el('close').onclick=el('back').onclick=()=>dialog.close();
    host.shadowRoot.append(dialog);
    dialog.showModal();
    const m=host.model;
    season.value=host.season;
    time.value=m.elev<0?'night':'day';
    weather.value=['sunny','clear-night'].includes(m.kind)?'clear':m.kind;
    phase.value=String(Math.round(m.p*8)%8);
    manualWind=Math.abs(m.wind);
    el('breeze').value=String(manualWind);
    el('windValue').textContent=fmt(manualWind)+' м/с';
    index=sceneList.findIndex(row=>host.feature?row[9]===host.feature:
      host.showAurora?row[0]==='Северное сияние':row[1]===season.value&&row[2]===time.value&&row[3]===weather.value&&!row[9]&&row[7]==null);
    preset.value=index<0?'manual':String(index);
    if(index<0)index=0;
    preset.focus();
    return;
  }
  host.closeDemo=close;
  dialog.oncancel=e=>{e.preventDefault();close()};
  dialog.onclose=()=>{if(dialog.isConnected)close()};
  el('close').onclick=el('back').onclick=close;
  dialog.onclick=e=>{e.stopPropagation();if(e.target===dialog){
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  }};
  host.shadowRoot.append(dialog);
  host.run();dialog.showModal();choose(0);
}


