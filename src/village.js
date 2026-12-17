function arrivalAge(card){
  return card.isPreview&&card.previewVisit?card.t:card.arrived==null?Infinity:card.t-card.arrived;
}
function driving(card){
  return enabled(card,'arrival')&&card.cfg.animate!==false&&!card.motion.matches&&arrivalAge(card)<5;
}
function steam(c,x,y,card,alpha){
  c.save();
  for(let i=0;i<10;i++){
    const f=wrap(card.t*.48+i*.1,1);
    c.globalAlpha=alpha*card.light.ambient*(1-f);
    flare(c,x+f*(card.model.wind*2+Math.sin(i)),y-f*19,3+6*f,'#d7e5ef93');
  }
  c.restore();
}
function arrival(c,card){
  const age=arrivalAge(card),k=loadPlate(card,'shore').naturalWidth/1254;
  if(!k||age>=13)return;
  const x=545+108*Math.pow(1-clamp(age/5),2);
  if(driving(card)){
    oval(c,x,286,21,2.4,'#080e1785');
    c.save();c.globalAlpha=card.light.ambient;
    c.drawImage(card.plates.shore,280*k,36*k,948*k,389*k,x-21,270,42,17.4);c.restore();
  }
  if(enabled(card,'arrival')&&age<6&&!card.motion.matches&&card.cfg.animate!==false){
    c.save();c.globalAlpha=clamp((6-age)*3);c.globalCompositeOperation='screen';
    const g=c.createLinearGradient(x-65,0,x-18,0);
    g.addColorStop(0,'#ffecaf00');g.addColorStop(1,'#ffedb7ad');
    c.fillStyle=g;c.beginPath();c.moveTo(x-19,280);c.lineTo(x-70,278);c.lineTo(x-70,291);c.lineTo(x-19,282);c.fill();
    flare(c,x-19,281,9,'#ffefb7');disc(c,x-19,281,1.3,'#fff');c.restore();
  }
  if(enabled(card,'exhaust')&&card.surface.temperature<0&&!card.motion.matches&&card.cfg.animate!==false)steam(c,(enabled(card,'arrival')?x:545)+21,285,card,clamp((13-age)/5));
}
function village(c,w,h,card){
  const {t,season,model:{elev,wind,kind},cabin,feature,isPreview,light:{day}}=card;
  const atlas=loadPlate(card,'village'),k=atlas.naturalWidth/1254;
  const fair=fairWeather(kind)&&Math.abs(wind)<9;
  const holiday=isPreview?card.previewHoliday:card.holiday;
  const photo=(sx,sy,sw,sh,x,y,width,height,flip=false)=>{
    if(!k)return;
    c.save();c.translate(x,y);if(flip)c.scale(-1,1);
    oval(c,0,0,width*.37,1,'#11192f67');
    c.globalAlpha=card.light.ambient;
    c.drawImage(atlas,sx*k,sy*k,sw*k,sh*k,-width/2,-height,width,height);
    c.restore();
  };
  c.save();c.scale(w/620,h/365);c.imageSmoothingQuality='high';
  if(enabled(card,'snowman')&&season==='winter'&&card.surface.snow>.42)photo(332,941,278,313,452,285,12,14);
  if(holiday&&enabled(card,'gifts'))photo(945,976,309,259,431,281,14,10);
  if(holiday&&enabled(card,'path')){
    for(let i=0;i<10;i++){
      const x=496-i*4+(i%2)*14,y=275+i*1.9;
      stroke(c,'#534239',.7,x,y,x,y-3);
      flare(c,x,y-3,6,'#ffae44bd');disc(c,x,y-3,1,'#ffe9a8');
    }
  }
  if(enabled(card,'balloons')&&(isPreview?feature==='balloons':card.cfg.birthday===card.local.date)){
    c.save();c.globalAlpha=card.light.ambient;
    for(let i=0;i<5;i++){
      const x=471+Math.sin(i*4)*6+Math.sin(t+i)*1.3+wind*.47,y=250+Math.cos(i*4)*5+Math.cos(t+i);
      stroke(c,'#eee8dfac',.45,473,278,x,y);
      const g=c.createRadialGradient(x-1,y-2,0,x,y,4.7);
      g.addColorStop(0,'#fff');g.addColorStop(.35,['#ff4765','#46ceff','#ffb438','#ee63cb','#53efb0'][i]);g.addColorStop(1,'#692d4999');
      oval(c,x,y,3.3,4.2,g);
    }
    c.restore();
  }
  if(cabin.light===null&&enabled(card,'windows')&&elev<5){
    for(const [x,delay] of [[499,0],[532,4]]){
      const on=clamp((5-elev-delay)*.55)*clamp((t-delay)*1.6);
      // Add only the warm glow. The photograph already contains the panes and frames.
      c.save();c.globalCompositeOperation='screen';
      c.globalAlpha=on*.3;flare(c,x,264,15,'#ffb044');c.restore();
    }
  }
  const occupied=cabin.present!==false;
  if(season==='summer'&&occupied&&fair&&elev>0&&enabled(card,'grill')&&(isPreview?feature==='grill':card.local.hour>=12&&card.local.hour<21)){
    photo(640,980,280,267,580,284,11,10);steam(c,580,276,card,.85);
  }
  if(occupied&&fair&&elev>0&&card.previewAnimal==null){
    if(enabled(card,'walker')){
      photo(6,1010,302,223,594,280,17,11);
      const age=isPreview?(feature==='walker'?wrap(t,16):99):wrap(t-32,eventInterval(card,'walker'));
      if(age<16){
        const back=age>8,f=clamp(Math.min(age,16-age)/7.6);
        c.save();c.globalAlpha=clamp(Math.min(age,16-age)*3);
        photo(313.5*Math.floor(age*6%4),back?314:0,313,311,503+83*f,279+2*Math.sin(f*Math.PI),16,16,back);c.restore();
      }
    }
    if(enabled(card,'dog')){
      const age=isPreview?(feature==='dog'?wrap(t,9):99):wrap(t-6,eventInterval(card,'dog'));
      if(age<9){
        const f=Math.sin(age*Math.PI/9);
        c.save();c.globalAlpha=clamp(f*6);
        photo(313.5*Math.floor(age*10%4),692,313,178,491+117*f,285+4*f,14,8,age>4.5);c.restore();
      }
    }
  }
  c.restore();
}
