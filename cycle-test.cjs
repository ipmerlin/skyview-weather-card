const {chromium}=require('playwright'),assert=require('node:assert');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try {
 const p=await browser.newPage({viewport:{width:720,height:850}});
 const errors=[];p.on('pageerror',e=>errors.push(e));
 await p.goto(require('url').pathToFileURL(process.cwd()+'/demo.html').href);
 await p.locator('#demoOpen').click();
 const d=p.locator('dialog'),card=d.locator('skyview-weather-card');
 const stats=()=>card.evaluate(e=>[e.light.sun.x,e.light.sun.y,e.model.elev,e.light.day,e.t]);
 await d.locator('#moonChoice').selectOption('4');
 await d.locator('#weatherChoice').selectOption('partlycloudy');
 await d.locator('#cycle').click();
 await p.waitForTimeout(500);
 await d.locator('#play').click();
 const paused=await d.locator('#clock').textContent();
 await p.waitForTimeout(280);
 assert.equal(await d.locator('#clock').textContent(),paused);
 const samples=[];
 for(const min of [0,240,360,540,720,900,1080,1200,1440]){
   await d.locator('#seek').fill(String(min));
   await p.waitForTimeout(100);
   samples.push(await stats());
   await d.screenshot({path:'sun-'+min+'.local.png'});
 }
 console.log(samples);
 assert(samples[2][0]<samples[4][0]&&samples[4][0]<samples[6][0]);
 assert(samples[4][1]<samples[2][1]&&samples[4][3]>samples[3][3]);
 await d.locator('#seasonChoice').selectOption('winter');
 await d.locator('#seek').fill('720');
 assert((await stats())[2]<samples[4][2]);
 await p.setViewportSize({width:320,height:568});
 await p.screenshot({path:'small-cycle.local.png'});
 assert(await d.evaluate(e=>e.scrollWidth<=e.clientWidth));
 await d.locator('#seek').fill('0');
 await d.locator('#weatherChoice').selectOption('clear');
 if(!process.argv.includes('--quick')){
   const start=Date.now();
   await d.locator('#play').click();
   await p.waitForFunction(()=>document.querySelector('skyview-weather-card').shadowRoot.querySelector('#clock').textContent==='24:00',null,{timeout:66000});
   const duration=Date.now()-start;
   console.log('Elapsed ms',duration);assert(duration>=59800&&duration<62500);
 }
 await d.locator('#cycle').click();
 assert(await d.locator('#timeline').isHidden());
 await d.locator('#back').click();
 assert.equal(errors.length,0);console.log('OK');
 }finally{await browser.close()}
})();
