const forecastCSS=`
#hourly{background:linear-gradient(155deg,#1d405f,#0a192d 75%);width:min(500px,94vw)}
#hourly header{padding:14px 16px 10px}
#hourly h2{margin:0;font:650 19px/1.3 system-ui}
#hourly small{display:block;color:#b8d5eb;margin-top:3px}
#hourly .hours{max-height:58dvh;overflow:auto;padding:0 16px}
#hourly .hour{display:grid;align-items:center;grid-template-columns:48px minmax(0,1fr) 64px 53px;gap:6px;border-top:1px solid #ffffff20;min-height:44px;font-variant-numeric:tabular-nums}
#hourly .hour span{display:block;text-align:right}
#hourly .hour span:last-child{color:#8edaff}
#hourly .legend{font-size:11px;color:#c1d9ec}
#hourly p{padding:8px 0 16px}
#hourly .more{margin:12px 16px;width:calc(100% - 32px)}
@media(max-width:390px){#hourly .hour{font-size:12px;grid-template-columns:40px minmax(0,1fr) 50px 42px}}
`;
function moreWeather(card){
  card.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:card.cfg.entity},bubbles:true,composed:true}));
}
async function hourlyForecast(card){
  if(card.cfg.hourly===false||!card.ha?.callWS)return moreWeather(card);
  if(card.closeForecast)return;
  const entity=card.cfg.entity,a=card.ha.states[entity]?.attributes??{};
  const box=document.createElement('dialog');
  box.id='hourly';box.setAttribute('aria-labelledby','hourTitle');
  box.innerHTML='<header><div><h2 id="hourTitle">Почасовой прогноз</h2><small></small></div><button aria-label="Закрыть">✕</button></header><div class="hours" aria-live="polite"><p>Загружаю прогноз…</p></div><button class="more">Открыть погоду в HA</button>';
  const list=box.querySelector('.hours');
  box.querySelector('small').textContent=card.cfg.name||a.friendly_name||entity;
  let timeout;
  function close(){
    clearTimeout(timeout);
    if(box.open)box.close();
    box.remove();card.closeForecast=null;card.run();
  }
  box.querySelector('header button').onclick=close;
  box.querySelector('.more').onclick=()=>{close();moreWeather(card)};
  box.oncancel=e=>{e.preventDefault();close()};
  box.onclick=e=>{e.stopPropagation();if(e.target===box)close()};
  card.closeForecast=close;card.shadowRoot.append(box);box.showModal();card.run();
  try{
    const reply=await Promise.race([
      card.ha.callWS({type:'call_service',domain:'weather',service:'get_forecasts',
        target:{entity_id:entity},service_data:{type:'hourly'},return_response:true}),
      new Promise((_,reject)=>{timeout=setTimeout(reject,12000)})
    ]);
    if(!box.open)return;
    const rows=reply?.response?.[entity]?.forecast?.filter(r=>Number.isFinite(Date.parse(r.datetime))).slice(0,24);
    if(!rows?.length)throw Error('empty');
    const time=new Intl.DateTimeFormat('ru-RU',{timeZone:card.ha.config.time_zone,hour:'2-digit',minute:'2-digit'});
    const row=(items,legend=false)=>{
      const line=document.createElement('div');line.className=legend?'hour legend':'hour';
      items.forEach((value,i)=>{
        const item=document.createElement(i<2?'div':'span');item.textContent=value;line.append(item);
      });
      list.append(line);
    };
    list.replaceChildren();row(['Время','Погода','Темп.','Осадки'],true);
    for(const r of rows)row([time.format(new Date(r.datetime)),conditions[r.condition]||r.condition||'—',
      r.temperature==null?'—':fmt(r.temperature)+(a.temperature_unit||'°'),
      r.precipitation_probability!=null?fmt(r.precipitation_probability)+'%':r.precipitation!=null?fmt(r.precipitation)+' '+(a.precipitation_unit||'мм'):'—']);
  }catch{
    if(box.open)list.textContent='Почасовой прогноз недоступен. Проверьте данные погодной интеграции в HA.';
  }finally{clearTimeout(timeout)}
}
