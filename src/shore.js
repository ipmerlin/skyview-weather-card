const lampPositions=[461,565];
// Each pair sits on the slope between the two low boulders. The snow-covered
// plate meets the lake slightly lower than the bare summer shoreline.
const pathSteps=[[495,278,5],[493,283,5.5],[497,288,6],[505,293,6.6],[512,298,7],[516,302.6,7.5]];
function outdoorLevel(card){
  if(card.cabin.outdoor!=null)return card.cabin.outdoor?1:0;
  const dusk=clamp((1-card.model.elev)/6);
  return dusk*dusk*(3-2*dusk);
}
function lampPool(c,x,y,rx,ry,strength,tilt=0){
  if(strength<=0)return;
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(rx,ry);
  c.globalAlpha=strength;
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'#ffcb86');g.addColorStop(.38,'#ffb35898');g.addColorStop(1,'#ff903000');
  disc(c,0,0,1,g);c.restore();
}
// Apertures measured on the 1254 px shore atlas. Leave the cap, mullions and
// lower rail unlit. These coordinates apply to both post heights.
const lanternGlass=[
  [94,140,115,140,124,226,113,226],
  [126,140,174,140,164,226,134,226],
  [184,140,201,140,182,226,174,226]
];
function lantern(c,left,top,width,scaleY,level){
  c.save();
  c.translate(left,top);c.scale(width/257,scaleY);c.translate(-18,-16);
  const core=c.createRadialGradient(149,181,4,149,181,77);
  core.addColorStop(0,'#ffffef');core.addColorStop(.28,'#fff5ce');
  core.addColorStop(.6,'#ffd58c');core.addColorStop(1,'#e88130');
  c.globalCompositeOperation='screen';
  for(let i=0;i<lanternGlass.length;i++){
    const p=lanternGlass[i];
    c.beginPath();c.moveTo(p[0],p[1]);
    for(let n=2;n<8;n+=2)c.lineTo(p[n],p[n+1]);
    c.closePath();c.fillStyle=core;c.globalAlpha=level*(i===1?1:.79);c.fill();
  }
  c.globalAlpha=level*.67;
  stroke(c,'#fff8df',3,131,144,139,220);
  stroke(c,'#ffd090',3,99,144,116,221);
  stroke(c,'#ffb355',3,91,135,202,135);
  c.restore();
}
// Paint static pools once when rebuilding the terrain, including the transparent
// foreground used above the native GL surface.
function shoreLighting(c,w,h,card){
  const atlas=card.plates?.shore;
  if(!atlas?.naturalWidth)return;
  const {day,ambient}=card.light,snow=card.surface.snow;
  const level=outdoorLevel(card),spill=level*(1-day)**2;
  const path=enabled(card,'path');
  if(!level&&!path)return;
  c.save();c.scale(w/620,h/365);
  if(level){
    c.globalCompositeOperation='screen';
    for(const x of lampPositions){
      const left=x<500,dir=left?1:-1;
      // Light reaches the bank and fades before the waterline.
      lampPool(c,x+dir*2,282,24,8,spill*(.27+.06*snow),-dir*.10);
      lampPool(c,x+dir*5,288,31,13,spill*.115,-dir*.15);
      // Diffuse bounce across the snow below the lamp, short of the lake.
      if(snow>0)lampPool(c,x+dir*3,286,21,11,spill*snow*.14,-dir*.08);
      lampPool(c,x,259,13,12,level*(.30-.23*day));
      lampPool(c,x,259,4.7,4.4,level*.46);
      lantern(c,x-5.3,255,10.6,28/1238,level);
    }
    // Keep the grazing light below the eaves and outside the window panes.
    c.save();c.beginPath();
    c.moveTo(483,258);c.lineTo(495,247);c.lineTo(515,260);c.lineTo(557,262);
    c.lineTo(557,275);c.lineTo(483,275);c.closePath();
    c.rect(489,258,14,11);c.rect(522,259,11,10);c.clip('evenodd');
    lampPool(c,482,267,30,17,spill*.19);
    lampPool(c,553,266,30,13,spill*.16);
    c.restore();
  }
  if(path){
    const k=atlas.naturalWidth/1254;
    for(const [i,[cx,ground,half]] of pathSteps.entries()){
      const y=ground+snow*(.6+i*.13),scale=1.19+i*.076;
      for(const side of [-1,1]){
        const x=cx+side*half;
        c.save();c.translate(x,y);c.scale(scale,scale);
        c.globalCompositeOperation='screen';
        lampPool(c,-side*1.35,-.18,5,1.55,spill*.52);
        if(snow>0)lampPool(c,-side*1.9,-.35,6.6,2.4,spill*snow*.20);
        c.globalCompositeOperation='source-over';c.globalAlpha=.75+.25*ambient;
        c.imageSmoothingQuality='high';
        oval(c,0,0,1.46,.38,'#090f1dc2');
        // Use the glass and metal of the full-size lantern, with a shorter post.
        c.drawImage(atlas,18*k,420*k,257*k,830*k,-1.62,-3.3,3.24,3.42);
        c.drawImage(atlas,18*k,16*k,257*k,405*k,-1.62,-5.7,3.24,2.52);
        // A cool sky reflection keeps the unlit glass distinct from the dark post.
        if(day>0&&level<1){
          c.save();c.globalAlpha=day*(1-level)*.65;
          stroke(c,'#b8d5ea',.17,-.65,-4.95,.68,-4.95);
          stroke(c,'#c7e1ef',.22,-.14,-4.86,-.08,-4.46);
          c.restore();
        }
        if(level){
          c.globalCompositeOperation='screen';
          lampPool(c,0,-4.66,4,3.4,level*(.61-.49*day));
          lantern(c,-1.62,-5.7,3.24,2.52/405,level);
          lampPool(c,0,-4.66,1.08,.88,level*.62);
        }
        c.restore();
      }
    }
  }
  c.restore();
}
function hasCamp(card){
  return card.season==='summer'&&enabled(card,'camp');
}
// One destination for the same pair in both the cached shore and animated lake.
function summerVisitors(card){
  if(card.model.unavailable||card.season!=='summer')return null;
  const {kind,wind,elev}=card.model;
  const fair=fairWeather(kind);
  if(card.swim==null&&enabled(card,'boat')&&fair&&elev>0&&Math.abs(wind)<7&&!card.surface.ice)return 'boat';
  return (fair||kind==='fog')&&Math.abs(wind)<10?'camp':null;
}

// Composite into the cached landscape before applying the valley's light and shadows.
// Source rectangles refer to the original 1254px atlas, destinations to the 620x365 scene.
function shoreObjects(c,w,h,card){
  const atlas=loadPlate(card,'shore');
  if(!atlas.naturalWidth)return;
  const k=atlas.naturalWidth/1254;
  const photo=(sx,sy,sw,sh,x,y,width,height)=>
    c.drawImage(atlas,sx*k,sy*k,sw*k,sh*k,x,y,width,height);
  c.save();c.scale(w/620,h/365);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  for(const x of lampPositions){
    oval(c,x,282,4.2,1.1,'#0b111c73');
    photo(18,16,257,1238,x-5.3,255,10.6,28);
  }
  if(card.cabin.present&&!driving(card)){
    oval(c,545,286,21,2.4,'#080e1785');
    photo(280,36,948,389,524,270,42,17.4);
  }
  if(hasCamp(card)){
    oval(c,134,296,14,1.2,'#0b101978');
    photo(278,431,893,379,118,283.5,31,13.4);
    if(summerVisitors(card)==='camp')photo(278,811,952,433,149,287,22,10);
  }
  c.restore();
}

// Fascia corners on the bare and snow-covered plates, in landscape coordinates.
// Follow the same blend as drawSurface, including thaws in winter.
function roofLights(snow){
  const corners=[[478,259,478.5,261.3],[495.6,242.9,495.1,244.8],
    [514.6,256.3,514.6,259.2],[559.8,258,559.8,260.6]]
    .map(([x,y,u,v])=>[x+(u-x)*snow,y+(v-y)*snow]);
  const bulbs=[corners[0]];
  for(let j=0;j<3;j++){
    const [x,y]=corners[j],[u,v]=corners[j+1];
    const count=j===2?11:6;
    for(let i=1;i<=count;i++)bulbs.push([x+(u-x)*i/count,y+(v-y)*i/count]);
  }
  return bulbs;
}

function cabinBulbs(card){
  if(!card.bulbs||card.roofSnow!==card.surface.snow){
    card.roofSnow=card.surface.snow;
    card.bulbs=roofLights(card.roofSnow);
  }
  return card.bulbs;
}
// Upper bound for the right bank at each reflection height. Include the
// full wave excursion, sprite height and adjacent channel polygon vertices.
// One extra unit covers the curvature between vertices in the GL shader.
function reflectionBank(card){
  const ice=card.surface.ice;
  if(ice<=0||ice>=1)return null;
  if(card.bankIce===ice)return card.bankBounds;
  const bounds=card.bankBounds??=new Float32Array(68);
  bounds.fill(0);
  for(let i=0;i<=36;i++){
    const y=i*68/36,x=channelEdge(i/36,ice,1)+1;
    for(let row=Math.max(0,Math.floor(y)-7);row<=Math.min(67,Math.ceil(y)+7);row++)
      bounds[row]=Math.max(bounds[row],x);
  }
  card.bankIce=ice;
  return bounds;
}
// Draw the reflected light before the boats, people and falling snow.
function shoreReflections(c,w,h,card){
  const dark=(1-card.light.day)**2;
  const level=outdoorLevel(card),{snow,ice}=card.surface;
  if(!card.plates?.shore?.naturalWidth||dark<.01||(!level&&!card.festive))return;
  if(ice>=1&&(!snow||!card.festive))return;
  const t=card.cfg.animate===false||card.motion.matches?null:card.t;
  const atlas=glassAtlas(),bulbs=card.festive?cabinBulbs(card):null;
  c.save();c.scale(w/620,h/365);c.globalCompositeOperation='screen';
  if(snow>0&&bulbs){
    for(let n=0;n<bulbs.length;n++){
      const [x,y]=bulbs[n],pulse=garlandLevel(t,n%3+.5);
      if(!pulse&&!card.nativeStage)continue;
      // A narrow wash above the eaves and a softer pool at the foot of the wall.
      c.globalAlpha=dark*snow*pulse*.26;
      c.drawImage(atlas,96*(n%5),96,96,96,x-7,y-6,14,9);
      c.globalAlpha=dark*snow*pulse*.094*(1-(261-y)*.028);
      c.drawImage(atlas,96*(n%5),96,96,96,x-15,273+(y-260)*.13,30,13);
    }
  }
  if(ice<1){
    const bank=reflectionBank(card);
    clipLake(c,ice);
    const breeze=clamp(Math.abs(card.model.wind)/12),clock=(t??0)*(.38+1.65*breeze);
    // Each lamp keeps its own vertical axis. Short ripples break the reflection
    // up horizontally and spread the light farther in a stronger wind.
    function glints(x,tone,energy,seed,count,length,width){
      // Preserve the GL keyframe layout across fades. Bound the largest
      // possible horizontal motion (9 units) plus half the sprite width.
      // Retain the fade sequence along antialiased ice edges.
      if(!energy&&!ice&&!card.nativeStage)return;
      const left=x-10-width*1.32;
      for(let j=0;j<count;j++){
        const [u,v,z]=card.points[(seed*13+j)%card.points.length];
        const depth=(j+.85*v)/count;
        const row=310+depth*length;
        if(bank&&left>bank[Math.floor(row-298)])continue;
        const wave=Math.sin(clock*(1+z)+seed*4+j*2.39);
        const dx=(u-.5)*(1.5+depth*(3+8*breeze))+wave*(.4+2.35*breeze);
        const span=width*(.58+.8*z)*(1+.9*breeze);
        const y=row+wave*(.12+.6*breeze);
        c.globalAlpha=dark*energy*(1-depth*.85)*(.8+.2*wave);
        c.drawImage(atlas,tone*96,96,96,96,x+dx-span/2,y-1.6,span,3.2+v*1.7);
      }
    }
    if(bulbs)for(let n=0;n<bulbs.length;n++){
      const [x,y]=bulbs[n];
      glints(x,n%5,garlandLevel(t,n%3+.5)*.49,n,4,43+(260-y)*.7,10);
    }
    if(level){
      for(const [i,x] of lampPositions.entries())glints(x,3,level*.61,24+i,15,51,13);
      if(enabled(card,'path'))for(const [i,[x,,half]] of pathSteps.entries()){
        for(const side of [-1,1])glints(x+side*half,3,level*.35,27+2*i+side,5,31-3*i,8);
      }
    }
  }
  c.restore();
}
function shoreDetails(c,w,h,card){
  const {festive,t,light:{day}}=card;
  if(!card.plates?.shore?.naturalWidth)return;
  const camp=hasCamp(card);
  c.save();c.scale(w/620,h/365);c.lineCap='round';c.lineJoin='round';
  if(festive){
    cabinBulbs(card);
    c.strokeStyle='#17211ea8';c.lineWidth=.34;c.beginPath();
    for(const [x,y] of card.bulbs)c.lineTo(x,y-.55);
    c.stroke();
    for(const [n,[x,y]] of card.bulbs.entries()){
      const pulse=garlandLevel(card.cfg.animate===false||card.motion.matches?null:t,n%3+.5);
      fairyBulb(c,x,y+.55,n%5,day,pulse,.92);
    }
  }
  c.globalAlpha=1;
  if(camp){
    c.globalCompositeOperation='lighter';
    c.globalAlpha=.66*(1-day);
    flare(c,135,291,8,'#ff9039');
    if(summerVisitors(card)==='camp')campfire(c,card,day,t);
  }
  c.restore();
}

function campfire(c,card,day,t){
  const wind=card.model.wind;
  const pulse=.82+.1*Math.sin(13*t)+.08*Math.sin(21*t);
  c.globalAlpha=pulse*(1-.5*day);
  flare(c,159.5,294,10,'#ff7825bd');
  flare(c,159.5,294,3.8,'#ff680a');
  for(let i=0;i<5;i++){
    const f=(t*1.6+i*.39)%1;
    c.globalAlpha=(1-f)*.94;
    const x=159.5+Math.sin(i*12+t*4)*(.55+f)+wind*f*.52;
    flare(c,x,294-4*f,1.45-f,'#ff9b27');
    disc(c,x,294-9*f,.32,'#ffcd56');
    c.globalAlpha=(1-day)*.46*pulse;
    const u=159.5+Math.sin(i*16+t*3)*1.7,y=305+i*1.2;
    c.save();clipLake(c,card.surface.ice);
    c.drawImage(waterSpark(card,'#ffab49'),u-i*.6,y+5,2+i,1.3);
    c.restore();
  }
}
