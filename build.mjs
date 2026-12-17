import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
const read = file => readFileSync('src/'+file,'utf8').replaceAll('\r\n','\n');
const lib = read('suncalc.js').split('// export as Node')[0].replace('(function () {','const astro = (function () {');
if(!lib.includes('const astro')) throw Error('Check SunCalc wrapper');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/skyview-weather-card.js',`/* ${readFileSync("LICENSE","utf8")}
SunCalc
${read('SunCalc-LICENSE')}
*/
(()=>{
${lib}
return SunCalc;
}());
const landscapes = ${JSON.stringify(Object.fromEntries(['winter','spring','summer','autumn'].map(season=>[
  season,'data:image/webp;base64,'+readFileSync('src/'+(season==='summer'?'lake':season)+'.webp').toString('base64')
])))};
const detailImages=${JSON.stringify(Object.fromEntries(['trout','fir','shore','boat','skate','birds','wild','moon','comet','aurora','powder','aircraft','cosmos','winterbirds','nimbus','village'].map(name=>[
  name,'data:image/webp;base64,'+readFileSync('src/'+name+'.webp').toString('base64')
])))};
${read('surface.js')}
${read('trees.js')}
${read('weather-fx.js')}
${read('options.js')}
${read('forecast.js')}
${read('cabin.js')}
${read('light.js')}
${read('effects.js')}
${read('radar.js')}
${read('aircraft.js')}
${read('shore.js')}
${read('wildlife.js')}
${read('mountains.js')}
${read('nature.js')}
${read('village.js')}
${read('demo.js')}
${read('card.js')}
})();
`);




