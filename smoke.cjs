const {chromium}=require('playwright'),assert=require('node:assert');
const pose=require('node:vm').runInNewContext(require('node:fs').readFileSync('src/effects.js','utf8')+'\nboatPose',{tau:2*Math.PI});
for(const preview of [true,false]){
  const start=preview?9:0, period=preview?120:210;
  let prev=pose(start,preview);
  for(let i=1;i<=720;i++){
    const b=pose(start+i*period/720,preview);
    assert(b.scale>.2&&b.y>=301&&b.y<=318);
    assert(b.x-27*b.scale>190&&b.x+27*b.scale<421);
    assert(Math.abs(b.x-prev.x)<1);
    assert(i<=360?b.scale<prev.scale:b.scale>prev.scale);
    prev=b;
  }
  assert(Math.abs(prev.x-pose(start,preview).x)<1e-6);
}
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
try{
const p=await browser.newPage({viewport:{width:720,height:540}});
const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e)});
await p.goto(require('url').pathToFileURL(process.cwd()+'/demo.html').href);
const card=p.locator('main > skyview-weather-card');
await p.waitForTimeout(500);
const backgrounds=new Set();
for(const season of ['winter','spring','summer','autumn']){
  await p.selectOption('#season',season);
  await p.waitForFunction(s=>{const e=document.querySelector('skyview-weather-card');return e.season===s && e.pic.complete && e.pic.naturalWidth>0},season);
  await card.evaluate(async e=>{await e.pic.decode()});
  backgrounds.add(await card.evaluate(e=>e.pic.src.slice(0,100)));
  await card.screenshot({path:season+'.local.png'});
}
assert.equal(backgrounds.size,4);
await p.clock.setFixedTime(new Date('2026-02-28T22:00:00Z'));
const fallback=await card.evaluate(e=>{
  const check=(latitude,time_zone)=>{
    e.hass={...e.ha,config:{...e.ha.config,latitude,time_zone},states:{...e.ha.states,'sensor.season':{state:'unavailable'}}};
    return e.season;
  };
  return [check(56,'UTC'),check(56,'Europe/Moscow'),check(-30,'Europe/Moscow')];
});
assert.deepEqual(fallback,['winter','spring','autumn']);
await p.selectOption('#season','winter');
for(const width of [720,320]){
await p.setViewportSize({width,height:540});
for(let i=0;i<14;i++){
await p.selectOption('select[aria-label=Сценарий]',String(i));
await p.waitForTimeout(60);
if([0,2,4,9].includes(i))await card.screenshot({path:width+'-'+i+'.local.png'});
assert(await card.locator('#weather').evaluate(e=>e.scrollWidth<=e.clientWidth));
if(i===4)assert.equal(await p.locator('#condition').innerText(),'Метель');
}}
await p.selectOption('select[aria-label=Сценарий]','4');
const pixels=()=>card.evaluate(e=>e.shadowRoot.querySelector('canvas').toDataURL());
const first=await pixels();
await p.waitForFunction(before=>document.querySelector('main > skyview-weather-card')
  .shadowRoot.querySelector('#scene').toDataURL()!==before,first,{timeout:3000,polling:150});
await p.emulateMedia({reducedMotion:'reduce'});
await p.waitForFunction(()=>document.querySelector("skyview-weather-card").motion.matches);await p.waitForTimeout(400);
const still=await pixels();
await p.waitForTimeout(150);
assert.equal(still===await pixels(),true);
for(const width of [720,320]){
  await p.setViewportSize({width,height:720});
  for(const [index,time] of [5.53,9.3,6,8,7].entries()){
    await p.locator('#examples button').nth(index).click();
    await p.waitForTimeout(140);
    await card.evaluate((e,t)=>{e.t=t;e.draw()},time);
    if(index===1||index===2){
      const size=await card.evaluate(async(e,key)=>{
        const atlas=e.plates[key];await atlas.decode();return atlas.naturalWidth;
      },index===1?'boat':'skate');
      assert(size>0);
    }
    if(index===1){
      for(const seconds of [9,22,39,55,69]){
        await card.evaluate((e,t)=>{e.t=t;e.draw()},seconds);
        await card.screenshot({path:'boat-'+width+'-'+seconds+'.local.png'});
      }
      await card.evaluate((e,t)=>{e.t=t;e.draw()},time);
    }
    const frame=await pixels();
    await card.screenshot({path:'effect-'+width+'-'+index+'.local.png'});
    await card.evaluate(e=>{e.t+=.25;e.draw()});
    assert.notEqual(frame===await pixels(),true);
    await card.evaluate(e=>{e.cfg.effects=false;e.draw()});
    const plain=await pixels();
    await card.evaluate(e=>{e.cfg.effects=true;e.draw()});
    assert.notEqual(plain===await pixels(),true);
  }
}
await p.emulateMedia({reducedMotion:'no-preference'});
const demoButton=card.locator('#demoOpen');
await card.evaluate(e=>e.setConfig({entity:'weather.home'}));
assert(await demoButton.isHidden());
await card.evaluate(e=>e.setConfig({demo:true}));
await demoButton.click();
await p.locator('dialog #auto').click();
await card.evaluate(e=>e.setConfig({demo:false}));
assert(await demoButton.isHidden());
assert.equal(await p.locator('dialog').count(),0);
await card.evaluate(e=>e.setConfig({demo:true}));
for(const width of [320,720]){
  await p.setViewportSize({width,height:width===320?568:840});
  await card.locator('#demoOpen').click();
  const dialog=p.locator('dialog');
  await dialog.waitFor({state:'visible',timeout:3000});
  await p.waitForTimeout(300);
  await p.screenshot({path:'dialog-'+width+'.local.png'});
  assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth));
  const preset=dialog.locator('#preset');
  const current=dialog.locator('#preview skyview-weather-card');
  const lastPreset=String(await preset.locator('option').count()-2);
  for(let i=0;i<=Number(lastPreset);i++){
    await preset.selectOption(String(i));
    assert.equal(await current.evaluate(e=>e.model.unavailable),false);
  }
  // Compare just the contribution of the branch snow on identical frames.
  const brightness=[];
  for(const [scene,phase] of [[12,'0'],[12,'4'],[2,'4']]){
    await preset.selectOption(String(scene));
    await dialog.locator('#moonChoice').selectOption(phase);
    await dialog.locator('#breeze').fill('8');
    brightness.push(await current.evaluate(e=>{
      const canvas=e.el('#scene'),ctx=canvas.getContext('2d');
      const sample=enabled=>{
        e.cfg.show_branches=enabled;e.t=.85;e.draw();
        return ctx.getImageData(0,0,Math.floor(canvas.width*.2),canvas.height).data;
      };
      const off=sample(false),on=sample(true);
      delete e.cfg.show_branches;
      let sum=0,peak=0;
      for(let i=0;i<off.length;i+=4){
        const d=Math.max(0,on[i]-off[i]);
        sum+=d;peak=Math.max(peak,d);
      }
      return {sum,peak};
    }));
  }
  const [dark,moon,daylight]=brightness;
  assert(dark.sum<moon.sum&&moon.sum<daylight.sum&&moon.peak<90,JSON.stringify(brightness));
  // Winter sunset used to hide the second window behind a flat dark square.
  await preset.selectOption('2');
  await dialog.locator('#timeChoice').selectOption('sunset');
  const panes=await current.evaluate(async e=>{
    await e.pic.decode();
    const canvas=e.el('#scene'),ctx=canvas.getContext('2d');
    return [null,false,true].map(light=>{
      e.t=6;e.cabin.light=light;e.layers=null;e.draw();
      const p=ctx.getImageData(Math.round(canvas.width*529/620),Math.round(canvas.height*261/365),
        Math.max(3,Math.floor(canvas.width*6/620)),Math.max(3,Math.floor(canvas.height*6/365))).data;
      const reds=Array.from(p).filter((_,i)=>i%4===0);
      return {mean:reds.reduce((s,v)=>s+v,0)/reds.length,range:Math.max(...reds)-Math.min(...reds)};
    });
  });
  assert(panes[0].mean>panes[1].mean+25&&panes[2].mean>panes[1].mean+25,JSON.stringify(panes));
  assert(panes[1].range>2,JSON.stringify(panes));
  for(const [index,species] of [[31,'crows'],[32,'tits']]){
    await preset.selectOption(String(index));
    assert.deepEqual(await current.evaluate(async e=>{
      await e.plates.winterbirds.decode();e.t=5;e.draw();
      return [e.season,e.feature,e.icicles];
    }),['winter',species,false]);
    // Check final pixels, not just draw calls: terrain used to erase the birds.
    if(species==='tits'){
      await current.evaluate(e=>{
        const ctx=e.el('#scene').getContext('2d'),draw=ctx.drawImage;
        const old=e.cfg.show_birds,ownDraw=Object.hasOwn(ctx,'drawImage');
        try{
          for(const t of [7,10,14.15]){
            e.t=t;e.cfg.show_birds=false;e.draw();
            const before=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height);
            const positions=[];
            ctx.drawImage=function(img,...args){
              if(img===e.plates.winterbirds){
                const m=this.getTransform();
                positions.push([Math.round(m.e),Math.round(m.f)]);
              }
              return draw.call(this,img,...args);
            };
            e.cfg.show_birds=true;e.draw();
            if(positions.length!==5)throw Error('Missing tit poses at '+t);
            for(const [x,y] of positions){
              const patch=ctx.getImageData(x-3,y-3,7,7).data;
              const visible=patch.some((v,i)=>Math.abs(v-before.data[4*((y-3+Math.floor(i/28))*before.width+x-3)+i%28])>10);
              if(!visible)throw Error('Tit hidden at '+[t,x,y]);
            }
          }
        }finally{if(ownDraw)ctx.drawImage=draw;else delete ctx.drawImage;e.cfg.show_birds=old;e.t=5;e.draw()}
      });
    }
    await current.screenshot({path:species+'-'+width+'.local.png'});
  }
  await preset.selectOption('3');
  await current.evaluate(async e=>{await e.plates.birds.decode();e.t=5;e.draw()});
  await current.screenshot({path:'flock-'+width+'.local.png'});
  await preset.selectOption('4');
  const breeze=dialog.locator('#breeze');
  for(const speed of [0,2,8,18]){
    await breeze.fill(String(speed));
    assert.equal(await current.evaluate(e=>Math.abs(e.model.wind)),speed);
    const tree=await current.evaluate(e=>{
      const old=e.t,offsets=[];
      for(let t=0;t<=6;t+=.25){
        e.t=t;e.draw();
        offsets.push([e.firBend?.(207)??0,e.firBend?.(274)??0]);
      }
      e.t=old;
      return offsets;
    });
    assert(tree.every(([,root])=>root===0));
    const tips=tree.map(([x])=>x);
    if(speed===0)assert(tips.every(x=>x===0));
    if(speed===2)assert(Math.max(...tips)-Math.min(...tips)>.15&&Math.max(...tips.map(Math.abs))<2);
    if(speed===18)assert(Math.max(...tips)>5);
    await p.waitForTimeout(125);
    await dialog.screenshot({path:'breeze-'+width+'-'+speed+'.local.png'});
  }
  await dialog.locator('#seasonChoice').selectOption('winter');
  await p.waitForTimeout(250);
  await breeze.fill('5');
  await dialog.screenshot({path:'ice-'+width+'.local.png'});
  await preset.selectOption('18');
  assert(await current.evaluate(e=>e.festive&&e.surface.ice===1));
  await p.waitForTimeout(200);
  await dialog.screenshot({path:'holiday-'+width+'.local.png'});
  // Cross two swim boundaries without a weather refresh or manual cache reset.
  await preset.selectOption('1');
  const lakeScenes=await current.evaluate(async e=>{
    e.t=9;e.draw();
    await Promise.all(['shore','boat','winterbirds'].map(key=>e.plates[key].decode()));
    const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;
    let seen;
    proto.drawImage=function(image,...args){
      if(image===e.plates.boat)seen.boat=true;
      if(image===e.plates.winterbirds)seen.swans=true;
      if(image===e.plates.shore&&args[4]===149)seen.camp=true;
      return draw.call(this,image,...args);
    };
    try{
      return [[9,'boat'],[12,null],[98,null],[230,null],[231,null,false]].map(([t,feature,swans=true])=>{
        seen={boat:false,swans:false,camp:false};
        e.t=t;e.feature=feature;e.cfg.show_swans=swans;e.draw();
        return seen;
      });
    }finally{proto.drawImage=draw;delete e.cfg.show_swans}
  });
  const boating={boat:true,swans:false,camp:false},swimming={boat:false,swans:true,camp:true};
  assert.deepEqual(lakeScenes,[boating,swimming,boating,swimming,boating]);
  // Check both rendering layers, including the transition at 7 m/s.
  await preset.selectOption('19');
  for(const [speed,boat,camp] of [[7,false,true],[6,true,false],[10,false,false],[7,false,true]]){
    await breeze.fill(String(speed));
    const visible=await current.evaluate(async e=>{
      await e.plates.shore.decode();
      await e.plates.boat.decode();
      const seen={boat:false,camp:false,tent:false};
      const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;
      proto.drawImage=function(image,...args){
        if(image===e.plates.boat)seen.boat=true;
        if(image===e.plates.shore){
          if(args[4]===149)seen.camp=true;
          if(args[4]===118)seen.tent=true;
        }
        return draw.call(this,image,...args);
      };
      try{e.layers=null;e.draw()}finally{proto.drawImage=draw}
      return seen;
    });
    assert.deepEqual(visible,{boat,camp,tent:true});
  }
  for(const i of [19,20,21]){
    await preset.selectOption(String(i));
    assert.equal(await current.evaluate(e=>!!(e.cabin.outdoor&&e.cabin.present)),i===21);
    await p.waitForTimeout(220);
    await dialog.screenshot({path:'shore-'+width+'-'+i+'.local.png'});
  }
  for(let id=0;id<4;id++){
    await preset.selectOption(String(22+id));
    assert.equal(await current.evaluate(async e=>{
      await e.plates.wild.decode();e.t=5;e.draw();return e.previewAnimal;
    }),id);
    await current.screenshot({path:'wild-'+width+'-'+id+'.local.png'});
  }
  await preset.selectOption('26');
  assert(await current.evaluate(e=>e.surface.ice>0&&e.surface.ice<1&&e.previewAnimal===2));
  await current.evaluate(e=>{e.t=6.9;e.draw()});
  await current.screenshot({path:'edge-'+width+'.local.png'});
  for(const [index,key,time] of [[27,'aurora',6],[28,'powder',5]]){
    await preset.selectOption(String(index));
    await current.evaluate(async(e,[key,time])=>{
      e.t=time;e.draw();await e.plates[key].decode();e.draw();
    },[key,time]);
    await current.screenshot({path:key+'-'+width+'.local.png'});
  }
  for(const [index,key] of [[29,'jet'],[30,'helicopter']]){
    await preset.selectOption(String(index));
    await current.evaluate(async e=>{await e.plates.aircraft.decode();e.draw()});
    assert.equal(await current.evaluate(e=>e.previewFlight),key);
    await current.screenshot({path:key+'-'+width+'.local.png'});
  }
  await preset.selectOption(lastPreset);
  await dialog.locator('#next').click();
  assert.equal(await preset.inputValue(),'0');
  await current.evaluate(async e=>{
    await Promise.all([e.plates.comet.decode(),e.plates.moon.decode()]);
    e.t=7;e.draw();
  });
  await current.screenshot({path:'comet-'+width+'.local.png'});
  await dialog.locator('#prev').click();
  assert.equal(await preset.inputValue(),lastPreset);
  await dialog.locator('#auto').click();
  if(width===720)await p.waitForFunction(()=>document.querySelector('skyview-weather-card').shadowRoot.querySelector('#preset').value==='0',null,{timeout:10000});
  for(const [id,value] of [['timeChoice','night'],['weatherChoice','clear'],['seasonChoice','winter'],['moonChoice','4']]){
    await dialog.locator('#'+id).selectOption(value);
  }
  assert.equal(await current.evaluate(e=>[e.season,e.model.kind,e.model.phase].join(',')),'winter,clear-night,Полнолуние');
  assert.equal(await dialog.locator('#auto').getAttribute('aria-pressed'),'false');
  await card.evaluate(e=>{
    const states={...e.ha.states},w=states['weather.home'];
    states['weather.home']={...w,attributes:{...w.attributes,temperature:12.3}};
    e.hass={...e.ha,states};
  });
  assert.equal(await current.evaluate(e=>e.model.a.temperature),-12);
  if(width===320)await dialog.locator('#back').click();
  else await p.keyboard.press('Escape');
  await dialog.waitFor({state:'detached',timeout:3000});
  assert.equal(await card.locator('#temp').innerText(),'12,3°');
}
await card.evaluate(e=>{e.addEventListener('hass-more-info',ev=>e.info=ev.detail.entityId)});
await card.locator('#weather').press('Enter');
assert.equal(await card.evaluate(e=>e.info),'weather.home');
await card.evaluate(e=>{e.hass={config:e.ha.config,states:{}}});
assert.match(await p.locator('#condition').innerText(),/Нет данных/);
assert.equal(errors.length,0);console.log('OK');
}finally{await browser.close()}
})()









