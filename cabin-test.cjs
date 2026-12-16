const {chromium}=require('playwright'),assert=require('node:assert');
const surface=require('node:vm').runInNewContext(require('fs').readFileSync('src/surface.js','utf8')+'\nsurfaceAt',{clamp:n=>Math.min(1,Math.max(0,n))});
const first=surface(null,0,false,-4,.16);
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
// The fixtures remain when HA reports off or has no outdoor entity.
for(const outdoor of [null,false,true]){
  const panes=[],glows=[];
  const shore=require('node:vm').runInNewContext(require('fs').readFileSync('src/shore.js','utf8')+'\n[shoreObjects,shoreDetails]',{
    loadPlate(){return {naturalWidth:640}},
    stroke(){},oval(){},flare(c,x){glows.push(x)}
  });
  const canvas={save(){},restore(){},scale(){},translate(){},drawImage(...args){panes.push(args[5])}};
  for(const draw of shore)draw(canvas,620,365,{season:'spring',cabin:{outdoor},light:{day:0},plates:{shore:{naturalWidth:640}}});
  assert.equal(new Set(panes).size,2);
  assert.equal(glows.length>0,outdoor===true);
}
const visit=require('node:vm').runInNewContext(require('fs').readFileSync('src/wildlife.js','utf8')+'\nwildlifeVisit');
const winterCard={model:{wind:2,kind:'sunny'},points:[[.31]]};
const at=t=>visit({...winterCard,t});
assert.equal(at(11.9),null);
assert.equal(at(26),null);
assert.equal(new Set([0,1,2,3].map(i=>at(12+97*i).id)).size,4);
assert.equal(visit({...winterCard,t:16,model:{wind:2,kind:'blizzard'}}),null);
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
       return [7,41].map(x=>ctx.getImageData(x,24,1,1).data[0]>80);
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
 assert.deepEqual(errors,[]);console.log('OK');
 }finally{await browser.close()}
})();
