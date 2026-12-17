// Individual layers are opt-out. Intervals are seconds of active animation.
const options={
  waves:'Рябь и волны',trees:'Деревья и трава на ветру',smoke:'Дым из трубы',stars:'Звёзды',
  rays:'Лучи солнца',bolt:'Молнии',precipitation:'Осадки и порывы ветра',fog:'Туман и снежная пелена',
  birds:'Птицы',swans:'Лебеди с птенцами',fireflies:'Светлячки',mist:'Утренняя дымка',
  rainbow:'Радуга после дождя',leaves:'Листопад',branches:'Осыпающийся снег',
  icicles:'Сосульки',tracks:'Следы зверей',rings:'Круги от дождя',
  walker:'Поход за дровами',dog:'Собака',snowman:'Снеговик',grill:'Мангал',
  arrival:'Проезд и фары автомобиля',exhaust:'Пар из выхлопной трубы',windows:'Вечерние огни в окнах',
  galaxy:'Млечный Путь',satellite:'Спутники',stormcloud:'Грозовые тучи',distant:'Зарницы',
  peaks:'Подсветка вершин',reflection:'Отражение сияния',fireworks:'Новогодний салют',
  gifts:'Подарки',path:'Праздничная подсветка дорожки',balloons:'Воздушные шары',
  wildlife:'Звери',skaters:'Конькобежцы',aircraft:'Самолёты и вертолёты',camp:'Лагерь на берегу',
  boat:'Лодка',fish:'Рыба',aurora:'Северное сияние',avalanche:'Лавина',comet:'Комета',
  meteor:'Падающие звёзды',glass:'Капли на стекле',decor:'Ёлка и гирлянда'
};
const intervals={wildlife:97,aircraft:113,birds:47,comet:163,meteor:30,fish:39,
  avalanche:193,aurora:151,walker:134,dog:73,satellite:91,swans:145};
function enabled(card,key){
  return card.cfg.effects!==false&&card.cfg['show_'+key]!==false;
}
function eventInterval(card,key){
  const n=Number(card.cfg[key+'_interval']);
  return Number.isFinite(n)&&n>=30?Math.max(key==='aurora'?45:key==='swans'?40:30,n):intervals[key];
}
function clockParts(now,timeZone){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const fields=Object.fromEntries(parts.map(({type,value})=>[type,value]));
  return {date:fields.month+'-'+fields.day,hour:+fields.hour,minute:+fields.minute};
}
function observeScene(card,now,old){
  const {model:m,cfg,t}=card;
  card.local=clockParts(now,card.ha.config.time_zone);
  const same=card.lastWeather===cfg.entity;
  if(!same){
    card.rainedAt=card.thawedAt=card.frozenAt=null;
    card.tracks=[];card.transition=null;
  }
  card.lastWeather=cfg.entity;
  if(!card.isPreview&&same&&old&&old.kind!==m.kind&&!card.motion.matches&&cfg.animate!==false&&cfg.smooth_weather!==false&&card.visible){
    const from=card.el('#scene'),snapshot=document.createElement('canvas');
    snapshot.width=from.width;snapshot.height=from.height;
    if(snapshot.width&&snapshot.height){
      const ctx=snapshot.getContext('2d');
      ctx.drawImage(from,0,0);
      for(const layer of from.parentNode.querySelectorAll('.motion'))ctx.drawImage(layer,0,0,from.width,from.height);
      card.transition={snapshot,start:t,subject:card.lakeSubject};
    }
  }
  const temp=card.surface.temperature;
  if(['rainy','pouring','lightning-rainy','snowy-rainy'].includes(m.kind))card.rainedAt=now.getTime();
  if(temp>0){card.thawedAt=now.getTime();card.frozenAt=null}
  if(temp<0&&card.thawedAt&&now-card.thawedAt<86400000)card.frozenAt??=now.getTime();
  card.rainbow=card.rainedAt!=null&&now-card.rainedAt<1800000;
  card.icicles=!card.isPreview&&card.frozenAt!=null&&now-card.frozenAt<172800000&&temp<0;
  if(card.cabin.present&&card.previousPresent===false&&same&&!card.motion.matches&&cfg.animate!==false)card.arrived=t;
  if(!card.cabin.present||!same)card.arrived=null;
  card.previousPresent=card.cabin.present;
}
function blendScene(c,w,h,card){
  if(!card.transition)return;
  const opacity=1-clamp((card.t-card.transition.start)/2.4);
  if(!opacity||card.motion.matches||card.cfg.animate===false){card.transition=null;return}
  c.save();c.globalAlpha=opacity*opacity*(3-2*opacity);
  c.drawImage(card.transition.snapshot,0,0,w,h);c.restore();
}
