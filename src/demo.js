// The preview is a separate, local Skyview instance with synthetic states.
const sceneList=[
  ['Звёзды и комета','summer','night','clear',4.9,5],
  ['Лодка и всплеск рыбы','summer','day','clear',8.55,3],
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
  ['Дальняя гроза','summer','sunset','lightning',5,6]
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
@media(max-width:390px){dialog .controls{padding:8px;gap:6px}dialog .pair{gap:6px}dialog header{padding:2px 10px 2px 15px}dialog select{margin-top:2px}dialog select,dialog button{font-size:13px;padding:0 5px}dialog .row{gap:5px}}
`;
function openDemo(host){
  if(host.el('dialog'))return;
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-label','Демонстрация погоды');
  dialog.innerHTML=`<header><strong>Демо погоды</strong><button id="close" class="icon" aria-label="Закрыть">×</button></header>
    <div id="preview" inert></div>
    <div class="controls">
      <div class="row"><button id="prev" class="icon" aria-label="Предыдущая сцена">‹</button>
        <select id="preset" aria-label="Готовая сцена"></select>
        <button id="next" class="icon" aria-label="Следующая сцена">›</button></div>
      <div class="pair">
        <label>Сезон<select id="seasonChoice"></select></label>
        <label>Время суток<select id="timeChoice"></select></label>
        <label>Погода<select id="weatherChoice"></select></label>
        <label>Фаза Луны<select id="moonChoice"></select></label>
      </div>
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
  const preview=document.createElement(tag);
  preview.isPreview=true;
  preview.el('#demoOpen').hidden=true;
  preview.el('#weather').tabIndex=-1;
  preview.setConfig({entity:'weather.preview',name:'Демо',preview_effects:true});
  el('preview').append(preview);
  let index=0,interval;
  function show(start){
    const [,elevation,azimuth]=times[time.value],night=time.value==='night';
    const state=weather.value==='clear'?(night?'clear-night':'sunny'):weather.value;
    const wind_speed=({windy:13,'windy-variant':10,blizzard:17,pouring:8,'lightning-rainy':9,fog:0.6})[state]??2;
    const cloud_coverage=({sunny:0,'clear-night':0,windy:14,partlycloudy:38,'windy-variant':67,fog:75})[state]??98;
    const temperature=({snowy:-5,blizzard:-13,'snowy-rainy':1,hail:6})[state]??
      ({spring:14,summer:25,autumn:10,winter:-6}[season.value]-(night?6:0));
    preview.t=start;
    preview.hass={config:host.ha.config,states:{
      'weather.preview':{state,attributes:{temperature,temperature_unit:'°C',humidity:Math.round(52+cloud_coverage*.42),wind_speed,wind_speed_unit:'m/s',cloud_coverage}},
      'sun.sun':{attributes:{elevation,azimuth,rising:azimuth<180}},
      'sensor.season':{state:season.value},
      'sensor.moon_phase':{state:phases[Number(phase.value)]}
    }};
  }
  function choose(i){
    index=wrap(i,sceneList.length);preset.value=String(index);
    const [,s,t,k,start,p]=sceneList[index];
    season.value=s;time.value=t;weather.value=k;phase.value=String(p);
    show(start);
  }
  function autoplay(on){
    clearInterval(interval);interval=null;
    if(on)interval=setInterval(()=>{if(!document.hidden)choose(index+1)},8000);
    el('auto').textContent=on?'Ⅱ Пауза':'▶ Автопоказ';
    el('auto').setAttribute('aria-pressed',String(on));
  }
  el('auto').onclick=()=>autoplay(!interval);
  el('prev').onclick=()=>{autoplay(false);choose(index-1)};
  el('next').onclick=()=>{autoplay(false);choose(index+1)};
  preset.onchange=()=>{autoplay(false);choose(Number(preset.value))};
  for(const control of [season,time,weather,phase])control.onchange=()=>{
    autoplay(false);preset.value='manual';
    show(weather.value.startsWith('lightning')?5:time.value==='night'?4.9:8.55);
  };
  function close(){
    autoplay(false);
    if(dialog.open)dialog.close();
    dialog.remove();host.closeDemo=null;host.run();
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


