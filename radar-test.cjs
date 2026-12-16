const assert=require('node:assert/strict'),{chromium}=require('playwright');
const fs=require('node:fs'),vm=require('node:vm');
const {readRadar,projectTraffic,radarURL}=vm.runInNewContext(fs.readFileSync('src/radar.js','utf8')+
  '\n({readRadar,projectTraffic,radarURL})',{tau:2*Math.PI,wrap:(v,m)=>((v%m)+m)%m,clamp:v=>Math.max(0,Math.min(1,v))});
const now=Date.now(),key='sensor.flightradar24_current_in_area';
const jet={id:'abcd1234',flight_number:'SU1234',callsign:'AFL1234',aircraft_model:'Airbus A320',
  airport_origin_city:'Москва',airport_destination_city:'Санкт-Петербург',
  latitude:55.01,longitude:37.04,heading:180,altitude:32000,ground_speed:440,on_ground:0};
const heli={...jet,id:'eeee1234',aircraft_category:'Helicopter',latitude:54.94,longitude:37.08,altitude:2200,heading:0,ground_speed:95};
const fixes=[jet,heli,{...jet,id:'ground',on_ground:1},{...jet,id:'far',latitude:55.3},{...jet,id:'missing',heading:null}];
const sensor={last_updated:new Date(now).toISOString(),state:'5',attributes:{flights:fixes}};
const card={model:{cover:0},cfg:{view_azimuth:90},t:4,ha:{config:{latitude:55,longitude:37},states:{[key]:sensor}}};
readRadar(card,now);
const start=projectTraffic(card,now),after=projectTraffic(card,now+10000);
assert.equal(start.length,2);
assert(start[0].trail&&start[1].helicopter&&!start[1].trail);
assert(start[0].x<310&&after[0].x>310&&start[1].x>after[1].x);
assert.equal(start[0].alt,9753.6);assert.equal(start[0].speed,814.88);
assert.equal(projectTraffic(card,now+91000).length,0);
card.cfg.view_azimuth=270;
assert(projectTraffic(card,now)[0].x>310);
card.cfg.flight_front_only=true;assert.equal(projectTraffic(card,now).length,0);
card.cfg.view_azimuth=90;card.cfg.flight_limit=1;assert.equal(projectTraffic(card,now).length,1);
card.cfg.flight_radius=1;assert.equal(projectTraffic(card,now).length,0);
assert.equal(radarURL(jet),'https://www.flightradar24.com/AFL1234/abcd1234');
assert.equal(radarURL({callsign:'javascript:foo'}),null);
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 for(const width of [720,320]){
   const page=await b.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(require('url').pathToFileURL(process.cwd()+'/demo.html').href);
   const main=page.locator('main > skyview-weather-card');
   await main.scrollIntoViewIfNeeded();
   await main.evaluate(async(e,{key,sensor})=>{
     e.setConfig({...e.cfg,flight_mode:'live',view_azimuth:90});
     const states={...e.ha.states,[key]:sensor};
     states[e.cfg.entity]={state:'sunny',attributes:{temperature:15,temperature_unit:'°C',cloud_coverage:0}};
     e.hass={...e.ha,config:{...e.ha.config,latitude:55,longitude:37},states};
     e.draw();await e.plates.aircraft.decode();e.draw();
   },{key,sensor});
   assert.equal(await main.evaluate(e=>e.liveFlights.length),2);
   assert.match(await main.locator('#flight').textContent(),/SU1234.*Москва.*Санкт-Петербург.*9754 м/);
   assert.equal(await main.locator('#flight').getAttribute('href'),radarURL(jet));
   await main.screenshot({path:'radar-'+width+'.local.png'});
   await main.evaluate((e,key)=>{e.hass={...e.ha,states:{...e.ha.states,[key]:{state:'unavailable'}}};e.draw()},key);
   assert.equal(await main.evaluate(e=>e.liveFlights.length),0);
   assert(await main.locator('#flight').isHidden());
   assert.deepEqual(errors,[]);
 }
 console.log('Radar OK');
 }finally{await b.close()}
})();
