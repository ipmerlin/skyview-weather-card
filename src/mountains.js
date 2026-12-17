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
  const age=wrap(elapsed,isPreview?14:eventInterval(card,'avalanche'));
  if(age>=11)return;
  const image=loadPlate(card,'powder');
  if(!image.naturalWidth)return;
  const cell=image.naturalWidth/2;
  // Snow chute on the winter plate. Distances are projected into scene units.
  const path=[[586,150],[581,162],[573,174],[557,182],[541,190],[525,199],[507,207]];
  const position=q=>{
    const f=clamp(q)*6,j=Math.min(5,Math.floor(f)),a=path[j],b=path[j+1];
    return [a[0]+(b[0]-a[0])*(f-j),a[1]+(b[1]-a[1])*(f-j)];
  };
  const flow=t=>{
    const u=clamp(t/5.6);
    return u*u*(3-2*u);
  };
  const light=card.light.ambient*(1-.28*card.model.cover);
  c.save();c.scale(w/620,h/365);
  // A low, dense leading edge. Packets separate laterally on the apron.
  for(let i=0;i<34;i++){
    const [u,v,z]=card.points[40+i],life=age-i*.063;
    if(life<=0)continue;
    const q=flow(life*(.92+.12*v)),[x,y]=position(q);
    const spread=1+q*q*10;
    const size=(2.8+q*7)*(.68+.6*z);
    c.globalAlpha=light*clamp(life*2)*clamp((9.6-age)/3);
    const dx=(u-.5)*spread,dy=(v-.5)*spread*.45;
    oval(c,x+dx,y+dy+.8,size*.52,size*.14,'#27375230');
    c.drawImage(image,(i%2)*cell,(i>>1&1)*cell,cell,cell,
      x+dx-size*.63,y+dy-size*.55,size*1.25,size*.77);
  }
  // Lofted powder detaches from the front and decelerates in the wind.
  for(let i=0;i<46;i++){
    const [u,v,z]=card.points[i+26];
    const birth=.45+i*.126,life=age-birth;
    if(life<=0||life>=4.6)continue;
    const q=flow(birth),[x,y]=position(q);
    const expansion=1-Math.exp(-life*1.3);
    const size=(3+q*10+expansion*8)*(.72+.47*z);
    const drift=Math.max(-8,Math.min(8,wind))*.24*life;
    const cx=x+drift+(u-.5)*size*.9-expansion*(2+5*q);
    const cy=y-expansion*(1+v*5)*(.35+q)-life*.5;
    c.globalAlpha=light*(.17+.28*q)*clamp(life*3)*(1-life/4.6)**1.5;
    c.drawImage(image,(i%2)*cell,(i>>1&1)*cell,cell,cell,
      cx-size*.56,cy-size*.5,size*1.12,size*.86);
  }
  c.restore();
}

// The seasonal plates include mist in different gullies. Estimate its excess
// luminance once per plate, then attenuate just that layer in clear air.
function valleyVisibility(c,w,h,card){
  const {kind,a,cover,elev,unavailable}=card.model;
  if(unavailable||kind==='fog'||card.season==='spring'||!fairWeather(kind))return;
  const humidity=a.humidity==null?65:Number(a.humidity);
  const clear=card.cfg.show_fog===false?1:clamp((94-humidity)/19)*clamp((.88-cover)/.48)*clamp((elev+3)/13);
  if(!clear)return;
  const mask=card.buffers.valley??=document.createElement('canvas');
  if(mask.plate!==card.pic){
    mask.width=960;mask.height=108;
    const ctx=mask.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(card.pic,0,card.pic.terrainStrip?-130:-310,960,card.pic.terrainStrip?360:540);
    const pixels=ctx.getImageData(0,0,960,108),data=pixels.data;
    const winter=card.season==='winter',summer=card.season==='summer';
    // Centre, horizontal/vertical extent, inclination, clear forest red level.
    const areas=winter?[[412,82,125,14,.21,131],[502,80,85,13,-.17,134]]:
      [[191,15,104,14,.18,66],[461,54,93,15,-.15,112],[600,29,75,10,-.36,88],
       ...(summer?[[758,28,61,21,-.19,53],[385,75,80,16,.21,81],[515,72,70,15,-.22,83]]:
          [[313,64,76,15,.14,81],[525,68,69,12,-.14,84]])];
    const opacity=new Uint8ClampedArray(960*108);
    for(const [x,y,rx,ry,slope,base] of areas){
      for(let i=x-rx;i<=x+rx;i++){
        const mid=y+(i-x)*slope;
        for(let j=Math.max(0,Math.floor(mid-ry));j<Math.min(108,mid+ry);j++){
          const r=((i-x)/rx)**2+((j-mid)/ry)**2;
          const k=j*960+i,p=k*4;
          const weight=clamp((1-r)*1.45)*clamp(j/7)*clamp((108-j)/7);
          const haze=clamp((data[p]-base)/Math.max(1,data[p]-18))*clamp((data[p+2]-data[p]+5)/18);
          opacity[k]=Math.max(opacity[k],weight*haze*191);
        }
      }
    }
    // Retain fine changes in the tree canopy as the pale veil recedes.
    for(let i=0;i<opacity.length;i++){
      const detail=i%960>0&&i%960<959?Math.max(-15,Math.min(15,data[4*i+1]-data[4*i+5])):0;
      data[4*i]=18+detail;data[4*i+1]=44+detail;data[4*i+2]=68+detail;data[4*i+3]=opacity[i];
    }
    ctx.putImageData(pixels,0,0);mask.plate=card.pic;
  }
  c.save();c.globalAlpha=clear*(card.season==='winter'?.77:1);
  c.drawImage(mask,0,h*310/540,w,h*108/540);c.restore();
}
