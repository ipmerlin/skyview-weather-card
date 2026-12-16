const {chromium}=require('playwright'),assert=require('node:assert');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
try{
const p=await browser.newPage({viewport:{width:720,height:540}});
const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e)});
await p.goto(require('url').pathToFileURL(process.cwd()+'/demo.html').href);
const card=p.locator('skyview-weather-card');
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
assert(await p.locator('button').evaluate(e=>e.scrollWidth<=e.clientWidth));
if(i===4)assert.equal(await p.locator('#condition').innerText(),'Метель');
}}
await p.selectOption('select[aria-label=Сценарий]','4');
const pixels=()=>card.evaluate(e=>e.shadowRoot.querySelector('canvas').toDataURL());
const first=await pixels();
await p.waitForTimeout(150);
assert.notEqual(first===await pixels(),true);
await p.emulateMedia({reducedMotion:'reduce'});
await p.waitForTimeout(120);
const still=await pixels();
await p.waitForTimeout(150);
assert.equal(still===await pixels(),true);
await card.evaluate(e=>{e.addEventListener('hass-more-info',ev=>e.info=ev.detail.entityId)});
await p.locator('button').press('Enter');
assert.equal(await card.evaluate(e=>e.info),'weather.home');
await card.evaluate(e=>{e.hass={config:e.ha.config,states:{}}});
assert.match(await p.locator('#condition').innerText(),/Нет данных/);
assert.equal(errors.length,0);console.log('OK');
}finally{await browser.close()}
})()



