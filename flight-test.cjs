// Exercise both flocks at sub-frame times, including the stroke/glide boundary.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=file=>fs.readFileSync(__dirname+'/src/'+file+'.js','utf8');
const clip=(file,start,end)=>source(file).split(start)[1].split(end)[0];
const atlas={naturalWidth:480};
const env={loadPlate:()=>atlas,wrap:(v,p)=>v%p,tau:Math.PI*2};
vm.runInNewContext('const gooseFrames='+clip('effects','const gooseFrames=','// Shared shoreline')+
  'function winterBirds('+clip('nature','function winterBirds(','function snowTracks'),env);
for(const [season,feature,count] of [['summer','birds',5],['winter','crows',3],['winter','tits',5]]){
 const card={season,feature,isPreview:true,model:{wind:2}};
 const poses=new Set(),last=[];
 for(let frame=0;frame<300;frame++){
   card.t=5+frame/60;
   let draws=0;
   const ctx={save(){},restore(){},rotate(){},translate(x,y){
     if(last[draws])assert(Math.hypot(x-last[draws][0],y-last[draws][1])<1.1);
     last[draws]=[x,y];
   },globalAlpha:1,drawImage(img,x,y){
     assert.equal(img,atlas);
     assert.equal(this.globalAlpha,1);
     poses.add(x+','+y);
     draws++;
   }};
   env.birds(ctx,card.t,true,card);
   assert.equal(draws,count);
 }
 assert.equal(poses.size,season==='summer'?6:4);
 console.log(feature,poses.size,'poses, 300 frames OK');
}
