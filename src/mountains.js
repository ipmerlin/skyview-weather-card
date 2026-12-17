// Screen blending preserves the stars. A moving light mask brightens
// successive folds of the curtain without stretching the image.
function aurora(c,card){
  const {t,isPreview,showAurora}=card;
  if(isPreview&&!showAurora)return;
  const age=isPreview?t:t-8;
  if(age<0)return;
  const f=wrap(age,isPreview?24:eventInterval(card,'aurora'))/(isPreview?24:39);
  if(f>=1)return;
  const image=loadPlate(card,'aurora');
  if(!image.naturalWidth)return;
  const field=card.auroraCanvas??=document.createElement('canvas');
  if(field.width!==960){field.width=960;field.height=384}
  const a=field.getContext('2d');
  a.globalCompositeOperation='copy';
  a.drawImage(skyTexture(card,image,'auroraCutout'),0,0,960,384);
  a.globalCompositeOperation='destination-in';
  const light=a.createLinearGradient(0,0,960,0);
  for(let i=0;i<=24;i++){
    const u=i/24;
    const opacity=.7+.18*Math.sin(t*.76-14*u)+.11*Math.sin(t*1.14+29*u);
    light.addColorStop(u,'rgba(0,0,0,'+opacity+')');
  }
  a.fillStyle=light;a.fillRect(0,0,960,384);
  c.save();
  card.auroraStrength=c.globalAlpha=clamp(Math.min(f,1-f)*6)*clamp((-card.model.elev-6)/6)*(1-card.model.cover)*card.light.contrast;
  c.globalCompositeOperation='screen';
  c.drawImage(field,-42+18*Math.sin(t*.18),-43,704,282);
  c.restore();
}

// Follow a snowy gully on the right, above the trees. The front accelerates,
// then settles at the foot of the slope while the fine powder drifts away.
function avalanche(c,w,h,card){
  const {isPreview,t,model:{elev,kind,wind}}=card;
  if(elev<1||card.surface.snow<.5||['blizzard','fog','pouring'].includes(kind))return;
  if(isPreview&&!card.showAvalanche)return;
  const elapsed=isPreview?t:t-42;
  if(elapsed<0)return;
  const age=wrap(elapsed,isPreview?11:eventInterval(card,'avalanche'));
  if(age>=9)return;
  const image=loadPlate(card,'powder');
  if(!image.naturalWidth)return;
  const cell=image.naturalWidth/2;
  c.save();c.scale(w/620,h/365);
  for(let i=0;i<38;i++){
    const [u,v,z]=card.points[i+40];
    const birth=i*.126,life=age-birth;
    if(life<0||life>4.2)continue;
    const progress=clamp((birth+Math.min(life,1.8)*.62)/5.5);
    const fall=progress*progress*(2-progress);
    const spread=2+fall*16;
    const x=576-89*fall+Math.sin(fall*5)*3+(u-.5)*spread+life*wind*.19;
    const y=155+63*fall+(v-.5)*spread*.48-life*1.25;
    const size=(6+fall*21+life*2.7)*(.76+.46*z);
    c.globalAlpha=.72*clamp(life*3)*clamp((4.2-life)/2.5)*card.light.day;
    c.drawImage(image,(i%2)*cell,(i>>1&1)*cell,cell,cell,
      x-size*.53,y-size*.43,size*1.06,size*.86);
  }
  c.restore();
}
