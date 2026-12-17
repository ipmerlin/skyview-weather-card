const {chromium}=require('playwright'),assert=require('node:assert');
const surface=require('node:vm').runInNewContext(require('fs').readFileSync('src/surface.js','utf8')+'\nsurfaceAt',{clamp:n=>Math.min(1,Math.max(0,n))});
const heat=require('node:vm').runInNewContext(require('fs').readFileSync('src/effects.js','utf8')+'\nchimneyActive');
const smokeAt=(season,temperature,heating=null)=>heat({season,surface:{temperature},cabin:{heating}});
for(const season of ['spring','autumn','winter']){
  assert(smokeAt(season,-16));
  assert(smokeAt(season,10));
  assert(!smokeAt(season,10.1));
  assert(!smokeAt(season,NaN));
  assert(!smokeAt(season,-16,false));
}
assert(!smokeAt('summer',5));
assert(smokeAt('summer',25,true));
// Full moon only lights the scene above the horizon and through clear sky.
const lighting=require('node:vm').runInNewContext(require('fs').readFileSync('src/light.js','utf8')+'\nlighting',
  {tau:2*Math.PI,clamp:n=>Math.min(1,Math.max(0,n))});
const night=(p,altitude=.5,cover=0)=>lighting({p,elev:-20,az:0,cover,luna:{altitude,azimuth:0}},55,960,540);
assert(night(0).ambient<night(.25).ambient&&night(.25).ambient<night(.5).ambient);
assert(night(.5).contrast<night(0).contrast);
assert.equal(night(.5,-.1).ambient,night(0).ambient);
assert.equal(night(.5,.5,1).ambient,night(0,.5,1).ambient);
// Preserve each photographed heading through a whole turn on a 16:9 panel.
const rowboat=require('node:vm').runInNewContext(require('fs').readFileSync('src/effects.js','utf8')+'\nrowboat',
  {tau:2*Math.PI,clamp:n=>Math.min(1,Math.max(0,n))});
const headings=new Set(),aspect=620*540/(365*960);
const boatCtx=new Proxy({drawImage(img,x,y,w,h,dx,dy,dw,dh){
  headings.add(x);
  assert(Math.abs(dw/dh/aspect-w/h)<1e-6);
}},{get:(target,key)=>target[key]??(()=>{})});
for(let i=0;i<1200;i++)rowboat(boatCtx,i/10,true,{naturalWidth:1254},aspect);
assert.equal(headings.size,5);
// The whole family leaves by perspective, with each follower reaching
// the far shore after the leader. No opacity cutoff at full scale.
const swanPose=require('node:vm').runInNewContext(require('fs').readFileSync('src/nature.js','utf8')+'\nswanPose',
  {clamp:n=>Math.min(1,Math.max(0,n))});
for(let i=0;i<5;i++){
  let last=swanPose(.43,i);
  assert(last.size>.94);
  for(let n=44;n<=100;n++){
    const next=swanPose(n/100,i);
    assert(next.x>=last.x&&next.size<=last.size&&last.size-next.size<.04);
    last=next;
  }
  assert.equal(last.size,0);
}
assert(swanPose(.9,4).size>swanPose(.9,0).size);
// The root stays planted, wind reversal is continuous, and the elastic
// response after a gust depends on time rather than frame count.
const trees=require('node:vm').runInNewContext(require('fs').readFileSync('src/trees.js','utf8')+
  '\n({treeBend,treeGroups,treeMotion,drawTrees})',{enabled:()=>true,clamp:n=>Math.min(1,Math.max(0,n))});
// Wind may transform the transparent fir sprite only. Never sample the
// landscape (including while the cutout is still loading).
const fir={width:106,height:200},draws=[];
const treeCtx=new Proxy({getTransform:()=>({d:1}),drawImage:image=>draws.push(image)},
  {get:(target,key)=>target[key]??(()=>{})});
const forest={cfg:{},model:{wind:18},surface:{snow:0},t:4,motion:{matches:false},
  layers:{land:{},fir:null}};
trees.drawTrees(treeCtx,620,365,forest);
assert.equal(draws.length,0);
forest.layers.fir=fir;
for(const wind of [18,-18,0]){
  forest.model.wind=wind;forest.t+=10;
  draws.length=0;
  trees.drawTrees(treeCtx,620,365,forest);
  assert(draws.length>=trees.treeGroups.length&&draws.every(image=>image===fir));
}
const pine=trees.treeGroups[0];
function bendAt(time,wind,tree){
  tree.t=time;tree.model.wind=wind;
  const motion=trees.treeMotion(tree);
  if(!motion)return 0;
  const bend=trees.treeBend(pine,motion);
  assert.equal(bend(pine.root),0);
  assert(Math.abs(bend(pine.root-20))<.1);
  return bend(pine.tip);
}
for(const fps of [24,60]){
  const tree={cfg:{},model:{},surface:{snow:0},motion:{matches:false}};
  const tips=[];
  for(let i=0;i<12*fps;i++)tips.push(bendAt(i/fps,18,tree));
  assert(Math.min(...tips)>0&&Math.max(...tips)-Math.min(...tips)<6);
  assert(Math.abs(bendAt(12,-18,tree)-tips.at(-1))<.2);
  assert(bendAt(16,-18,tree)<-10);
  assert(bendAt(17,0,tree)<-10);
  assert(Math.abs(bendAt(20,0,tree))<.5);
  assert.equal(bendAt(23,0,tree),0);
}
const first=surface(null,0,false,-4,.16);
const garland=require('node:vm').runInNewContext(require('fs').readFileSync('src/weather-fx.js','utf8')+'\ngarlandLevel',
  {tau:2*Math.PI,clamp:n=>Math.min(1,Math.max(0,n))});
for(const shift of [0,.5]){
  const groups=[shift,1+shift,2+shift];
  for(const g of groups){
    assert.equal(garland(null,g),1);
    const cycle=Array.from({length:145},(_,i)=>garland(i/30,g));
    assert.equal(Math.max(...cycle),1);assert.equal(Math.min(...cycle),0);
    assert(Math.abs(cycle[0]-cycle[144])<1e-8);
    assert(cycle.every((v,i)=>!i||Math.abs(v-cycle[i-1])<.05));
  }
  for(let i=0;i<144;i++)assert(groups.some(g=>garland(i/30,g)>.8));
}
const holiday=require('node:vm').runInNewContext(require('fs').readFileSync('src/weather-fx.js','utf8')+'\nisHoliday');
for(const [date,expected] of [
  ['2026-12-14T20:59Z',false],['2026-12-14T21:00Z',true],
  ['2027-01-14T20:59Z',true],['2027-01-14T21:00Z',false]
])assert.equal(holiday(new Date(date),'Europe/Moscow'),expected);
const roof=require('node:vm').runInNewContext(require('fs').readFileSync('src/shore.js','utf8')+'\nroofLights');
for(const snow of [0,.25,.5,.75,1]){
  const lights=roof(snow);
  assert.equal(lights.length,24);
  assert(Math.abs(lights[6][1]-(242.9+1.9*snow))<.01);
  for(const [x,y] of lights.slice(12)){
    const f=(x-514.6)/45.2;
    assert(Math.abs(y-(256.3+1.7*f+snow*(2.9-.3*f)))<.01);
  }
}
// No sensor follows twilight, while either explicit HA state overrides the sun.
const yard=require('node:vm').runInNewContext(require('fs').readFileSync('src/shore.js','utf8')+
  '\n({shoreObjects,shoreLighting,outdoorLevel,pathSteps})',{
    loadPlate(){return {naturalWidth:1254}},clamp:n=>Math.min(1,Math.max(0,n)),
    enabled:()=>true,disc(){},oval(){},stroke(){}
  });
for(const [outdoor,elev,expected] of [[null,12,0],[null,-2,.5],[null,-9,1],[false,-12,0],[true,18,1]]){
  const lamps=[],pools=[];
  const canvas=new Proxy({
    drawImage(...args){lamps.push(args)},
    createRadialGradient(){pools.push(1);return {addColorStop(){}}}
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const data={season:'spring',cabin:{outdoor},model:{elev},surface:{snow:0},light:{day:elev>0?1:0,ambient:.5},plates:{shore:{naturalWidth:1254}}};
  assert.equal(yard.outdoorLevel(data),expected);
  yard.shoreObjects(canvas,620,365,data);
  assert.equal(lamps.length,2);
  yard.shoreLighting(canvas,620,365,data);
  assert.equal(pools.length>0,expected>0);
  assert.equal(lamps.length,2+4*yard.pathSteps.length);
  lamps.length=2;
  data.holiday=true;
  yard.shoreLighting(canvas,620,365,data);
  assert.equal(lamps.length,2+4*yard.pathSteps.length);
}
// Separate the diffuse snow pass from lake highlights and check the HA switch.
const channelEdge=require('node:vm').runInNewContext(require('fs').readFileSync('src/surface.js','utf8')+'\nchannelEdge');
const reflect=require('node:vm').runInNewContext(require('fs').readFileSync('src/shore.js','utf8')+
  '\nshoreReflections',{channelEdge,glassAtlas:()=>({}),garlandLevel:()=>1,clipLake:c=>{c.lake=true},
    enabled:(card,key)=>card.cfg['show_'+key]!==false,clamp:n=>Math.min(1,Math.max(0,n))});
function reflectionCount(outdoor,festive,ice,show_path=true,day=0){
  const count=[0,0],ctx={save(){},restore(){},scale(){},drawImage(){count[this.lake?1:0]++}};
  reflect(ctx,620,365,{festive,cabin:{outdoor},cfg:{show_path},motion:{matches:false},t:4,
    light:{day},surface:{snow:1,ice},model:{wind:3,elev:-8},plates:{shore:{naturalWidth:1254}},
    points:Array(350).fill([.5,.5,.5])});
  return count;
}
assert.deepEqual(reflectionCount(false,false,0),[0,0]);
assert.deepEqual(reflectionCount(true,true,0,true,1),[0,0]);
assert.deepEqual(reflectionCount(true,false,1),[0,0]);
assert(reflectionCount(true,false,0)[1]>reflectionCount(true,false,0,false)[1]);
assert(reflectionCount(false,true,1)[0]>0);
assert.equal(reflectionCount(false,true,1)[1],0);
assert(reflectionCount(false,true,.5)[1]>0);
assert(reflectionCount(true,true,.8)[1]<reflectionCount(true,true,0)[1]);
assert(yard.pathSteps.every((p,i,all)=>!i||p[1]>all[i-1][1]));
assert(yard.pathSteps.at(-1)[1]>302&&yard.pathSteps.at(-1)[1]<304);
const visit=require('node:vm').runInNewContext(require('fs').readFileSync('src/wildlife.js','utf8')+'\nwildlifeVisit',{eventInterval:()=>97});
const winterCard={model:{wind:2,kind:'sunny'},points:[[.31]]};
const at=t=>visit({...winterCard,t});
assert.equal(at(11.9),null);
assert.equal(at(36),null);
const pose=require('node:vm').runInNewContext(['surface','wildlife'].map(name=>require('fs').readFileSync('src/'+name+'.js','utf8')).join('\n')+'\nwildlifePose',{clamp:n=>Math.min(1,Math.max(0,n))});
for(let id=0;id<4;id++){
  for(const ice of [0,.25,.5,.88,.999,1]){
    const path=Array.from({length:25},(_,age)=>pose({age,id},ice,false));
    if(ice===1){
      assert(path.every((p,i)=>!i||p.x>path[i-1].x));
      assert(path[16].x>404&&path[16].y<305);
      assert(path.slice(16).every(p=>p.fade===1));
      assert(path[24].x-16*path[24].size>620&&path[24].y>350);
      assert(path[23].size>2*path[16].size);
    }else{
      assert(path[12].rest&&path[18].returning&&path[24].x===path[0].x);
      assert(path[12].x<(ice===0?141:356-218*(1-ice)));
    }
  }
}
assert.equal(new Set([0,1,2,3].map(i=>at(12+97*i).id)).size,4);
assert.equal(visit({...winterCard,t:16,model:{wind:2,kind:'blizzard'}}),null);
// In live mode visits suppress the skaters, including when the wildlife image is loading.
const lake=require('node:vm').runInNewContext(require('fs').readFileSync('src/effects.js','utf8')+
  '\n({draw:sceneEffects,stub:(animals,people)=>{winterWildlife=animals;skaters=people}})',
  {enabled:()=>true,snowTracks(){},wildlifeVisit:visit,loadPlate:()=>({})});
const drawn=[];
lake.stub(()=>drawn.push('wild'),()=>drawn.push('skaters'));
for(const t of [10,12,24,35.9,36]){
  lake.draw({save(){},scale(){},restore(){}},620,365,{...winterCard,t,model:{...winterCard.model,elev:20},
    cfg:{},light:{ambient:1},season:'winter',surface:{ice:1},cabin:{heating:false}},'lake');
}
assert.deepEqual(drawn,['skaters','wild','wild','wild','skaters']);
// The head and the tail must travel offscreen without fading in the sky.
const stars=require('node:vm').runInNewContext(require('fs').readFileSync('src/effects.js','utf8')+'\nsceneEffects',{
  tau:2*Math.PI,enabled:(_,key)=>key!=='aircraft',eventInterval:(_,key)=>key==='comet'?163:27,
  clamp:n=>Math.min(1,Math.max(0,n)),wrap:(a,b)=>a%b,loadPlate:()=>({naturalWidth:512}),disc(){},stroke(){},flare(){}
});
for(const preview of [false,true]){
  const frames=[];
  const stack=[];
  const ctx={clipped:false,scale(){},rect(){},ellipse(){},clip(){this.clipped=true},
    save(){stack.push(this.clipped)},restore(){this.clipped=stack.pop()},translate(x){this.x=x},rotate(){},drawImage(){assert(!this.clipped,'Moon mask must not clip the comet');frames.push([this.x,this.globalAlpha])},
    createRadialGradient(){return this.createLinearGradient()},createLinearGradient(){return {addColorStop(){}}},stroke(){},beginPath(){},moveTo(){},quadraticCurveTo(){},lineTo(){},closePath(){},fill(){}};
  for(let i=0;i<=100;i++)stars(ctx,620,365,{
    t:(preview?0:15)+(preview?14.5:24)*i/100,points:Array(32).fill([0,0,0]),
    model:{kind:'clear-night',cover:0,elev:-20},cfg:{preview_effects:preview},
    moonDisk:{x:242,y:84.5,r:22}
  },'sky');
  assert.equal(stack.length,0);
  assert(frames[0][0]>660&&frames.at(-1)[0]<-170);
  assert(frames.every(([x,alpha],i)=>alpha===1&&(!i||x<frames[i-1][0])));
}
const flight=require('node:vm').runInNewContext(require('fs').readFileSync('src/aircraft.js','utf8')+'\nflightAt',{
  fairWeather:require('node:vm').runInNewContext(require('fs').readFileSync('src/effects.js','utf8')+'\nfairWeather')
});
const fly=(t,seed,kind='sunny')=>flight({t,model:{kind,wind:2,cover:0},points:Array(10).fill([seed])});
for(const seed of [.2,.8]){
  assert.equal(fly(23,seed),null);
  assert.equal(fly(30,seed,'fog'),null);
  assert.equal(fly(70,seed),null);
  assert.notEqual(fly(24,seed).helicopter,fly(137,seed).helicopter);
  for(const start of [24,137]){
    const first=fly(start,seed),last=fly(start+(first.helicopter?18:13),seed);
    const clearance=first.helicopter?40:184;
    assert(first.direction===1?first.x< -40&&last.x>620+clearance:first.x>660&&last.x< -clearance);
  }
}
const oldWinter={...first,ice:.78};
assert.equal(surface(oldWinter,1000,true,-5,0).ice,1);
assert.equal(surface(null,0,true,-15,0).ice,1);
assert.equal(surface(null,0,true,-3,0).ice,.92);
const frozen=surface(first,12*3600000,false,10,0);
const thaw=surface(frozen,24*3600000,false,10,0);
assert(frozen.snow>first.snow&&frozen.ice>first.ice&&thaw.snow===0&&thaw.ice===0);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try {
 const p=await browser.newPage({viewport:{width:720,height:700}});
 const errors=[];p.on('pageerror',e=>errors.push(e));
 await p.goto(require('url').pathToFileURL(process.cwd()+'/demo.html').href);
 const card=p.locator('main > skyview-weather-card');
 const scene=async i=>{await p.selectOption('select[aria-label=Сценарий]',String(i));await p.waitForTimeout(170)};
 await scene(2);
 await card.evaluate(async e=>{await e.plates.moon.decode()});
 for(const latitude of [56,-34]){
   for(const [index,state] of ['new_moon','waxing_crescent','first_quarter','waxing_gibbous','full_moon','waning_gibbous','last_quarter','waning_crescent'].entries()){
     const [left,right]=await card.evaluate((e,[latitude,state])=>{
       e.hass={...e.ha,config:{...e.ha.config,latitude},states:{...e.ha.states,'sensor.moon_phase':{state}}};
       const ctx=e.shadowRoot.querySelector('#phase canvas').getContext('2d');
       return [7,41].map(x=>ctx.getImageData(x,24,1,1).data[3]>128);
     },[latitude,state]);
     const lit=[index>=4,index>0&&index<=4];
     assert.deepEqual([left,right],latitude<0?lit.reverse():lit);
   }
 }
 await scene(2);
 const state=async(enabled,light,heat)=>card.evaluate((e,[enabled,light,heat])=>{
    e.setConfig({entity:'weather.home',home_integration:enabled,light_entity:'light.test',outdoor_light_entity:'switch.yard',presence_entity:'zone.home',heating_entity:'climate.test',preview_effects:true});
    e.hass={...e.ha,states:{...e.ha.states,'switch.yard':{state:light},'zone.home':{state:light==='on'?'2':light==='off'?'0':'unknown'},'light.test':{state:light},'climate.test':{state:'heat',attributes:{hvac_action:heat}}}};
    return e.cabin;
 },[enabled,light,heat]);
 assert.deepEqual(await state(false,'off','idle'),{light:null,heating:null,outdoor:null,present:null});
 assert.deepEqual(await state(true,'off','idle'),{light:false,heating:false,outdoor:false,present:false});
 await card.screenshot({path:'dark.local.png'});
 assert.deepEqual(await state(true,'on','heating'),{light:true,heating:true,outdoor:true,present:true});
 assert(await card.evaluate(e=>e.arrived!=null));
 await card.screenshot({path:'lit.local.png'});
 for(const [id,value,key] of [['switch.yard','off','outdoor'],['zone.home','0','present']]){
   assert.strictEqual(await card.evaluate((e,[id,value,key])=>{
     e.hass={...e.ha,states:{...e.ha.states,[id]:{state:value}}};
     return e.cabin[key];
   },[id,value,key]),false);
 }
 assert.deepEqual(await state(true,'unavailable','unknown'),{light:null,heating:null,outdoor:null,present:null});
 assert.deepEqual(await state(false,'on','heating'),{light:null,heating:null,outdoor:null,present:null});
 assert(await card.evaluate(e=>{
    const ed=e.constructor.getConfigElement();
    ed.setConfig(e.cfg);
    let config;
    ed.addEventListener('config-changed',ev=>config=ev.detail.config);
    const toggle=enabled=>ed.form.dispatchEvent(new CustomEvent('value-changed',{detail:{value:{...ed.form.data,home_integration:enabled}}}));
    toggle(true);
    if(!['light_entity','outdoor_light_entity','presence_entity'].every(name=>ed.form.schema.some(f=>f.name===name)))return false;
    toggle(false);
    return config.heating_entity==='climate.test'&&!config.home_integration&&!ed.form.schema.some(f=>f.name==='light_entity');
 }));
 await p.selectOption('#season','summer');
 await scene(10);
 await p.waitForTimeout(600);
 await card.screenshot({path:'rain.local.png'});
 await scene(6);
 await card.evaluate(e=>{e.t=6.045;e.draw()});
 await card.screenshot({path:'bolt.local.png'});
 assert(await card.evaluate(e=>{
   const editor=e.constructor.getConfigElement();
   editor.setConfig({...e.cfg,detail_settings:true,timing_settings:true});
   const keys=editor.form.schema.map(x=>x.name);
   return ['show_birds','show_tracks','wildlife_interval','aircraft_interval','eco','hourly'].every(k=>keys.includes(k));
 }));
 await card.evaluate(e=>{
   e.setConfig({...e.cfg,eco:true});
   e.hass={...e.ha,callWS:async req=>{
     e.lastRequest=req;
     return {response:{'weather.home':{forecast:Array.from({length:26},(_,i)=>({
       datetime:new Date(1800000000000+i*3600000).toISOString(),temperature:3,condition:'rainy',precipitation_probability:72
     }))}}};
   }};
   e.el('#weather').click();
 });
 await card.locator('#hourly .hour').last().waitFor();
 assert.equal(await card.locator('#hourly .hour').count(),25);
 assert(await card.evaluate(e=>e.lastRequest.service==='get_forecasts'&&e.lastRequest.service_data.type==='hourly'&&e.lastRequest.target.entity_id==='weather.home'&&e.el('#hourly').textContent.includes('72%')));
 await card.locator('#hourly header button').click();
 await card.evaluate(e=>{e.hass={...e.ha,callWS:async()=>({})};e.el('#weather').click()});
 assert.match(await card.locator('#hourly').innerText(),/недоступен/);
 await card.locator('#hourly .more').click();
 assert.deepEqual(errors,[]);console.log('OK');
 }finally{await browser.close()}
})();
